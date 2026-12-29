import {
  type Ball,
  type Profile,
  type Vec,
  add,
  scale,
  norm,
  radiusOf,
  sizeOf,
  gravity as g,
  classify,
  inactive,
} from "./model.js";

// Angular velocity is in world coordinates. Left-multiply the midpoint rotation.
function orient(b: Ball, old: Vec, t: number) {
  const [a, c, d] = scale(add(old, b.w), t / 4);
  const h = Math.sqrt(a * a + c * c + d * d);
  if (!h) return;
  const k = Math.sin(h) / h,
    u = Math.cos(h);
  const [x, y, z, w] = b.q;
  const q: [number, number, number, number] = [
    u * x + k * (a * w + c * z - d * y),
    u * y + k * (c * w + d * x - a * z),
    u * z + k * (d * w + a * y - c * x),
    u * w - k * (a * x + c * y + d * z),
  ];
  const length = Math.hypot(...q);
  b.q = [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
}

function decay(w: number, d: number) {
  return Math.sign(w) * Math.max(0, Math.abs(w) - d);
}
// Exact translational phases on level cloth. Always operate on a private copy.
export function advance(b: Ball, t: number, p: Profile) {
  if (!t || b.state === "REST" || inactive(b)) return;
  if (b.state === "FALLING" || b.state === "AIRBORNE") {
    b.p = add(b.p, scale(b.v, t));
    b.p[2] -= (g * t * t) / 2;
    b.v[2] -= g * t;
    orient(b, b.w, t);
    return;
  }
  const R = radiusOf(p) * sizeOf(b);
  const ux = b.v[0] - R * b.w[1],
    uy = b.v[1] + R * b.w[0];
  const slip = Math.sqrt(ux * ux + uy * uy);
  if (slip > 1e-11) {
    const duration = p.slide ? (2 * slip) / (7 * p.slide * g) : Infinity;
    const dt = Math.min(duration, t),
      k = (-p.slide * g * dt) / slip;
    const old = b.w;
    b.p[0] += (b.v[0] + (k * ux) / 2) * dt;
    b.p[1] += (b.v[1] + (k * uy) / 2) * dt;
    b.v[0] += k * ux;
    b.v[1] += k * uy;
    b.w = [
      old[0] + (2.5 * k * uy) / R,
      old[1] - (2.5 * k * ux) / R,
      decay(old[2], dt * p.spin),
    ];
    orient(b, old, dt);
    t -= dt;
  }
  if (t > 0) {
    const speed = norm(b.v);
    const dt = p.roll ? Math.min(t, speed / (p.roll * g)) : t;
    const ratio = speed ? Math.max(0, 1 - (p.roll * g * dt) / speed) : 0;
    const old = b.w;
    b.p = add(b.p, scale(b.v, (dt * (1 + ratio)) / 2));
    b.v = scale(b.v, ratio);
    b.w = [-b.v[1] / R, b.v[0] / R, decay(old[2], dt * p.spin)];
    orient(b, old, dt);
    t -= dt;
    if (t > 0) {
      const w = b.w;
      const duration = p.spin ? Math.min(t, Math.abs(w[2]) / p.spin) : t;
      b.w = [0, 0, decay(w[2], t * p.spin)];
      orient(b, w, duration);
    }
  }
  b.state = classify(b, radiusOf(p));
}
