import {
  type Ball,
  type Profile,
  version,
  profile,
  rack,
  radius,
  diameter,
  norm,
  classify,
  zero,
  sub,
  dot,
} from "./model.js";
import { strike, type Strike } from "./impact.js";
import { simulate, type Event } from "./solver.js";
import { segments, pockets, gap, inside } from "./table.js";
export {
  ball,
  standard,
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
export { pockets, segments, halfLength, halfWidth } from "./table.js";
export type { Event, Strike };
export type Snapshot = {
  version: string;
  profile: Profile;
  tick: number;
  quiet: number;
  balls: Ball[];
  events: Event[];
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
  };
}
function validate(balls: Ball[]) {
  if (!balls.length || balls.length > 16) throw RangeError("ball count");
  const seen = new Set<number>();
  for (const b of balls) {
    if (!Number.isInteger(b.id) || b.id < 0 || b.id > 15 || seen.has(b.id))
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
    if (b.state !== classify(b)) throw RangeError("motion");
    if (b.pocket === null) {
      if (
        !inside(b.p) ||
        b.p[2] !== radius ||
        b.v[2] !== 0 ||
        pockets.some(
          (h) =>
            Math.abs(dot(sub(b.p, h.center), h.side)) < h.mouth / 2 &&
            dot(sub(b.p, h.center), h.out) > h.shelf + 1e-9,
        )
      )
        throw RangeError("Unsupported airborne/outside ball");
    } else {
      const h = pockets[b.pocket];
      if (
        !h ||
        b.p[2] > radius ||
        b.v[2] > 0 ||
        dot(sub(b.p, h.center), h.out) < h.shelf - 1e-8 ||
        dot(sub(b.p, h.center), h.out) > h.shelf + 0.115 ||
        Math.abs(dot(sub(b.p, h.center), h.side)) > h.mouth / 2 ||
        (b.state === "POCKETED") !== b.p[2] <= -h.depth
      )
        throw RangeError("pocket");
    }
    if (b.state === "POCKETED") continue;
    if (segments.some((s) => norm(gap(s, b.p)) < radius - 1e-8))
      throw RangeError("wall overlap");
    for (const a of balls) {
      if (a === b || a.state === "POCKETED") continue;
      const d = sub(b.p, a.p);
      if (Math.abs(d[2]) < diameter && Math.hypot(d[0], d[1]) < diameter - 1e-8)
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
  constructor(balls: Ball[] = rack(), options: Partial<Profile> = {}) {
    this.profile = profile(options);
    this.#balls = balls.map(copy).sort((a, b) => a.id - b.id);
    validate(this.#balls);
    if (this.#balls.every((b) => b.state === "REST" || b.state === "POCKETED"))
      this.#quiet = this.profile.hz / 4;
  }
  static create(options: Partial<Profile> = {}, seed = 1) {
    return new PhysicsWorld(rack(seed), options);
  }
  static restore(s: Snapshot) {
    const w = new PhysicsWorld(s.balls, s.profile);
    if (
      s.version !== version ||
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
        s.balls.some((b) => b.state !== "POCKETED" && b.state !== "REST")) ||
      !Number.isSafeInteger(s.tick) ||
      s.tick < 0 ||
      !Number.isInteger(s.quiet) ||
      s.quiet < 0 ||
      s.quiet > w.profile.hz / 4 ||
      (s.quiet > 0 && !w.#slow())
    )
      throw RangeError("snapshot");
    w.#tick = s.tick;
    w.#quiet = s.quiet;
    w.#events = s.events.map((e) => ({ ...e }));
    return w;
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
      (b) => b.state !== "FALLING" && norm(b.v) < 0.001 && norm(b.w) < 0.05,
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
  applyCueStrike(cmd: Strike) {
    const b = this.#balls[0];
    if (b?.id !== 0 || !this.isAtRest() || b.state !== "REST")
      throw Error("Cue unavailable");
    if (this.#events.length >= 65536) throw Error("Drain physics events");
    this.#emit("strike", b, null, strike(b, cmd, this.profile));
    this.#quiet = 0;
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
      simulate(this.#balls, this.profile, this.#emit);
      for (const b of this.#balls) {
        if (
          !Number.isFinite(
            b.p[0] + b.p[1] + b.p[2] + norm(b.v) + norm(b.w) + b.q[3],
          )
        )
          throw Error("Non-finite state");
      }
      this.#quiet = this.#slow() ? this.#quiet + 1 : 0;
      if (this.isAtRest()) {
        for (const b of this.#balls) {
          if (b.state === "POCKETED") continue;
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
  maxElevation,
  type Aim,
} from "./impact.js";
