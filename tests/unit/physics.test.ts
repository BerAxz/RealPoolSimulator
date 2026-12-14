import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  PhysicsWorld,
  ball,
  diameter as D,
  radius as R,
  energy,
  norm,
  standard as p,
  pockets,
  gravity as g,
  type Vec,
  type Ball,
} from "../../packages/physics/src/index.js";
import { rebound } from "../../packages/physics/src/impact.js";
import { advance } from "../../packages/physics/src/cloth.js";

const ideal = { slide: 0, spin: 0, roll: 0, ballE: 1, ballMu: 0 };
function get(w: PhysicsWorld, id = 0) {
  const b = w.snapshot().balls.find((b) => b.id === id);
  if (!b) throw Error("missing ball");
  return b;
}
const total = (balls: Ball[]) => balls.reduce((s, b) => s + energy(b, p), 0);
const ref = JSON.parse(readFileSync("fixtures/pooltool.json", "utf8")) as {
  cloth: Vec[];
  cushion: { input: Vec; output: [number, number, number, number, number] }[];
};

test("T-01 central impact and reaction conserve momentum", () => {
  const w = new PhysicsWorld([ball(0, 0, 0)]);
  const s = 3;
  w.applyCueStrike({ azimuthRad: 0, cueSpeedMps: s });
  const v = get(w).v[0],
    cue = v - p.cueE * s;
  expect(v).toBeCloseTo(
    ((1 + p.cueE) * p.cueMass * s) / (p.cueMass + p.mass),
    12,
  );
  expect(p.mass * v + p.cueMass * cue).toBeCloseTo(p.cueMass * s, 12);
  expect(w.drainEvents()[0]?.impulseNs).toBeCloseTo(p.mass * v, 12);
});
test.each([0, 0.2, 0.5, 0.95])(
  "T-02 elastic cut with offset %f diameters",
  (fraction) => {
    const balls = [ball(0, -0.15, 0, [2, 0, 0]), ball(1, 0, D * fraction)];
    const w = new PhysicsWorld(balls, ideal);
    w.step(48);
    const a = get(w),
      b = get(w, 1);
    expect(b.v[0]).toBeCloseTo(2 * (1 - fraction ** 2), 10);
    expect(b.v[1]).toBeCloseTo(2 * fraction * Math.sqrt(1 - fraction ** 2), 10);
    expect(a.v[0] + b.v[0]).toBeCloseTo(2, 12);
    expect(a.v[1] + b.v[1]).toBeCloseTo(0, 12);
    expect(total([a, b])).toBeCloseTo(total(balls), 12);
    expect(a.v[0] * b.v[0] + a.v[1] * b.v[1]).toBeCloseTo(0, 10);
  },
);
test("T-02 friction dissipates energy and exchanges spin", () => {
  const balls = [ball(0, -D, 0, [2, 0, 0], [0, 0, 40]), ball(1, 0, 0)];
  const w = new PhysicsWorld(balls, { ...ideal, ballE: 0.95, ballMu: 0.05 });
  w.step();
  expect(total(w.snapshot().balls)).toBeLessThan(total(balls));
  expect(get(w, 1).v[1]).toBeGreaterThan(0);
  expect(get(w, 1).w[2]).toBeLessThan(0);
  expect(get(w).v[1] + get(w, 1).v[1]).toBeCloseTo(0, 12);
});
test("T-03 exact transition, rolling stop, Pooltool motion", () => {
  const b = ball(0, 0, 0, [1, 0, 0]);
  const t = 2 / (7 * p.slide * g);
  advance(b, t, p);
  expect(b.state).toBe("ROLLING");
  expect(b.v[0]).toBeCloseTo(5 / 7, 12);
  expect(b.p[0]).toBeCloseTo(t - (p.slide * g * t * t) / 2, 12);
  const x = b.p[0];
  advance(b, 10, p);
  expect(b.p[0] - x).toBeCloseTo((5 / 7) ** 2 / (2 * p.roll * g), 10);
  expect(b.state).toBe("REST");
  const w = new PhysicsWorld([ball(0, 0, 0, [1, 0, 0])]);
  w.step(192);
  const a = get(w);
  for (const [i, row] of [a.p, a.v, a.w].entries())
    for (const [j, value] of row.entries())
      expect(value).toBeCloseTo(ref.cloth[i]?.[j] ?? NaN, 10);
});
test("T-04 follow and draw survive object impact, stun stops", () => {
  function run(z: number) {
    const w = new PhysicsWorld([ball(0, -D, 0), ball(1, 0, 0)], {
      ballE: 1,
      ballMu: 0,
    });
    w.applyCueStrike({ azimuthRad: 0, cueSpeedMps: 1.4, tipOffsetZMeter: z });
    w.step(30);
    return get(w);
  }
  const draw = run(-0.01),
    follow = run(0.01);
  expect(draw.v[0]).toBeLessThan(0);
  expect(draw.w[1]).toBeLessThan(0);
  expect(follow.v[0]).toBeGreaterThan(0);
  expect(follow.w[1]).toBeGreaterThan(0);
  expect(norm(run(0).v)).toBeCloseTo(0, 12);
});
test("T-04 lateral offset produces spin that decays", () => {
  const w = new PhysicsWorld([ball(0, 0, 0)]);
  w.applyCueStrike({ azimuthRad: 0, cueSpeedMps: 1, tipOffsetXMeter: 0.01 });
  const spin = get(w).w[2];
  expect(spin).toBeGreaterThan(1);
  w.step(48);
  expect(get(w).w[2]).toBeCloseTo(spin - 1, 10);
  expect(Math.hypot(...get(w).q)).toBeCloseTo(1, 12);
  expect(get(w).q[3]).not.toBe(1);
});
test.each(ref.cushion)(
  "T-05 Mathavan reference $input",
  ({ input: [x, y, s], output: [vx, vy, wx, wy, wz] }) => {
    const b = ball(0, 0, 0, [x, y, 0], [0, 0, s]);
    const before = energy(b, p);
    rebound(b, [0, -1, 0], p, "rail");
    expect(energy(b, p)).toBeLessThan(before);
    expect(Math.abs(norm(b.v) / Math.hypot(vx, vy) - 1)).toBeLessThan(0.1);
    expect(
      (Math.abs(Math.atan2(vx, -vy) - Math.atan2(b.v[0], -b.v[1])) * 180) /
        Math.PI,
    ).toBeLessThan(3);
    expect(norm([b.w[0] - wx, b.w[1] - wy, b.w[2] - wz])).toBeLessThan(1);
  },
);
test("T-06 every pocket requires gravity before capture", () => {
  for (const h of pockets) {
    const [x, y] = h.out;
    const w = new PhysicsWorld([
      ball(0, h.center[0] - 0.15 * x, h.center[1] - 0.15 * y, [
        1.5 * x,
        1.5 * y,
        0,
      ]),
    ]);
    w.step(90);
    expect(get(w).state).toBe("FALLING");
    expect(get(w).p[2]).toBeLessThan(R);
    w.step(100);
    expect(get(w).state).toBe("POCKETED");
    expect(get(w).pocket).toBe(h.id);
    expect(get(w).p[2]).toBeLessThanOrEqual(-h.depth);
    const events = w.drainEvents();
    expect(events.filter((e) => e.type === "pocket")).toHaveLength(1);
    expect(events[0]?.type).toBe("fall");
  }
});
test("T-06 shelf retains stationary ball, jaws reject and oblique entry drops", () => {
  const w = new PhysicsWorld([ball(0, 0, 0.64)]);
  w.step(480);
  expect(get(w).state).toBe("REST");
  const reject = new PhysicsWorld([ball(0, 0.045, 0.4, [0, 1.5, 0])]);
  reject.step(230);
  expect(reject.drainEvents().some((e) => e.type === "jaw")).toBe(true);
  expect(get(reject).v[1]).toBeLessThan(0);
  expect(get(reject).pocket).toBeNull();
  const cut = new PhysicsWorld([ball(0, -0.05, 0.4, [0.3, 1.5, 0])]);
  cut.step(240);
  expect(get(cut).state).toBe("POCKETED");
});
test("T-07 CCD crosses multiple diameters in one tick", () => {
  const w = new PhysicsWorld(
    [ball(0, -0.08, 0, [10, 0, 0]), ball(1, 0.08, 0, [-10, 0, 0])],
    { ...ideal, hz: 120 },
  );
  w.step();
  expect(get(w).v[0]).toBeCloseTo(-10);
  expect(get(w).p[0]).toBeLessThan(get(w, 1).p[0]);
  const rail = new PhysicsWorld([ball(0, 1.22, 0, [10, 0, 0])], { hz: 120 });
  rail.step();
  expect(get(rail).v[0]).toBeLessThan(0);
  expect(get(rail).p[0]).toBeLessThan(1.27 - R);
});
test("T-07 simultaneous symmetric split", () => {
  const balls = [
    ball(0, 0, 0, [2, 0, 0]),
    ball(1, D * Math.sqrt(0.75), D / 2),
    ball(2, D * Math.sqrt(0.75), -D / 2),
  ];
  const w = new PhysicsWorld(balls, ideal);
  w.step();
  expect(get(w, 1).v[0]).toBeCloseTo(get(w, 2).v[0], 12);
  expect(get(w, 1).v[1]).toBeCloseTo(-get(w, 2).v[1], 12);
  expect(total(w.snapshot().balls)).toBeCloseTo(total(balls), 12);
});
