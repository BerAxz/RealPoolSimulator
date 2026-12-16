// T-05, T-18. Compare the same inputs against pinned numerical oracles.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  PhysicsWorld,
  standard,
  experimental,
  ball,
  radius as R,
  diameter,
  gravity,
  throwMu,
} from "@rps/physics";
import { predict } from "@rps/prediction";
import { rebound } from "../packages/physics/dist/impact.js";
const reference = JSON.parse(
  readFileSync("fixtures/reference-advanced.json", "utf8"),
);
const degrees = (r) => (180 * r) / Math.PI;
function stats(array) {
  assert(array.every(Number.isFinite));
  const values = array.map(Math.abs).sort((a, b) => a - b);
  return {
    n: values.length,
    mean: values.reduce((a, b) => a + b) / values.length,
    p95: values[Math.ceil(0.95 * values.length) - 1],
    max: values.at(-1),
  };
}
for (const [name, profile] of Object.entries({ standard, experimental })) {
  const squirt = [],
    throws = [],
    railAngle = [],
    speed = [],
    omega = [];
  for (const [offset, angle] of reference.squirt) {
    const w = new PhysicsWorld([ball(0, 0, 0)], profile);
    w.applyCueStrike({
      cueSpeedMps: 2,
      azimuthRad: 0,
      tipOffsetXMeter: offset * R,
    });
    const [x, y] = w.snapshot().balls[0].v;
    squirt.push(degrees(Math.atan2(y, x) - angle));
  }
  for (const [v, spin, mu, x, y] of reference.throw) {
    assert(Math.abs(throwMu(Math.abs(spin) * R) - mu) < 1e-12);
    const w = new PhysicsWorld(
      [ball(0, -diameter, 0, [v, 0, 0], [0, 0, spin]), ball(1, 0, 0)],
      { ...profile, slide: 0, roll: 0, spin: 0 },
    );
    w.step();
    const [a, b] = w.snapshot().balls[1].v;
    throws.push(degrees(Math.atan2(b, a) - Math.atan2(y, x)));
  }
  for (const [v, spin, x, y, wx, wy, wz] of reference.rail) {
    const b = ball(0, 0, 0, [0.5 * v, v, 0], [0, 0, spin]);
    rebound(b, [0, -1, 0], profile, "rail");
    railAngle.push(degrees(Math.atan2(b.v[0], -b.v[1]) - Math.atan2(x, -y)));
    speed.push(100 * (Math.hypot(...b.v) / Math.hypot(x, y) - 1));
    omega.push(Math.hypot(b.w[0] - wx, b.w[1] - wy, b.w[2] - wz));
  }
  console.log(name, {
    squirtDeg: stats(squirt),
    throwDeg: stats(throws),
    railDeg: stats(railAngle),
    railPercent: stats(speed),
    spinRadS: stats(omega),
  });
  if (profile.dynamic) {
    assert(stats(squirt).max < 1e-9);
    assert(stats(throws).max < 0.2);
    assert(stats(railAngle).max < 3 && stats(speed).max < 10);
  }
}
for (const name of ["swerve", "masse", "jump", "off"]) {
  const { balls, strike } = JSON.parse(
    readFileSync(`fixtures/${name}.json`, "utf8"),
  );
  const trace = [];
  for (const hz of [240, 480, 960, 1920]) {
    const w = new PhysicsWorld(
      balls.map(({ id, x, y }) => ball(id, x, y)),
      { ...experimental, hz },
    );
    if (hz === 480) {
      const state = w.snapshot();
      for (const level of ["OFF", "BASIC", "EXTENDED"]) {
        predict({ state, cmd: strike, level, revision: 1 });
        assert.deepEqual(w.snapshot(), state);
      }
      const replay = PhysicsWorld.restore(state);
      replay.applyCueStrike(strike);
      while (!replay.isAtRest() && replay.tick < 30000) {
        replay.step();
        replay.drainEvents();
        assert.equal(
          PhysicsWorld.restore(replay.snapshot()).serialize(),
          replay.serialize(),
        );
      }
      assert(replay.isAtRest());
      console.log(name, "restored ticks", replay.tick);
    }
    w.applyCueStrike(strike);
    const initial = w.snapshot().balls[0];
    let peak = 0;
    for (let k = 0; k < hz; k++) {
      w.step();
      peak = Math.max(peak, w.snapshot().balls[0].p[2] - R);
    }
    const final = w.snapshot().balls[0];
    const events = w.drainEvents();
    trace.push({
      hz,
      peak,
      analytic: initial.v[2] ** 2 / (2 * gravity),
      p: final.p,
      v: final.v,
      state: final.state,
      events: events.map((e) => e.type),
    });
  }
  const exact = trace.at(-1);
  const errors = trace
    .slice(0, -1)
    .map((s) => Math.hypot(...s.p.map((x, i) => x - exact.p[i])));
  console.log(name, { ...trace[1], errors });
}
