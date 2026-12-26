// Finer sculptor of the high resolution figures. Every piece of clay has its
// own softness, a region can be meshed with a smaller cell than the rest, and
// the light that reaches each crease is baked with the shape. It runs in a
// worker, has no Three.js and the engine never sees it.
import type { Cone, Point } from "../sculpt.js";

export interface Stroke {
  shape: Cone;
  // Width of the blend with what was there before, in metres.
  soft: number;
  cut?: boolean;
}
export const add = (shape: Cone, soft = 0.004): Stroke => ({ shape, soft });
export const cut = (shape: Cone, soft = 0.004): Stroke => ({
  shape,
  soft,
  cut: true,
});
export type Relief = (x: number, y: number, z: number) => number;
export interface Box {
  lo: Point;
  hi: Point;
}
const fields = 14;
// How much further than a unit the stretched distances may change per unit.
const slack = 1.25;

export class Clay {
  private readonly data: Float64Array;
  private readonly count: number;
  private readonly near = new Map<number, Int32Array>();
  readonly box: Box;
  constructor(
    strokes: readonly Stroke[],
    // Side of the blocks that share a list of what is close to them.
    private readonly block = 0.024,
    private readonly relief?: Relief,
    private readonly depth = 0,
  ) {
    this.count = strokes.length;
    this.data = new Float64Array(this.count * fields);
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (const [i, { shape, soft, cut: hole }] of strokes.entries()) {
      const { a, b, ra, rb, scale = [1, 1, 1] } = shape;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
      const l =
        (u[0] / scale[0]) ** 2 +
        (u[1] / scale[1]) ** 2 +
        (u[2] / scale[2]) ** 2;
      this.data.set(
        [
          ...a,
          ...u,
          l ? 1 / l : 0,
          ra,
          rb - ra,
          1 / scale[0],
          1 / scale[1],
          1 / scale[2],
          Math.max(soft, 1e-5),
          hole ? 1 : 0,
        ],
        i * fields,
      );
      if (hole) continue;
      for (let j = 0; j < 3; j++) {
        const r = Math.max(ra, rb) * (scale[j] ?? 1) + soft / 4 + depth;
        lo[j] = Math.min(lo[j] ?? 0, (a[j] ?? 0) - r, (b[j] ?? 0) - r);
        hi[j] = Math.max(hi[j] ?? 0, (a[j] ?? 0) + r, (b[j] ?? 0) + r);
      }
    }
    this.box = { lo: lo as unknown as Point, hi: hi as unknown as Point };
  }
  private one(o: number, x: number, y: number, z: number) {
    const d = this.data;
    const px = x - (d[o] as number),
      py = y - (d[o + 1] as number),
      pz = z - (d[o + 2] as number),
      ux = d[o + 3] as number,
      uy = d[o + 4] as number,
      uz = d[o + 5] as number;
    const ix = d[o + 9] as number,
      iy = d[o + 10] as number,
      iz = d[o + 11] as number;
    // The nearest point of the axis, once everything is stretched back.
    const t = Math.max(
      0,
      Math.min(
        1,
        (px * ux * ix * ix + py * uy * iy * iy + pz * uz * iz * iz) *
          (d[o + 6] as number),
      ),
    );
    const qx = (px - t * ux) * ix,
      qy = (py - t * uy) * iy,
      qz = (pz - t * uz) * iz;
    const q = Math.sqrt(qx * qx + qy * qy + qz * qz),
      r = (d[o + 7] as number) + t * (d[o + 8] as number);
    // A stretched ball keeps nearly true distances with this correction.
    const gx = qx * ix,
      gy = qy * iy,
      gz = qz * iz;
    const g = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return g > 1e-9 ? ((q - r) * q) / g : -r / Math.max(ix, iy, iz);
  }
  private blend(d: number, o: number, e: number) {
    const k = this.data[o + 12] as number;
    if (this.data[o + 13]) {
      const h = k - Math.abs(d + e);
      const m = Math.max(d, -e);
      return h > 0 ? m + (h * h) / (4 * k) : m;
    }
    const h = k - Math.abs(d - e);
    const m = Math.min(d, e);
    return h > 0 ? m - (h * h) / (4 * k) : m;
  }
  private list(x: number, y: number, z: number) {
    const b = this.block,
      i = Math.floor(x / b),
      j = Math.floor(y / b),
      k = Math.floor(z / b);
    const key = (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
    let found = this.near.get(key);
    if (!found) {
      const cx = (i + 0.5) * b,
        cy = (j + 0.5) * b,
        cz = (k + 0.5) * b,
        reach = b * 0.8661 * 2 * slack;
      const ids: number[] = [];
      let d = 1;
      for (let n = 0; n < this.count; n++) {
        const o = n * fields,
          e = this.one(o, cx, cy, cz),
          soft = this.data[o + 12] as number;
        if (this.data[o + 13] ? -e > d - soft - reach : e < d + soft + reach)
          ids.push(o);
        d = this.blend(d, o, e);
      }
      found = Int32Array.from(ids);
      this.near.set(key, found);
    }
    return found;
  }
  // Distance to the surface, negative inside.
  at(x: number, y: number, z: number) {
    const ids = this.list(x, y, z);
    let d = 1;
    for (let n = 0; n < ids.length; n++) {
      const o = ids[n] as number;
      d = this.blend(d, o, this.one(o, x, y, z));
    }
    return this.relief && d < 0.03 && d > -0.03 ? d - this.relief(x, y, z) : d;
  }
  // Without the lists, for points far from everything.
  rough(x: number, y: number, z: number) {
    let d = 1;
    for (let n = 0; n < this.count; n++)
      d = this.blend(d, n * fields, this.one(n * fields, x, y, z));
    return d;
  }
  get margin() {
    return this.depth;
  }
}

export interface Shell {
  position: number[];
  normal: number[];
  index: number[];
}
// Surface nets over a box, moved afterwards onto the exact surface.
export function mesh(clay: Clay, cell: number, region?: Box): Shell {
  const { lo, hi } = clay.box;
  const from = [0, 1, 2].map((i) =>
    Math.max((lo[i] ?? 0) - 2 * cell, region ? (region.lo[i] ?? 0) : -Infinity),
  ) as [number, number, number];
  const to = [0, 1, 2].map((i) =>
    Math.min((hi[i] ?? 0) + 2 * cell, region ? (region.hi[i] ?? 0) : Infinity),
  ) as [number, number, number];
  // The same lattice for every region of the same cell.
  const [ox, oy, oz] = from.map((v) => Math.floor(v / cell) * cell) as [
    number,
    number,
    number,
  ];
  const nx = Math.ceil((to[0] - ox) / cell) + 1,
    ny = Math.ceil((to[1] - oy) / cell) + 1,
    nz = Math.ceil((to[2] - oz) / cell) + 1;
  const sy = nx,
    sz = nx * ny;
  const values = new Float32Array(sz * nz);
  const block = 8,
    half = ((block - 1) * cell) / 2,
    safe = (half * Math.sqrt(3) + cell) * slack + clay.margin;
  for (let k = 0; k < nz; k += block)
    for (let j = 0; j < ny; j += block)
      for (let i = 0; i < nx; i += block) {
        const d = clay.rough(
          ox + i * cell + half,
          oy + j * cell + half,
          oz + k * cell + half,
        );
        const far = Math.abs(d) > safe;
        const i1 = Math.min(nx, i + block),
          j1 = Math.min(ny, j + block),
          k1 = Math.min(nz, k + block);
        for (let r = k; r < k1; r++)
          for (let q = j; q < j1; q++) {
            const row = sy * q + sz * r;
            if (far) values.fill(d, row + i, row + i1);
            else
              for (let p = i; p < i1; p++)
                values[row + p] = clay.at(
                  ox + p * cell,
                  oy + q * cell,
                  oz + r * cell,
                );
          }
      }
  const position: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  const cells = new Int32Array(values.length).fill(-1);
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  // Pairs of corners joined by an edge of the cell.
  const edges = [
    0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7,
  ];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = i + sy * j + sz * k;
        let inside = 0;
        for (let c = 0; c < 8; c++)
          if ((values[at + (corner[c] as number)] as number) < 0) inside++;
        if (!inside || inside === 8) continue;
        let n = 0,
          x = 0,
          y = 0,
          z = 0;
        for (let e = 0; e < 24; e += 2) {
          const a = edges[e] as number,
            b = edges[e + 1] as number;
          const u = values[at + (corner[a] as number)] as number,
            v = values[at + (corner[b] as number)] as number;
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          x += (a & 1) + t * ((b & 1) - (a & 1));
          y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          z += (a >> 2) + t * ((b >> 2) - (a >> 2));
          n++;
        }
        cells[at] = position.length / 3;
        let px = ox + (i + x / n) * cell,
          py = oy + (j + y / n) * cell,
          pz = oz + (k + z / n) * cell;
        const h = cell * 0.5;
        let gx = 0,
          gy = 0,
          gz = 0;
        for (let turn = 0; turn < 2; turn++) {
          const a = clay.at(px + h, py - h, pz - h),
            b = clay.at(px - h, py - h, pz + h),
            c = clay.at(px - h, py + h, pz - h),
            d = clay.at(px + h, py + h, pz + h);
          gx = a - b - c + d;
          gy = -a - b + c + d;
          gz = -a + b - c + d;
          const l = Math.hypot(gx, gy, gz) || 1;
          gx /= l;
          gy /= l;
          gz /= l;
          if (turn) break;
          const off = Math.max(
            -0.6 * cell,
            Math.min(0.6 * cell, clay.at(px, py, pz)),
          );
          px -= gx * off;
          py -= gy * off;
          pz -= gz * off;
        }
        position.push(px, py, pz);
        normal.push(gx, gy, gz);
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = i + sy * j + sz * k;
        const inside = (values[at] as number) < 0;
        const c = (x: number) => cells[x] ?? -1;
        if (j && k && inside !== (values[at + 1] as number) < 0)
          quad(c(at - sy - sz), c(at - sz), c(at), c(at - sy), !inside);
        if (i && k && inside !== (values[at + sy] as number) < 0)
          quad(c(at - 1 - sz), c(at - 1), c(at), c(at - sz), !inside);
        if (i && j && inside !== (values[at + sz] as number) < 0)
          quad(c(at - 1 - sy), c(at - sy), c(at), c(at - 1), !inside);
      }
  return { position, normal, index };
}
// How much of the light around reaches a point, from 0 to 1.
export function openness(
  solids: readonly Clay[],
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  spread = 1,
) {
  let shade = 0,
    weight = 0.5;
  for (const h of [0.005, 0.013, 0.028, 0.055]) {
    const s = h * spread;
    let d = s;
    for (const solid of solids)
      d = Math.min(d, solid.at(x + nx * s, y + ny * s, z + nz * s));
    shade += (weight * Math.max(0, s - Math.max(d, -s))) / s;
    weight *= 0.72;
  }
  return Math.max(0, 1 - 0.72 * shade);
}
// Smooth noise without tables, from -1 to 1.
const lattice = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - i),
    v = s(y - j),
    w = s(z - k);
  let sum = 0;
  for (let c = 0; c < 8; c++)
    sum +=
      lattice(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)) *
      (c & 1 ? u : 1 - u) *
      ((c >> 1) & 1 ? v : 1 - v) *
      (c >> 2 ? w : 1 - w);
  return 2 * sum - 1;
}
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const bell = (x: number) => Math.exp(-x * x);
