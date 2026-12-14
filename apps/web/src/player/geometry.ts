import {
  cueContact,
  halfLength,
  halfWidth,
  radius,
  tipRadius,
  type Aim,
  type Ball,
  type Vec,
} from "@rps/physics";
import { clamp } from "./stroke.js";

export interface Planar {
  x: number;
  y: number;
  yaw: number;
}
export interface Reference extends Planar {
  height: number;
}
export type CuePose = { center: Vec; direction: Vec };
export const length = 1.47;
const bodyRadius = 0.19;
export const seats = [-2.75, -0.87, 0.87, 2.75];
export const borderX = halfLength + 0.18,
  borderY = halfWidth + 0.18;

export function walkable(x: number, y: number) {
  if (Math.abs(x) > 4.04 - bodyRadius || Math.abs(y) > 3.02 - bodyRadius)
    return false;
  if (Math.abs(x) < borderX + bodyRadius && Math.abs(y) < borderY + bodyRadius)
    return false;
  return seats.every(
    (cx) => Math.hypot(cx - x, Math.abs(y) - 2.91) >= bodyRadius + 0.185,
  );
}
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
export function reachable(body: Planar, white: Vec, yaw: number) {
  const dx = white[0] - body.x,
    dy = white[1] - body.y;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const along = dx * c + dy * s;
  return along >= 0.32 && along <= 1.46 && Math.abs(dx * s - dy * c) <= 0.37;
}

export function cuePose(white: Vec, aim: Aim, s: number): CuePose {
  const { tip, d } = cueContact(aim);
  return {
    center: [
      white[0] + tip[0] + s * d[0],
      white[1] + tip[1] + s * d[1],
      white[2] + tip[2] + s * d[2],
    ],
    direction: d,
  };
}
export function clearStroke(white: Vec, aim: Aim, balls: readonly Ball[]) {
  const {
    center: [x, y, z],
    direction: [u, v, w],
  } = cuePose(white, aim, 0);
  if (z < tipRadius) return false;
  // Sweep the full shaft plus maximum withdrawal behind the contact point.
  // The cushion/wood envelope is conservative, including the pocket openings.
  const span = length + 0.35;
  const edge = (a: number, d: number, extent: number) =>
    Math.abs(d) < 1e-10 ? Infinity : (extent + Math.sign(d) * a) / Math.abs(d);
  const rail = Math.min(
    edge(x, u, halfLength - 0.016),
    edge(y, v, halfWidth - 0.016),
  );
  if (rail < span && z - Math.max(rail, 0) * w < 0.055 + 0.016) return false;
  for (const b of balls) {
    if (!b.id || b.state === "POCKETED") continue;
    const dx = x - b.p[0],
      dy = y - b.p[1],
      dz = z - b.p[2];
    const t = clamp(dx * u + dy * v + dz * w, 0, span);
    if (Math.hypot(dx - t * u, dy - t * v, dz - t * w) < radius + 0.016)
      return false;
  }
  return true;
}
export function referencePose(r: Reference): CuePose {
  const u = Math.cos(r.yaw),
    v = Math.sin(r.yaw);
  return {
    center: [r.x + (length / 2) * u, r.y + (length / 2) * v, r.height],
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
    [r.x, dx, halfLength],
    [r.y, dy, halfWidth],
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
