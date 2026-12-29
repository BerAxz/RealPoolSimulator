import {
  type Ball,
  type Profile,
  type Vec,
  classify,
  inactive,
  norm,
  radiusOf,
  sizeOf,
  sub,
  zero,
} from "./model.js";
import { type Emit, girth } from "./solver.js";
import { burst as shatter, spells } from "./spells.js";
import { tableOf } from "./table.js";

// What a power does to the balls. It lives in the engine, by ticks, so the
// bot, the server and every screen get the same shot, and what is drawn only
// follows it. A shot without a power never reaches this file.
export const powers = [
  "giant",
  "tiger",
  "fire",
  "ninjas",
  "kraken",
  "hole",
  "ice",
  "thunder",
  "fans",
  "tilt",
  "tank",
] as const;
export type PowerKind = (typeof powers)[number];
// What a power has chosen, where and when: a ball, and the pocket it is meant
// for or -1.
export type Mark = {
  id: number;
  x: number;
  y: number;
  yaw: number;
  age: number;
  hole: number;
};
export type Power = {
  kind: PowerKind;
  // Ticks since the cue touched the white.
  age: number;
  // Where the white was and what the cue gave it, kept until it is let go.
  at: Vec;
  v: Vec;
  w: Vec;
  // Balls it has already dealt with.
  done: number[];
  // Tick of the last chapter: the giant shrinks, the tiger leaves the table.
  end: number | null;
  marks: Mark[];
};
// Seconds of each chapter. The drawing reads them too.
export const giant = {
  hold: 1,
  grow: 0.5,
  // Ordinary radii.
  size: 3,
  roll: 6,
  shrink: 0.4,
  slow: 0.55,
  least: 5,
  // It lands with a blow that throws whatever is around it.
  blow: 4,
  reach: 0.75,
  // What it holds against a cushion breaks.
  most: 7,
};
export const tiger = {
  // It comes out and roars, then runs.
  roar: 2,
  speed: 3.4,
  // The white follows it.
  lead: 0.12,
  // Half the width of its paws and of the wind that throws the rest aside.
  paw: 0.1,
  wind: 0.32,
  most: 6,
  legs: 2,
  leave: 0.5,
};
// The way of the tiger over the table: along the cue and, like a ball, back
// from the first cushion it reaches. Every leg starts where the last one ends.
export type Leg = {
  x: number;
  y: number;
  yaw: number;
  from: number;
  long: number;
};
export function trail(
  at: Vec,
  yaw: number,
  t: { halfLength: number; halfWidth: number },
): Leg[] {
  const legs: Leg[] = [];
  let [x, y] = at,
    a = yaw,
    from = 0;
  for (let i = 0; i < tiger.legs; i++) {
    const c = Math.cos(a),
      s = Math.sin(a);
    const tx = c ? (Math.sign(c) * t.halfLength - x) / c : Infinity,
      ty = s ? (Math.sign(s) * t.halfWidth - y) / s : Infinity;
    const long = Math.max(0, Math.min(tx, ty));
    legs.push({ x, y, yaw: a, from, long });
    x += long * c;
    y += long * s;
    from += long;
    a = tx < ty ? Math.atan2(s, -c) : Math.atan2(-s, c);
  }
  return legs;
}
// What some powers leave on the table for the next stroke, whoever plays it.
export type Trace = {
  kind: "ice" | "kraken" | "hole" | "tilt" | "tank";
  // Balls still inside their ice.
  ids: number[];
  // Centre of the puddle, of what is left of the black hole or of the mine.
  x: number;
  y: number;
  // Where the table leans to.
  yaw: number;
  // Pocket with the arm. For the mine, 0 until it goes off and then -1.
  hole: number;
};
export const heading = ({ v }: Power) => Math.atan2(v[1], v[0]);

export function awake(kind: PowerKind, white: Ball, p: Profile): Power {
  const power: Power = {
    kind,
    age: 0,
    at: [...white.p],
    v: [...white.v],
    w: [...white.w],
    done: [],
    end: null,
    marks: [],
  };
  still(white, p);
  return power;
}
function still(b: Ball, p: Profile) {
  b.v = zero();
  b.w = zero();
  b.p[2] = radiusOf(p) * sizeOf(b);
  b.state = classify(b, radiusOf(p));
}
// One tick, before the engine moves the balls. Returns whether it goes on.
export function act(power: Power, balls: Ball[], p: Profile, emit: Emit) {
  const white = balls[0];
  if (!white) return false;
  power.age++;
  const { kind } = power;
  return (kind === "giant" ? swell : kind === "tiger" ? hunt : spells[kind])(
    power,
    white,
    balls,
    p,
    emit,
  );
}

function swell(
  power: Power,
  white: Ball,
  balls: Ball[],
  p: Profile,
  emit: Emit,
) {
  const { hz } = p,
    R = radiusOf(p),
    table = tableOf(p),
    { age } = power;
  const start = giant.hold * hz,
    ready = start + giant.grow * hz;
  if (age <= ready) {
    if (age > start) {
      const next = Math.min(
        giant.size,
        sizeOf(white) + ((giant.size - 1) * 1.15) / (giant.grow * hz),
      );
      const seat = { ...white, k: next };
      const r = girth(seat, table);
      const x = Math.max(
          r - table.halfLength,
          Math.min(table.halfLength - r, white.p[0]),
        ),
        y = Math.max(
          r - table.halfWidth,
          Math.min(table.halfWidth - r, white.p[1]),
        );
      let room = true;
      for (const b of balls) {
        if (!b.id || inactive(b)) continue;
        const dx = b.p[0] - x,
          dy = b.p[1] - y,
          far = Math.hypot(dx, dy) || 1e-9;
        if (Math.hypot(far, R * next - b.p[2]) < R * (next + 1) + 1e-6)
          room = false;
        // It makes room for itself. The turn keeps a ball from being held
        // against a cushion.
        const reach = 2 * R * Math.sqrt(next) + 0.012;
        if (b.pocket === null && far < reach && norm(b.v) < 0.5) {
          const out = 0.9;
          b.v = [
            (out * (dx - 0.45 * dy)) / far,
            (out * (dy + 0.45 * dx)) / far,
            b.v[2],
          ];
          b.state = classify(b, R);
        }
      }
      if (room) {
        white.k = next;
        white.p = [x, y, R * next];
      }
    }
    still(white, p);
    if (age === ready) {
      // Rolling from the first moment, in the direction of the cue.
      const flat = Math.hypot(power.v[0], power.v[1]) || 1e-9,
        k = Math.max(giant.least, flat) / flat,
        own = R * sizeOf(white);
      white.v = [power.v[0] * k, power.v[1] * k, 0];
      white.w = [-white.v[1] / own, white.v[0] / own, 0];
      white.state = classify(white, R);
      for (const b of balls) {
        if (!b.id || inactive(b) || b.pocket !== null) continue;
        const dx = b.p[0] - white.p[0],
          dy = b.p[1] - white.p[1],
          far = Math.hypot(dx, dy) || 1e-9;
        if (far > giant.reach) continue;
        const out = giant.blow * (1 - far / giant.reach) + 0.6;
        b.v = [b.v[0] + (out * dx) / far, b.v[1] + (out * dy) / far, b.v[2]];
        b.state = classify(b, R);
      }
    }
    return true;
  }
  if (white.k !== undefined)
    for (const b of balls) {
      if (!b.id || inactive(b) || b.pocket !== null) continue;
      if (power.done.length >= giant.most) break;
      const d = Math.hypot(...sub(b.p, white.p));
      const edge = Math.min(
        table.halfLength - Math.abs(b.p[0]),
        table.halfWidth - Math.abs(b.p[1]),
      );
      if (d > R * (1 + white.k) + 0.003 || edge > R + 0.012 || edge < 0)
        continue;
      power.done.push(b.id);
      shatter(b, emit);
    }
  if (
    power.end === null &&
    (age > ready + giant.roll * hz || norm(white.v) < giant.slow)
  )
    power.end = age;
  if (power.end === null) return true;
  const left = 1 - (age - power.end) / (giant.shrink * hz);
  if (white.k !== undefined) {
    const before = white.k,
      k = Math.min(before, 1 + (giant.size - 1) * Math.max(0, left));
    // It stays on the cloth, or in the air at the same height above it.
    white.p[2] -= R * (before - k);
    if (k > 1) white.k = k;
    else {
      delete white.k;
      if (white.p[2] < R + 1e-9) white.p[2] = R;
    }
    white.state = classify(white, R);
  }
  return left > 0;
}

function hunt(
  power: Power,
  white: Ball,
  balls: Ball[],
  p: Profile,
  emit: Emit,
) {
  const { hz } = p,
    R = radiusOf(p),
    { age, at } = power;
  const start = tiger.roar * hz,
    free = start + tiger.lead * hz;
  if (age < free) still(white, p);
  if (age === free) {
    white.v = [...power.v];
    white.w = [...power.w];
    white.state = classify(white, R);
  }
  if (age <= start) return true;
  const front = ((age - start) / hz) * tiger.speed,
    legs = trail(at, heading(power), tableOf(p));
  const leg = legs.findLast((l) => front >= l.from) ?? legs[0];
  if (!leg) return false;
  const cx = Math.cos(leg.yaw),
    cy = Math.sin(leg.yaw),
    reach = front - leg.from,
    long = legs.reduce((n, l) => n + l.long, 0);
  for (const b of balls) {
    if (!b.id || inactive(b) || b.pocket !== null || power.done.includes(b.id))
      continue;
    const dx = b.p[0] - leg.x,
      dy = b.p[1] - leg.y,
      along = dx * cx + dy * cy,
      side = dy * cx - dx * cy,
      off = Math.abs(side);
    if (along < 0 || along > reach || along < reach - 0.3 || off > tiger.wind)
      continue;
    const broken = power.done.filter((id) => id < 0).length;
    if (off < tiger.paw && broken < tiger.most) {
      // Negative numbers count what it destroyed.
      power.done.push(b.id, -b.id);
      shatter(b, emit);
      continue;
    }
    power.done.push(b.id);
    const near = 1 - Math.max(0, off - tiger.paw) / (tiger.wind - tiger.paw),
      out = (side < 0 ? -1 : 1) * (1.4 + 3 * near),
      on = 0.8 + 1.6 * near;
    b.v = [b.v[0] + on * cx - out * cy, b.v[1] + on * cy + out * cx, b.v[2]];
    b.state = classify(b, R);
  }
  if (front < long) return true;
  power.end ??= age;
  return age < power.end + tiger.leave * hz;
}
