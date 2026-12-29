import {
  type Ball,
  classify,
  inactive,
  norm,
  type Profile,
  radiusOf,
  zero,
} from "./model.js";
import type { Mark, Power, Trace } from "./powers.js";
import type { Emit } from "./solver.js";
import { tableOf } from "./table.js";

// The rest of the powers. Times in seconds, lengths in metres. The drawing
// reads these numbers too, so that both agree without sending anything else.
export const fire = {
  // It lights up, then leaves with at least this speed.
  charge: 0.9,
  least: 6.5,
  most: 5,
  // Balls near its way are thrown aside by the heat.
  wind: 0.2,
  blow: 3.6,
  last: 4,
  slow: 1,
};
export const ninjas = {
  first: 0.5,
  every: 0.28,
  // From the smoke to the blow of the cue.
  aim: 0.6,
  count: 6,
  after: 0.4,
  // They only care for what is near the line of the cue.
  lane: 0.32,
};
export const kraken = {
  // The arms look for a ball, close on it, lift it over the others and let it
  // fall in their pocket.
  choose: 0.5,
  grab: 1.2,
  lift: 0.35,
  carry: 0.95,
  // Each one a little after the last, at its own height.
  every: 0.16,
  high: 0.17,
  step: 0.07,
  far: 1.1,
  lane: 0.4,
};
export const hole = {
  // Ticks between two pulls. Balls that touch would otherwise bounce on every
  // tick without end.
  beat: 8,
  // Only the closest ones feel it: the others make way as those leave.
  grip: 8,
  // It opens, and then swallows one ball at a time.
  first: 0.5,
  every: 0.22,
  // The white goes on its way and opens where it touches the first ball.
  leave: 0.4,
  travel: 1.4,
  pull: 2.4,
  reach: 0.62,
  most: 5,
  blow: 2.2,
};
export const ice = {
  breath: 0.3,
  // Speed of the frost along the line, and how it widens.
  front: 2.8,
  narrow: 0.09,
  widen: 0.09,
  leave: 1.5,
  least: 5,
  // What a frozen ball stands, and how far the crack jumps to another one.
  bear: 0.22,
  jump: 0.21,
  most: 8,
  last: 3.5,
};
export const thunder = {
  first: 0.8,
  // Under three flashes per second, for whoever is sensitive to them.
  every: 0.35,
  // How far it jumps from one ball to the next.
  jump: 0.42,
  most: 6,
  blast: 0.24,
  blow: 1.7,
};

export const fans = {
  // The pockets open like a mouth, with a turbine inside each one.
  open: 1,
  // The stroke of the player leaves with the turbines already at full speed.
  leave: 1.25,
  last: 4,
  // How far they pull from, and where they lift a ball off the cloth.
  reach: 0.4,
  size: 0.15,
  pull: 1.6,
  beat: 8,
  most: 5,
  // The way of a ball into the turbine.
  lift: 0.16,
  carry: 0.42,
  high: 0.12,
};
export const tilt = {
  // Two hands take the table by one end and lift it.
  grab: 0.9,
  up: 0.7,
  hold: 1.9,
  down: 0.6,
  // Four degrees, and a quarter of one that nobody puts right afterwards.
  angle: (4 * Math.PI) / 180,
  left: (0.25 * Math.PI) / 180,
  beat: 8,
};
export const tank = {
  // It comes down by parachute over the white, which waits inside.
  land: 1.3,
  thump: 0.27,
  push: 1.1,
  // One shell on the line of the cue and one to each side.
  first: 2.4,
  every: 0.8,
  shells: 3,
  spread: (7 * Math.PI) / 180,
  speed: 6.5,
  // What it breaks where it goes off, and what it throws aside.
  heart: 0.1,
  each: 2,
  reach: 0.4,
  blow: 2.4,
  // The white is the last shell, with the stroke of the player.
  last: 1,
  least: 5,
  after: 0.7,
};
// Where the turret looks for each shell, from the line of the cue.
export const swing = (n: number) => [0, tank.spread, -tank.spread][n] ?? 0;
// How far the table leans at an instant, from 0 to 1.
export function leaning(t: number) {
  const { grab, up, hold, down } = tilt,
    ease = (k: number) => {
      const x = Math.max(0, Math.min(1, k));
      return x * x * (3 - 2 * x);
    };
  return ease((t - grab) / up) * (1 - ease((t - grab - up - hold) / down));
}
export const tiltEnd = tilt.grab + tilt.up + tilt.hold + tilt.down;
// The corner that is closest to where the cue points.
export function corner(
  { at, v }: Pick<Power, "at" | "v">,
  p: { table: number },
) {
  const aim = Math.atan2(v[1], v[0]);
  let best = { hole: -1, yaw: aim, off: Infinity };
  for (const h of tableOf(p).pockets) {
    if (!h.out[0]) continue;
    const yaw = Math.atan2(h.center[1] - at[1], h.center[0] - at[0]),
      off = Math.abs(Math.atan2(Math.sin(yaw - aim), Math.cos(yaw - aim)));
    if (off < best.off)
      best = {
        off,
        hole: h.id,
        // From the middle of the table, so that both cushions lead there.
        yaw: Math.atan2(h.center[1], h.center[0]),
      };
  }
  return best;
}
export const trace = {
  // Ice left for the next player: how many balls at least, the speed that
  // breaks it and what goes through.
  frozen: 3,
  bear: 0.22,
  through: 0.4,
  // The arm that stays in a pocket, and the puddle in front of it.
  guard: 0.15,
  blow: 1.3,
  puddle: 0.24,
  ahead: 0.24,
  drag: 1.9,
  // What is left of the black hole only bends the way of what moves near.
  bend: 0.36,
  pull: 1.5,
  // The mine breaks nothing: it throws whatever is around it.
  touch: 0.045,
  mine: 0.42,
  boom: 2.3,
};
// What a power leaves behind when it ends.
export function leave(power: Power, balls: Ball[], p: Profile): Trace | null {
  const { kind, marks } = power,
    none = { ids: [], x: 0, y: 0, yaw: 0, hole: -1 };
  if (kind === "ice") {
    const ids = marks
      .map((m) => m.id)
      .filter((id) => balls.some((b) => b.id === id && present(b)));
    const more = balls
      .filter((b) => present(b) && !ids.includes(b.id) && norm(b.v) < 0.05)
      .sort((a, b) => aside(power, a) - aside(power, b) || a.id - b.id);
    while (ids.length < trace.frozen) {
      const next = more.shift();
      if (!next) break;
      ids.push(next.id);
    }
    return ids.length ? { ...none, kind, ids } : null;
  }
  if (kind === "kraken") {
    const { pockets } = tableOf(p),
      h = pockets[marks[0]?.hole ?? corner(power, p).hole];
    if (!h) return null;
    const far = h.shelf + h.round - trace.ahead - 0.06;
    return {
      ...none,
      kind,
      hole: h.id,
      x: h.center[0] + far * h.out[0],
      y: h.center[1] + far * h.out[1],
    };
  }
  if (kind === "hole") {
    const [core] = marks;
    return core ? { ...none, kind, x: core.x, y: core.y } : null;
  }
  if (kind === "tilt") return { ...none, kind, yaw: corner(power, p).yaw };
  if (kind === "tank") {
    const last = marks.at(-1),
      { halfLength, halfWidth } = tableOf(p),
      into = (x: number, most: number) => Math.max(-most, Math.min(most, x));
    return last
      ? {
          ...none,
          kind,
          x: into(last.x, halfLength - 0.16),
          y: into(last.y, halfWidth - 0.16),
          hole: 0,
        }
      : null;
  }
  return null;
}
// One tick of what was left. It only touches balls that are already moving.
export function linger(
  t: Trace,
  balls: Ball[],
  tick: number,
  p: Profile,
  emit: Emit,
) {
  const { hz } = p,
    R = radiusOf(p);
  if (t.kind === "ice") {
    for (const b of balls) {
      if (!t.ids.includes(b.id)) continue;
      if (!present(b) || norm(b.v) > trace.bear) {
        t.ids.splice(t.ids.indexOf(b.id), 1);
        if (!present(b)) continue;
        b.v = [b.v[0] * trace.through, b.v[1] * trace.through, 0];
        b.w = [-b.v[1] / R, b.v[0] / R, 0];
        b.p[2] = R;
        b.state = classify(b, R);
        emit("thaw", b, null, 0);
      } else halt(b, p);
    }
    return;
  }
  if (t.kind === "tank") {
    if (t.hole < 0) return;
    const foot = balls.find(
      (b) =>
        !inactive(b) &&
        b.pocket === null &&
        b.p[2] < 2 * R &&
        Math.hypot(b.v[0], b.v[1]) > 0.1 &&
        Math.hypot(b.p[0] - t.x, b.p[1] - t.y) < trace.touch,
    );
    if (!foot) return;
    t.hole = -1;
    emit("mine", foot, null, 0);
    for (const b of balls) {
      if (inactive(b) || b.pocket !== null) continue;
      const x = b.p[0] - t.x,
        y = b.p[1] - t.y,
        d = Math.hypot(x, y) || 1e-9;
      if (d > trace.mine) continue;
      const out = trace.boom * (1 - d / trace.mine) + 0.3;
      kick(b, (out * x) / d, (out * y) / d, p);
    }
    return;
  }
  const h = t.kind === "kraken" ? tableOf(p).pockets[t.hole] : undefined;
  for (const b of balls) {
    if (inactive(b) || b.pocket !== null || b.state === "REST") continue;
    const speed = Math.hypot(b.v[0], b.v[1]);
    if (speed < 0.02) continue;
    if (h) {
      const c = h.shelf + h.round,
        x = b.p[0] - h.center[0] - c * h.out[0],
        y = b.p[1] - h.center[1] - c * h.out[1],
        far = Math.hypot(x, y) || 1e-9;
      if (far < trace.guard && b.v[0] * x + b.v[1] * y < 0) {
        // Straight back to the middle of the table, not along the cushion.
        const back = 0.5 * speed + trace.blow;
        send(b, -h.out[0] * back, -h.out[1] * back, p);
        emit("swat", b, h.id, 0);
        continue;
      }
      if (
        b.state !== "AIRBORNE" &&
        Math.hypot(b.p[0] - t.x, b.p[1] - t.y) < trace.puddle
      ) {
        const k = 1 - trace.drag / hz;
        b.v = [b.v[0] * k, b.v[1] * k, b.v[2]];
        b.w = [b.w[0] * k, b.w[1] * k, b.w[2] * k];
        b.state = classify(b, R);
      }
      continue;
    }
    if (tick % 8 || b.state === "AIRBORNE") continue;
    if (t.kind === "tilt") {
      const push = (8 * 9.81 * Math.sin(tilt.left)) / hz;
      kick(b, push * Math.cos(t.yaw), push * Math.sin(t.yaw), p);
    } else {
      const x = t.x - b.p[0],
        y = t.y - b.p[1],
        far = Math.hypot(x, y) || 1e-9;
      if (far > trace.bend || far < 0.02) continue;
      const push = (8 * trace.pull * (1 - far / trace.bend)) / hz;
      kick(b, (push * x) / far, (push * y) / far, p);
    }
  }
}

type Spell = (
  power: Power,
  white: Ball,
  balls: Ball[],
  p: Profile,
  emit: Emit,
) => boolean;

function halt(b: Ball, p: Profile) {
  b.v = zero();
  b.w = zero();
  b.p[2] = radiusOf(p);
  b.state = classify(b, radiusOf(p));
}
export function burst(b: Ball, emit: Emit) {
  emit("burst", b, null, 0);
  b.state = "BROKEN";
  b.v = zero();
  b.w = zero();
}
const present = (b: Ball) => !!b.id && !inactive(b) && b.pocket === null;
function kick(b: Ball, x: number, y: number, p: Profile) {
  b.v = [b.v[0] + x, b.v[1] + y, b.v[2]];
  b.state = classify(b, radiusOf(p));
}
// Rolling from the first moment, so that it goes where it is sent.
function send(b: Ball, x: number, y: number, p: Profile) {
  const R = radiusOf(p);
  b.p[2] = R;
  b.v = [x, y, 0];
  b.w = [-y / R, x / R, 0];
  b.state = classify(b, R);
}
// The stroke that the player gave, at once or with more strength.
function release(power: Power, white: Ball, p: Profile, least = 0) {
  const flat = Math.hypot(power.v[0], power.v[1]);
  if (flat < least)
    send(
      white,
      (power.v[0] * least) / (flat || 1),
      (power.v[1] * least) / (flat || 1),
      p,
    );
  else {
    white.v = [...power.v];
    white.w = [...power.w];
    white.state = classify(white, radiusOf(p));
  }
}
function blast(
  x: number,
  y: number,
  reach: number,
  blow: number,
  balls: Ball[],
  p: Profile,
) {
  for (const b of balls) {
    if (!present(b)) continue;
    const dx = b.p[0] - x,
      dy = b.p[1] - y,
      far = Math.hypot(dx, dy) || 1e-9;
    if (far > reach) continue;
    const out = blow * (1 - far / reach) + 0.4;
    kick(b, (out * dx) / far, (out * dy) / far, p);
  }
}
// Along the line of the cue and away from it.
function lane({ at, v }: Power, b: Ball) {
  const flat = Math.hypot(v[0], v[1]) || 1e-9,
    c = v[0] / flat,
    s = v[1] / flat,
    x = b.p[0] - at[0],
    y = b.p[1] - at[1];
  return { along: x * c + y * s, side: y * c - x * s };
}
// Zero for what is on the line, more the further from it.
function aside(power: Power, b: Ball) {
  const { along, side } = lane(power, b);
  return along > 0 ? Math.abs(side) : Math.hypot(along, side) + 0.3;
}

const blaze: Spell = (power, white, balls, p, emit) => {
  const { hz } = p,
    { age, done } = power,
    R = radiusOf(p),
    start = Math.round(fire.charge * hz);
  if (age < start) {
    halt(white, p);
    return true;
  }
  if (age === start) release(power, white, p, fire.least);
  const speed = Math.hypot(white.v[0], white.v[1]);
  if (
    inactive(white) ||
    white.pocket !== null ||
    speed < fire.slow ||
    age > start + fire.last * hz
  )
    return false;
  const c = white.v[0] / speed,
    s = white.v[1] / speed,
    ahead = speed / hz;
  let burnt = done.filter((id) => id > 0).length;
  for (const b of balls) {
    if (!present(b)) continue;
    const dx = b.p[0] - white.p[0],
      dy = b.p[1] - white.p[1],
      along = dx * c + dy * s,
      side = dy * c - dx * s,
      near = Math.hypot(along - Math.max(0, Math.min(ahead, along)), side);
    // Nothing that is about to touch it is left to be touched.
    if (near < 2 * R + 0.012 && burnt < fire.most) {
      burnt++;
      done.push(b.id);
      burst(b, emit);
      continue;
    }
    if (near > fire.wind || along < 0 || done.includes(-b.id)) continue;
    // What lies on its line waits for it.
    if (Math.abs(side) < 2 * R + 0.012 && burnt < fire.most) continue;
    // Negative numbers were thrown aside. Each ball only once.
    done.push(-b.id);
    const out =
      fire.blow * (1 - 0.6 * (near / fire.wind)) * (side < 0 ? -1 : 1);
    kick(b, 0.8 * c - out * s, 0.8 * s + out * c, p);
  }
  return true;
};

// Where a cue would send the ball: the pocket that is open and near.
function shot(b: Ball, balls: Ball[], p: Profile) {
  const { pockets, radius } = tableOf(p);
  let best: { yaw: number; far: number; hole: number } | undefined;
  for (const h of pockets) {
    const x = h.center[0] - b.p[0],
      y = h.center[1] - b.p[1],
      far = Math.hypot(x, y) || 1e-9,
      c = x / far,
      s = y / far;
    if (c * h.out[0] + s * h.out[1] < (h.curved ? 0.5 : 0.6)) continue;
    const blocked = balls.some((o) => {
      if (o === b || inactive(o)) return false;
      const dx = o.p[0] - b.p[0],
        dy = o.p[1] - b.p[1],
        along = dx * c + dy * s;
      return (
        along > 0 && along < far && Math.abs(dy * c - dx * s) < 2.05 * radius
      );
    });
    if (!blocked && (!best || far < best.far))
      best = { yaw: Math.atan2(y, x), far, hole: h.id };
  }
  return best;
}
const shadows: Spell = (power, white, balls, p) => {
  const { hz } = p,
    { age, marks, v } = power;
  for (let i = 0; i < ninjas.count; i++) {
    const comes = Math.round((ninjas.first + i * ninjas.every) * hz),
      hits = comes + Math.round(ninjas.aim * hz);
    if (age === comes) {
      let best: { mark: Mark; cost: number } | undefined;
      for (const b of balls) {
        if (!present(b) || norm(b.v) > 0.05) continue;
        if (marks.some((m) => m.id === b.id)) continue;
        if (aside(power, b) > ninjas.lane) continue;
        const way = shot(b, balls, p);
        const cost =
          aside(power, b) + (way ? 0.3 * way.far : 5 + lane(power, b).along);
        if (best && best.cost <= cost) continue;
        best = {
          cost,
          mark: {
            id: b.id,
            x: b.p[0],
            y: b.p[1],
            yaw: way?.yaw ?? Math.atan2(v[1], v[0]),
            age,
            hole: way?.hole ?? -1,
          },
        };
      }
      if (best) marks.push(best.mark);
    }
    if (age !== hits) continue;
    const mark = marks.find((m) => m.age === comes);
    const b = mark && balls.find((o) => o.id === mark.id);
    // A ball that another one has moved is not where the cue went.
    if (
      !mark ||
      !b ||
      !present(b) ||
      Math.hypot(b.p[0] - mark.x, b.p[1] - mark.y) > radiusOf(p)
    )
      continue;
    const h = tableOf(p).pockets[mark.hole];
    const far = h
      ? Math.hypot(h.center[0] - b.p[0], h.center[1] - b.p[1])
      : 1.5;
    const speed = 1.5 + 0.9 * far;
    send(b, speed * Math.cos(mark.yaw), speed * Math.sin(mark.yaw), p);
  }
  const go = Math.round(
    (ninjas.first + (ninjas.count - 1) * ninjas.every + ninjas.aim) * hz,
  );
  if (age < go) halt(white, p);
  if (age === go) release(power, white, p);
  return age < go + ninjas.after * hz;
};

// Takes a ball through the air to a place, unless another one is in the way.
function haul(
  b: Ball,
  x: number,
  y: number,
  z: number,
  balls: Ball[],
  R: number,
) {
  b.v = zero();
  b.w = zero();
  const free = balls.every(
    (o) =>
      o === b ||
      inactive(o) ||
      Math.hypot(o.p[0] - x, o.p[1] - y, o.p[2] - z) > 2 * R + 1e-6 ||
      // Two that rest against each other may part, or stay as they are.
      Math.hypot(o.p[0] - x, o.p[1] - y, o.p[2] - z) >
        Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1], o.p[2] - b.p[2]) - 1e-6,
  );
  if (free) b.p = [x, y, z];
  return free;
}
const deep: Spell = (power, white, balls, p) => {
  const { hz } = p,
    { age, marks } = power,
    { pockets } = tableOf(p);
  if (age === Math.round(kraken.choose * hz)) {
    const pairs = pockets.flatMap((h) =>
      balls.filter(present).flatMap((b) => {
        const far = Math.hypot(b.p[0] - h.center[0], b.p[1] - h.center[1]);
        return far < kraken.far && aside(power, b) < kraken.lane
          ? [{ b, h, cost: far + 0.8 * aside(power, b) }]
          : [];
      }),
    );
    pairs.sort((a, b) => a.cost - b.cost || a.b.id - b.b.id || a.h.id - b.h.id);
    for (const { b, h } of pairs)
      if (!marks.some((m) => m.id === b.id || m.hole === h.id))
        marks.push({
          id: b.id,
          x: b.p[0],
          y: b.p[1],
          yaw: 0,
          // When its arm closes. It waits longer if there is no room.
          age: Math.round((kraken.grab + marks.length * kraken.every) * hz),
          hole: h.id,
        });
  }
  const { lift, carry } = kraken,
    R = radiusOf(p),
    ease = (k: number) => k * k * (3 - 2 * k);
  for (const [i, m] of marks.entries()) {
    const b = balls.find((o) => o.id === m.id),
      h = pockets[m.hole],
      t = (age - m.age) / hz;
    if (!b || !h || !present(b) || t < 0 || t > lift + carry) continue;
    if (age === m.age) {
      // Taken from wherever it is by then.
      m.x = b.p[0];
      m.y = b.p[1];
    }
    const top = R + kraken.high + kraken.step * i,
      up = ease(Math.min(1, t / lift)),
      on = ease(Math.max(0, Math.min(1, (t - lift) / carry))),
      deep = h.shelf + 0.045,
      x = m.x + on * (h.center[0] + deep * h.out[0] - m.x),
      y = m.y + on * (h.center[1] + deep * h.out[1] - m.y),
      z = R + up * (top - R);
    if (!haul(b, x, y, z, balls, R)) {
      m.age++;
      if (!on) {
        // Its neighbours pushed it: straight up from where it is now.
        m.x = b.p[0];
        m.y = b.p[1];
      }
    }
    b.state = classify(b, R);
  }
  const waits =
    age < kraken.grab * hz ||
    (age < 6 * hz &&
      marks.some((m) => {
        const b = balls.find((o) => o.id === m.id);
        return !!b && present(b) && age <= m.age + (lift + carry) * hz;
      }));
  if (power.end === null) {
    if (waits) halt(white, p);
    else {
      power.end = age;
      release(power, white, p);
    }
  }
  return power.end === null || age < power.end + 0.4 * hz;
};

const collapse: Spell = (power, white, balls, p, emit) => {
  const { hz } = p,
    { age, marks, done } = power,
    R = radiusOf(p),
    start = Math.round(hole.leave * hz);
  if (age < start) {
    halt(white, p);
    return true;
  }
  if (age === start) release(power, white, p);
  if (inactive(white) || white.pocket !== null) return false;
  let core = marks[0];
  if (!core) {
    const next = norm(white.v) / hz;
    const touches = balls.some(
      (b) =>
        present(b) &&
        Math.hypot(b.p[0] - white.p[0], b.p[1] - white.p[1]) <
          2 * R + next + 0.002,
    );
    if (
      !touches &&
      norm(white.v) > 0.3 &&
      age < start + Math.round(hole.travel * hz)
    )
      return true;
    core = { id: 0, x: white.p[0], y: white.p[1], yaw: 0, age, hole: -1 };
    marks.push(core);
  }
  const open = age - core.age,
    long = Math.round(hole.pull * hz);
  if (power.end === null && (open >= long || done.length >= hole.most)) {
    power.end = age;
    blast(core.x, core.y, 0.5, hole.blow, balls, p);
    release(power, white, p);
  }
  if (power.end !== null) return age < power.end + 0.5 * hz;
  halt(white, p);
  const force = Math.min(1, open / (0.5 * hz));
  const ready = () => (hole.first + done.length * hole.every) * hz;
  const pulls = open % hole.beat === 0;
  const from = (b: Ball) => Math.hypot(core.x - b.p[0], core.y - b.p[1]),
    closest = balls
      .filter(present)
      .sort((a, b) => from(a) - from(b) || a.id - b.id)
      .slice(0, hole.grip);
  for (const b of closest) {
    const dx = core.x - b.p[0],
      dy = core.y - b.p[1],
      far = Math.hypot(dx, dy) || 1e-9;
    if (far > hole.reach) continue;
    if (far < 2 * R + 0.012) {
      if (done.length < hole.most && open >= ready()) {
        done.push(b.id);
        burst(b, emit);
      }
      continue;
    }
    if (!pulls) continue;
    // It turns around the centre while it falls.
    const near = 1 - far / hole.reach,
      // Close to it they go round until there is room for one more.
      wait = far < 0.2 && open < ready() - 0.1 * hz ? 0.1 : 1,
      into = wait * force * (0.12 + 1.1 * near),
      turn = force * (0.1 + 0.9 * near),
      hold = Math.min(1, (9 * hole.beat) / hz);
    kick(
      b,
      ((into * dx - turn * dy) / far - b.v[0]) * hold,
      ((into * dy + turn * dx) / far - b.v[1]) * hold,
      p,
    );
  }
  return true;
};

const frost: Spell = (power, white, balls, p, emit) => {
  const { hz } = p,
    { age, marks, done } = power,
    start = Math.round(ice.leave * hz);
  if (age < start) halt(white, p);
  if (age === start) release(power, white, p, ice.least);
  const front = (age / hz - ice.breath) * ice.front;
  if (front > 0 && age < start)
    for (const b of balls) {
      if (!present(b) || marks.length >= ice.most) continue;
      if (marks.some((m) => m.id === b.id)) continue;
      const { along, side } = lane(power, b);
      if (
        along > 0 &&
        along < front &&
        Math.abs(side) < ice.narrow + ice.widen * along
      )
        marks.push({ id: b.id, x: b.p[0], y: b.p[1], yaw: 0, age, hole: -1 });
    }
  const frozen = marks.flatMap((m) => {
    const b = balls.find((o) => o.id === m.id);
    return b && present(b) ? [b] : [];
  });
  // The blow of the white, or of a ball it moved, breaks them. The crack goes
  // on to whatever is frozen beside it.
  const broken = frozen.filter((b) => norm(b.v) > ice.bear);
  for (let i = 0; i < broken.length; i++) {
    const b = broken[i] as Ball;
    done.push(b.id);
    burst(b, emit);
    for (const o of frozen)
      if (
        !broken.includes(o) &&
        Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1]) < ice.jump
      )
        broken.push(o);
  }
  for (const b of frozen) if (!broken.includes(b)) halt(b, p);
  return (
    age < start + ice.last * hz &&
    (age < start + 0.3 * hz ||
      (norm(white.v) > 0.3 && done.length < marks.length))
  );
};

const storm: Spell = (power, white, balls, p, emit) => {
  const { hz } = p,
    { age, marks } = power,
    first = Math.round(thunder.first * hz),
    every = Math.round(thunder.every * hz);
  if (power.end === null) {
    halt(white, p);
    if (age < first || (age - first) % every) return true;
    const last = marks.at(-1);
    let best: Ball | undefined,
      cost = Infinity;
    for (const b of balls) {
      if (!present(b)) continue;
      const { along, side } = lane(power, b);
      const c = last
        ? Math.hypot(b.p[0] - last.x, b.p[1] - last.y)
        : along > 0
          ? along + 5 * Math.abs(side)
          : 20 + Math.hypot(along, side);
      if (c >= cost || (last && c > thunder.jump)) continue;
      cost = c;
      best = b;
    }
    if (best && marks.length < thunder.most) {
      const [x, y] = best.p;
      marks.push({ id: best.id, x, y, yaw: 0, age, hole: -1 });
      burst(best, emit);
      blast(x, y, thunder.blast, thunder.blow, balls, p);
      return true;
    }
    power.end = age;
    release(power, white, p);
  }
  return age < power.end + 0.5 * hz;
};

const turbines: Spell = (power, white, balls, p) => {
  const { hz } = p,
    { age, marks } = power,
    R = radiusOf(p),
    { pockets } = tableOf(p),
    start = Math.round(fans.leave * hz),
    over = fans.open + fans.last,
    { lift, carry } = fans;
  if (age < start) halt(white, p);
  if (age === start) release(power, white, p);
  // Whatever another ball still holds back is dropped where it is.
  if (age > (over + 1.6) * hz) return false;
  const t = age / hz,
    blows = t > fans.open && t < fans.open + fans.last,
    force = Math.min(1, (t - fans.open) / 0.6);
  const ease = (k: number) => k * k * (3 - 2 * k);
  let busy = false;
  for (const b of balls) {
    if (!present(b)) continue;
    const mark = marks.find((m) => m.id === b.id);
    if (mark) {
      const h = pockets[mark.hole],
        on = (age - mark.age) / hz;
      if (!h || on > lift + carry) continue;
      busy = true;
      // Up, and round and round into the mouth.
      const up = ease(Math.min(1, on / lift)),
        k = ease(Math.max(0, Math.min(1, (on - lift) / carry))),
        c = h.shelf + h.round,
        cx = h.center[0] + c * h.out[0],
        cy = h.center[1] + c * h.out[1],
        far = Math.hypot(mark.x - cx, mark.y - cy) * (1 - k),
        // Never over the edge of the frame.
        a = Math.atan2(mark.y - cy, mark.x - cx) + 1.1 * Math.sin(Math.PI * k);
      const x = cx + far * Math.cos(a),
        y = cy + far * Math.sin(a);
      if (!haul(b, x, y, R + up * fans.high, balls, R)) mark.age++;
      b.state = classify(b, R);
      continue;
    }
    if (!blows || b.state === "AIRBORNE") continue;
    for (const h of pockets) {
      const c = h.shelf + h.round,
        x = h.center[0] + c * h.out[0] - b.p[0],
        y = h.center[1] + c * h.out[1] - b.p[1],
        far = Math.hypot(x, y) || 1e-9;
      if (far > fans.reach) continue;
      if (far < fans.size && marks.length < fans.most && force >= 1) {
        marks.push({ id: b.id, x: b.p[0], y: b.p[1], yaw: 0, age, hole: h.id });
        busy = true;
      } else if (age % fans.beat === 0 && marks.length < fans.most) {
        const near = 1 - far / fans.reach,
          push = (force * fans.pull * (0.25 + near) * fans.beat) / hz;
        // Across its way it is held back, or it would only go round.
        const way = (b.v[0] * x + b.v[1] * y) / far,
          k = Math.min(1, (4 * fans.beat) / hz);
        kick(
          b,
          (push * x) / far - k * (b.v[0] - (way * x) / far),
          (push * y) / far - k * (b.v[1] - (way * y) / far),
          p,
        );
      }
      break;
    }
  }
  if (marks.length >= fans.most && !busy) power.end ??= age;
  return (
    busy ||
    (power.end !== null ? age < power.end + 0.8 * hz : age < start) ||
    (power.end === null && t < fans.open + fans.last)
  );
};

// The weight of every ball down the slope. What already leans on a cushion, or
// on a ball that does, is held by it and takes no more.
function slope(balls: Ball[], [x, y]: [number, number], p: Profile) {
  const { halfLength, halfWidth, pockets } = tableOf(p),
    R = radiusOf(p),
    held: Ball[] = [];
  const free = balls
    .filter((b) => present(b) && b.pocket === null && b.state !== "AIRBORNE")
    .sort(
      (a, b) =>
        b.p[0] * x + b.p[1] * y - a.p[0] * x - a.p[1] * y || a.id - b.id,
    );
  // Two abreast would jam in a mouth: they go in one by one.
  const waits = new Set<Ball>();
  for (const h of pockets) {
    const c = h.shelf + h.round,
      far = (b: Ball) =>
        Math.hypot(
          b.p[0] - h.center[0] - c * h.out[0],
          b.p[1] - h.center[1] - c * h.out[1],
        );
    const near = free
      .filter((b) => far(b) < c + h.mouth / 2 + 2 * R)
      .sort((a, b) => far(a) - far(b) || a.id - b.id);
    for (const b of near.slice(1)) waits.add(b);
  }
  for (const b of free) {
    if (waits.has(b)) {
      b.v = [b.v[0] * 0.7, b.v[1] * 0.7, b.v[2]];
      held.push(b);
      continue;
    }
    const mouth = pockets.some(
      (h) =>
        Math.hypot(b.p[0] - h.center[0], b.p[1] - h.center[1]) <
        h.mouth / 2 + R,
    );
    const slow = norm(b.v) < 0.2;
    const ahead = held.some((o) => {
      const u = o.p[0] - b.p[0],
        w = o.p[1] - b.p[1];
      return Math.hypot(u, w) < 2 * R + 0.0005 && u * x + w * y > 0;
    });
    const endways = Math.abs(b.p[0]) > halfLength - R - 0.001 && b.p[0] * x > 0,
      sideways = Math.abs(b.p[1]) > halfWidth - R - 0.001 && b.p[1] * y > 0;
    if (slow && (ahead || (!mouth && endways && sideways))) {
      held.push(b);
      continue;
    }
    kick(b, !mouth && endways ? 0 : x, !mouth && sideways ? 0 : y, p);
  }
}
const lean: Spell = (power, white, balls, p) => {
  const { hz } = p,
    { age } = power,
    t = age / hz;
  if (t < tiltEnd) halt(white, p);
  else {
    release(power, white, p);
    return false;
  }
  if (age === 1) {
    const { hole, yaw } = corner(power, p);
    power.marks.push({ id: 0, x: 0, y: 0, yaw, age, hole });
  }
  const yaw = power.marks[0]?.yaw ?? 0,
    k = leaning(t);
  if (age % tilt.beat || k < 0.02) return true;
  const push = (tilt.beat * 9.81 * Math.sin(tilt.angle * k)) / hz;
  slope(balls, [push * Math.cos(yaw), push * Math.sin(yaw)], p);
  return true;
};

const barrage: Spell = (power, white, balls, p, emit) => {
  const { hz } = p,
    { age, marks, at, v } = power,
    { halfLength, halfWidth } = tableOf(p),
    R = radiusOf(p),
    aim = Math.atan2(v[1], v[0]);
  if (power.end === null) halt(white, p);
  else return age < power.end + tank.after * hz;
  if (age === Math.round(tank.land * hz))
    blast(at[0], at[1], tank.thump, tank.push, balls, p);
  const n = marks.length;
  if (
    n < tank.shells &&
    age === Math.round((tank.first + n * tank.every) * hz)
  ) {
    const yaw = aim + swing(n);
    // From the mouth of the gun. Beyond a cushion there is nothing to cross.
    const x = at[0] + 0.08 * Math.cos(yaw),
      y = at[1] + 0.08 * Math.sin(yaw);
    marks.push({ id: n, x, y, yaw, age, hole: -1 });
  }
  // `hole` is -1 while it flies, and then the tick at which it went off.
  for (const m of marks) {
    if (m.hole >= 0) continue;
    const c = Math.cos(m.yaw),
      s = Math.sin(m.yaw);
    let step = tank.speed / hz,
      stops = false;
    for (const b of balls) {
      if (!present(b)) continue;
      const dx = b.p[0] - m.x,
        dy = b.p[1] - m.y,
        along = dx * c + dy * s;
      if (along < 0 || along - R > step || Math.abs(dy * c - dx * s) > R + 0.01)
        continue;
      step = Math.max(0, Math.min(step, along - R));
      stops = true;
    }
    m.x += step * c;
    m.y += step * s;
    if (Math.abs(m.x) > halfLength - R || Math.abs(m.y) > halfWidth - R) {
      m.x = Math.max(R - halfLength, Math.min(halfLength - R, m.x));
      m.y = Math.max(R - halfWidth, Math.min(halfWidth - R, m.y));
      stops = true;
    }
    if (!stops) continue;
    m.hole = age;
    const far = (b: Ball) => Math.hypot(b.p[0] - m.x, b.p[1] - m.y);
    const heart = balls
      .filter((b) => present(b) && far(b) < tank.heart)
      .sort((a, b) => far(a) - far(b) || a.id - b.id);
    for (const b of heart.slice(0, tank.each)) burst(b, emit);
    blast(m.x, m.y, tank.reach, tank.blow, balls, p);
  }
  const over = tank.first + (tank.shells - 1) * tank.every + tank.last + 0.001;
  if (age >= over * hz && marks.every((m) => m.hole >= 0)) {
    power.end = age;
    release(power, white, p, tank.least);
  }
  return true;
};

export const spells = {
  fire: blaze,
  ninjas: shadows,
  kraken: deep,
  hole: collapse,
  ice: frost,
  thunder: storm,
  fans: turbines,
  tilt: lean,
  tank: barrage,
} satisfies Record<string, Spell>;
