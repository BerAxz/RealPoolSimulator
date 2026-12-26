import type { Shell } from "./clay.js";

type V3 = [number, number, number];
// Thin things with crisp edges, given as a surface and a thickness.
export function sheet(
  at: (u: number, v: number) => V3,
  nu: number,
  nv: number,
  thick: number,
): Shell {
  const out: Shell = { position: [], normal: [], index: [] };
  const h = 1e-3;
  const normals: V3[] = [],
    points: V3[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv;
      const a = at(Math.min(1, u + h), v),
        b = at(Math.max(0, u - h), v),
        c = at(u, Math.min(1, v + h)),
        d = at(u, Math.max(0, v - h));
      const p: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        q: V3 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n: V3 = [
        p[1] * q[2] - p[2] * q[1],
        p[2] * q[0] - p[0] * q[2],
        p[0] * q[1] - p[1] * q[0],
      ];
      const l = Math.hypot(...n) || 1;
      normals.push([n[0] / l, n[1] / l, n[2] / l]);
      points.push(at(u, v));
    }
  const row = nu + 1;
  const put = (k: number, side: number, bend?: V3) => {
    const p = points[k] as V3,
      n = normals[k] as V3;
    for (let c = 0; c < 3; c++)
      out.position.push(
        (p[c] as number) + (n[c] as number) * side * thick * 0.5,
      );
    const m = bend ?? ([n[0] * side, n[1] * side, n[2] * side] as V3);
    out.normal.push(...m);
    return out.position.length / 3 - 1;
  };
  for (const side of [1, -1]) {
    const base = out.position.length / 3;
    for (let k = 0; k < points.length; k++) put(k, side);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * row + i,
          b = a + 1,
          c = a + row,
          d = c + 1;
        if (side > 0) out.index.push(a, b, d, a, d, c);
        else out.index.push(a, d, b, a, c, d);
      }
  }
  // Edges.
  const edge = (list: number[]) => {
    let last: [number, number] | undefined;
    for (const [i, k] of list.entries()) {
      const q = points[list[Math.min(list.length - 1, i + 1)] ?? k] as V3,
        o = points[list[Math.max(0, i - 1)] ?? k] as V3,
        n = normals[k] as V3;
      const t: V3 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
      const m: V3 = [
        t[1] * n[2] - t[2] * n[1],
        t[2] * n[0] - t[0] * n[2],
        t[0] * n[1] - t[1] * n[0],
      ];
      const l = Math.hypot(...m) || 1;
      const out_: V3 = [m[0] / l, m[1] / l, m[2] / l];
      const a = put(k, 1, out_),
        b = put(k, -1, out_);
      if (last) out.index.push(last[0], last[1], b, last[0], b, a);
      last = [a, b];
    }
  };
  const line = (n: number, f: (i: number) => number) =>
    Array.from({ length: n + 1 }, (_, i) => f(i));
  edge(line(nu, (i) => i));
  edge(line(nv, (j) => j * row + nu));
  edge(line(nu, (i) => nv * row + nu - i));
  edge(line(nv, (j) => (nv - j) * row));
  return out;
}
