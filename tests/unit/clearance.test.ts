import { expect, test } from "vitest";
import {
  ball,
  maxElevation,
  maxOffset,
  PhysicsWorld,
  radius,
  type Aim,
} from "@rps/physics";
import {
  clearElevation,
  clearStroke,
  obstruction,
  reach,
} from "../../packages/shared/src/index.js";
import { Player } from "../../apps/web/src/player/control.js";

const low: Aim = {
  azimuthRad: 0,
  elevationRad: Math.PI / 36,
  contactModel: "supported",
};
const degrees = (e: number | undefined) => ((e ?? NaN) * 180) / Math.PI;

test("RF-19 the minimum elevation depends on the obstacle behind the ball", () => {
  const at = (x: number, extra: Partial<Aim> = {}) =>
    clearElevation([x, 0, radius], { ...low, ...extra }, []);
  expect(at(0)).toBe(low.elevationRad);
  const far = degrees(at(-1.05)),
    near = degrees(at(-1.15)),
    frozen = degrees(at(-1.27 + radius));
  expect(far).toBeGreaterThan(5);
  expect(near).toBeGreaterThan(far);
  expect(frozen).toBeGreaterThan(near);
  expect(frozen).toBeLessThan(45);
  // Striking above the centre needs less elevation, as on a real table.
  expect(
    degrees(at(-1.27 + radius, { tipOffsetZMeter: maxOffset })),
  ).toBeLessThan(frozen);
  const white = ball(0, 0, 0);
  const behind = (d: number, y = 0) =>
    clearElevation(white.p, low, [white, ball(4, -d, y)]);
  expect(degrees(behind(0.1))).toBeGreaterThan(degrees(behind(0.2)));
  // A ball in front, or to one side of the shaft, never raises the cue.
  expect(behind(-2 * radius)).toBe(low.elevationRad);
  expect(behind(0.2, 0.05)).toBe(low.elevationRad);
});
test("RF-19 the elevation found is tight and leaves direction and contact alone", () => {
  const white = ball(0, 0, 0),
    balls = [white, ball(4, -0.12, 0.01)];
  const e = clearElevation(white.p, low, balls);
  if (e === undefined) throw Error();
  expect(obstruction(white.p, low, balls)).toEqual({ kind: "ball", id: 4 });
  expect(clearStroke(white.p, { ...low, elevationRad: e }, balls)).toBe(true);
  expect(clearStroke(white.p, { ...low, elevationRad: e - 0.001 }, balls)).toBe(
    false,
  );
});
test("RF-19 after the break every open ball can be addressed", () => {
  let lines = 0,
    flat = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const w = PhysicsWorld.create({}, seed);
    w.applyCueStrike({ azimuthRad: 0.004 * (seed % 3), cueSpeedMps: 6 });
    while (!w.isAtRest()) w.step(16);
    const balls = w.snapshot().balls,
      white = balls[0];
    if (white?.state !== "REST") continue;
    for (const b of balls) {
      if (!b.id || b.state !== "REST") continue;
      const azimuthRad = Math.atan2(b.p[1] - white.p[1], b.p[0] - white.p[0]);
      lines++;
      if (clearStroke(white.p, { ...low, azimuthRad }, balls)) flat++;
      expect(
        clearElevation(white.p, { ...low, azimuthRad }, balls),
      ).toBeLessThanOrEqual(maxElevation);
    }
  }
  expect(lines).toBeGreaterThan(12);
  expect(flat).toBeLessThan(lines);
});
test("RF-19 the player shoots over a ball and recovers the chosen elevation", () => {
  const white = ball(0, -0.635, 0),
    blocker = ball(3, -0.8, 0);
  const p = new Player();
  p.settings.gain = 0.001;
  p.key("KeyE", true, [white]);
  p.update(0.016, [white]);
  expect(degrees(p.aim.elevationRad)).toBeCloseTo(5);
  expect(p.raised).toBe("");
  const yaw = p.aim.azimuthRad;
  const balls = [white, blocker];
  expect(p.update(0.016, balls).cue).toBeDefined();
  const raised = p.aim.elevationRad;
  expect(degrees(raised)).toBeGreaterThan(5);
  expect(p.raised).toBe("la bola 3");
  expect(p.aim.azimuthRad).toBe(yaw);
  // The wheel cannot push the shaft through the obstacle.
  p.wheel(1);
  p.update(0.016, balls);
  expect(p.aim.elevationRad).toBeGreaterThan(raised - 0.001);
  p.press(0, balls);
  p.mouse(0, 30, 10, balls);
  let hit = p.mouse(0, -30, 20, balls);
  hit ??= p.mouse(0, -60, 30, balls);
  expect(hit?.elevationRad).toBe(p.aim.elevationRad);

  const q = new Player();
  q.key("KeyE", true, balls);
  q.update(0.016, balls);
  q.update(0.016, [white]);
  expect(degrees(q.aim.elevationRad)).toBeCloseTo(5);
});
test("RF-04 an unreachable line is not reported as a blocked cue", () => {
  const white = ball(0, -0.635, 0),
    p = new Player();
  p.key("KeyE", true, [white]);
  p.mouse(-2600, 0, 1, [white]);
  expect(p.update(0.016, [white]).cue).toBeUndefined();
  expect(p.message).toMatch(/^Fuera de alcance/);
});
test("RF-13 the mechanical bridge extends the reach without changing the strike", () => {
  const white = ball(0, 0, 0);
  const from = (along: number, side: number) =>
    reach({ x: -along, y: side, yaw: 0 }, white.p, 0);
  expect(from(1.46, 0)).toBe("hand");
  expect(from(1.2, 0.37)).toBe("hand");
  expect(from(1.7, 0)).toBe("bridge");
  expect(from(1.2, -0.6)).toBe("bridge");
  expect(from(1.2, 1)).toBe("bridge");
  expect(from(0.6, 0.5)).toBeUndefined();
  expect(from(1.9, 0)).toBeUndefined();
  expect(from(-1, 0)).toBeUndefined();

  const p = new Player();
  p.settings.gain = 0.001;
  Object.assign(p.body, { x: -1.7, y: 0, yaw: 0 });
  p.key("KeyE", true, [white]);
  const view = p.update(0.016, [white]);
  expect(view.bridge).toBe(true);
  p.press(0, [white]);
  p.mouse(0, 30, 10, [white]);
  const hit = p.mouse(0, -80, 40, [white]);
  expect(hit).toMatchObject({ azimuthRad: 0, tipOffsetXMeter: 0 });
});
