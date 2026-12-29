import type { Aim, Ball, Vec } from "@rps/physics";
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
// The reference is the tip, like in any other pose of the cue.
export function referencePose(r: Reference): CuePose {
  const u = Math.cos(r.yaw),
    v = Math.sin(r.yaw);
  return {
    center: [r.x, r.y, r.height],
    direction: [u, v, 0],
  };
}
// Slab clipping of an infinite horizontal line. No balls or targets as input.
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
    [r.x + lo * dx, r.y + lo * dy, 0.0006],
    [r.x + hi * dx, r.y + hi * dy, 0.0006],
  ];
}
