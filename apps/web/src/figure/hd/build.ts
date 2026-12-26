// Puts the pieces of a high resolution figure in one mesh, with the light that
// each crease lets in, its colour and its finish already baked.
import type { Mesh } from "../model.js";
import { type Box, type Clay, mesh, openness, type Shell } from "./clay.js";
import { pack, type Weigh } from "./skeleton.js";

export type Tint = readonly [number, number, number];
// How the light leaves a surface. The grain picks the pattern of the shader.
export const grain = {
  plain: 0,
  skin: 1,
  shirt: 2,
  wool: 3,
  silk: 4,
  hair: 5,
  leather: 6,
  // Wool with a woven pattern.
  pin: 7,
  check: 8,
} as const;
export interface Look {
  color: Tint;
  rough: number;
  grain: number;
}
export interface Surface {
  shell: Shell;
  weigh: Weigh;
  look: (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
  ) => Look;
  // What takes light from it, besides itself.
  shade?: readonly Clay[];
  spread?: number;
}
export type FineMesh = Mesh & {
  finish: Float32Array<ArrayBuffer>;
  // The indices after these belong to a light copy that only casts shadows.
  shown: number;
};

export const linear = (color: number): Tint =>
  [16, 8, 0].map((shift) => {
    const c = ((color >> shift) & 255) / 255;
    return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as unknown as Tint;
export const mix = (a: Tint, b: Tint, t: number): Tint => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const scale = (a: Tint, k: number): Tint => [
  a[0] * k,
  a[1] * k,
  a[2] * k,
];

// A shell with some of its triangles left out.
export function keep(
  shell: Shell,
  wanted: (x: number, y: number, z: number) => boolean,
): Shell {
  const { position, normal, index } = shell;
  const n = position.length / 3;
  const good = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    good[i] = wanted(
      position[3 * i] as number,
      position[3 * i + 1] as number,
      position[3 * i + 2] as number,
    )
      ? 1
      : 0;
  const map = new Int32Array(n).fill(-1);
  const out: Shell = { position: [], normal: [], index: [] };
  for (let t = 0; t < index.length; t += 3) {
    const three = [index[t], index[t + 1], index[t + 2]] as number[];
    if (!three.some((v) => good[v])) continue;
    for (const v of three) {
      if ((map[v] as number) < 0) {
        map[v] = out.position.length / 3;
        for (let k = 0; k < 3; k++) {
          out.position.push(position[3 * v + k] as number);
          out.normal.push(normal[3 * v + k] as number);
        }
      }
      out.index.push(map[v] as number);
    }
  }
  return out;
}
const within = ({ lo, hi }: Box, x: number, y: number, z: number, m: number) =>
  x > lo[0] + m &&
  x < hi[0] - m &&
  y > lo[1] + m &&
  y < hi[1] - m &&
  z > lo[2] + m &&
  z < hi[2] - m;
// The same clay with smaller cells inside some boxes. The shells overlap by
// one cell and both lie on the exact surface, so there is no seam.
export function detailed(
  clay: Clay,
  cell: number,
  regions: readonly { box: Box; cell: number }[],
  region?: Box,
): Shell {
  const out: Shell = { position: [], normal: [], index: [] };
  const all = [{ box: region, cell }, ...regions];
  for (const [i, { box, cell: c }] of all.entries()) {
    const finer = all.slice(i + 1);
    const piece = keep(
      mesh(clay, c, box),
      (x, y, z) => !finer.some((f) => f.box && within(f.box, x, y, z, c * 1.6)),
    );
    append(out, piece);
  }
  return out;
}
export function append(to: Shell, from: Shell) {
  const base = to.position.length / 3;
  for (const v of from.position) to.position.push(v);
  for (const v of from.normal) to.normal.push(v);
  for (const v of from.index) to.index.push(base + v);
}

export function build(surfaces: readonly Surface[]): FineMesh {
  let n = 0,
    m = 0;
  for (const { shell } of surfaces) {
    n += shell.position.length / 3;
    m += shell.index.length;
  }
  const out: FineMesh = {
    position: new Float32Array(n * 3),
    normal: new Float32Array(n * 3),
    color: new Float32Array(n * 3),
    skinWeight: new Float32Array(n * 4),
    skinIndex: new Uint16Array(n * 4),
    index: new Uint32Array(m),
    finish: new Float32Array(n * 3),
    shown: m,
  };
  let base = 0,
    from = 0;
  for (const { shell, weigh, look, shade = [], spread } of surfaces) {
    const { position: p, normal: q, index } = shell;
    out.position.set(p, base * 3);
    out.normal.set(q, base * 3);
    const { skinIndex, skinWeight } = pack(weigh, p);
    out.skinIndex.set(skinIndex, base * 4);
    out.skinWeight.set(skinWeight, base * 4);
    for (let i = 0; i < p.length; i += 3) {
      const at = [p[i], p[i + 1], p[i + 2], q[i], q[i + 1], q[i + 2]] as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const { color, rough, grain: kind } = look(...at);
      const open = shade.length ? openness(shade, ...at, spread) : 1;
      const k = base * 3 + i;
      out.color.set(color, k);
      out.finish[k] = rough;
      out.finish[k + 1] = kind;
      out.finish[k + 2] = open;
    }
    for (let i = 0; i < index.length; i++)
      out.index[from + i] = base + (index[i] as number);
    base += p.length / 3;
    from += index.length;
  }
  return out;
}

const join = <A extends Float32Array | Uint16Array | Uint32Array>(
  a: A,
  b: readonly number[],
) => {
  const Kind = a.constructor as new (n: number) => A;
  const out = new Kind(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
};
// Adds the light copy: one vertex for each cell of a coarse grid, a little
// under the surface so that the figure does not shade itself.
export function withShadow(
  data: FineMesh,
  cell: number,
  inset: number,
): FineMesh {
  const { position, normal, index, skinIndex, skinWeight } = data,
    n = position.length / 3;
  const cells = new Map<string, number>(),
    owner = new Uint32Array(n),
    first: number[] = [],
    sums: number[] = [];
  const at = (i: number) => Math.floor((position[i] as number) / cell);
  for (let i = 0; i < n; i++) {
    const key = `${at(3 * i)}/${at(3 * i + 1)}/${at(3 * i + 2)}`;
    let id = cells.get(key);
    if (id === undefined) {
      id = first.length;
      cells.set(key, id);
      first.push(i);
      sums.push(0, 0, 0, 0);
    }
    owner[i] = id;
    for (let k = 0; k < 3; k++)
      sums[4 * id + k] =
        (sums[4 * id + k] as number) +
        (position[3 * i + k] as number) -
        inset * (normal[3 * i + k] as number);
    sums[4 * id + 3] = (sums[4 * id + 3] as number) + 1;
  }
  const seen = new Set<string>(),
    faces: number[] = [];
  for (let t = 0; t < data.shown; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map(
      (v) => owner[v as number],
    ) as [number, number, number];
    if (a === b || b === c || c === a) continue;
    const key = [a, b, c].sort((x, y) => x - y).join();
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push(n + a, n + b, n + c);
  }
  const copy = (list: ArrayLike<number>, size: number) =>
    first.flatMap((i) =>
      Array.from({ length: size }, (_, k) => list[size * i + k] as number),
    );
  return {
    position: join(
      position,
      first.flatMap((_, id) =>
        [0, 1, 2].map(
          (k) => (sums[4 * id + k] as number) / (sums[4 * id + 3] as number),
        ),
      ),
    ),
    normal: join(normal, copy(normal, 3)),
    color: join(data.color, copy(data.color, 3)),
    finish: join(data.finish, copy(data.finish, 3)),
    skinIndex: join(skinIndex, copy(skinIndex, 4)),
    skinWeight: join(skinWeight, copy(skinWeight, 4)),
    index: join(index, faces),
    shown: data.shown,
  };
}
