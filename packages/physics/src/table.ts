import { type Vec, add, scale, sub, norm, dot, radius as R } from "./model.js";
export const halfLength = 1.27,
  halfWidth = 0.635;
export type Segment = {
  a: Vec;
  b: Vec;
  axis: Vec;
  length: number;
  kind: "rail" | "jaw" | "liner";
  id: number;
};
export type Pocket = {
  id: number;
  center: Vec;
  out: Vec;
  side: Vec;
  shelf: number;
  mouth: number;
  depth: number;
};
const walls: Segment[] = [],
  holes: Pocket[] = [];
function edge(a: Vec, b: Vec, kind: Segment["kind"]) {
  const length = norm(sub(b, a));
  walls.push({
    a,
    b,
    axis: scale(sub(b, a), 1 / length),
    length,
    kind,
    id: walls.length,
  });
}
function pocket(center: Vec, out: Vec, corner: boolean) {
  const side: Vec = [-out[1], out[0], 0];
  const shelf = corner ? 0.038 : 0.007,
    mouth = corner ? 0.115 : 0.128;
  holes.push({
    id: holes.length,
    center,
    out,
    side,
    mouth,
    shelf,
    depth: 0.09,
  });
  const slope = Math.tan(((corner ? 7 : 14) * Math.PI) / 180);
  const point = (d: number, sign: number) =>
    add(
      add(center, scale(out, d)),
      scale(side, sign * (mouth / 2 - slope * Math.min(d, shelf + R))),
    );
  for (const sign of [-1, 1]) {
    edge(point(0, sign), point(shelf + R, sign), "jaw");
    edge(point(shelf + R, sign), point(shelf + 0.115, sign), "liner");
  }
  edge(point(shelf + 0.115, -1), point(shelf + 0.115, 1), "liner");
}
const cut = 0.115 / Math.SQRT2;
for (const y of [-1, 1]) {
  pocket([0, y * halfWidth, 0], [0, y, 0], false);
  for (const x of [-1, 1]) {
    edge(
      [x * 0.064, y * halfWidth, 0],
      [x * (halfLength - cut), y * halfWidth, 0],
      "rail",
    );
    pocket(
      [x * (halfLength - cut / 2), y * (halfWidth - cut / 2), 0],
      [x * Math.SQRT1_2, y * Math.SQRT1_2, 0],
      true,
    );
  }
  edge(
    [y * halfLength, -halfWidth + cut, 0],
    [y * halfLength, halfWidth - cut, 0],
    "rail",
  );
}
export function projection(s: Segment, x: number, y: number) {
  return Math.max(
    0,
    Math.min(s.length, (x - s.a[0]) * s.axis[0] + (y - s.a[1]) * s.axis[1]),
  );
}
export function gap(s: Segment, p: Vec): Vec {
  const t = projection(s, p[0], p[1]);
  return [p[0] - s.a[0] - s.axis[0] * t, p[1] - s.a[1] - s.axis[1] * t, 0];
}
export const inside = (p: Vec) =>
  (Math.abs(p[0]) <= halfLength && Math.abs(p[1]) <= halfWidth) ||
  holes.some(
    (h) =>
      Math.abs(dot(sub(p, h.center), h.side)) < h.mouth / 2 &&
      Math.abs(dot(sub(p, h.center), h.out)) <= h.shelf,
  );
export const segments = Object.freeze(walls),
  pockets = Object.freeze(holes);
for (const s of walls) {
  Object.freeze(s.a);
  Object.freeze(s.b);
  Object.freeze(s.axis);
  Object.freeze(s);
}
for (const h of holes) {
  Object.freeze(h.center);
  Object.freeze(h.out);
  Object.freeze(h.side);
  Object.freeze(h);
}

// Horizontal footprint of the well, including the liner behind the shelf.
export function overWell(p: Vec) {
  return holes.some((h) => {
    const r = sub(p, h.center),
      depth = dot(r, h.out);
    return (
      depth >= h.shelf &&
      depth <= h.shelf + 0.115 &&
      Math.abs(dot(r, h.side)) < h.mouth / 2
    );
  });
}

export const railTop = 0.055;
export const frameMargin = 0.18;
export const beyondFrame = ([x, y]: Vec) =>
  Math.abs(x) >= halfLength + frameMargin - 1e-10 ||
  Math.abs(y) >= halfWidth + frameMargin - 1e-10;
