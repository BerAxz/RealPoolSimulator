import { test, expect } from "vitest";
import {
  ball,
  PhysicsWorld,
  cueContact,
  tipRadius,
  radius,
  maxElevation,
  norm,
  energy,
  standard,
  type Strike,
} from "@rps/physics";
import { cuePose, clearStroke } from "../../apps/web/src/player/geometry.js";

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
