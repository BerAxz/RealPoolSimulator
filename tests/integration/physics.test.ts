import { expect, test } from "vitest";
import {
  PhysicsWorld,
  ball,
  diameter,
  rack,
  energy,
  norm,
  standard,
} from "../../packages/physics/src/index.js";

function start() {
  const w = PhysicsWorld.create({}, 42);
  w.applyCueStrike({
    azimuthRad: 0.007,
    cueSpeedMps: 7,
    tipOffsetXMeter: 0.003,
  });
  return w;
}
test("T-07 seeded rack settles and replays after JSON roundtrip", () => {
  const w = start();
  w.step(90);
  const saved = w.serialize();
  const restored = PhysicsWorld.restore(JSON.parse(saved));
  expect(restored.serialize()).toBe(saved);
  const snapshot = w.snapshot();
  snapshot.balls.length = 0;
  Object.assign(snapshot.profile, { hz: 120 });
  snapshot.events.length = 0;
  expect(w.serialize()).toBe(saved);
  while (!w.isAtRest() && w.tick < 20000) w.step();
  expect(w.isAtRest()).toBe(true);
  restored.step(w.tick - 90);
  expect(restored.serialize()).toBe(w.serialize());
  expect(
    w.snapshot().balls.every((b) => norm(b.v) === 0 && norm(b.w) === 0),
  ).toBe(true);
  expect(w.drainEvents().some((e) => e.type === "ball")).toBe(true);
  expect(w.drainEvents()).toEqual([]);
});
test("FIS-01 identical ticks and event history at 30, 60 and 144 FPS", () => {
  function replay(fps: number) {
    const w = start();
    for (let frame = 1; frame <= fps; frame++)
      w.step(Math.floor((frame * 480) / fps) - w.tick);
    expect(w.tick).toBe(480);
    return w.serialize();
  }
  expect(new Set([30, 60, 144].map(replay)).size).toBe(1);
});
test("FIS-07 rack geometry and seed", () => {
  const balls = rack(3);
  expect(balls).toEqual(rack(3));
  expect(balls).not.toEqual(rack(19));
  expect(balls[5]?.id).toBe(8);
  expect(
    balls.filter((_, i) => i === 11 || i === 15).filter((b) => b.id < 8),
  ).toHaveLength(1);
  for (const a of balls)
    for (const b of balls)
      if (a !== b)
        expect(
          Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]),
        ).toBeGreaterThanOrEqual(diameter);
});
test("FIS-10 quiet window is 120 ticks at 480 Hz, idle has no drift", () => {
  const w = new PhysicsWorld([ball(0, 0, 0, [0, 0, 0], [0, 0, 0.04])]);
  w.step(119);
  expect(w.isAtRest()).toBe(false);
  w.step();
  expect(w.isAtRest()).toBe(true);
  expect(w.drainEvents()).toHaveLength(1);
  const idle = w.snapshot().balls;
  w.step(1000);
  expect(w.snapshot().balls).toEqual(idle);
  expect(w.drainEvents()).toEqual([]);
});
test("FIS-09/11 invalid shots, snapshots and positions fail closed", () => {
  const w = new PhysicsWorld([ball(0, 0, 0)]);
  const before = w.serialize();
  const cmd = { azimuthRad: 0, cueSpeedMps: 1 };
  for (const bad of [
    { elevationRad: 0.01 },
    { tipOffsetXMeter: 0.02 },
    { cueSpeedMps: 8.1 },
    { azimuthRad: NaN },
    { tipOffsetZMeter: Infinity },
  ]) {
    expect(() => w.applyCueStrike({ ...cmd, ...bad })).toThrow();
    expect(w.serialize()).toBe(before);
  }
  expect(() =>
    PhysicsWorld.restore({ ...w.snapshot(), version: "future" }),
  ).toThrow();
  expect(() => new PhysicsWorld([ball(0, 0, 0, [0, 0, 1])])).toThrow();
  expect(() => new PhysicsWorld([ball(0, 0, 0), ball(1, 0.02, 0)])).toThrow();
  expect(() => new PhysicsWorld([ball(0, 0, 0)], { ballE: 1.5 })).toThrow();
  w.applyCueStrike(cmd);
  expect(() => w.applyCueStrike(cmd)).toThrow();
  expect(() => w.step(0.1)).toThrow();
});
test("FIS-11 cut converges against 1920 Hz", () => {
  const runs = [120, 240, 480, 960, 1920].map((hz) => {
    const w = new PhysicsWorld(
      [ball(0, -0.35, 0, [1.8, 0, 0], [0, 2, 4]), ball(1, 0, 0.02)],
      { hz },
    );
    w.step(hz / 2);
    const b = w.snapshot().balls[1];
    if (!b) throw Error();
    expect(energy(b, standard)).toBeGreaterThan(0);
    return b.p;
  });
  const target = runs.pop();
  if (!target) throw Error();
  let prev = Infinity;
  for (const xy of runs) {
    const error = Math.hypot(xy[0] - target[0], xy[1] - target[1]);
    expect(error).toBeLessThan(prev);
    expect(error).toBeLessThan(0.00001);
    prev = error;
  }
});

test("FIS-06 falling snapshot resumes gravity at the same tick", () => {
  const w = new PhysicsWorld([ball(0, 0, 0.6, [0, 1, 0])]);
  w.step(40);
  expect(w.snapshot().balls[0]?.state).toBe("FALLING");
  const resumed = PhysicsWorld.restore(JSON.parse(w.serialize()));
  w.step(200);
  resumed.step(200);
  expect(w.serialize()).toEqual(resumed.serialize());
  expect(w.snapshot().balls[0]?.state).toBe("POCKETED");
});
test("FIS-12 real profile draw, event ordering and one impulse per strike", () => {
  const w = new PhysicsWorld([ball(0, -0.15, 0), ball(1, 0, 0)]);
  w.applyCueStrike({
    azimuthRad: 0,
    cueSpeedMps: 2.5,
    tipOffsetZMeter: -0.012,
  });
  w.step(40);
  const events = w.drainEvents();
  expect(events.map((e) => e.type)).toEqual(["strike", "ball"]);
  expect(events[0]?.tick).toBe(0);
  const contact = events[1];
  if (!contact) throw Error("Contact missing");
  expect([contact.id, contact.other].sort()).toEqual([0, 1]);
  expect(contact.tick).toBeGreaterThan(0);
  expect(contact.impulseNs).toBeGreaterThan(0);
  expect(contact.speedMps).toBeGreaterThan(0);
  expect(w.snapshot().balls[0]?.v[0]).toBeLessThan(0);
});
