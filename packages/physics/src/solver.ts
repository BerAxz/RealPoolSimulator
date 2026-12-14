import {
  type Ball,
  type Profile,
  type Vec,
  add,
  sub,
  scale,
  dot,
  norm,
  diameter as D,
  radius as R,
  classify,
  zero,
} from "./model.js";
import { advance } from "./cloth.js";
import { segments, pockets, gap, type Segment } from "./table.js";
import { pairFriction, rebound } from "./impact.js";

export type Event = {
  tick: number;
  withinTick?: number;
  x?: number;
  y?: number;
  otherX?: number;
  otherY?: number;
  type:
    | "strike"
    | "ball"
    | "rail"
    | "jaw"
    | "liner"
    | "lip"
    | "fall"
    | "pocket"
    | "rest";
  id: number;
  other: number | null;
  impulseNs: number;
  speedMps: number;
};
export type Emit = (
  type: Event["type"],
  b: Ball,
  other: number | null,
  j: number,
  withinTick?: number,
) => void;
const eps = 1e-9;
// First root for a swept disc against a point, in fractions of a free flight.
function root(x: number, y: number, u: number, v: number, r: number) {
  const b = x * u + y * v;
  if (b >= 0) return 1;
  const c = x * x + y * y - r * r;
  if (c <= 2 * r * eps) return 1; // already in the active contact set
  const a = u * u + v * v,
    disc = b * b - a * c;
  return disc > 0 ? c / (-b + Math.sqrt(disc)) : 1;
}
function wallTime(s: Segment, x: number, y: number, u: number, v: number) {
  const dx = x - s.a[0],
    dy = y - s.a[1];
  const [a, b] = s.axis;
  const l = dx * a + dy * b,
    d = dx * b - dy * a,
    rate = u * b - v * a;
  let f = 1;
  if (Math.abs(d) > R + eps && d * rate < 0) {
    const t = (Math.sign(d) * R - d) / rate;
    const hit = l + (u * a + v * b) * t;
    if (t < 1 && hit >= 0 && hit <= s.length) f = t;
  }
  return Math.min(
    f,
    root(dx, dy, u, v, R),
    root(x - s.b[0], y - s.b[1], u, v, R),
  );
}
const nearEdge = (x: number, y: number, travel: number) =>
  Math.abs(x) + travel > 1.27 - R - 0.001 ||
  Math.abs(y) + travel > 0.635 - R - 0.001 ||
  Math.abs(x) + Math.abs(y) + travel * 1.42 > 1.27 + 0.635 - 0.115;
function freeFlight(balls: Ball[], dt: number, p: Profile) {
  let fraction = 1;
  const paths = balls.map((b) => {
    if (b.state === "REST" || b.state === "POCKETED") return null;
    const end = { ...b, p: [...b.p] as Vec, v: [...b.v] as Vec };
    advance(end, dt, p);
    const x = b.p[0],
      y = b.p[1],
      u = end.p[0] - x,
      v = end.p[1] - y;
    if (nearEdge(x, y, Math.abs(u) + Math.abs(v))) {
      for (const s of segments)
        fraction = Math.min(fraction, wallTime(s, x, y, u, v));
      for (const h of pockets) {
        const d =
          (x - h.center[0]) * h.out[0] + (y - h.center[1]) * h.out[1] - h.shelf;
        const rate = u * h.out[0] + v * h.out[1];
        if (
          Math.abs(d) > eps &&
          d * rate < 0 &&
          Math.abs(d) < Math.abs(rate) &&
          (b.pocket === h.id || (b.pocket === null && d < 0))
        ) {
          const t = -d / rate;
          if (
            Math.abs(
              (x + t * u - h.center[0]) * h.side[0] +
                (y + t * v - h.center[1]) * h.side[1],
            ) <
            h.mouth / 2
          )
            fraction = Math.min(fraction, t);
        }
      }
    }
    return { end, u, v };
  });
  for (const [i, a] of balls.entries()) {
    if (a.state === "POCKETED") continue;
    const pa = paths[i];
    for (let k = 0; k < i; k++) {
      const b = balls[k],
        pb = paths[k];
      if (
        !b ||
        b.state === "POCKETED" ||
        Math.abs(a.p[2] - b.p[2]) >= D ||
        (!pa && !pb)
      )
        continue;
      const x = a.p[0] - b.p[0],
        u = (pa?.u ?? 0) - (pb?.u ?? 0);
      if (Math.abs(x) > D + Math.abs(u)) continue;
      const y = a.p[1] - b.p[1],
        v = (pa?.v ?? 0) - (pb?.v ?? 0);
      if (Math.abs(y) <= D + Math.abs(v))
        fraction = Math.min(fraction, root(x, y, u, v, D));
    }
  }
  for (const [i, b] of balls.entries()) {
    const path = paths[i];
    if (!path) continue;
    if (fraction === 1) Object.assign(b, path.end);
    else {
      const x = b.p[0] + path.u * fraction,
        y = b.p[1] + path.v * fraction;
      advance(b, dt * fraction, p);
      b.p[0] = x;
      b.p[1] = y;
    }
  }
  return dt * fraction;
}

function boundary(b: Ball, p: Profile, emit: Emit) {
  if (!nearEdge(b.p[0], b.p[1], 0)) return false;
  let changed = false;
  for (const s of segments) {
    const delta = gap(s, b.p),
      l = norm(delta);
    if (l > R + eps) continue;
    const n = scale(delta, 1 / l);
    if (l < R - eps) {
      b.p = add(b.p, scale(n, R - l));
      changed = true;
    }
    if (dot(b.v, n) < -1e-10) {
      const j = rebound(b, n, p, b.pocket === null ? s.kind : "liner");
      emit(s.kind, b, s.id, j);
      changed = true;
    }
  }
  for (const h of pockets) {
    const r = sub(b.p, h.center),
      d = dot(r, h.out) - h.shelf;
    if (Math.abs(dot(r, h.side)) >= h.mouth / 2) continue;
    if (b.pocket === null && d >= -eps && (d > 0 || dot(b.v, h.out) > 0)) {
      b.pocket = h.id;
      b.state = "FALLING";
      emit("fall", b, h.id, 0);
    }
    if (b.pocket !== h.id) continue;
    if (d < 0) b.p = add(b.p, scale(h.out, -d));
    if (d <= eps && dot(b.v, h.out) < 0) {
      emit("lip", b, h.id, rebound(b, h.out, p, "lip"));
      changed = true;
    }
    if (b.p[2] <= -h.depth) {
      emit("pocket", b, h.id, 0);
      b.state = "POCKETED";
      b.v = zero();
      b.w = zero();
    }
  }
  return changed;
}

type Contact = { a: Ball; b: Ball; n: Vec; closing: number };
// Simultaneous normal impulses along the negative contact-velocity gradient.
// A scalar line search enforces the energy budget of each wave.
function wave(contacts: Contact[], p: Profile, emit: Emit) {
  const delta = new Map<Ball, Vec>();
  let work = 0;
  for (const { a, b, n, closing } of contacts) {
    const dv = scale(n, closing);
    delta.set(a, sub(delta.get(a) ?? zero(), dv));
    delta.set(b, add(delta.get(b) ?? zero(), dv));
    work += closing * closing;
  }
  let quadratic = 0;
  for (const dv of delta.values()) quadratic += dot(dv, dv);
  const alpha = ((1 + p.ballE) * work) / quadratic;
  for (const [b, dv] of delta) b.v = add(b.v, scale(dv, alpha));
  for (const { a, b, n, closing } of contacts) {
    const j = p.mass * closing * alpha;
    pairFriction(a, b, n, j, p);
    emit("ball", a, b.id, j);
  }
}

function resolve(balls: Ball[], p: Profile, emit: Emit) {
  for (let iteration = 0; iteration < 128; iteration++) {
    let changed = false;
    const contacts: Contact[] = [];
    for (const [i, a] of balls.entries()) {
      if (a.state === "POCKETED") continue;
      if (boundary(a, p, emit)) changed = true;
      if (classify(a) === "POCKETED") continue;
      for (let k = 0; k < i; k++) {
        const b = balls[k];
        if (!b || b.state === "POCKETED" || Math.abs(a.p[2] - b.p[2]) >= D)
          continue;
        const x = b.p[0] - a.p[0],
          y = b.p[1] - a.p[1];
        if (Math.abs(x) > D + eps || Math.abs(y) > D + eps) continue;
        const length = Math.sqrt(x * x + y * y);
        if (length > D + eps) continue;
        if (length < 0.99 * D) throw Error("CCD penetration");
        const n: Vec = [x / length, y / length, 0];
        if (length < D - eps) {
          const shift = scale(n, (D - length) / 2);
          a.p = sub(a.p, shift);
          b.p = add(b.p, shift);
          changed = true;
        }
        const closing = dot(sub(a.v, b.v), n);
        if (closing > 1e-10) contacts.push({ a, b, n, closing });
      }
    }
    if (contacts.length) wave(contacts, p, emit);
    if (!changed && !contacts.length) {
      for (const b of balls) b.state = classify(b);
      return;
    }
  }
  throw Error("Contact convergence");
}

export function simulate(balls: Ball[], p: Profile, send: Emit) {
  let elapsed = 0;
  const emit: Emit = (kind, b, id, j) => send(kind, b, id, j, elapsed);
  resolve(balls, p, emit);
  function interval(dt: number, depth: number) {
    for (let step = 0; step < 48; step++) {
      const flown = freeFlight(balls, dt, p);
      elapsed += flown;
      dt -= flown;
      resolve(balls, p, emit);
      if (dt < 1e-14) return;
    }
    if (depth >= 8) throw Error("CCD iteration budget");
    interval(dt / 2, depth + 1);
    interval(dt / 2, depth + 1);
  }
  interval(1 / p.hz, 0);
}
