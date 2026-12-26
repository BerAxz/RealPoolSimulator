// Hair, beard, brows and lashes made of locks that grow from the skin and
// follow its shape. Each lock is a narrow curved strip that ends in a point.
import type { Point } from "../sculpt.js";
import { grain, linear, mix, type Surface, scale, type Tint } from "./build.js";
import { bell, type Clay, noise, type Shell, smooth } from "./clay.js";
import type { Person } from "./people.js";
import { eye, joint, sided, sides, tail, type Weigh } from "./skeleton.js";

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a: V3, b: V3, k = 1): V3 => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
// Always the same hair for the same person.
export function dice(seed: number) {
  let s = seed * 2654435761;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const slope = (clay: Clay, p: V3): V3 => {
  const h = 0.002;
  return unit([
    clay.at(p[0] + h, p[1], p[2]) - clay.at(p[0] - h, p[1], p[2]),
    clay.at(p[0], p[1] + h, p[2]) - clay.at(p[0], p[1] - h, p[2]),
    clay.at(p[0], p[1], p[2] + h) - clay.at(p[0], p[1], p[2] - h),
  ]);
};
// Moves a point to a distance from the skin.
function lay(clay: Clay, p: V3, height: number): V3 {
  let q = p;
  for (let i = 0; i < 3; i++) {
    const n = slope(clay, q),
      d = clay.at(...q) - height;
    q = plus(q, n, -Math.max(-0.02, Math.min(0.02, d)));
  }
  return q;
}

export interface Locks {
  shell: Shell;
  // Colour factor, position along the lock and weight of what moves freely.
  tone: number[];
  along: number[];
  free: number[];
}
export const locks = (): Locks => ({
  shell: { position: [], normal: [], index: [] },
  tone: [],
  along: [],
  free: [],
});
// A strip through some points, facing away from the skin.
export function strand(
  out: Locks,
  points: V3[],
  up: (p: V3, i: number) => V3,
  width: number,
  tone: number,
  free = 0,
  taper = 0.55,
  // Rounds the strip so that the light runs across it.
  round = 0.55,
  root = 0.25,
) {
  const { position, normal, index } = out.shell,
    base = position.length / 3,
    n = points.length;
  for (const [i, p] of points.entries()) {
    const t = i / (n - 1),
      a = points[Math.max(0, i - 1)] ?? p,
      b = points[Math.min(n - 1, i + 1)] ?? p;
    const along = unit(sub(b, a)),
      face = up(p, i),
      side = unit(cross(along, face)),
      top = unit(cross(side, along));
    const w =
      width *
      (t < taper
        ? lerp(root, 1, Math.min(1, (2 * t) / taper))
        : Math.sqrt(Math.max(0, 1 - ((t - taper) / (1 - taper)) ** 2)));
    for (const k of [-1, 1]) {
      const q = plus(p, side, 0.5 * k * w);
      position.push(...q);
      normal.push(...unit(plus(top, side, k * round)));
      out.tone.push(tone);
      out.along.push(t);
      out.free.push(free * t);
    }
    if (i) {
      const c = base + i * 2,
        d = c - 2;
      index.push(d, d + 1, c + 1, d, c + 1, c);
    }
  }
}

// Line where the hair starts, as a height for each direction around the head.
export function hairline(p: Person, turn: number) {
  // turn is 0 at the forehead and pi at the nape.
  const a = Math.abs(turn);
  const points: [number, number][] =
    p.style === "tail"
      ? [
          [0, 1.7205],
          [0.45, 1.7165],
          [0.85, 1.697],
          [1.12, 1.668],
          [1.32, 1.643],
          [1.5, 1.66],
          [1.85, 1.64],
          [2.2, 1.6],
          [Math.PI, 1.575],
        ]
      : [
          [0, 1.7165],
          [0.35, 1.7175 + 0.004 * p.age],
          [0.62, 1.7155 + 0.006 * p.age],
          [0.86, 1.692],
          [1.0, 1.678],
          [1.12, 1.655],
          [1.25, 1.628],
          [1.42, 1.624],
          [1.55, 1.664],
          [1.85, 1.655],
          [2.05, 1.612],
          [2.45, 1.588],
          [Math.PI, 1.578],
        ];
  for (let i = 1; i < points.length; i++) {
    const [x1 = 0, y1 = 0] = points[i] ?? [],
      [x0 = 0, y0 = 0] = points[i - 1] ?? [];
    if (a <= x1) return lerp(y0, y1, smooth(x0, x1, a));
  }
  return 1.578;
}
const center: V3 = [-0.012, 0, 1.655];
// A point of the scalp for a direction, found from outside.
function scalp(clay: Clay, turn: number, height: number): V3 {
  const dir: V3 = [
    Math.cos(turn) * Math.cos(height),
    Math.sin(turn) * Math.cos(height),
    Math.sin(height),
  ];
  let r = 0.16;
  for (let i = 0; i < 24; i++) {
    const d = clay.at(...plus(center, dir, r));
    r -= d * 0.9;
    if (Math.abs(d) < 1e-5) break;
  }
  return plus(center, dir, r);
}

export const hairWeights =
  (
    free: (i: number) => number,
  ): ((i: number, z: number) => [number, number][]) =>
  (i, _z) => {
    const f = free(i);
    return [
      [joint("head"), 1 - f],
      [joint("hair"), f],
    ];
  };

const kinds = { short: 0, tail: 1, beard: 2, cap: 3 } as const;
export function hairSurfaces(p: Person, clay: Clay): Surface[] {
  const random = dice(11 + p.index),
    kind = kinds[p.style];
  const top = locks();
  const up = (q: V3) => slope(clay, q);
  const golden = Math.PI * (3 - Math.sqrt(5));
  // Direction in which the hair is combed at each place.
  const part = kind === 0 ? 0.03 : kind === 2 ? -0.024 : 0;
  const flow = (q: V3): V3 => {
    const [x, y, z] = q;
    if (kind === 1) {
      // Everything goes back to the knot.
      const goal = tail[0] as Point;
      return unit([goal[0] + 0.02 - x, goal[1] - y, goal[2] + 0.004 - z]);
    }
    const high = smooth(1.695, 1.735, z),
      front = smooth(-0.02, 0.06, x);
    const s = y - part >= 0 ? 1 : -1;
    const over: V3 = [
      lerp(-0.75, kind === 2 ? -0.95 : -0.55, front),
      s * (kind === 2 ? 0.35 : 0.8),
      kind === 2 ? 0.1 : -0.05,
    ];
    const down: V3 = [
      x > -0.02 ? -0.5 : -0.12,
      -y * 3 * smooth(-0.02, -0.09, x),
      -1,
    ];
    return unit([
      lerp(down[0], over[0], high),
      lerp(down[1], over[1], high),
      lerp(down[2], over[2], high),
    ]);
  };
  const total = kind === 3 ? 2600 : kind === 1 ? 4200 : 4600;
  for (let i = 0; i < total; i++) {
    const height = Math.asin(Math.max(-0.75, 1 - (1.72 * (i + 0.5)) / total)),
      turn = ((i * golden) % (2 * Math.PI)) - Math.PI + 0.02 * random();
    const root = scalp(clay, turn, height);
    const z = root[2],
      line = hairline(p, Math.atan2(root[1], root[0] - center[0]));
    const above = z - line + 0.006 * (random() - 0.5);
    if (above < 0 || (kind === 2 && above < 0.003 && root[0] > 0.05)) continue;
    // Not over the ears.
    if (
      root[0] < 0.012 &&
      root[0] > -0.042 &&
      z < 1.662 &&
      Math.abs(root[1]) > 0.066
    )
      continue;
    const high = smooth(1.69, 1.73, z),
      edge = smooth(0, 0.012, above),
      side = 1 - high;
    let length: number, lift: number;
    if (kind === 1) {
      const goal = tail[0] as Point;
      length =
        Math.hypot(root[0] - goal[0], root[1] - goal[1], root[2] - goal[2]) *
        0.98;
      lift = 0.0045 + 0.002 * random();
    } else if (kind === 3) {
      if (z > 1.69) continue;
      length = 0.018 + 0.008 * random();
      lift = 0.0028;
    } else {
      length =
        lerp(0.016, kind === 2 ? 0.062 : 0.056, high) *
        (0.75 + 0.45 * random()) *
        lerp(0.7, 1, edge);
      lift =
        lerp(0.0032, kind === 2 ? 0.0165 : 0.0125, high) *
        (0.7 + 0.45 * random());
      // Shorter towards the nape and the sideburns.
      if (side > 0.5) length *= lerp(0.55, 1, smooth(1.6, 1.67, z));
    }
    const steps = Math.max(
      3,
      Math.min(kind === 1 ? 11 : 8, Math.round(length / 0.0085) + 1),
    );
    const points: V3[] = [];
    let q = root;
    const curl =
        noise(root[0] * 38, root[1] * 38, root[2] * 38) *
        (kind === 1 ? 0.06 : 0.42),
      wild = (random() - 0.5) * (kind === 1 ? 0.05 : 0.3);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const body =
        kind === 1
          ? lift * Math.sin(Math.PI * Math.min(0.75, 0.15 + t)) + 0.003
          : lift *
              (kind === 0 || kind === 2
                ? Math.sin(Math.PI * (0.12 + 0.78 * t))
                : t ** 0.5) +
            0.0008;
      const h = body * lerp(0.35, 1, edge);
      points.push(lay(clay, q, h));
      const n = up(q),
        way = flow(q),
        flat = unit(plus(way, n, -dot(way, n))),
        across = cross(n, flat);
      q = plus(q, unit(plus(flat, across, curl + wild)), length / steps);
      q = lay(clay, q, 0.0005);
    }
    const tone =
      0.72 +
      0.5 * random() +
      0.3 * noise(root[0] * 60, root[1] * 60, root[2] * 60);
    strand(
      top,
      points,
      up,
      lerp(0.0034, kind === 1 ? 0.0036 : 0.0046, high) *
        (0.8 + 0.4 * random()) *
        lerp(0.45, 1, edge),
      tone,
      kind === 1 || kind === 3 ? 0 : 0.8 * high * edge,
    );
  }
  const surfaces: Surface[] = [dressLocks(p, top, "hair", clay)];
  if (kind === 1) surfaces.push(ponytail(p, random));
  if (kind === 2) surfaces.push(beard(p, clay, random));
  surfaces.push(...fringe(p, clay, random));
  return surfaces;
}
function hairLook(p: Person, out: Locks, dark = 1) {
  const hair = linear(p.hair),
    shine = linear(p.shine);
  let i = 0;
  return () => {
    const tone = out.tone[i] ?? 1,
      t = out.along[i] ?? 0;
    i++;
    const color: Tint = scale(
      mix(hair, shine, 0.3 * Math.max(0, tone - 0.85) + 0.12 * t),
      dark * tone * lerp(0.55, 1.1, smooth(0, 0.4, t)),
    );
    return { color, rough: 0.46, grain: grain.hair };
  };
}
function dressLocks(
  p: Person,
  out: Locks,
  moving: string,
  clay: Clay,
): Surface {
  let i = 0;
  const weigh: Weigh = () => {
    const f = out.free[i++] ?? 0;
    return [
      [joint("head"), 1 - f],
      [joint(moving), f],
    ];
  };
  return {
    shell: out.shell,
    weigh,
    look: hairLook(p, out),
    shade: [clay],
    spread: 0.8,
  };
}
// A chain of tufts that later swings behind the head.
function ponytail(p: Person, random: () => number): Surface {
  const out = locks();
  const at = (t: number): V3 => {
    const k = Math.max(0, Math.min(0.9999, t)) * (tail.length - 1),
      i = Math.floor(k),
      f = k - i;
    const g = (n: number) =>
      tail[Math.max(0, Math.min(tail.length - 1, n))] as Point;
    // Catmull-Rom through the joints.
    return [0, 1, 2].map((c) => {
      const a = g(i - 1)[c] ?? 0,
        b = g(i)[c] ?? 0,
        d = g(i + 1)[c] ?? 0,
        e = g(i + 2)[c] ?? 0;
      return (
        0.5 *
        (2 * b +
          (d - a) * f +
          (2 * a - 5 * b + 4 * d - e) * f * f +
          (3 * b - a - 3 * d + e) * f ** 3)
      );
    }) as V3;
  };
  const n = 620;
  for (let i = 0; i < n; i++) {
    const a = random() * 2 * Math.PI,
      r = Math.sqrt(random()),
      end = 0.72 + 0.28 * random(),
      points: V3[] = [];
    const steps = 13;
    for (let k = 0; k <= steps; k++) {
      const t = (k / steps) * end,
        c = at(t),
        along = unit(sub(at(t + 0.02), at(t - 0.02))),
        side = unit(cross(along, [0, 1, 0.01])),
        other = cross(along, side);
      const wide =
        lerp(0.0095, 0.024, smooth(0, 0.4, t)) *
        lerp(1, 0.35, smooth(0.55, 1, t));
      const twist = a + 0.5 * t;
      points.push(
        plus(
          plus(c, side, Math.cos(twist) * r * wide * 0.85),
          other,
          Math.sin(twist) * r * wide,
        ),
      );
    }
    strand(
      out,
      points,
      (q, k) => {
        const c = at((k / steps) * end);
        return unit(plus(sub(q, c), [-0.001, 0, 0.0005]));
      },
      0.0042 * (0.8 + 0.5 * random()),
      0.6 + 0.35 * r + 0.35 * random(),
      1,
      0.7,
    );
  }
  const weigh: Weigh = (x, y, z) => {
    void x;
    void y;
    // By height along the chain.
    const out: [number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const a = tail[k] as Point,
        b = tail[k + 1] as Point,
        m = (a[2] + b[2]) / 2;
      const w = bell((z - m) / (0.62 * Math.max(0.03, a[2] - b[2])));
      out.push([joint(`tail${k}`), w]);
    }
    if (z > (tail[0] as Point)[2] - 0.012) out.push([joint("head"), 0.6]);
    return out;
  };
  return { shell: out.shell, weigh, look: hairLook(p, out) };
}
function beard(p: Person, clay: Clay, random: () => number): Surface {
  const out = locks();
  for (let i = 0; i < 7600; i++) {
    const turn = (random() - 0.5) * 3.3,
      height = -0.05 - 1.05 * random();
    const from: V3 = [0.012, 0, 1.612];
    const dir: V3 = [
      Math.cos(turn) * Math.cos(height),
      Math.sin(turn) * Math.cos(height),
      Math.sin(height),
    ];
    let r = 0.15;
    for (let k = 0; k < 20; k++) r -= clay.at(...plus(from, dir, r)) * 0.9;
    const root = plus(from, dir, r),
      [x, y, z] = root,
      a = Math.abs(y);
    // Cheeks, moustache and chin, but neither lips nor neck.
    const cheek = 1.585 + 0.55 * Math.max(0, 0.05 - x) + 0.0 * a;
    const moustache = x > 0.085 && z > 1.5815 && z < 1.5925 && a < 0.028;
    const below = z < cheek && z > 1.512 + 0.42 * Math.max(0, 0.05 - x);
    if (!moustache && !below) continue;
    if (x < -0.005) continue;
    const lipless = (a / 0.0285) ** 2 + ((z - 1.5735) / 0.0115) ** 2 < 1;
    if (lipless && x > 0.07) continue;
    if (!moustache && x > 0.085 && z > 1.5665 && a < 0.021 && z < 1.592)
      continue;
    const s = y >= 0 ? 1 : -1;
    const length = moustache
      ? 0.0115
      : lerp(0.0085, 0.017, smooth(1.575, 1.535, z)) * (0.8 + 0.4 * random());
    const steps = 3,
      points: V3[] = [];
    let q = root;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      points.push(
        lay(
          clay,
          q,
          0.0004 +
            (moustache ? 0.0022 : 0.0052) *
              Math.sin(Math.PI * (0.08 + 0.7 * t)),
        ),
      );
      const n = slope(clay, q);
      const way: V3 = moustache
        ? [-0.2, s * 0.9, -0.62]
        : [0.12, -0.25 * s * smooth(0.02, 0.05, a), -1];
      const flat = unit(plus(way, n, -dot(way, n)));
      q = plus(
        q,
        unit(plus(flat, cross(n, flat), (random() - 0.5) * 0.7)),
        length / steps,
      );
      q = lay(clay, q, 0.0003);
    }
    strand(
      out,
      points,
      (v) => slope(clay, v),
      0.0026,
      0.65 + 0.7 * random(),
      0,
      0.45,
      0.4,
      0.3,
    );
  }
  return {
    shell: out.shell,
    // The beard moves with the skin under it.
    weigh: (x, y, z) => {
      const lower = smooth(1.5745, 1.5725, z) * smooth(-0.02, 0.03, x),
        jaw = lerp(
          smooth(1.6, 1.555, z),
          lower,
          1 - smooth(0.02, 0.04, Math.abs(y)),
        );
      return [
        [joint("jaw"), jaw],
        [joint("head"), 1 - jaw],
      ];
    },
    look: hairLook(p, out),
    shade: [clay],
    spread: 0.6,
  };
}
// Brows and lashes.
function fringe(p: Person, clay: Clay, random: () => number): Surface[] {
  const brows = locks(),
    lashes = locks();
  const thick = 0.65 + 0.5 * p.brow;
  for (const s of sides) {
    const n = Math.round(240 * thick);
    for (let i = 0; i < n; i++) {
      const t = random(),
        y = lerp(0.0125, 0.0515, t),
        arch =
          1.6585 +
          lerp(0.0036, 0.0056, p.soft) *
            Math.sin(Math.PI * Math.min(1, t * 1.12)) -
          0.0042 * smooth(0.62, 1, t) -
          lerp(0.0028, 0.0008, p.soft) * smooth(0.4, 0, t),
        tall = 0.0037 * thick * lerp(1, 0.22, smooth(0.45, 1, t)),
        z = arch + (random() - 0.5) * 2 * tall;
      let q: V3 = lay(
        clay,
        [0.095 - 0.35 * Math.max(0, y - 0.02), y * s, z],
        0.0002,
      );
      const points: V3[] = [],
        length = lerp(0.0078, 0.0062, t),
        rise =
          lerp(0.95, -0.22, smooth(0, 0.45, t)) - 14 * (z - arch) * 5 * 0.4;
      for (let k = 0; k <= 3; k++) {
        points.push(
          lay(clay, q, 0.0003 + 0.0011 * Math.sin((Math.PI * (k + 0.3)) / 4)),
        );
        const nrm = slope(clay, q),
          way: V3 = [-0.1, s, rise * (1 - 0.25 * k)],
          flat = unit(plus(way, nrm, -dot(way, nrm)));
        q = lay(clay, plus(q, flat, length / 3), 0.0002);
      }
      strand(
        brows,
        points,
        (v) => slope(clay, v),
        0.0009,
        0.75 + 0.5 * random(),
        0,
        0.4,
        0.4,
        0.3,
      );
    }
    const long = 0.0062 + 0.0032 * p.soft;
    for (const [upper, count] of [
      [true, 46],
      [false, 30],
    ] as const)
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count,
          y = lerp(0.0195, 0.0462, t),
          k = Math.sin(Math.PI * t ** (upper ? 0.86 : 1.12)),
          base = eye.z - 0.0017 + 0.0026 * t;
        const z = upper
          ? base + (0.0039 + 0.0009 * p.soft) * k ** 0.75
          : base - 0.0042 * k ** 0.8;
        const dy = y - eye.y,
          dz = z - eye.z,
          r = eye.r + 0.002;
        const x = eye.x + Math.sqrt(Math.max(0, r * r - dy * dy - dz * dz));
        const l = long * (upper ? 1 : 0.55) * (0.55 + 0.6 * t);
        const points: V3[] = [];
        for (let j = 0; j <= 4; j++) {
          const u = j / 4;
          points.push([
            x + l * u * 0.85 - 0.0015 * u * u,
            (y + l * u * (t - 0.35) * 0.95) * s,
            z +
              (upper
                ? l * (0.12 * u + 0.62 * u * u)
                : -l * (0.35 * u + 0.1 * u * u)),
          ]);
        }
        strand(
          lashes,
          points,
          () => [0.25, 0, upper ? 1 : -1],
          0.00062,
          0.5,
          upper ? 1 : 0.999,
          0.3,
          0,
          0.8,
        );
      }
  }
  let i = 0;
  const lash: Weigh = (_x, y) => {
    const upper = (lashes.free[i - (i % 10) + 9] ?? 0) >= 1;
    i++;
    return [[sided(upper ? "lidUp" : "lidDown", y), 1]];
  };
  const dark = { ...p, hair: 0x120c0a, shine: 0x120c0a };
  return [
    {
      shell: brows.shell,
      weigh: (x, y, z) => {
        void x;
        void z;
        const a = Math.abs(y);
        const inner = bell((a - 0.014) / 0.016),
          outer = bell((a - 0.044) / 0.016);
        return [
          [sided("browIn", y), 0.95 * inner],
          [sided("browOut", y), 0.95 * outer],
          [joint("head"), Math.max(0.03, 1 - 0.95 * (inner + outer))],
        ];
      },
      look: hairLook(p, brows, 0.9),
    },
    { shell: lashes.shell, weigh: lash, look: hairLook(dark, lashes) },
  ];
}
