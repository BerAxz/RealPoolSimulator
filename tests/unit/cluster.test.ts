import { expect, test } from "vitest";
import {
  ball,
  diameter as D,
  norm,
  PhysicsWorld,
  rack,
  type Ball,
} from "@rps/physics";

const speeds = (balls: Ball[]) =>
  balls.filter((b) => b.id).map((b) => norm(b.v));
const momentum = (balls: Ball[]) =>
  [0, 1].map((i) => balls.reduce((s, b) => s + (b.v[i] ?? NaN), 0));
const energy = (balls: Ball[]) => balls.reduce((s, b) => s + norm(b.v) ** 2, 0);
function shot(ballE = 0.95) {
  const balls = rack(3);
  balls[0] = ball(0, 0.635 - D - 1e-8, 0, [9.2, 0, 0]);
  // No friction isolates the normal response of the group.
  const w = new PhysicsWorld(balls, {
    ballE,
    ballMu: 0,
    slide: 0,
    roll: 0,
    railMu: 0,
  });
  w.step();
  return w.snapshot().balls;
}
// Independent simulation with moving contacts, 0.25 us steps and stiffness
// from 3 to 9 GPa. Two rear corners near 4.79 m/s, 11 balls above 1 m/s.
test("FIS-07 the break spreads through the rack like an elastic wave", () => {
  const after = shot();
  const v = speeds(after).sort((a, b) => b - a);
  expect(v[0]).toBeCloseTo(4.79, 1);
  expect(v[1]).toBeCloseTo(4.79, 1);
  expect(v.filter((s) => s > 0.95).length).toBeGreaterThanOrEqual(10);
  expect(energy(after) / 9.2 ** 2).toBeGreaterThan(0.8);
  expect(energy(after) / 9.2 ** 2).toBeLessThan(0.88);
  const [x, y] = momentum(after);
  expect(x).toBeCloseTo(9.2, 9);
  expect(y).toBeCloseTo(0, 9);
});
test("FIS-02 a perfectly elastic rack conserves energy", () => {
  expect(energy(shot(1)) / 9.2 ** 2).toBeCloseTo(1, 9);
});
test("FIS-02 a frozen line passes the blow to the last ball", () => {
  const line = [
    ball(0, -D - 1e-8, 0, [2, 0, 0]),
    ball(1, 0, 0),
    ball(2, D, 0),
    ball(3, 2 * D, 0),
  ];
  const w = new PhysicsWorld(line, { ballMu: 0, slide: 0, roll: 0 });
  w.step();
  const v = w.snapshot().balls.map((b) => b.v[0]);
  expect(v[3]).toBeGreaterThan(1.6);
  for (const s of v.slice(0, 3)) expect(Math.abs(s)).toBeLessThan(0.3);
  expect(v.reduce((a, b) => a + b, 0)).toBeCloseTo(2, 9);
});
test("FIS-07 most of the rack reaches a cushion after a firm break", () => {
  let reached = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const w = PhysicsWorld.create({}, seed),
      ids = new Set<number>();
    w.applyCueStrike({ azimuthRad: 0.003, cueSpeedMps: 6.5 });
    while (!w.isAtRest()) {
      w.step(16);
      for (const e of w.drainEvents()) if (e.type === "rail") ids.add(e.id);
    }
    ids.delete(0);
    reached += ids.size;
  }
  expect(reached / 3).toBeGreaterThan(7);
});
