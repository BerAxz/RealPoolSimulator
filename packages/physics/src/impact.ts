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
  radius,
  radiusOf,
  inertia,
  inertiaOf,
  sizeOf,
  bulk,
  classify,
} from "./model.js";
import { tableOf } from "./table.js";
export type Strike = {
  azimuthRad: number;
  cueSpeedMps: number;
  tipOffsetXMeter?: number;
  tipOffsetZMeter?: number;
  elevationRad?: number;
  contactModel?: "supported" | "dynamic";
  // Friction between the leather and the ball. Without it the tip never slips.
  tipMu?: number;
};
function impulse(b: Ball, j: Vec, r: Vec, p: Profile) {
  b.v = add(b.v, scale(j, 1 / (p.mass * bulk(b))));
  b.w = add(b.w, scale(cross(r, j), 1 / inertiaOf(b, p)));
}
export const tipRadius = 0.006;
export const offsetLimit = (R: number) => 0.45 * R;
export const maxOffset = offsetLimit(radius);
export const steepLimit = (80 * Math.PI) / 180;
// Supported strikes absorb the downward momentum in the bed up to this angle.
export const maxElevation = Math.PI / 4;
export type Aim = Omit<Strike, "cueSpeedMps">;

// Chalk on the tip, from none (0) to just applied (1). Friction of leather on
// resin: around 0.2 when bare and 0.7 with chalk.
export const tipFriction = (chalk: number) =>
  0.2 + 0.5 * Math.max(0, Math.min(1, chalk));
// How far from the centre the ball can be hit before the tip slides, in radii:
// where the line of the cue leaves the cone of friction.
export const slipLimit = (mu: number) => mu / Math.sqrt(1 + mu * mu);
// What one stroke takes. The further from the centre and the harder, the more.
export const chalkSpent = (cmd: Strike, R = radius) =>
  0.06 +
  (0.1 * Math.hypot(cmd.tipOffsetXMeter ?? 0, cmd.tipOffsetZMeter ?? 0)) /
    offsetLimit(R) +
  (0.04 * cmd.cueSpeedMps) / 8;

// Local horizontal right, local up and incoming unit axis. Offsets describe
// the surface contact, not the centre of the spherical tip.
export function cueContact(cmd: Aim, R = radius) {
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
    e > (cmd.contactModel === "dynamic" ? steepLimit : maxElevation) ||
    (e !== 0 &&
      cmd.contactModel !== "supported" &&
      cmd.contactModel !== "dynamic") ||
    offset > offsetLimit(R) ** 2 + 1e-18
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
  const R = radiusOf(p);
  const { d, r, offset } = cueContact(cmd, R);
  const s = cmd.cueSpeedMps;
  if (!Number.isFinite(s) || s < 0.05 || s > 8)
    throw RangeError("Unsupported speed");
  if (cmd.contactModel === "dynamic" && !p.dynamic)
    throw RangeError("Experimental profile required");
  const { tipMu } = cmd;
  if (tipMu !== undefined) {
    if (!(tipMu >= 0.1 && tipMu <= 1)) throw RangeError("Tip friction");
    if (Math.sqrt(offset) > R * slipLimit(tipMu))
      return slip(b, d, r, s, tipMu, p);
  }
  if (p.dynamic) {
    // Axial restitution with independent transverse shaft inertia (TP A.31).
    const side: Vec = [Math.sin(cmd.azimuthRad), -Math.cos(cmd.azimuthRad), 0];
    const coupling = (dot(r, d) * dot(r, side)) / inertia(p);
    const ratio =
      coupling /
      (1 / p.endMass + 1 / p.mass + (R * R - dot(r, side) ** 2) / inertia(p));
    const axis = add(d, scale(side, ratio));
    const axial =
      ((1 + p.cueE) * s) /
      (1 / p.cueMass + 1 / p.mass + offset / inertia(p) - ratio * coupling);
    const force = scale(axis, axial);
    impulse(b, force, r, p);
    b.state = classify(b, radiusOf(p));
    return norm(force);
  }
  const j =
    ((1 + p.cueE) * s) / (1 / p.cueMass + 1 / p.mass + offset / inertia(p));
  impulse(b, scale(d, j), r, p);
  // Perfectly inelastic support in Z. The bed absorbs the downward
  // momentum without adding an angular impulse or generating a jump.
  b.v[2] = 0;
  b.state = classify(b, radiusOf(p));
  return j;
}

// A miscue: the tip slides over the ball during the whole contact. The force
// stays on the edge of the cone of friction, so it pushes the ball aside and
// gives it little speed and little spin.
function slip(b: Ball, d: Vec, r: Vec, s: number, mu: number, p: Profile) {
  const n = scale(r, -1 / norm(r)),
    into = dot(d, n),
    along = sub(d, scale(n, into)),
    t = scale(along, 1 / Math.max(1e-12, norm(along))),
    f = add(n, scale(t, mu));
  // The shaft yields sideways like its light end and forwards like all of it.
  const axial = dot(f, d),
    yields = add(
      scale(d, axial / p.cueMass),
      scale(sub(f, scale(d, axial)), 1 / p.endMass),
    );
  const j = ((1 + p.cueE) * s * into) / (dot(f, n) / p.mass + dot(yields, n));
  const force = scale(f, j);
  impulse(b, force, r, p);
  if (!p.dynamic) b.v[2] = 0;
  b.state = classify(b, radiusOf(p));
  return norm(force);
}

// Inelastic rough half-space. Tangential impulse cancels slip at most.
export function plane(b: Ball, n: Vec, e: number, mu: number, p: Profile) {
  const normal = dot(b.v, n);
  if (normal >= 0) return 0;
  const r = scale(n, -radiusOf(p) * sizeOf(b)),
    mass = p.mass * bulk(b);
  const slip = add(sub(b.v, scale(n, normal)), cross(b.w, r));
  const j = -(1 + e) * normal * mass;
  const tangential = scale(
    slip,
    -Math.min(mass / 3.5, (mu * j) / Math.max(norm(slip), 1e-20)),
  );
  impulse(b, add(scale(n, j), tangential), r, p);
  return j;
}
export function bed(b: Ball, p: Profile) {
  const e = -b.v[2] * p.clothE < 0.001 ? 0 : p.clothE;
  const j = plane(b, [0, 0, 1], e, p.slide, p);
  if (!e) b.v[2] = 0;
  b.state = classify(b, radiusOf(p));
  return j;
}
export const throwMu = (speed: number) =>
  0.009951 + 0.108 * Math.exp(-1.088 * speed);
// n points from a to b. Only the reference profile constrains both centres.
export function pairFriction(a: Ball, b: Ball, n: Vec, jn: number, p: Profile) {
  const R = radiusOf(p);
  const r = scale(n, R);
  const even = a.k === undefined && b.k === undefined;
  const ra = even ? r : scale(r, sizeOf(a)),
    rb = even ? r : scale(r, sizeOf(b));
  const u = even
    ? add(sub(a.v, b.v), cross(add(a.w, b.w), r))
    : add(sub(a.v, b.v), add(cross(a.w, ra), cross(b.w, rb)));
  const tangent = sub(u, scale(n, dot(u, n)));
  if (p.dynamic) {
    const mu = (throwMu(norm(tangent)) * p.ballMu) / 0.05;
    const jt = scale(
      tangent,
      Math.min(
        even ? p.mass / 7 : p.mass / (3.5 * (1 / bulk(a) + 1 / bulk(b))),
        (mu * jn) / Math.max(1e-20, norm(tangent)),
      ),
    );
    impulse(a, scale(jt, -1), ra, p);
    impulse(b, jt, scale(rb, -1), p);
    return;
  }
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
    if (p.dynamic) return plane(b, n, p.linerE, p.linerMu, p);
    const j = -normal * 1.2;
    b.v = add(b.v, scale(n, j));
    return j * p.mass;
  }
  const e = kind === "rail" ? p.railE : p.jawE,
    mu = kind === "rail" ? p.railMu : p.jawMu;
  const R = radiusOf(p);
  // Height of the nose over the centre of the ball, in radii.
  const h = tableOf(p).nose,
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
