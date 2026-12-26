import { ball, offsetLimit, pool } from "@rps/physics";
import { expect, test } from "vitest";
import { Player } from "../../apps/web/src/player/control.js";
import { grain, lane, lean } from "../../apps/web/src/player/pad.js";
import { pull } from "../../apps/web/src/player/stroke.js";
import { handheld } from "../../apps/web/src/touch.js";

const balls = [ball(0, -0.635, 0), ball(1, 0.635, 0)];
function tap(p: Player, key: string) {
  p.key(key, true, balls);
  p.key(key, false, balls);
}

test("RNF-07 distingue un teléfono de un ordenador, también con pantalla táctil", () => {
  const phone = {
    maxTouchPoints: 5,
    userAgent:
      "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36",
  };
  const mac = {
    maxTouchPoints: 0,
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1",
  };
  const windows = {
    maxTouchPoints: 10,
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0",
  };
  expect(handheld(phone, true)).toBe(true);
  // A stylus may make the phone say that it points like a mouse.
  expect(handheld(phone, false)).toBe(true);
  // An iPad says it is a Mac, but Macs have no touch screen.
  expect(handheld({ ...mac, maxTouchPoints: 5 }, true)).toBe(true);
  expect(handheld(mac, false)).toBe(false);
  expect(handheld(windows, false)).toBe(false);
  expect(handheld(undefined, false)).toBe(false);
});

test("RF-02 la palanca indica rumbo y paso sin pasar del máximo ni temblar en el centro", () => {
  expect(lean(3, -4)).toEqual({ x: 0, y: 0 });
  const up = lean(0, -48);
  expect(up.x).toBeCloseTo(0);
  expect(up.y).toBeCloseTo(1);
  const far = lean(300, 300);
  expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
  expect(far.x).toBeCloseTo(-far.y);
  const half = lean(24, 0);
  expect(half.x).toBeGreaterThan(0.2);
  expect(half.x).toBeLessThan(0.6);
});

test("RF-02 la palanca camina, corre a fondo y respeta la mesa", () => {
  const speed = (x: number, y: number) => {
    const p = new Player();
    // Along the free aisle behind the head rail.
    p.body.yaw = Math.PI / 2;
    p.drive(x, y);
    const from = { ...p.body };
    for (let i = 0; i < 20; i++) p.update(0.01, balls);
    return Math.hypot(p.body.x - from.x, p.body.y - from.y) / 0.2;
  };
  expect(speed(0, 0)).toBe(0);
  expect(speed(0, 0.425)).toBeCloseTo(0.775, 6);
  expect(speed(0, 0.85)).toBeCloseTo(1.55, 6);
  expect(speed(0, 1)).toBeCloseTo(2.85, 6);
  // The same pace as the keys, in any direction.
  const d = Math.SQRT1_2 * 0.85;
  expect(speed(-d, d)).toBeCloseTo(1.55, 6);
  const p = new Player();
  p.drive(0, 1);
  for (let i = 0; i < 300; i++) p.update(0.05, balls);
  // Straight against the table, it stops at the rail.
  expect(p.body.x).toBeLessThan(-pool.halfLength);
  p.release();
  const still = { ...p.body };
  p.update(0.1, balls);
  expect(p.body).toEqual(still);
});

test("RF-02 la palanca no mueve nada mientras se apunta", () => {
  const p = new Player();
  tap(p, "KeyE");
  expect(p.mode).toBe("AIMING");
  const before = { ...p.body, ...p.aim, lift: p.lift, lateral: p.lateral };
  p.drive(1, 1);
  for (let i = 0; i < 20; i++) p.update(0.05, balls);
  expect({
    ...p.body,
    ...p.aim,
    lift: p.lift,
    lateral: p.lateral,
  }).toEqual(before);
});

test("RF-08 el dedo elige el punto de golpe dentro del límite del modelo", () => {
  const p = new Player();
  p.spin(0.2, 0.2, "centre");
  expect(p.aim.tipOffsetXMeter).toBe(0);
  tap(p, "KeyE");
  p.spin(0.2, -0.1, "centre");
  expect(p.aim.tipOffsetXMeter).toBeCloseTo(0.2 * pool.radius);
  expect(p.aim.tipOffsetZMeter).toBeCloseTo(-0.1 * pool.radius);
  p.spin(-0.1, 0, "here");
  expect(p.aim.tipOffsetXMeter).toBeCloseTo(0.1 * pool.radius);
  p.spin(1, 1, "centre");
  expect(Math.hypot(p.aim.tipOffsetXMeter, p.aim.tipOffsetZMeter)).toBeCloseTo(
    offsetLimit(pool.radius),
  );
  p.spin(0, 0, "centre");
  expect(p.aim.tipOffsetXMeter).toBe(0);
});

// The lane is not a power bar: only the speed of the finger counts.
test("RF-16 la velocidad del dedo es la del taco a cualquier frecuencia de la pantalla", () => {
  const strike = (hz: number, back: number, pace: number) => {
    const p = new Player();
    tap(p, "KeyE");
    p.press(0, balls);
    const step = 1000 / hz;
    let t = 0;
    const move = (y: number) => {
      t += step;
      return p.mouse(0, y * grain, t, balls);
    };
    for (let y = 0; y < back; y += 4) move(Math.min(4, back - y));
    for (let i = 0; i < 400; i++) {
      const hit = move(-pace * step);
      if (hit) return hit.cueSpeedMps;
    }
    return 0;
  };
  // One pixel each millisecond, in metres of cue each second.
  const real = (pull / lane) * 1000;
  for (const hz of [60, 120, 240])
    for (const pace of [0.3, 1, 3])
      expect(strike(hz, 120, pace)).toBeCloseTo(real * pace, 6);
  // How far back it was drawn does not matter.
  expect(strike(120, 60, 1)).toBeCloseTo(strike(120, 180, 1), 6);
  // Too slow to be a stroke.
  expect(strike(120, 60, 0.02)).toBe(0);
});
