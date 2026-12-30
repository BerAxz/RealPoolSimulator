import { type Aim, type Ball, inactive, type Vec } from "@rps/physics";
import * as shared from "@rps/shared";
import type { Planar, Reference, CuePose } from "@rps/shared";
import { bed } from "../bed.js";
export * from "@rps/shared";
// The same questions as the server asks, about the table on this screen.
export const walkable = (x: number, y: number) =>
  shared.walkable(x, y, bed.table);
export const reach = (body: Planar, white: Vec, yaw: number) =>
  shared.reach(body, white, yaw, bed.table);
export const reachable = (body: Planar, white: Vec, yaw: number) =>
  !!reach(body, white, yaw);
export const cuePose = (white: Vec, aim: Aim, s: number) =>
  shared.cuePose(white, aim, s, bed.table);
export const obstruction = (white: Vec, aim: Aim, balls: readonly Ball[]) =>
  shared.obstruction(white, aim, balls, bed.table);
export const clearStroke = (white: Vec, aim: Aim, balls: readonly Ball[]) =>
  !obstruction(white, aim, balls);
export const clearElevation = (white: Vec, aim: Aim, balls: readonly Ball[]) =>
  shared.clearElevation(white, aim, balls, bed.table);
// Slide along tangent axes. At most 2 cm per substep even after a long frame.
export function walk(body: Planar, forward: number, right: number) {
  const cs = Math.cos(body.yaw),
    sn = Math.sin(body.yaw);
  const n = Math.ceil(Math.hypot(forward, right) / 0.02);
  if (!n) return;
  const dx = (cs * forward + sn * right) / n,
    dy = (sn * forward - cs * right) / n;
  for (let i = 0; i < n; i++) {
    if (walkable(body.x + dx, body.y)) body.x += dx;
    if (walkable(body.x, body.y + dy)) body.y += dy;
  }
}
// The cue as a ruler, held by the butt with one hand like on a real table. All
// in metres from the feet, seen from above: how far the hand goes from its
// shoulder with a lean of the body, how far aside the shoulder is, how high the
// hand stays over the cloth, how much cue goes ahead of it at most and at
// least, and how far the wrist turns.
export const arm = {
  reach: 0.6,
  side: 0.2,
  high: 0.32,
  long: 1.3,
  short: 0.45,
  wrist: 0.75,
};
// Whether the hand can be there. It goes neither far behind nor through the
// body. `s` is positive on the side of the hand.
export const holds = (f: number, s: number) =>
  Math.hypot(f, s - arm.side) <= arm.reach &&
  f >= -0.12 &&
  (f >= 0.17 || s >= 0.17);
// How high the tip has to be for the cue to rest over balls and rails instead
// of going through them.
export function restHeight(
  tip: Planar,
  span: number,
  hand: number,
  wanted: number,
  balls: readonly Ball[],
) {
  const u = Math.cos(tip.yaw),
    v = Math.sin(tip.yaw),
    { halfLength, halfWidth, radius, railTop } = bed.table;
  let least = wanted;
  // The cue goes straight from the tip to the hand.
  const clear = (t: number, z: number) => {
    const k = t / span;
    if (k < 0.92) least = Math.max(least, (z - hand * k) / (1 - k));
  };
  for (let t = 0; t < span; t += 0.02) {
    const x = Math.abs(tip.x - t * u),
      y = Math.abs(tip.y - t * v);
    if (x > bed.borderX || y > bed.borderY) continue;
    const wood = x > halfLength - 0.01 || y > halfWidth - 0.01;
    clear(t, (wood ? railTop : 0) + 0.008 + 0.006 * t);
  }
  for (const b of balls) {
    if (inactive(b)) continue;
    const x = tip.x - b.p[0],
      y = tip.y - b.p[1],
      t = x * u + y * v,
      near = Math.max(0, t),
      gap = radius + 0.0085 + 0.006 * near,
      off = Math.hypot(x - near * u, y - near * v);
    if (off < gap) clear(near, b.p[2] + Math.sqrt(gap * gap - off * off));
  }
  return Math.min(0.45, least);
}
// The reference is the tip, like in any other pose of the cue.
export function referencePose(r: Reference): CuePose {
  const w = Math.max(-0.9, Math.min(0.9, (r.height - r.hand) / r.held)),
    flat = Math.sqrt(1 - w * w);
  return {
    center: [r.x, r.y, r.height],
    direction: [flat * Math.cos(r.yaw), flat * Math.sin(r.yaw), w],
  };
}
// Slab clipping of an infinite horizontal line at the height of the centre of
// the balls. No balls or targets as input.
export function projectAxis(r: Planar): [Vec, Vec] | undefined {
  const dx = Math.cos(r.yaw),
    dy = Math.sin(r.yaw);
  let lo = -Infinity,
    hi = Infinity;
  for (const [x, d, max] of [
    [r.x, dx, bed.table.halfLength],
    [r.y, dy, bed.table.halfWidth],
  ] as const) {
    if (Math.abs(d) < 1e-10) {
      if (Math.abs(x) > max) return;
      continue;
    }
    const a = (-max - x) / d,
      b = (max - x) / d;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  if (lo > hi) return;
  return [
    [r.x + lo * dx, r.y + lo * dy, bed.table.radius],
    [r.x + hi * dx, r.y + hi * dy, bed.table.radius],
  ];
}
