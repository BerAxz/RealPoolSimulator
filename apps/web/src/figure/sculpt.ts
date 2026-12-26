// Smooth meshes sculpted from round cones. Everything is generated here, so the
// game ships no third-party models. Presentation only: the engine never sees it.
export type Point = readonly [number, number, number];
export interface Cone {
  a: Point;
  b: Point;
  ra: number;
  rb: number;
  // Stretches the cross-section along each axis.
  scale?: Point;
}
export interface Mold {
  cones: Cone[];
  cuts?: Cone[];
  // Width of the blend between cones and size of the sampling cell, in metres.
  blend: number;
  cell: number;
  // Small relief on the surface, sampled for both positions and normals.
  relief?: (x: number, y: number, z: number) => number;
}
export interface Bone {
  a: Point;
  b: Point;
}
export interface Sculpture {
  position: number[];
  normal: number[];
  index: number[];
}

const one: Point = [1, 1, 1];
export function cone(
  a: Point,
  b: Point,
  ra: number,
  rb = ra,
  scale = one,
): Cone {
  return { a, b, ra, rb, scale };
}
export const ball = (a: Point, r: number, scale = one) =>
  cone(a, a, r, r, scale);

function along(x: number, y: number, z: number, a: Point, b: Point) {
  const u = b[0] - a[0],
    v = b[1] - a[1],
    w = b[2] - a[2];
  const l = u * u + v * v + w * w;
  if (!l) return 0;
  const t = ((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / l;
  return Math.max(0, Math.min(1, t));
}
function distance(c: Cone, x: number, y: number, z: number) {
  const { a, b, scale = one } = c,
    t = along(x, y, z, a, b);
  return (
    Math.hypot(
      (x - a[0] - t * (b[0] - a[0])) / scale[0],
      (y - a[1] - t * (b[1] - a[1])) / scale[1],
      (z - a[2] - t * (b[2] - a[2])) / scale[2],
    ) -
    (c.ra + t * (c.rb - c.ra))
  );
}
function field({ cones, cuts = [], blend, relief }: Mold) {
  return (x: number, y: number, z: number) => {
    let d = Infinity;
    for (const c of cones) {
      const e = distance(c, x, y, z);
      const h = Math.max(blend - Math.abs(d - e), 0);
      d = Math.min(d, e) - (h * h) / (4 * blend);
    }
    for (const c of cuts) d = Math.max(d, -distance(c, x, y, z));
    return relief && Math.abs(d) < 0.025 ? d - relief(x, y, z) : d;
  };
}

// Surface nets: one vertex per crossed cell, one quad per crossed edge.
export function sculpt(mold: Mold): Sculpture {
  const f = field(mold),
    { cell } = mold;
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const { a, b, ra, rb, scale = one } of mold.cones)
    for (let i = 0; i < 3; i++) {
      const r = Math.max(ra, rb) * (scale[i] ?? 1) + mold.blend / 4 + cell * 2;
      lo[i] = Math.min(lo[i] ?? 0, (a[i] ?? 0) - r, (b[i] ?? 0) - r);
      hi[i] = Math.max(hi[i] ?? 0, (a[i] ?? 0) + r, (b[i] ?? 0) + r);
    }
  const [ox = 0, oy = 0, oz = 0] = lo;
  const nx = Math.ceil(((hi[0] ?? 0) - ox) / cell) + 1,
    ny = Math.ceil(((hi[1] ?? 0) - oy) / cell) + 1,
    nz = Math.ceil(((hi[2] ?? 0) - oz) / cell) + 1;
  const values = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Whole blocks far from the surface only need their sign.
  const block = 4,
    half = ((block - 1) * cell) / 2,
    thin = Math.min(
      ...[...mold.cones, ...(mold.cuts ?? [])].flatMap((c) => c.scale ?? one),
    ),
    safe = ((half * Math.sqrt(3) + cell) * 1.05) / Math.min(1, thin);
  for (let k = 0; k < nz; k += block)
    for (let j = 0; j < ny; j += block)
      for (let i = 0; i < nx; i += block) {
        const d = f(
          ox + i * cell + half,
          oy + j * cell + half,
          oz + k * cell + half,
        );
        const far = Math.abs(d) > safe;
        for (let r = k; r < Math.min(nz, k + block); r++)
          for (let q = j; q < Math.min(ny, j + block); q++)
            for (let p = i; p < Math.min(nx, i + block); p++)
              values[at(p, q, r)] = far
                ? d
                : f(ox + p * cell, oy + q * cell, oz + r * cell);
      }
  const position: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  const cells = new Int32Array(values.length).fill(-1);
  const value = (i: number, j: number, k: number) => values[at(i, j, k)] ?? 1;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const first = value(i, j, k) < 0;
        if (
          first === value(i + 1, j, k) < 0 &&
          first === value(i, j + 1, k) < 0 &&
          first === value(i + 1, j + 1, k) < 0 &&
          first === value(i, j, k + 1) < 0 &&
          first === value(i + 1, j, k + 1) < 0 &&
          first === value(i, j + 1, k + 1) < 0 &&
          first === value(i + 1, j + 1, k + 1) < 0
        )
          continue;
        let n = 0,
          x = 0,
          y = 0,
          z = 0;
        const edge = (p: number, q: number, r: number, axis: number) => {
          const u = value(i + p, j + q, k + r);
          const v = value(
            i + p + Number(axis === 0),
            j + q + Number(axis === 1),
            k + r + Number(axis === 2),
          );
          if (u < 0 === v < 0) return;
          const t = u / (u - v);
          x += p + (axis === 0 ? t : 0);
          y += q + (axis === 1 ? t : 0);
          z += r + (axis === 2 ? t : 0);
          n++;
        };
        for (let p = 0; p < 2; p++)
          for (let q = 0; q < 2; q++) {
            edge(0, p, q, 0);
            edge(p, 0, q, 1);
            edge(p, q, 0, 2);
          }
        if (!n) continue;
        cells[at(i, j, k)] = position.length / 3;
        const px = ox + (i + x / n) * cell,
          py = oy + (j + y / n) * cell,
          pz = oz + (k + z / n) * cell;
        position.push(px, py, pz);
        const e = cell * 0.4;
        const gx = f(px + e, py, pz) - f(px - e, py, pz),
          gy = f(px, py + e, pz) - f(px, py - e, pz),
          gz = f(px, py, pz + e) - f(px, py, pz - e);
        const l = Math.hypot(gx, gy, gz) || 1;
        normal.push(gx / l, gy / l, gz / l);
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  const id = (i: number, j: number, k: number) => cells[at(i, j, k)] ?? 0;
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = value(i, j, k) < 0;
        if (inside !== value(i + 1, j, k) < 0)
          quad(
            id(i, j - 1, k - 1),
            id(i, j, k - 1),
            id(i, j, k),
            id(i, j - 1, k),
            !inside,
          );
        if (inside !== value(i, j + 1, k) < 0)
          quad(
            id(i - 1, j, k - 1),
            id(i - 1, j, k),
            id(i, j, k),
            id(i, j, k - 1),
            !inside,
          );
        if (inside !== value(i, j, k + 1) < 0)
          quad(
            id(i - 1, j - 1, k),
            id(i, j - 1, k),
            id(i, j, k),
            id(i - 1, j, k),
            !inside,
          );
      }
  return { position, normal, index };
}

// Up to four bones per vertex, fading with the distance to each one.
export function attach(
  position: readonly number[],
  bones: readonly Bone[],
  allowed: readonly number[],
  soft: number,
) {
  const skinIndex: number[] = [],
    skinWeight: number[] = [];
  for (let i = 0; i < position.length; i += 3) {
    const [x = 0, y = 0, z = 0] = position.slice(i, i + 3);
    const near = allowed
      .map((id) => {
        const { a, b } = bones[id] ?? { a: one, b: one },
          t = along(x, y, z, a, b);
        return {
          id,
          d: Math.hypot(
            x - a[0] - t * (b[0] - a[0]),
            y - a[1] - t * (b[1] - a[1]),
            z - a[2] - t * (b[2] - a[2]),
          ),
        };
      })
      .sort((p, q) => p.d - q.d)
      .slice(0, 4);
    const least = near[0]?.d ?? 0;
    const weights = near.map(
      ({ d }) => Math.max(0, 1 - (d - least) / soft) ** 2,
    );
    const total = weights.reduce((s, w) => s + w, 0);
    for (let j = 0; j < 4; j++) {
      skinIndex.push(near[j]?.id ?? 0);
      skinWeight.push((weights[j] ?? 0) / total);
    }
  }
  return { skinIndex, skinWeight };
}
