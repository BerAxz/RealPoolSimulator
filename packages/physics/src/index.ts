import {
  type Ball,
  type Profile,
  version,
  profile,
  rack,
  norm,
  classify,
  inactive,
  radiusOf,
  zero,
  sub,
} from "./model.js";
import { bed, slipLimit, strike, type Strike } from "./impact.js";
import { simulate, type Event } from "./solver.js";
import {
  act,
  awake,
  type Power,
  type PowerKind,
  powers,
  type Trace,
} from "./powers.js";
import { leave, linger } from "./spells.js";
import { gap, inside, overWell, beyondFrame, rim, tableOf } from "./table.js";
export {
  ball,
  profile,
  standard,
  experimental,
  inactive,
  version,
  radius,
  diameter,
  gravity,
  inertia,
  energy,
  norm,
  rack,
  type Vec,
  type Ball,
  type Profile,
  type Quat,
} from "./model.js";
export {
  pockets,
  segments,
  halfLength,
  halfWidth,
  railTop,
  pool,
  snooker,
  carom,
  tables,
  tableOf,
  type Table,
  type Pocket,
} from "./table.js";
// The mode with powers has the most: twenty-eight and the white.
export const most = 29;
export {
  giant,
  heading,
  type Mark,
  type Power,
  type PowerKind,
  powers,
  type Trace,
  type Leg,
  trail,
  tiger,
} from "./powers.js";
export {
  corner,
  fans,
  fire,
  leaning,
  swing,
  tank,
  tilt,
  tiltEnd,
  trace,
  hole,
  ice,
  kraken,
  ninjas,
  thunder,
} from "./spells.js";
export type { Event, Strike };
export type Snapshot = {
  version: string;
  profile: Profile;
  tick: number;
  quiet: number;
  balls: Ball[];
  events: Event[];
  // Only while a power is at work.
  power?: Power;
  // What an earlier power left, while the stroke it affects is under way.
  trace?: Trace;
  // What the power of this stroke leaves for the next one.
  left?: Trace;
};

function copy(b: Ball): Ball {
  return {
    id: b.id,
    p: [...b.p],
    v: [...b.v],
    w: [...b.w],
    q: [...b.q],
    state: b.state,
    pocket: b.pocket,
    ...(b.k === undefined ? {} : { k: b.k }),
  };
}
const same = (t: Trace): Trace => ({ ...t, ids: [...t.ids] });
const kinds = ["ice", "kraken", "hole", "tilt", "tank"];
function sound(t: Trace | undefined, balls: Ball[]) {
  return (
    !t ||
    (kinds.includes(t.kind) &&
      [t.x, t.y, t.yaw, t.hole].every(Number.isFinite) &&
      t.ids.length < most &&
      t.ids.every((id) => id > 0 && balls.some((b) => b.id === id)) &&
      (t.kind !== "kraken" || (t.hole >= 0 && t.hole < 6)))
  );
}
const clone = (p: Power): Power => ({
  ...p,
  at: [...p.at],
  v: [...p.v],
  w: [...p.w],
  done: [...p.done],
  marks: p.marks.map((m) => ({ ...m })),
});
function validate(balls: Ball[], p: Profile) {
  const table = tableOf(p);
  const { radius, diameter, railTop, segments, pockets } = table;
  if (!balls.length || balls.length > most) throw RangeError("ball count");
  const seen = new Set<number>();
  for (const b of balls) {
    if (!Number.isInteger(b.id) || b.id < 0 || b.id >= most || seen.has(b.id))
      throw RangeError("ball id");
    seen.add(b.id);
    if (
      [b.p, b.v, b.w].some((v) => v.length !== 3) ||
      b.q.length !== 4 ||
      ![...b.p, ...b.v, ...b.w, ...b.q].every(Number.isFinite) ||
      Math.abs(Math.hypot(...b.q) - 1) > 1e-7 ||
      norm(b.v) > 50 ||
      norm(b.w) > 5000
    )
      throw RangeError("ball data");
    if (b.state !== classify(b, radius)) throw RangeError("motion");
    if (b.state === "BROKEN") {
      if (norm(b.v) || norm(b.w) || b.pocket !== null)
        throw RangeError("broken");
      continue;
    }
    if (b.k !== undefined) {
      if (b.id || !p.dynamic || !(b.k > 1 && b.k <= 4))
        throw RangeError("size");
      if (
        b.pocket !== null ||
        Math.abs(b.p[0]) > table.halfLength ||
        Math.abs(b.p[1]) > table.halfWidth ||
        b.p[2] < radius * b.k - 1e-9
      )
        throw RangeError("size");
      continue;
    }
    if (b.state === "OFF_TABLE") {
      if (norm(b.v) || norm(b.w) || b.pocket !== null || inside(table, b.p))
        throw RangeError("off table");
      continue;
    }
    if (p.dynamic && b.state === "AIRBORNE") {
      if (
        (!inside(table, b.p) &&
          !overWell(table, b.p) &&
          (beyondFrame(table, b.p) || b.p[2] < radius + railTop)) ||
        b.p[2] < radius
      )
        throw RangeError("flight");
    } else if (b.pocket === null) {
      if (
        !inside(table, b.p) ||
        b.p[2] !== radius ||
        b.v[2] !== 0 ||
        pockets.some((h) => rim(h, b.p).d > 1e-9)
      )
        throw RangeError("Unsupported airborne/outside ball");
    } else {
      const h = pockets[b.pocket];
      if (
        !h ||
        b.p[2] > radius + 1e-9 ||
        (!p.dynamic && b.v[2] > 0) ||
        rim(h, b.p).d < -1e-8 ||
        inactive(b) !== b.p[2] <= -h.depth
      )
        throw RangeError("pocket");
    }
    if (inactive(b)) continue;
    if (
      segments.some(
        (s) =>
          Math.hypot(norm(gap(s, b.p)), Math.max(0, b.p[2] - railTop)) <
          radius - 1e-8,
      )
    )
      throw RangeError("wall overlap");
    for (const a of balls) {
      if (a === b || inactive(a)) continue;
      if (a.k !== undefined) continue;
      const d = sub(b.p, a.p);
      if (
        p.dynamic
          ? norm(d) < diameter - 1e-8
          : Math.abs(d[2]) < diameter &&
            Math.hypot(d[0], d[1]) < diameter - 1e-8
      )
        throw RangeError("ball overlap");
    }
  }
}
export class PhysicsWorld {
  readonly profile: Profile;
  #balls: Ball[];
  #tick = 0;
  #quiet = 0;
  #events: Event[] = [];
  #power: Power | undefined;
  #trace: Trace | undefined;
  #left: Trace | undefined;
  constructor(balls: Ball[] = rack(), options: Partial<Profile> = {}) {
    this.profile = profile(options);
    this.#balls = balls.map(copy).sort((a, b) => a.id - b.id);
    validate(this.#balls, this.profile);
    if (this.#balls.every((b) => b.state === "REST" || inactive(b)))
      this.#quiet = this.profile.hz / 4;
  }
  static create(options: Partial<Profile> = {}, seed = 1) {
    return new PhysicsWorld(rack(seed), options);
  }
  static restore(s: Snapshot) {
    const w = new PhysicsWorld(s.balls, s.profile);
    if (
      s.version !== version ||
      !sound(s.trace, s.balls) ||
      !sound(s.left, s.balls) ||
      s.events.length > 65536 ||
      s.events.some(
        (e) =>
          !Number.isSafeInteger(e.tick) ||
          e.tick < 0 ||
          e.tick > s.tick ||
          !Number.isFinite(e.impulseNs) ||
          !Number.isFinite(e.speedMps),
      ) ||
      (s.quiet === w.profile.hz / 4 &&
        s.balls.some((b) => !inactive(b) && b.state !== "REST")) ||
      !Number.isSafeInteger(s.tick) ||
      s.tick < 0 ||
      !Number.isInteger(s.quiet) ||
      s.quiet < 0 ||
      s.quiet > w.profile.hz / 4 ||
      (s.quiet > 0 && !w.#slow()) ||
      (s.balls.some((b) => b.k !== undefined) && s.power?.kind !== "giant") ||
      (s.power &&
        (!w.profile.dynamic ||
          s.quiet !== 0 ||
          !powers.includes(s.power.kind) ||
          !Number.isSafeInteger(s.power.age) ||
          s.power.age < 0 ||
          ![...s.power.at, ...s.power.v, ...s.power.w].every(Number.isFinite) ||
          s.power.marks.length > most ||
          !s.power.marks.every((m) =>
            [m.id, m.x, m.y, m.yaw, m.age, m.hole].every(Number.isFinite),
          )))
    )
      throw RangeError("snapshot");
    if (s.power) w.#power = clone(s.power);
    if (s.trace) w.#trace = same(s.trace);
    if (s.left) w.#left = same(s.left);
    w.#tick = s.tick;
    w.#quiet = s.quiet;
    w.#events = s.events.map((e) => ({ ...e }));
    return w;
  }
  // The power at work, if any.
  get power(): Power | undefined {
    return this.#power && clone(this.#power);
  }
  // What the next stroke will find.
  get left(): Trace | undefined {
    return this.#left && same(this.#left);
  }
  get trace(): Trace | undefined {
    return this.#trace && same(this.#trace);
  }
  get tick() {
    return this.#tick;
  }
  snapshot(): Snapshot {
    return {
      version,
      profile: { ...this.profile },
      tick: this.#tick,
      quiet: this.#quiet,
      balls: this.#balls.map(copy),
      events: this.#events.map((e) => ({ ...e })),
      ...(this.#power ? { power: clone(this.#power) } : {}),
      ...(this.#trace ? { trace: same(this.#trace) } : {}),
      ...(this.#left ? { left: same(this.#left) } : {}),
    };
  }
  serialize() {
    return JSON.stringify(this.snapshot());
  }
  isAtRest() {
    return this.#quiet >= this.profile.hz / 4;
  }
  #slow() {
    return this.#balls.every(
      (b) =>
        b.state !== "AIRBORNE" &&
        b.state !== "FALLING" &&
        norm(b.v) < 0.001 &&
        norm(b.w) < 0.05,
    );
  }
  #emit = (
    type: Event["type"],
    b: Ball,
    other: number | null,
    j: number,
    withinTick = 0,
  ) => {
    if (this.#events.length >= 65536) throw Error("Drain physics events");
    const peer =
      type === "ball" ? this.#balls.find((a) => a.id === other) : undefined;
    this.#events.push({
      withinTick,
      ...(this.profile.dynamic
        ? { z: b.p[2], ...(peer ? { otherZ: peer.p[2] } : {}) }
        : {}),
      x: b.p[0],
      y: b.p[1],
      ...(peer ? { otherX: peer.p[0], otherY: peer.p[1] } : {}),
      tick: this.#tick,
      type,
      id: b.id,
      other,
      impulseNs: j,
      speedMps: norm(b.v),
    });
  };
  drainEvents() {
    const out = this.#events;
    this.#events = [];
    return out;
  }
  applyCueStrike(cmd: Strike, power?: PowerKind | null, trace?: Trace | null) {
    const b = this.#balls[0];
    if (b?.id !== 0 || !this.isAtRest() || b.state !== "REST")
      throw Error("Cue unavailable");
    if ((power || trace) && !this.profile.dynamic)
      throw RangeError("A power needs the dynamic profile");
    // The table may have been filled again since it was left.
    const left = trace && {
      ...trace,
      ids: trace.ids.filter((id) => this.#balls.some((b) => b.id === id)),
    };
    if (left && !sound(left, this.#balls)) throw RangeError("trace");
    if (this.#events.length >= 65536) throw Error("Drain physics events");
    this.#emit("strike", b, null, strike(b, cmd, this.profile));
    if (
      cmd.tipMu !== undefined &&
      Math.hypot(cmd.tipOffsetXMeter ?? 0, cmd.tipOffsetZMeter ?? 0) >
        radiusOf(this.profile) * slipLimit(cmd.tipMu)
    )
      this.#emit("miscue", b, null, 0);
    this.#left = undefined;
    this.#trace = left ? same(left) : undefined;
    if (this.profile.dynamic && b.v[2] < 0) {
      const j = bed(b, this.profile);
      this.#emit("bed", b, null, j);
      if (b.v[2] > 0) this.#emit("jump", b, null, 0);
    }
    this.#quiet = 0;
    if (power) this.#power = awake(power, b, this.profile);
  }
  step(count = 1) {
    if (
      !Number.isSafeInteger(count) ||
      !Number.isSafeInteger(this.#tick + count) ||
      count < 0
    )
      throw RangeError("integer ticks required");
    for (let i = 0; i < count; i++) {
      if (this.isAtRest()) {
        this.#tick += count - i;
        return;
      }
      this.#tick++;
      if (
        this.#power &&
        !act(this.#power, this.#balls, this.profile, this.#emit)
      ) {
        this.#left = leave(this.#power, this.#balls, this.profile) ?? undefined;
        this.#power = undefined;
      }
      if (this.#trace)
        linger(this.#trace, this.#balls, this.#tick, this.profile, this.#emit);
      // Ice does not wait for the turn to end.
      if (this.#left?.kind === "ice")
        linger(this.#left, this.#balls, this.#tick, this.profile, this.#emit);
      simulate(this.#balls, this.profile, this.#emit);
      for (const b of this.#balls) {
        if (
          !Number.isFinite(
            b.p[0] + b.p[1] + b.p[2] + norm(b.v) + norm(b.w) + b.q[3],
          )
        )
          throw Error("Non-finite state");
      }
      this.#quiet = !this.#power && this.#slow() ? this.#quiet + 1 : 0;
      if (this.isAtRest()) {
        this.#trace = undefined;
        for (const b of this.#balls) {
          if (inactive(b)) continue;
          b.v = zero();
          b.w = zero();
          b.state = "REST";
          this.#emit("rest", b, null, 0);
        }
      }
    }
  }
}

export {
  cueContact,
  tipRadius,
  maxOffset,
  offsetLimit,
  maxElevation,
  steepLimit,
  throwMu,
  tipFriction,
  slipLimit,
  chalkSpent,
  type Aim,
} from "./impact.js";
