import {
  type Ball,
  type Profile,
  type Vec,
  add,
  sub,
  cross,
  scale,
  dot,
  norm,
  radius as R,
  inertia,
  classify,
} from "./model.js";
export type Strike = {
  azimuthRad: number;
  cueSpeedMps: number;
  tipOffsetXMeter?: number;
  tipOffsetZMeter?: number;
  elevationRad?: number;
  contactModel?: "supported";
};
function impulse(b: Ball, j: Vec, r: Vec, p: Profile) {
  b.v = add(b.v, scale(j, 1 / p.mass));
  b.w = add(b.w, scale(cross(r, j), 1 / inertia(p)));
}
export const tipRadius = 0.006;
export const maxOffset = 0.45 * R;
export const maxElevation = Math.PI / 15;
export type Aim = Omit<Strike, "cueSpeedMps">;

// Local horizontal right, local up and incoming unit axis. Offsets describe
// the surface contact, not the centre of the spherical tip.
export function cueContact(cmd: Aim) {
  const {
    azimuthRad: a,
    tipOffsetXMeter: x = 0,
    tipOffsetZMeter: z = 0,
    elevationRad: e = 0,
  } = cmd;
  const offset = x * x + z * z;
  if (
    ![a, x, z, e].every(Number.isFinite) ||
    e < 0 ||
    e > maxElevation ||
    (e !== 0 && cmd.contactModel !== "supported") ||
    offset > maxOffset ** 2 + 1e-18
  )
    throw RangeError("Unsupported cue geometry");
  const ca = Math.cos(a),
    sa = Math.sin(a),
    ce = Math.cos(e),
    se = Math.sin(e);
  const d: Vec = [ca * ce, sa * ce, -se];
  const r = add(scale(d, -Math.sqrt(R * R - offset)), [
    x * sa + z * se * ca,
    -x * ca + z * se * sa,
    z * ce,
  ]);
  return { d, r, offset, tip: scale(r, (R + tipRadius) / R) };
}
export function strike(b: Ball, cmd: Strike, p: Profile) {
  const { d, r, offset } = cueContact(cmd);
  const s = cmd.cueSpeedMps;
  if (!Number.isFinite(s) || s < 0.05 || s > 8)
    throw RangeError("Unsupported speed");
  const j =
    ((1 + p.cueE) * s) / (1 / p.cueMass + 1 / p.mass + offset / inertia(p));
  impulse(b, scale(d, j), r, p);
  // Perfectly inelastic support in Z. The bed absorbs the downward
  // momentum without adding an angular impulse or generating a jump.
  b.v[2] = 0;
  b.state = classify(b);
  return j;
}

// n points from a to b. Their centers are supported at fixed height.
export function pairFriction(a: Ball, b: Ball, n: Vec, jn: number, p: Profile) {
  const r = scale(n, R);
  const u = add(sub(a.v, b.v), cross(add(a.w, b.w), r));
  const tangent = sub(u, scale(n, dot(u, n)));
  if (a.pocket !== null || b.pocket !== null) tangent[2] = 0;
  const k = (2 * R * R) / inertia(p);
  const j: Vec = [
    tangent[0] / (2 / p.mass + k),
    tangent[1] / (2 / p.mass + k),
    tangent[2] / k,
  ];
  const limited = scale(
    j,
    Math.min(1, (p.ballMu * jn) / Math.max(1e-20, norm(j))),
  );
  const torque = scale(cross(r, limited), 1 / inertia(p));
  limited[2] = 0;
  a.v = sub(a.v, scale(limited, 1 / p.mass));
  b.v = add(b.v, scale(limited, 1 / p.mass));
  a.w = sub(a.w, torque);
  b.w = sub(b.w, torque);
}

// Incremental impulse with sliding at both the nose and the bed.
// n is the inward horizontal unit normal. Work sets the restitution endpoint.
export function rebound(
  b: Ball,
  n: Vec,
  p: Profile,
  kind: "rail" | "jaw" | "liner" | "lip",
) {
  const normal = dot(n, b.v);
  if (normal >= 0) return 0;
  if (kind === "liner" || kind === "lip") {
    const j = -normal * 1.2;
    b.v = add(b.v, scale(n, j));
    return j * p.mass;
  }
  const e = kind === "rail" ? p.railE : p.jawE,
    mu = kind === "rail" ? p.railMu : p.jawMu;
  const h = 0.27,
    c = Math.sqrt(1 - h * h);
  const r: Vec = [-c * R * n[0], -c * R * n[1], h * R];
  const axis: Vec = [c * n[0], c * n[1], -h];
  const bed: Vec = [0, 0, -R];
  const before = dot(b.v, b.v) + 0.4 * R * R * dot(b.w, b.w);
  let work = 0,
    loss = 0,
    j = 0;
  const delta = -normal / 256;
  for (let i = 0; i < 2048; i++) {
    const vn = dot(n, b.v);
    const u = add(b.v, cross(b.w, r));
    const slip = sub(u, scale(axis, dot(axis, u)));
    const f = sub(axis, scale(slip, mu / Math.max(norm(slip), 4 * delta)));
    const t = add(b.v, cross(b.w, bed));
    t[2] = 0;
    const table = scale(t, (p.slide * f[2]) / Math.max(norm(t), 4 * delta));
    const acceleration = add(f, table);
    acceleration[2] = 0;
    const an = dot(acceleration, n);
    if (an <= 0) throw RangeError("Non-convergent cushion profile");
    // Work per unit mass. Split exactly at compression and restitution.
    let step = delta;
    if (vn < -1e-12) step = Math.min(step, -vn / an);
    else {
      const remaining = work * e * e - loss;
      if (remaining <= 1e-16) break;
      step = Math.min(
        step,
        (Math.sqrt(vn * vn + 2 * an * remaining) - vn) / an,
      );
    }
    const dw = add(cross(r, f), cross(bed, table));
    b.v = add(b.v, scale(acceleration, step));
    b.w = add(b.w, scale(dw, step / (0.4 * R * R)));
    const area = step * (vn + (an * step) / 2);
    if (area < 0) work -= area;
    else loss += area;
    j += step;
  }
  if (
    dot(n, b.v) < -1e-10 ||
    dot(b.v, b.v) + 0.4 * R * R * dot(b.w, b.w) > before + 1e-10
  )
    throw Error("Cushion invariant");
  return j * p.mass;
}
