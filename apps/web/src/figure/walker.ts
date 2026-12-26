import type { Planar } from "@rps/shared";
import { bed } from "../bed.js";

const turnTo = (from: number, to: number, step: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-step, Math.min(step, d));
};
// Clear of the table and of the seats along the walls.
type Spot = readonly [number, number];
function aisle() {
  const a = bed.borderX + 0.32,
    b = bed.borderY + 0.32;
  const corners: Spot[] = [
    [a, b],
    [-a, b],
    [-a, -b],
    [a, -b],
  ];
  return {
    corners,
    perimeter: 4 * (a + b),
    edges: [0, 2 * a, 2 * a + 2 * b, 4 * a + 2 * b],
  };
}
type Aisle = ReturnType<typeof aisle>;
// Position of the closest point of the aisle, measured from the first corner.
function project({ corners }: Aisle, x: number, y: number) {
  let best = { d: Infinity, s: 0 },
    s = 0;
  for (const [i, p] of corners.entries()) {
    const q = corners[(i + 1) % 4] ?? p,
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const t = Math.max(
      0,
      Math.min(
        l,
        ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / l,
      ),
    );
    const d = Math.hypot(
      p[0] + ((q[0] - p[0]) * t) / l - x,
      p[1] + ((q[1] - p[1]) * t) / l - y,
    );
    if (d < best.d) best = { d, s: s + t };
    s += l;
  }
  return best.s;
}
function at({ corners, edges, perimeter }: Aisle, s: number): Spot {
  const n = ((s % perimeter) + perimeter) % perimeter;
  let i = 3;
  while (i && n < (edges[i] ?? 0)) i--;
  const p = corners[i] ?? ([0, 0] as const),
    q = corners[(i + 1) % 4] ?? p,
    t = n - (edges[i] ?? 0),
    l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return [p[0] + ((q[0] - p[0]) * t) / l, p[1] + ((q[1] - p[1]) * t) / l];
}
// Shortest way round the table, never across it.
export function route(from: Planar, to: Planar): Spot[] {
  if (Math.hypot(from.x - to.x, from.y - to.y) < 0.5) return [[to.x, to.y]];
  const way = aisle(),
    { perimeter, edges } = way;
  const start = project(way, from.x, from.y);
  let span = project(way, to.x, to.y) - start;
  if (Math.abs(span) > perimeter / 2) span -= Math.sign(span) * perimeter;
  const passed = [-1, 0, 1]
    .flatMap((k) => edges.map((e) => e + k * perimeter - start))
    .filter((s) => s * span > 0 && Math.abs(s) < Math.abs(span))
    .sort((p, q) => Math.abs(p) - Math.abs(q));
  return [
    at(way, start),
    ...passed.map((s) => at(way, start + s)),
    at(way, start + span),
    [to.x, to.y],
  ];
}
// Carries the bot's figure from one shot to the next.
export class Walker {
  body: Planar | undefined;
  private path: Spot[] = [];
  private end: Planar | undefined;
  go(to: Planar) {
    this.arrived = !this.body;
    this.body ??= { ...to };
    this.path = route(this.body, to);
    this.end = to;
  }
  // Standing at its destination and facing the shot.
  arrived = true;
  step(seconds: number) {
    this.arrived = this.advance(seconds);
  }
  private advance(seconds: number) {
    const { body } = this;
    if (!body) return true;
    let left = seconds * 1.9;
    while (this.path[0]) {
      const [x, y] = this.path[0],
        d = Math.hypot(x - body.x, y - body.y);
      if (d > 0.01)
        body.yaw = turnTo(
          body.yaw,
          Math.atan2(y - body.y, x - body.x),
          seconds * 7,
        );
      if (d > left) {
        body.x += ((x - body.x) * left) / d;
        body.y += ((y - body.y) * left) / d;
        return false;
      }
      body.x = x;
      body.y = y;
      left -= d;
      this.path.shift();
    }
    const yaw = this.end?.yaw ?? Math.atan2(-body.y, -body.x);
    body.yaw = turnTo(body.yaw, yaw, seconds * 7);
    return Math.abs(Math.sin((body.yaw - yaw) / 2)) < 0.02;
  }
  // Between turns it just watches the table.
  rest() {
    this.path = [];
    this.end = undefined;
  }
}
