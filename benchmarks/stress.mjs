// node benchmarks/stress.mjs [shots] [3d] [eight|snooker|carom]
import { inside, overWell } from "../packages/physics/dist/table.js";
import { inactive, PhysicsWorld, energy, gravity } from "@rps/physics";
import { layout, tableFor } from "@rps/rules";
import {
  isMainThread,
  Worker,
  parentPort,
  workerData,
} from "node:worker_threads";
import { strict as assert } from "node:assert";
function run(start, stride, count, dynamic, mode) {
  const table = tableFor(mode),
    { radius, diameter, halfLength, halfWidth, railTop } = table;
  let maxOverlap = 0,
    ticks = 0,
    potted = 0,
    contacts = 0,
    maxGain = 0;
  for (let seed = start; seed < count; seed += stride) {
    const world =
      mode === "eight"
        ? PhysicsWorld.create({ dynamic }, seed)
        : new PhysicsWorld(layout(seed, mode), { dynamic, table: table.id });
    world.applyCueStrike({
      // Towards the red in carom, ahead in the others.
      azimuthRad:
        (mode === "carom" ? Math.atan(0.1825 / 1.42) : 0) +
        (mode === "carom" ? 0.03 : 0.043) *
          ((2 * ((seed * 617) % 1000)) / 999 - 1),
      ...(dynamic
        ? {
            contactModel: "dynamic",
            elevationRad: 0.07 + (0.045 * (seed % 13)) / 12,
          }
        : {}),
      cueSpeedMps: seed % 5 === 0 ? 8 : 3 + (5 * ((seed * 179) % 1000)) / 999,
      tipOffsetXMeter: 0.006 * Math.sin(seed),
      tipOffsetZMeter: 0.006 * Math.cos(seed),
    });
    let previous = world.snapshot().balls,
      priorEnergy = previous.reduce(
        (sum, b) =>
          sum +
          energy(b, world.profile) +
          world.profile.mass * gravity * (b.p[2] + 0.09),
        0,
      ),
      hit = false;
    try {
      while (!world.isAtRest()) {
        assert(world.tick < 30000, "timeout");
        world.step();
        const events = world.drainEvents();
        for (const e of events) {
          if (e.type === "pocket") potted++;
          if (e.type === "ball") {
            contacts++;
            hit = true;
          }
        }
        const balls = world.snapshot().balls;
        if (world.tick % 240 === 0)
          assert.equal(
            PhysicsWorld.restore(JSON.parse(world.serialize())).serialize(),
            world.serialize(),
          );
        let total = 0;
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (inactive(a)) continue;
          total +=
            energy(a, world.profile) +
            world.profile.mass * gravity * (a.p[2] + 0.09);
          const [x, y] = a.p;
          assert(
            dynamic && a.state === "AIRBORNE"
              ? Math.abs(x) < halfLength + 0.18 &&
                  Math.abs(y) < halfWidth + 0.18 &&
                  a.p[2] >= radius &&
                  a.p[2] <= radius + 1 &&
                  (inside(table, a.p) ||
                    overWell(table, a.p) ||
                    a.p[2] >= radius + railTop)
              : Math.abs(x) < halfLength + 0.13 &&
                  Math.abs(y) < halfWidth + 0.145 &&
                  a.p[2] <= radius,
            "bounds",
          );
          assert(Math.abs(Math.hypot(...a.q) - 1) < 1e-8, "orientation");
          const old = previous[i].p;
          for (let j = 0; j < i; j++) {
            const b = balls[j];
            if (inactive(b) || Math.abs(a.p[2] - b.p[2]) >= diameter) continue;
            const dx = x - b.p[0],
              dy = y - b.p[1],
              dz = dynamic ? a.p[2] - b.p[2] : 0;
            if (Math.abs(dx) > 0.13 || Math.abs(dy) > 0.13) continue;
            const q = previous[j].p;
            assert(
              dx * (old[0] - q[0]) +
                dy * (old[1] - q[1]) +
                dz * (old[2] - q[2]) >
                0,
              "relative reversal",
            );
            maxOverlap = Math.max(
              maxOverlap,
              diameter - Math.sqrt(dx * dx + dy * dy + dz * dz),
            );
          }
        }
        maxGain = Math.max(maxGain, total - priorEnergy);
        assert(maxGain < 1e-8, "energy gain");
        assert(maxOverlap <= 0.0001, "overlap");
        previous = balls;
        priorEnergy = total;
      }
      assert(hit);
      ticks += world.tick;
    } catch (e) {
      throw Error(`seed ${seed} tick ${world.tick}`, { cause: e });
    }
  }
  return { maxOverlap, ticks, potted, contacts, maxGain };
}
if (isMainThread) {
  const count = Number(process.argv[2] ?? 1000);
  assert(Number.isInteger(count) && count > 0);
  const stride = Math.min(4, count);
  const results = await Promise.all(
    Array.from(
      { length: stride },
      (_, start) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: [
              start,
              stride,
              count,
              Number(process.argv[3] === "3d"),
              process.argv[4] ?? "eight",
            ],
          });
          worker.once("message", resolve);
          worker.once("error", reject);
        }),
    ),
  );
  const sum = (k) => results.reduce((s, r) => s + r[k], 0);
  console.log({
    count,
    ticks: sum("ticks"),
    contacts: sum("contacts"),
    potted: sum("potted"),
    maxOverlap: Math.max(...results.map((r) => r.maxOverlap)),
    maxGain: Math.max(...results.map((r) => r.maxGain)),
  });
} else parentPort.postMessage(run(...workerData));
