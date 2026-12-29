import {
  type Ball,
  type Profile,
  type Vec,
  radiusOf,
  bulk,
  dot,
  scale,
  add,
} from "./model.js";

// gap is negative or zero for touching spheres and positive for near ones.
export type Link = { a: Ball; b: Ball; n: Vec; gap: number; closing: number };
// Phenolic resin. The outcome is insensitive to this value (3 to 9 GPa),
// which only sets the contact duration.
const young = 5.8e9,
  poisson = 0.34;
const stiffnessOf = (R: number) =>
  (4 / 3) * (young / (2 * (1 - poisson ** 2))) * Math.sqrt(R / 2);
export const nearby = 1e-4;

// Groups that share balls with at least one closing contact.
export function clusters(links: Link[]): Link[][] {
  const parent = new Map<Ball, Ball>();
  const find = (b: Ball): Ball => {
    let top = b;
    for (let up = parent.get(top); up; up = parent.get(top)) top = up;
    return top;
  };
  for (const { a, b } of links) {
    const x = find(a),
      y = find(b);
    if (x !== y) parent.set(x, y);
  }
  const groups = new Map<Ball, Link[]>();
  for (const link of links) {
    const key = find(link.a);
    const group = groups.get(key);
    if (group) group.push(link);
    else groups.set(key, [link]);
  }
  return [...groups.values()].filter((g) =>
    g.some((l) => l.gap <= 0 && l.closing > 1e-10),
  );
}

// Hertz springs with constant-restitution damping, integrated over the
// sub-millisecond impact with fixed normals. The force travels through the
// group as a wave, which instantaneous impulses cannot represent.
// Returns the normal impulse per link and updates the linear velocities.
export function compress(links: Link[], p: Profile): number[] {
  const stiffness = stiffnessOf(radiusOf(p));
  const l = p.ballE > 0 ? Math.log(p.ballE) : -Infinity;
  const ratio = p.ballE > 0 ? -l / Math.sqrt(l * l + Math.PI ** 2) : 1;
  const damping = Math.sqrt(5) * ratio * Math.sqrt((p.mass / 2) * stiffness);
  const speed = Math.max(...links.map((c) => c.closing));
  // Duration of a two-ball Hertz impact at the fastest closing speed.
  const duration =
    2.94 * ((15 * p.mass) / (32 * stiffness * Math.sqrt(speed))) ** 0.4;
  const dt = duration / 80;
  const velocities = new Map<Ball, Vec>();
  const copy = (b: Ball) => {
    let v = velocities.get(b);
    if (!v) {
      v = [...b.v];
      velocities.set(b, v);
    }
    return v;
  };
  const state = links.map((c) => ({
    n: c.n,
    a: copy(c.a),
    b: copy(c.b),
    // Inverse masses, in units of an ordinary ball.
    ia: 1 / bulk(c.a),
    ib: 1 / bulk(c.b),
    depth: -Math.max(0, c.gap),
    force: 0,
    total: 0,
  }));
  for (let step = 0; step < 16000; step++) {
    let active = false;
    for (const c of state) {
      const [x, y, z] = c.n;
      const rate =
        (c.a[0] - c.b[0]) * x + (c.a[1] - c.b[1]) * y + (c.a[2] - c.b[2]) * z;
      c.depth += rate * dt;
      c.force = 0;
      if (c.depth <= 0) continue;
      active = true;
      const root = Math.sqrt(c.depth);
      c.force = Math.max(
        0,
        stiffness * c.depth * root + damping * Math.sqrt(root) * rate,
      );
    }
    if (!active) break;
    for (const c of state) {
      if (!c.force) continue;
      const j = c.force * dt,
        k = (j / p.mass) * c.ia,
        l = (j / p.mass) * c.ib;
      c.total += j;
      const [x, y, z] = c.n;
      c.a[0] -= k * x;
      c.a[1] -= k * y;
      c.a[2] -= k * z;
      c.b[0] += l * x;
      c.b[1] += l * y;
      c.b[2] += l * z;
    }
  }
  // Rebuild from the accumulated impulses so that momentum cancels in pairs,
  // then scale them to the energy budget: integration error never adds energy.
  const change = new Map<Ball, Vec>();
  const zero: Vec = [0, 0, 0];
  let released = 0,
    absorbed = 0;
  for (const [i, { a, b, n, closing }] of links.entries()) {
    const k = (state[i]?.total ?? 0) / p.mass;
    released += k * closing;
    change.set(a, add(change.get(a) ?? zero, scale(n, -k / bulk(a))));
    change.set(b, add(change.get(b) ?? zero, scale(n, k / bulk(b))));
  }
  for (const [b, dv] of change) absorbed += (bulk(b) * dot(dv, dv)) / 2;
  const factor =
    absorbed > 0 && (absorbed > released || p.ballE === 1)
      ? released / absorbed
      : 1;
  for (const [b, dv] of change) b.v = add(b.v, scale(dv, factor));
  return state.map((c) => c.total * factor);
}
export const closingSpeed = (a: Ball, b: Ball, n: Vec) =>
  dot(a.v, n) - dot(b.v, n);
