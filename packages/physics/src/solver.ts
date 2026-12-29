import {
  type Ball,
  type Profile,
  type Vec,
  add,
  sub,
  scale,
  dot,
  norm,
  classify,
  zero,
  gravity,
  inactive,
  sizeOf,
  bulk,
} from "./model.js";
import { advance } from "./cloth.js";
import {
  around,
  gap,
  inside,
  overWell,
  rim,
  type Segment,
  type Table,
  tableOf,
  frameMargin,
  beyondFrame,
} from "./table.js";
import { plane, bed, pairFriction, rebound } from "./impact.js";
import {
  clusters,
  closingSpeed,
  compress,
  nearby,
  type Link,
} from "./cluster.js";

export type Event = {
  tick: number;
  withinTick?: number;
  z?: number;
  x?: number;
  y?: number;
  otherZ?: number;
  otherX?: number;
  otherY?: number;
  type:
    | "bed"
    | "jump"
    | "off"
    | "strike"
    | "ball"
    | "rail"
    | "jaw"
    | "liner"
    | "lip"
    | "fall"
    | "pocket"
    // A power destroyed the ball.
    | "burst"
    // The tip slipped over the white.
    | "miscue"
    // The arm left in a pocket sent the ball back, or its ice broke.
    | "swat"
    | "thaw"
    // A ball went over the mine that the tank left.
    | "mine"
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
function root(
  x: number,
  y: number,
  u: number,
  v: number,
  r: number,
  z = 0,
  w = 0,
) {
  const b = x * u + y * v + z * w;
  if (b >= 0) return 1;
  const c = x * x + y * y + z * z - r * r;
  if (c <= 2 * r * eps) return 1; // already in the active contact set
  const a = u * u + v * v + w * w,
    disc = b * b - a * c;
  return disc > 0 ? c / (-b + Math.sqrt(disc)) : 1;
}

function wallTime(
  R: number,
  s: Segment,
  x: number,
  y: number,
  u: number,
  v: number,
  z = 0,
  w = 0,
) {
  const dx = x - s.a[0],
    dy = y - s.a[1];
  const [a, b] = s.axis;
  const l = dx * a + dy * b,
    d = dx * b - dy * a,
    rate = u * b - v * a;
  let f = 1;
  if (z || w) {
    const t = root(d, 0, rate, 0, R, z, w);
    const hit = l + (u * a + v * b) * t;
    if (hit >= 0 && hit <= s.length) f = t;
  } else if (Math.abs(d) > R + eps && d * rate < 0) {
    const t = (Math.sign(d) * R - d) / rate;
    const hit = l + (u * a + v * b) * t;
    if (t < 1 && hit >= 0 && hit <= s.length) f = t;
  }
  return Math.min(
    f,
    root(dx, dy, u, v, R, z, w),
    root(x - s.b[0], y - s.b[1], u, v, R, z, w),
  );
}
const nearEdge = (
  { radius: R, halfLength, halfWidth }: Table,
  x: number,
  y: number,
  travel: number,
) =>
  Math.abs(x) + travel > halfLength - R - 0.001 ||
  Math.abs(y) + travel > halfWidth - R - 0.001 ||
  Math.abs(x) + Math.abs(y) + travel * 1.42 > halfLength + halfWidth - 0.115;
// A ball larger than the pockets only meets the straight line of the cushions.
// They touch it below its centre, so nearer to it than its radius.
export function girth(b: Ball, { radius, cushion }: Table) {
  const R = radius * sizeOf(b);
  return R > cushion ? Math.sqrt(R * R - (R - cushion) ** 2) : R;
}
const sides = [
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
] as const;
function freeFlight(balls: Ball[], dt: number, p: Profile) {
  const table = tableOf(p);
  const {
    radius: R,
    diameter,
    railTop: top,
    halfLength,
    halfWidth,
    pockets,
  } = table;
  // Split at exact descending cloth contact before sweeping the chord.
  if (p.dynamic)
    for (const b of balls) {
      if (b.state !== "AIRBORNE" && b.state !== "FALLING") continue;
      const h = b.p[2] - (b.state === "AIRBORNE" ? R * sizeOf(b) : -0.09);
      const vz = b.v[2],
        speed = Math.sqrt(Math.max(0, vz * vz + 2 * gravity * h));
      const time = vz >= 0 ? (vz + speed) / gravity : (2 * h) / (speed - vz);
      if (time > 1e-14) dt = Math.min(dt, time);
    }
  let fraction = 1;
  const paths = balls.map((b) => {
    if (b.state === "REST" || inactive(b)) return null;
    const end = { ...b, p: [...b.p] as Vec, v: [...b.v] as Vec };
    advance(end, dt, p);
    const x = b.p[0],
      y = b.p[1],
      u = end.p[0] - x,
      v = end.p[1] - y;
    const w = end.p[2] - b.p[2];
    if (b.k !== undefined) {
      const r = girth(b, table);
      for (const [i, sign] of sides) {
        const room = (i ? halfWidth : halfLength) - r - sign * b.p[i],
          rate = sign * (i ? v : u);
        if (room > eps && rate > room)
          fraction = Math.min(fraction, room / rate);
      }
    } else if (nearEdge(table, x, y, Math.abs(u) + Math.abs(v))) {
      if (p.dynamic && b.state === "AIRBORNE") {
        for (const [pos, dr, limit] of [
          [x, u, halfLength + frameMargin],
          [y, v, halfWidth + frameMargin],
        ] as const) {
          if (Math.abs(pos + dr) > limit && Math.abs(pos) < limit)
            fraction = Math.min(fraction, (Math.sign(dr) * limit - pos) / dr);
        }
      }
      const z = Math.max(0, b.p[2] - top);
      const dw = Math.max(0, end.p[2] - top) - z;
      if (p.dynamic && w && (b.p[2] - top) * (end.p[2] - top) < 0)
        fraction = Math.min(fraction, (top - b.p[2]) / w);

      for (const s of around(table, x, y, Math.abs(u) + Math.abs(v)))
        fraction = Math.min(fraction, wallTime(R, s, x, y, u, v, z, dw));
      // Where it crosses the round edge of a hole, going in or coming out.
      for (const h of pockets) {
        const { d, n } = rim(h, b.p);
        if (Math.abs(d) <= eps || d < -Math.abs(u) - Math.abs(v)) continue;
        const own = b.pocket === h.id;
        if (d < 0 ? !own && b.pocket !== null : !own) continue;
        const far = h.round - d,
          along = -(u * n[0] + v * n[1]) * far,
          a = u * u + v * v,
          c = far * far - h.round * h.round,
          disc = along * along - a * c;
        if (a < 1e-24 || disc <= 0) continue;
        const t =
          (d < 0 ? -along - Math.sqrt(disc) : -along + Math.sqrt(disc)) / a;
        if (t > 0 && t < 1) fraction = Math.min(fraction, t);
      }
    }
    return { end, u, v, w };
  });
  for (const [i, a] of balls.entries()) {
    if (inactive(a)) continue;
    const pa = paths[i];
    for (let k = 0; k < i; k++) {
      const b = balls[k],
        pb = paths[k];
      if (
        !b ||
        inactive(b) ||
        (!p.dynamic && Math.abs(a.p[2] - b.p[2]) >= diameter) ||
        (!pa && !pb)
      )
        continue;
      const D =
        a.k === undefined && b.k === undefined
          ? table.diameter
          : R * (sizeOf(a) + sizeOf(b));
      const x = a.p[0] - b.p[0],
        u = (pa?.u ?? 0) - (pb?.u ?? 0);
      if (Math.abs(x) > D + Math.abs(u)) continue;
      const y = a.p[1] - b.p[1],
        v = (pa?.v ?? 0) - (pb?.v ?? 0);
      if (Math.abs(y) <= D + Math.abs(v))
        fraction = Math.min(
          fraction,
          root(
            x,
            y,
            u,
            v,
            D,
            p.dynamic ? a.p[2] - b.p[2] : 0,
            p.dynamic ? (pa?.w ?? 0) - (pb?.w ?? 0) : 0,
          ),
        );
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

function boundary(b: Ball, p: Profile, emit: Emit, still = 0, slack = eps) {
  const table = tableOf(p);
  const { railTop: top, pockets } = table,
    R = table.radius * sizeOf(b);
  let changed = false;
  // A rim rebound may pass its apex within one tick above the shelf.
  if (p.dynamic && b.pocket !== null && b.p[2] > R) {
    b.pocket = null;
    b.state = "AIRBORNE";
    changed = true;
  }
  if (p.dynamic && b.pocket === null) {
    // A launch below spatial resolution has no resolvable flight interval.
    if (b.p[2] <= R + 1e-13 && b.v[2] > 0 && b.v[2] < 1e-6) {
      b.p[2] = R;
      b.v[2] = 0;
    }
    if (
      b.k === undefined &&
      !inside(table, b.p) &&
      !overWell(table, b.p) &&
      (beyondFrame(table, b.p) || (b.p[2] <= top + R && b.v[2] <= 0))
    ) {
      emit("off", b, null, 0);
      b.state = "OFF_TABLE";
      b.v = zero();
      b.w = zero();
      return true;
    }
    if (
      b.p[2] <= R + 1e-12 &&
      b.v[2] < 0 &&
      (b.k !== undefined || !overWell(table, b.p))
    ) {
      b.p[2] = R;
      if (norm(b.v) < still) b.v = zero();
      else emit("bed", b, null, bed(b, p));
      changed = true;
    }
  }
  if (b.k !== undefined) {
    const r = girth(b, table);
    for (const [i, sign] of sides) {
      const room = (i ? table.halfWidth : table.halfLength) - r - sign * b.p[i];
      if (room > eps) continue;
      if (room < -eps) {
        b.p[i] += sign * room;
        changed = true;
      }
      if (sign * b.v[i] <= 1e-10) continue;
      const n: Vec = i ? [0, -sign, 0] : [-sign, 0, 0];
      emit("rail", b, null, plane(b, n, p.railE, p.railMu, p));
      changed = true;
    }
    return changed;
  }
  if (!nearEdge(table, b.p[0], b.p[1], 0)) return changed;
  for (const s of around(table, b.p[0], b.p[1], 0)) {
    const delta = gap(s, b.p);
    if (p.dynamic) delta[2] = Math.max(0, b.p[2] - top);
    const l = norm(delta);
    if (l > R + eps) continue;
    const n = scale(delta, 1 / l);
    if (l < R - eps) {
      b.p = add(b.p, scale(n, R - l));
      changed = l < R - slack || changed;
    }
    if (norm(b.v) < still && dot(b.v, n) < -1e-10) {
      b.v = zero();
      changed = true;
    } else if (dot(b.v, n) < -1e-10) {
      const j =
        p.dynamic && b.p[2] > R + eps
          ? plane(
              b,
              n,
              s.kind === "rail" ? p.railE : p.jawE,
              s.kind === "rail" ? p.railMu : p.jawMu,
              p,
            )
          : rebound(b, n, p, b.pocket === null ? s.kind : "liner");
      emit(s.kind, b, s.id, j);
      changed = true;
    }
  }
  for (const h of pockets) {
    const { d, n: out } = rim(h, b.p);
    if (d < -R) continue;
    if (
      b.pocket === null &&
      b.p[2] <= R + eps &&
      b.v[2] <= 0 &&
      d >= -eps &&
      (d > eps || dot(b.v, out) > 0)
    ) {
      b.pocket = h.id;
      b.state = "FALLING";
      emit("fall", b, h.id, 0);
    }
    if (b.pocket !== h.id) continue;
    if (p.dynamic && b.p[2] > 0 && d <= R) {
      // Upper quarter of the rounded centre-space rim at the shelf edge.
      const d3 = Math.hypot(d, b.p[2]);
      if (d3 < R - 1e-13 && d3 > 1e-12) {
        const normal: Vec = [(out[0] * d) / d3, (out[1] * d) / d3, b.p[2] / d3];
        // Project out of the rim at fixed mechanical energy before restitution.
        const lift = (R - d3) * normal[2];
        const speed2 = dot(b.v, b.v);
        const cost = 2 * gravity * lift;
        if (cost > speed2) {
          // Wall friction may have spent the energy of the fall. Rise as far as
          // it allows and clear the rest of the rim towards the well.
          b.p[2] += speed2 / (2 * gravity);
          const depth = Math.sqrt(Math.max(0, R * R - b.p[2] ** 2));
          b.p = add(b.p, scale(out, depth - d));
          b.v = zero();
        } else {
          // The edge only pushes along its normal: the work of the lift comes
          // out of that part of the speed. Taking it from the whole of it held
          // slow balls on the edge for seconds.
          const into = dot(b.v, normal),
            along = sub(b.v, scale(normal, into)),
            rest = into * into - cost;
          b.v =
            rest >= 0
              ? add(along, scale(normal, Math.sign(into) * Math.sqrt(rest)))
              : scale(
                  along,
                  Math.sqrt(Math.max(0, 1 + rest / (dot(along, along) || 1))),
                );
          b.p = add(b.p, scale(normal, R - d3));
        }
        if (dot(normal, b.v) < 0)
          emit("lip", b, h.id, plane(b, normal, p.linerE, p.linerMu, p));
        changed = d3 < R - eps || changed;
      }
      if (d <= eps && dot(b.v, out) < 0 && b.p[2] >= R - eps) {
        b.p[2] = R;
        b.pocket = null;
        b.state = classify(b, R);
        return true;
      }
    }
    if (d < 0) b.p = add(b.p, scale(out, -d));
    if (d <= eps && dot(b.v, out) < 0) {
      emit("lip", b, h.id, rebound(b, out, p, "lip"));
      changed = true;
    }
    if (p.dynamic && b.p[2] >= R && b.v[2] > 0) {
      b.pocket = null;
      b.state = "AIRBORNE";
      changed = true;
      continue;
    }
    if (b.p[2] <= -h.depth + (p.dynamic ? 1e-12 : 0)) {
      if (p.dynamic) b.p[2] = -h.depth;
      emit("pocket", b, h.id, 0);
      b.state = "POCKETED";
      b.v = zero();
      b.w = zero();
    }
  }
  return changed;
}

type Contact = Omit<Link, "gap">;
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
  for (const [b, dv] of delta) quadratic += dot(dv, dv) / bulk(b);
  const alpha = ((1 + p.ballE) * work) / quadratic;
  for (const [b, dv] of delta) b.v = add(b.v, scale(dv, alpha / bulk(b)));
  for (const { a, b, n, closing } of contacts) {
    const j = p.mass * closing * alpha;
    pairFriction(a, b, n, j, p);
    emit("ball", a, b.id, j);
  }
}

// Isolated pairs keep the exact impulse. Touching groups transmit a wave.
// Imperceptible residual motion and late iterations use the bounded impulse.
function collide(links: Link[], p: Profile, emit: Emit, iteration: number) {
  const simple: Contact[] = [];
  for (const group of clusters(links)) {
    const touching = group.filter((c) => c.gap <= 0 && c.closing > 1e-10);
    if (
      group.length === 1 ||
      iteration >= 16 ||
      touching.every((c) => c.closing < 0.001)
    ) {
      simple.push(...touching);
      continue;
    }
    const impulses = compress(group, p);
    for (const [i, { a, b, n }] of group.entries()) {
      const j = impulses[i] ?? 0;
      if (j <= 0) continue;
      pairFriction(a, b, n, j, p);
      emit("ball", a, b.id, j);
    }
  }
  if (simple.length) wave(simple, p, emit);
}

// `spent` is what this tick has already iterated: a jam that keeps coming back
// within one tick starts from its last stage.
function resolve(balls: Ball[], p: Profile, emit: Emit, spent: number) {
  const { radius: R, diameter } = tableOf(p);
  for (let iteration = 0; iteration < 512; iteration++) {
    const late = spent > 160 ? 384 + iteration : iteration,
      // It keeps growing, so that no jam can abort a stroke.
      give = 2 ** ((late - 384) / 32),
      still =
        late < 128 ? 0 : late < 256 ? 0.001 : late < 384 ? 0.02 : 0.1 * give,
      // Three balls squeezed into a mouth may leave no exact place for all. A
      // thousandth of a millimetre is then enough.
      slack = late < 384 ? eps : Math.min(1e-4, 1e-6 * give);
    let changed = false;
    const links: Link[] = [];
    let closing = false;
    for (const [i, a] of balls.entries()) {
      if (inactive(a)) continue;
      if (boundary(a, p, emit, still, slack)) changed = true;
      if (inactive(a)) continue;
      for (let k = 0; k < i; k++) {
        const b = balls[k];
        if (!b || inactive(b)) continue;
        const even = a.k === undefined && b.k === undefined,
          D = even ? diameter : R * (sizeOf(a) + sizeOf(b));
        if (Math.abs(a.p[2] - b.p[2]) >= D + (p.dynamic ? eps : 0)) continue;
        const x = b.p[0] - a.p[0],
          y = b.p[1] - a.p[1];
        if (Math.abs(x) > D + nearby || Math.abs(y) > D + nearby) continue;
        const z = p.dynamic ? b.p[2] - a.p[2] : 0;
        const length = Math.sqrt(x * x + y * y + z * z);
        if (length > D + nearby) continue;
        if (length < 0.99 * D) throw Error("CCD penetration");
        let n: Vec = [x / length, y / length, z / length];
        if (!even) {
          // The cloth holds both balls: they push each other along it.
          const flat = Math.hypot(x, y);
          if (
            a.p[2] <= R * sizeOf(a) + eps &&
            b.p[2] <= R * sizeOf(b) + eps &&
            flat > eps
          )
            n = [x / flat, y / flat, 0];
          if (length < D - eps) {
            // The large one hardly gives way.
            const near = Math.sqrt(Math.max(0, D * D - z * z)),
              missing = flat > eps ? near - flat : 0,
              part = a.k === undefined ? 0.8 : 0.2,
              way: Vec = flat > eps ? [x / flat, y / flat, 0] : [1, 0, 0];
            a.p = sub(a.p, scale(way, missing * part));
            b.p = add(b.p, scale(way, missing * (1 - part)));
            changed = missing > eps || changed;
          }
        } else if (length < D - eps) {
          const shift = scale(n, (D - length) / 2);
          if (p.dynamic && z !== 0) {
            if (a.pocket === null && a.p[2] - shift[2] < R) {
              a.p[2] = R;
              b.p[2] += shift[2] * 2;
              shift[2] = 0;
            } else if (b.pocket === null && b.p[2] + shift[2] < R) {
              b.p[2] = R;
              a.p[2] -= shift[2] * 2;
              shift[2] = 0;
            }
          }
          a.p = sub(a.p, shift);
          b.p = add(b.p, shift);
          changed = length < D - slack || changed;
        }
        const gap = length > D + eps ? length - D : 0;
        links.push({ a, b, n, gap, closing: 0 });
      }
    }
    // A ball wedged between another one and a jaw sheds its last speed over
    // thousands of ever weaker bounces. Below 1 mm/s the pair has stopped. Two
    // that fill a mouth side by side need more: what is left after so many
    // bounces inside one tick is lost in the jam.
    if (still) {
      for (const { a, b, n, gap } of links)
        if (
          gap <= 0 &&
          closingSpeed(a, b, n) > 1e-10 &&
          norm(a.v) < still &&
          norm(b.v) < still
        ) {
          a.v = zero();
          b.v = zero();
        }
    }
    // Boundary impulses may have changed velocities after a pair was listed.
    for (const c of links) {
      c.closing = closingSpeed(c.a, c.b, c.n);
      if (c.gap <= 0 && c.closing > 1e-10) closing = true;
    }
    if (closing) collide(links, p, emit, iteration);
    if (!changed && !closing) {
      for (const b of balls) b.state = classify(b, R);
      return iteration;
    }
  }
  throw Error("Contact convergence");
}

export function simulate(balls: Ball[], p: Profile, send: Emit) {
  let elapsed = 0;
  const emit: Emit = (kind, b, id, j) => send(kind, b, id, j, elapsed);
  let spent = resolve(balls, p, emit, 0);
  function interval(dt: number, depth: number) {
    for (let step = 0; step < 48; step++) {
      const flown = freeFlight(balls, dt, p);
      elapsed += flown;
      dt -= flown;
      spent += resolve(balls, p, emit, spent);
      if (dt < 1e-14) return;
    }
    if (depth >= 8) throw Error("CCD iteration budget");
    interval(dt / 2, depth + 1);
    interval(dt / 2, depth + 1);
  }
  interval(1 / p.hz, 0);
}
