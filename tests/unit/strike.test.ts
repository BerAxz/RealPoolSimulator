import {
  ball,
  chalkSpent,
  cueContact,
  energy,
  maxElevation,
  norm,
  offsetLimit,
  PhysicsWorld,
  radius,
  type Strike,
  slipLimit,
  standard,
  tipFriction,
  tipRadius,
} from "@rps/physics";
import { expect, test } from "vitest";
import { clearStroke, cuePose } from "../../apps/web/src/player/geometry.js";

test("RF-19 surface, rounded tip and angular impulse share one contact", () => {
  for (const elevationRad of [0, 0.07, maxElevation])
    for (const side of [-0.008, 0, 0.008]) {
      const b = ball(0, -0.635, 0);
      const cmd: Strike = {
        azimuthRad: 0.17,
        contactModel: "supported",
        tipOffsetXMeter: side,
        tipOffsetZMeter: -0.006,
        elevationRad,
        cueSpeedMps: 2,
      };
      const { r, tip, d } = cueContact(cmd);
      const pose = cuePose(b.p, cmd, 0);
      expect(norm(r)).toBeCloseTo(radius, 12);
      expect(norm(tip)).toBeCloseTo(radius + tipRadius, 12);
      expect(Math.hypot(...tip.map((v, i) => v - (r[i] ?? NaN)))).toBeCloseTo(
        tipRadius,
        12,
      );
      for (const [i, v] of pose.center.entries())
        expect(v).toBeCloseTo((b.p[i] ?? NaN) + (tip[i] ?? NaN), 12);
      expect(pose.direction).toEqual(d);
      const w = new PhysicsWorld([b]);
      w.applyCueStrike(cmd);
      const post = w.snapshot().balls[0];
      if (!post) throw Error();
      expect(post.v[2]).toBe(0);
      expect(post.w[2]).toBeCloseTo(
        (side * norm(post.v) * 2.5) / (radius * radius),
        9,
      );
      expect(energy(post, standard)).toBeLessThan(standard.cueMass * 2);
    }
});
test("RF-19 reject unsupported angles, a blocked shaft or a low butt on the rail", () => {
  const b = ball(0, -0.635, 0);
  const aim = {
    azimuthRad: 0,
    elevationRad: 0.09,
    contactModel: "supported" as const,
  };
  expect(clearStroke(b.p, aim, [b])).toBe(true);
  expect(clearStroke(b.p, { ...aim, elevationRad: 0 }, [b])).toBe(false);
  expect(clearStroke(b.p, aim, [b, ball(1, -0.76, 0)])).toBe(false);
  for (const e of [-0.01, maxElevation + 0.0001])
    expect(() => cueContact({ ...aim, elevationRad: e })).toThrow();
});

test("FIS-18 sin tiza la punta resbala antes, y con ella el efecto llega al límite", () => {
  const cmd = (offset: number, chalk?: number): Strike => ({
    azimuthRad: 0,
    elevationRad: 0.05,
    contactModel: "dynamic",
    tipOffsetXMeter: offset,
    tipOffsetZMeter: 0,
    cueSpeedMps: 3,
    ...(chalk === undefined ? {} : { tipMu: tipFriction(chalk) }),
  });
  const play = (c: Strike) => {
    const w = new PhysicsWorld([ball(0, -0.6, 0)], { dynamic: 1 });
    w.applyCueStrike(c);
    const b = w.snapshot().balls[0];
    if (!b) throw Error();
    return { b, slipped: w.drainEvents().some((e) => e.type === "miscue") };
  };
  const limit = offsetLimit(radius);
  // Fresh chalk allows everything the reach of the tip does, and then the
  // stroke is the usual one to the last bit.
  expect(radius * slipLimit(tipFriction(1))).toBeGreaterThan(limit);
  const good = play(cmd(limit * 0.98, 1));
  expect(good.slipped).toBe(false);
  expect(good.b).toEqual(play(cmd(limit * 0.98)).b);
  const bad = play(cmd(limit * 0.9, 0));
  expect(bad.slipped).toBe(true);
  // It leaves aside, slower and with less spin than the same stroke with grip.
  const held = play(cmd(limit * 0.9)).b;
  expect(Math.abs(bad.b.v[1])).toBeGreaterThan(Math.abs(held.v[1]));
  expect(norm(bad.b.v)).toBeLessThan(norm(held.v));
  expect(Math.abs(bad.b.w[2])).toBeLessThan(Math.abs(held.w[2]));
  expect(energy(bad.b, standard)).toBeLessThan(0.5 * standard.cueMass * 3 ** 2);
  // In the centre it never slips, chalk or not.
  expect(play(cmd(0, 0)).slipped).toBe(false);
  expect(() => play({ ...cmd(0), tipMu: 3 })).toThrow();
});
test("FIS-18 la tiza se gasta más cuanto más fuerte y descentrado es el golpe", () => {
  const spent = (offset: number, cueSpeedMps: number) =>
    chalkSpent({ azimuthRad: 0, cueSpeedMps, tipOffsetXMeter: offset });
  expect(spent(0, 1)).toBeLessThan(spent(0.01, 1));
  expect(spent(0, 1)).toBeLessThan(spent(0, 6));
  expect(spent(offsetLimit(radius), 8)).toBeLessThanOrEqual(0.2);
});
