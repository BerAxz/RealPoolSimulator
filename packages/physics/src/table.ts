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
  // The hole is round. Its edge touches the end of the shelf on the axis, and
  // the liner follows the same circle behind the jaws.
  round: number;
  // Half the opening at each depth, from the mouth to the back.
  walls: readonly (readonly [depth: number, half: number])[];
  // Curved jaws close the opening behind the mouth.
  curved: boolean;
  // How many of the walls are jaws. The rest is the liner.
  jaws: number;
  // Its own walls, and how far from the centre of the hole they reach.
  segments: readonly Segment[];
  reach: number;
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
  // Only the cushions between pockets.
  rails: readonly Segment[];
  pockets: readonly Pocket[];
};
// Radius of the hole of every pocket, and how many sides the liner has.
const hole = 0.0575,
  sides = 14;
export const frameMargin = 0.18;

type Shape = { mouth: number; shelf: number; walls: [number, number][] };
// Cuts the walls where they reach the circle of the hole and goes on around it.
function round(walls: [number, number][], shelf: number) {
  const jaws: [number, number][] = [],
    centre = shelf + hole;
  for (const [depth, half] of walls) {
    const last = jaws.at(-1);
    if (depth > centre || Math.hypot(depth - centre, half) < hole) {
      if (!last) throw Error("pocket");
      // Halving finds the crossing on the last stretch.
      let a = 0,
        b = 1;
      const at = (t: number): [number, number] => [
        last[0] + (Math.min(depth, centre) - last[0]) * t,
        last[1] + (half - last[1]) * t,
      ];
      for (let i = 0; i < 60; i++) {
        const t = (a + b) / 2,
          [d, h] = at(t);
        if (Math.hypot(d - centre, h) < hole) b = t;
        else a = t;
      }
      jaws.push(at(b));
      break;
    }
    jaws.push([depth, half]);
  }
  const [d, h] = jaws.at(-1) ?? [0, 0],
    from = Math.atan2(d - centre, h),
    path = [...jaws];
  for (let i = 1; i <= sides; i++) {
    const a = from + ((Math.PI / 2 - from) * i) / sides;
    path.push([
      centre + hole * Math.sin(a),
      i === sides ? 0 : hole * Math.cos(a),
    ]);
  }
  return { walls: path, jaws: jaws.length - 1 };
}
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
      [shelf + 2 * hole, half],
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
  walls.push([shelf + 2 * hole, throat / 2]);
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
    { shelf, mouth, walls: straight }: Shape,
    curved: boolean,
  ) {
    const { walls, jaws } = round(straight, shelf);
    const side: Vec = [-out[1], out[0], 0],
      first = segments.length;
    const made = {
      id: pockets.length,
      center,
      out,
      side,
      mouth,
      shelf,
      depth: 0.09,
      round: hole,
      walls,
      curved,
      jaws,
      segments: [] as Segment[],
      reach: 0,
    };
    pockets.push(made);
    const point = ([d, half]: readonly [number, number], sign: number) =>
      add(add(center, scale(out, d)), scale(side, sign * half));
    for (const sign of [-1, 1])
      for (const [i, wall] of walls.entries()) {
        const next = walls[i + 1];
        if (next)
          edge(
            point(wall, sign),
            point(next, sign),
            i < jaws ? "jaw" : "liner",
          );
      }
    made.segments = segments.slice(first);
    const hollow = add(center, scale(out, shelf + hole));
    made.reach = Math.max(
      ...made.segments.flatMap((s) =>
        [s.a, s.b].map((p) => norm(sub(p, hollow))),
      ),
    );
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
      ? rounded(0.0889, 0.083, Math.PI / 4, 0.004)
      : { ...straight(true, radius), start: 0 };
    const middle = curved
      ? rounded(0.0635, 0.087, Math.PI / 2, 0.03)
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
    rails: Object.freeze(segments.filter((s) => s.kind === "rail")),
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
// How far a point is inside the edge of the hole, less than zero over the
// slate, and the way from the edge to the centre of the hole.
export function rim(h: Pocket, p: Vec): { d: number; n: Vec } {
  const c = h.shelf + h.round,
    x = h.center[0] + c * h.out[0] - p[0],
    y = h.center[1] + c * h.out[1] - p[1],
    far = Math.hypot(x, y);
  return {
    d: h.round - far,
    n: far > 1e-9 ? [x / far, y / far, 0] : h.out,
  };
}
// The walls that a ball may touch while it moves this far.
export function* around(t: Table, x: number, y: number, travel: number) {
  // The jaws first: their tips belong to them and not to the cushion.
  for (const h of t.pockets) {
    const c = h.shelf + h.round,
      dx = h.center[0] + c * h.out[0] - x,
      dy = h.center[1] + c * h.out[1] - y,
      far = h.reach + t.radius + travel + 0.001;
    if (dx * dx + dy * dy < far * far) yield* h.segments;
  }
  yield* t.rails;
}
// Half the opening of a pocket at a depth.
function opening(h: Pocket, depth: number) {
  if (!h.curved && depth < h.shelf + h.round) return h.mouth / 2;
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
      depth >= -h.shelf &&
      depth <= h.shelf + h.round &&
      rim(h, p).d <= 0
    );
  });

// Horizontal footprint of the well.
export const overWell = (t: Table, p: Vec) =>
  t.pockets.some((h) => rim(h, p).d >= 0);

export const beyondFrame = (t: Table, [x, y]: Vec) =>
  Math.abs(x) >= t.halfLength + frameMargin - 1e-10 ||
  Math.abs(y) >= t.halfWidth + frameMargin - 1e-10;
