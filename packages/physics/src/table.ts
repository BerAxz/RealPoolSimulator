import { type Vec, add, scale, sub, norm, dot, radiusOf } from "./model.js";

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
  // Half the opening at each depth, from the mouth to the back.
  walls: readonly (readonly [depth: number, half: number])[];
  // Curved jaws close the opening behind the mouth.
  curved: boolean;
};
export type Table = {
  id: 0 | 1 | 2;
  halfLength: number;
  halfWidth: number;
  radius: number;
  diameter: number;
  // Height of the cushion nose over the centre of the ball, in radii.
  nose: number;
  // The same height over the cloth, and that of the wood behind it.
  cushion: number;
  railTop: number;
  // From the floor to the cloth.
  height: number;
  segments: readonly Segment[];
  pockets: readonly Pocket[];
};
// How far a pocket goes behind its shelf.
export const well = 0.115;
export const frameMargin = 0.18;

type Shape = { mouth: number; shelf: number; walls: [number, number][] };
function straight(corner: boolean, R: number): Shape {
  const shelf = corner ? 0.038 : 0.007,
    mouth = corner ? 0.115 : 0.128;
  const slope = Math.tan(((corner ? 7 : 14) * Math.PI) / 180);
  const half = mouth / 2 - slope * (shelf + R);
  return {
    mouth,
    shelf,
    walls: [
      [0, mouth / 2],
      [shelf + R, half],
      [shelf + well, half],
    ],
  };
}
// Snooker: each cushion turns into the pocket along an arc tangent to its nose.
// `turn` is how much it turns, `fall` where the slate ends, measured from the
// line of the noses, or from the corner where they would meet.
function rounded(
  bend: number,
  throat: number,
  turn: number,
  fall: number,
  R: number,
): Shape & { start: number } {
  const steps = 12;
  // Centre of the arc from the axis of the pocket and from that line.
  const across = throat / 2 + bend,
    along = (bend - across * Math.cos(turn)) / Math.sin(turn);
  const start = along - bend * Math.sin(turn);
  const shelf = fall - start;
  const walls = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const t = turn * (1 - i / steps);
    return [along - bend * Math.sin(t) - start, across - bend * Math.cos(t)];
  });
  const end = walls.at(-1)?.[0] ?? 0;
  if (end < shelf + R) walls.push([shelf + R, throat / 2]);
  walls.push([shelf + well, throat / 2]);
  return { start, shelf, mouth: 2 * (walls[0]?.[1] ?? 0), walls };
}

function build(
  id: Table["id"],
  halfLength: number,
  halfWidth: number,
  measures: Pick<Table, "nose" | "railTop" | "height">,
): Table {
  const radius = radiusOf({ table: id });
  const segments: Segment[] = [],
    pockets: Pocket[] = [];
  function edge(a: Vec, b: Vec, kind: Segment["kind"]) {
    const length = norm(sub(b, a));
    segments.push({
      a,
      b,
      axis: scale(sub(b, a), 1 / length),
      length,
      kind,
      id: segments.length,
    });
  }
  function pocket(
    center: Vec,
    out: Vec,
    { shelf, mouth, walls }: Shape,
    curved: boolean,
  ) {
    const side: Vec = [-out[1], out[0], 0];
    pockets.push({
      id: pockets.length,
      center,
      out,
      side,
      mouth,
      shelf,
      depth: 0.09,
      walls,
      curved,
    });
    const point = ([d, half]: readonly [number, number], sign: number) =>
      add(add(center, scale(out, d)), scale(side, sign * half));
    for (const sign of [-1, 1])
      for (const [i, wall] of walls.entries()) {
        const next = walls[i + 1];
        if (next)
          edge(
            point(wall, sign),
            point(next, sign),
            i < walls.length - 2 ? "jaw" : "liner",
          );
      }
    const back = walls.at(-1);
    if (back) edge(point(back, -1), point(back, 1), "liner");
  }
  if (id === 2) {
    // No pockets: four cushions that meet.
    for (const y of [-1, 1]) {
      edge(
        [-halfLength, y * halfWidth, 0],
        [halfLength, y * halfWidth, 0],
        "rail",
      );
      edge(
        [y * halfLength, -halfWidth, 0],
        [y * halfLength, halfWidth, 0],
        "rail",
      );
    }
  } else {
    const curved = id === 1;
    const corner = curved
      ? rounded(0.0889, 0.083, Math.PI / 4, 0.004, radius)
      : { ...straight(true, radius), start: 0 };
    const middle = curved
      ? rounded(0.0635, 0.087, Math.PI / 2, 0.03, radius)
      : { ...straight(false, radius), start: 0 };
    // What the opening of a pocket takes from each cushion.
    const cut = curved ? corner.mouth / Math.SQRT2 : 0.115 / Math.SQRT2,
      half = curved ? middle.mouth / 2 : 0.064;
    for (const y of [-1, 1]) {
      pocket([0, y * halfWidth, 0], [0, y, 0], middle, curved);
      for (const x of [-1, 1]) {
        edge(
          [x * half, y * halfWidth, 0],
          [x * (halfLength - cut), y * halfWidth, 0],
          "rail",
        );
        pocket(
          [x * (halfLength - cut / 2), y * (halfWidth - cut / 2), 0],
          [x * Math.SQRT1_2, y * Math.SQRT1_2, 0],
          corner,
          curved,
        );
      }
      edge(
        [y * halfLength, -halfWidth + cut, 0],
        [y * halfLength, halfWidth - cut, 0],
        "rail",
      );
    }
  }
  for (const s of segments) {
    Object.freeze(s.a);
    Object.freeze(s.b);
    Object.freeze(s.axis);
    Object.freeze(s);
  }
  for (const h of pockets) {
    Object.freeze(h.center);
    Object.freeze(h.out);
    Object.freeze(h.side);
    Object.freeze(h);
  }
  return Object.freeze({
    id,
    halfLength,
    halfWidth,
    radius,
    diameter: 2 * radius,
    cushion: (1 + measures.nose) * radius,
    ...measures,
    segments: Object.freeze(segments),
    pockets: Object.freeze(pockets),
  });
}
// Nine-foot pool, twelve-foot snooker and match carom.
export const pool = build(0, 1.27, 0.635, {
    nose: 0.27,
    railTop: 0.055,
    height: 0.762,
  }),
  snooker = build(1, 3.569 / 2, 1.778 / 2, {
    nose: 0.27,
    railTop: 0.052,
    height: 0.812,
  }),
  carom = build(2, 1.42, 0.71, {
    nose: 0.037 / 0.03075 - 1,
    railTop: 0.05,
    height: 0.74,
  });
export const tables = Object.freeze([pool, snooker, carom] as const);
export const tableOf = (p: { table: number }): Table => tables[p.table] ?? pool;
export const { halfLength, halfWidth, segments, pockets, railTop } = pool;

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
// Half the opening of a pocket at a depth.
function opening(h: Pocket, depth: number) {
  if (!h.curved) return h.mouth / 2;
  for (const [i, [d, half]] of h.walls.entries()) {
    const next = h.walls[i + 1];
    if (next && depth <= next[0])
      return half + ((next[1] - half) * Math.max(0, depth - d)) / (next[0] - d);
  }
  return h.walls.at(-1)?.[1] ?? 0;
}
export const inside = (t: Table, p: Vec) =>
  (Math.abs(p[0]) <= t.halfLength && Math.abs(p[1]) <= t.halfWidth) ||
  t.pockets.some((h) => {
    const depth = dot(sub(p, h.center), h.out);
    return (
      Math.abs(dot(sub(p, h.center), h.side)) < opening(h, depth) &&
      Math.abs(depth) <= h.shelf
    );
  });

// Horizontal footprint of the well, including the liner behind the shelf.
export function overWell(t: Table, p: Vec) {
  return t.pockets.some((h) => {
    const r = sub(p, h.center),
      depth = dot(r, h.out);
    return (
      depth >= h.shelf &&
      depth <= h.shelf + well &&
      Math.abs(dot(r, h.side)) < opening(h, depth)
    );
  });
}

export const beyondFrame = (t: Table, [x, y]: Vec) =>
  Math.abs(x) >= t.halfLength + frameMargin - 1e-10 ||
  Math.abs(y) >= t.halfWidth + frameMargin - 1e-10;
