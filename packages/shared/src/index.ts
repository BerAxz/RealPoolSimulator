import {
  inactive,
  cueContact,
  maxElevation,
  steepLimit,
  pool,
  type Table,
  tipRadius,
  type Aim,
  type Ball,
  type Vec,
} from "@rps/physics";
const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));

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
// Outer edge of the wood.
export const border = (t: Table) => ({
  borderX: t.halfLength + 0.18,
  borderY: t.halfWidth + 0.18,
});
export const { borderX, borderY } = border(pool);

export function walkable(x: number, y: number, table: Table = pool) {
  const { borderX, borderY } = border(table);
  if (Math.abs(x) > 4.04 - bodyRadius || Math.abs(y) > 3.02 - bodyRadius)
    return false;
  if (Math.abs(x) < borderX + bodyRadius && Math.abs(y) < borderY + bodyRadius)
    return false;
  return seats.every(
    (cx) => Math.hypot(cx - x, Math.abs(y) - 2.91) >= bodyRadius + 0.185,
  );
}
// The cue as a ruler. How near and how far the front hand goes from the feet,
// leaning over the table; how much shaft is ahead of it; and how far from the
// body the shaft may pass for the other hand to hold the butt.
export const arm = { near: 0.4, far: 1.05, ahead: 0.3, aside: 0.4 };
// How much the cue may turn away from where the arm points.
export const twist = (far: number) =>
  Math.min(1.1, Math.asin(Math.min(1, arm.aside / far)));
// Who is in front of the tip of a thrust: near enough and in its way.
export function poked(from: Planar, at: { x: number; y: number }) {
  const x = at.x - from.x,
    y = at.y - from.y,
    far = Math.hypot(x, y);
  const off = Math.atan2(y, x) - from.yaw;
  return far < 2.1 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.42;
}
// Where the cue can be held from. Beyond the open hand, the mechanical bridge
// supports the shaft and the player leans over the rail to hold only the butt.
// The strike is the same.
export function reach(
  body: Planar,
  white: Vec,
  yaw: number,
  table: Table = pool,
): "hand" | "bridge" | undefined {
  const dx = white[0] - body.x,
    dy = white[1] - body.y;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const along = dx * c + dy * s,
    side = Math.abs(dx * s - dy * c);
  // Along the table from its middle the player stands beside the long rail.
  // Across it, a ball by the far rail is the furthest one.
  const beside = border(table).borderY + bodyRadius,
    most = beside + 0.015,
    far = Math.max(1.85, table.halfWidth - table.radius + beside + 0.02);
  if (along < 0.32) return;
  if (along <= 1.46 && side <= 0.37) return "hand";
  if (along >= 0.9 && along <= far && side <= most) return "bridge";
}
export const reachable = (
  body: Planar,
  white: Vec,
  yaw: number,
  table: Table = pool,
) => !!reach(body, white, yaw, table);

export function cuePose(
  white: Vec,
  aim: Aim,
  s: number,
  table: Table = pool,
): CuePose {
  const { tip, d } = cueContact(aim, table.radius);
  return {
    center: [
      white[0] + tip[0] + s * d[0],
      white[1] + tip[1] + s * d[1],
      white[2] + tip[2] + s * d[2],
    ],
    direction: d,
  };
}
// Upper bound of the visible taper at a distance from the tip centre.
const shaft = (t: number) =>
  t < 0.758
    ? tipRadius + (0.0045 * t) / 0.758
    : Math.min(0.0155, 0.0105 + (0.005 * (t - 0.758)) / 0.712);
const margin = 0.001,
  woodStart = 0.048,
  woodEnd = 0.18;
export type Obstacle =
  { kind: "cloth" | "rail" } | { kind: "ball"; id: number };

// First obstacle in the sweep of the shaft plus its maximum withdrawal behind
// the contact point. The cushion and the higher wood follow the visible table
// all the way round, which stays conservative over the pocket openings.
export function obstruction(
  white: Vec,
  aim: Aim,
  balls: readonly Ball[],
  table: Table = pool,
): Obstacle | undefined {
  const { halfLength, halfWidth, radius, railTop, cushion } = table;
  const cushionTop = cushion + 0.0023;
  const {
    center: [x, y, z],
    direction: [u, v, w],
  } = cuePose(white, aim, 0, table);
  if (z < tipRadius) return { kind: "cloth" };
  const span = length + 0.35;
  for (const b of balls) {
    if (!b.id || inactive(b)) continue;
    const dx = x - b.p[0],
      dy = y - b.p[1],
      dz = z - b.p[2];
    const t = clamp(dx * u + dy * v + dz * w, 0, span);
    if (
      Math.hypot(dx - t * u, dy - t * v, dz - t * w) <
      radius + shaft(t) + margin
    )
      return { kind: "ball", id: b.id };
  }
  // Distance along the axis, away from the ball, to leave a widened table.
  const exit = (extra: number) => {
    const edge = (a: number, d: number, extent: number) =>
      Math.abs(d) < 1e-10
        ? Infinity
        : (extent + extra + Math.sign(d) * a) / Math.abs(d);
    return Math.max(0, Math.min(edge(x, u, halfLength), edge(y, v, halfWidth)));
  };
  const level = Math.hypot(u, v);
  const low = (t: number, top: number) =>
    t < span && z - t * w - (shaft(t) + margin) / level < top;
  const nose = exit(0),
    wood = exit(woodStart);
  if (
    low(nose, cushionTop) ||
    low(wood, railTop) ||
    low(exit(woodEnd), railTop)
  )
    return { kind: "rail" };
}
export function clearStroke(
  white: Vec,
  aim: Aim,
  balls: readonly Ball[],
  table: Table = pool,
) {
  return !obstruction(white, aim, balls, table);
}

// Smallest elevation, not below the requested one, that clears every obstacle.
// Azimuth and tip contact are never altered.
export function clearElevation(
  white: Vec,
  aim: Aim,
  balls: readonly Ball[],
  table: Table = pool,
): number | undefined {
  const start = aim.elevationRad ?? 0;
  const limit = aim.contactModel === "dynamic" ? steepLimit : maxElevation;
  const clear = (elevationRad: number) =>
    clearStroke(white, { ...aim, elevationRad }, balls, table);
  if (clear(start)) return start;
  const step = Math.PI / 360;
  for (let low = start; low < limit; low += step) {
    let high = Math.min(limit, low + step);
    if (!clear(high)) continue;
    for (let i = 0; i < 6; i++) {
      const middle = (low + high) / 2;
      if (clear(middle)) high = middle;
      else low = middle;
    }
    return high;
  }
}
