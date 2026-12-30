import {
  steepLimit,
  maxElevation,
  offsetLimit,
  slipLimit,
  tipFriction,
  type Aim,
  type Ball,
  type Strike,
  type Vec,
} from "@rps/physics";
import {
  clearElevation,
  obstruction,
  cuePose,
  arm,
  projectAxis,
  holds,
  restHeight,
  reach,
  reachable,
  referencePose,
  walk,
  type Reference,
  type CuePose,
  type Obstacle,
} from "./geometry.js";
import type { Grip } from "../figure/hand.js";
import type { Emote, Pose } from "@rps/protocol";
import { ballName, bed } from "../bed.js";
import { by } from "../touch.js";
import { gestures } from "../figure/emotes.js";
import { stage } from "./stage.js";
import { Stroke, clamp, readyDistance } from "./stroke.js";

export type Mode =
  | "EXPLORING"
  | "AIMING"
  | "STROKE_READY"
  | "STROKING"
  | "INSPECTING"
  | "MANUAL_ALIGNMENT"
  | "IMPACT"
  | "BALLS_MOVING";
export interface Settings {
  sensitivity: number;
  gain: number;
  deadZone: number;
  eye: number;
  fov: number;
  left: boolean;
  invertY: boolean;
  reverse: boolean;
  reduced: boolean;
  // Only the look of the figure and its hand. The strike ignores them.
  grip: Grip;
  outfit: number;
  stick: number;
}
export const defaults: Settings = {
  sensitivity: 1,
  gain: 0.0004,
  deadZone: 0.001,
  eye: 1.64,
  fov: 62,
  left: false,
  invertY: false,
  reverse: false,
  reduced: false,
  grip: "open",
  outfit: 0,
  stick: 0,
};
export type Policy = {
  manualAxisExtensionEnabled: boolean;
  overheadCameraEnabled: boolean;
};
export type PlayerView = {
  eye: Vec;
  yaw: number;
  pitch: number;
  fov: number;
  cue?: CuePose;
  line?: [Vec, Vec];
  bridge?: boolean;
  // Distance of the tip to the contact point while the hand holds the shaft.
  stroke?: number;
  // Distance of the tip to the only hand, with the cue as a ruler.
  hold?: number;
  grip: Grip;
  left: boolean;
  outfit: number;
  stick: number;
  overhead: boolean;
  // The camera shows the own figure while it jokes.
  emote?: NonNullable<Pose["emote"]>;
};
const level = (5 * Math.PI) / 180;
// How far a thrust of the cue has gone out, from 0 to 1.
export function thrust(age: number) {
  const t = Math.max(0, age);
  return t < 0.28
    ? -0.35 * Math.sin((Math.PI * Math.min(t, 0.16)) / 0.32) +
        1.35 * Math.max(0, (t - 0.16) / 0.12)
    : Math.max(0, 1 - ((t - 0.28) / 0.42) ** 1.4);
}
// The follow-through keeps pushing the mouse. The head stays down meanwhile.
export const holdSeconds = 0.7;
function describe(o: Obstacle) {
  if (o.kind === "ball") return ballName(o.id);
  return o.kind === "rail" ? "la banda" : "el paño";
}
const initialAim = (yaw: number, dynamic = false) =>
  ({
    azimuthRad: yaw,
    elevationRad: level,
    tipOffsetXMeter: 0,
    tipOffsetZMeter: 0,
    contactModel: dynamic ? ("dynamic" as const) : ("supported" as const),
  }) satisfies Aim;
export class Player {
  body = { x: -bed.borderX - 0.29, y: 0, yaw: 0, pitch: -0.45 };
  mode: Mode = "EXPLORING";
  dynamic = false;
  aim = initialAim(0);
  // Tip of the cue as a ruler. It goes where the arm takes it.
  reference: Reference = {
    ...{ x: 0, y: 0, yaw: 0, height: 0.03 },
    ...{ held: arm.long, hand: arm.high },
  };
  // The hand that holds the butt, ahead of the feet and to its own side; the
  // turn of the wrist, the cue ahead of the hand and the height of the tip.
  private hand = { f: 0.48, s: arm.side, off: 0, span: arm.long, tip: 0.03 };
  // With the button held the tip stays where it is and the hand turns.
  private pinned = false;
  // Chalk on the tip, as the match has it.
  chalk = 1;
  // Rubs of the chalk since the last time somebody asked.
  private rubs = 0;
  private shock = 0;
  settings = { ...defaults };
  policy: Policy = {
    manualAxisExtensionEnabled: false,
    overheadCameraEnabled: false,
  };
  line = false;
  overhead = false;
  keys = new Set<string>();
  // The stick on the screen of a phone, right and forward, up to one in all.
  private pad = { x: 0, y: 0 };
  stroke = new Stroke();
  height = 0;
  lateral = 0;
  lift = 0;
  message = "";
  // What forces the cue above the elevation chosen by the player, if anything.
  raised = "";
  private tilt = level;
  private obstructed = false;
  private saved = false;
  private inspectFromAim = false;
  private free: { yaw: number; pitch: number } | undefined;
  private activeShot = false;
  private struck:
    | { white: Vec; aim: Aim; bridge: boolean; s: number }
    | undefined;
  // Laptops switch the touchpad off while a key is down. Q pressed and let go
  // without moving stays on, so that both hands are not needed at once.
  private spinning = false;
  private turned = false;
  private hold = 0;
  private joke:
    | { name: Emote; take: number; left: number; shown: boolean }
    | undefined;
  private takes = 0;
  private rubbing = 0;
  private rise = 0;
  private eye: Vec = [this.body.x, this.body.y, this.settings.eye + bed.floor];
  private pitch = this.body.pitch;
  private yaw = this.body.yaw;
  get preparing() {
    return this.mode === "STROKE_READY" || this.mode === "STROKING";
  }
  get aiming() {
    return this.mode === "AIMING" || this.preparing;
  }
  get manual() {
    return this.mode === "MANUAL_ALIGNMENT";
  }
  get looking() {
    return !!this.free;
  }
  get moving() {
    return this.activeShot;
  }
  get holding() {
    return this.hold > 0;
  }
  get adjusting() {
    return this.aiming && (this.keys.has("KeyQ") || this.spinning);
  }
  get fine() {
    return this.shift && (this.aiming || this.manual);
  }
  private get shift() {
    return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
  }
  get poking() {
    return this.joke?.name === "poke";
  }
  get joking() {
    return !!this.joke;
  }
  // The point chosen on the white slips with the chalk that is left.
  get slippery() {
    const { tipOffsetXMeter: x, tipOffsetZMeter: z } = this.aim;
    return (
      Math.hypot(x, z) > bed.table.radius * slipLimit(tipFriction(this.chalk))
    );
  }
  rubbed() {
    const n = this.rubs;
    this.rubs = 0;
    return n;
  }
  // Somebody else's cue. Over the shot it spoils the aim, and otherwise hurts.
  jolt(side: number) {
    this.shock = this.settings.reduced ? 0 : 1;
    if (this.aiming) {
      this.cancel();
      this.aim.azimuthRad += side;
      this.message = "¡Te empujaron! Revisa la puntería";
      return true;
    }
    return this.emote("ouch");
  }
  // 1 for whoever holds the butt with the left hand.
  private get lefty() {
    return this.settings.left ? 1 : -1;
  }
  // The hand from the feet, and the cue ahead of it.
  private carry(balls: readonly Ball[]) {
    const { x, y, yaw } = this.body,
      { f, s, off, span, tip } = this.hand,
      c = Math.cos(yaw),
      n = Math.sin(yaw),
      side = s * this.lefty,
      way = yaw + off;
    const at = {
      x: x + f * c - side * n + span * Math.cos(way),
      y: y + f * n + side * c + span * Math.sin(way),
      yaw: way,
    };
    const least = restHeight(at, span, arm.high, tip, balls),
      // It climbs over a ball at once and comes down calmly.
      height = Math.max(least, this.reference.height);
    this.reference = {
      ...at,
      height,
      hand: arm.high,
      held: Math.hypot(span, height - arm.high),
    };
    return least;
  }
  // As much of a movement of the hand as the arm allows.
  private stretch(f: number, s: number) {
    const { hand } = this;
    let lo = 0,
      hi = 1;
    if (!holds(hand.f + f, hand.s + s))
      for (let i = 0; i < 14; i++) {
        const k = (lo + hi) / 2;
        if (holds(hand.f + k * f, hand.s + k * s)) lo = k;
        else hi = k;
      }
    else lo = 1;
    hand.f += lo * f;
    hand.s += lo * s;
    return lo;
  }
  // Along the cue. The grip slides over the butt when the arm goes no nearer.
  private push(d: number) {
    const { hand } = this;
    if (d > 0) {
      const slide = Math.min(d, arm.long - hand.span);
      hand.span += slide;
      d -= slide;
    }
    const done = this.stretch(
      d * Math.cos(hand.off),
      d * Math.sin(hand.off) * this.lefty,
    );
    if (d < 0) hand.span = Math.max(arm.short, hand.span + d * (1 - done));
  }
  // Around the tip, which does not move.
  private swing(angle: number) {
    const { hand } = this,
      off = clamp(hand.off + angle, -arm.wrist, arm.wrist),
      f = hand.span * (Math.cos(hand.off) - Math.cos(off)),
      s = hand.span * (Math.sin(hand.off) - Math.sin(off)) * this.lefty;
    if (!holds(hand.f + f, hand.s + s)) return;
    hand.f += f;
    hand.s += s;
    hand.off = off;
  }
  // The stick works like the keys that walk. All the way out, it runs.
  drive(x: number, y: number) {
    const began = !this.driving;
    this.pad = { x, y };
    if (!this.driving) return;
    this.joke = undefined;
    if (!this.activeShot) this.hold = 0;
    // Walking on does not erase what was just said.
    if (began && !this.aiming) this.message = "";
  }
  get driving() {
    return !!this.pad.x || !!this.pad.y;
  }
  // Only while nobody is over the cue. Moving or aiming ends it at once.
  emote(name: Emote) {
    // A blow does not wait for the player to stop looking around.
    if (name === "ouch" && !this.aiming && !this.manual) {
      this.overhead = false;
      this.free = undefined;
    }
    if (
      this.aiming ||
      this.manual ||
      this.overhead ||
      this.looking ||
      this.holding ||
      this.mode === "IMPACT"
    )
      return false;
    if (this.mode === "INSPECTING")
      this.mode = this.activeShot ? "BALLS_MOVING" : "EXPLORING";
    this.keys.clear();
    this.takes = (this.takes + 1) % 1000;
    this.rubbing = 0;
    this.joke = {
      name,
      take: this.takes,
      left: gestures[name].seconds,
      shown: false,
    };
    return true;
  }
  cancel() {
    this.pinned = false;
    this.stroke.cancel();
    if (this.preparing) this.mode = "AIMING";
  }
  release() {
    this.cancel();
    this.spinning = false;
    this.keys.clear();
    this.pad = { x: 0, y: 0 };
    this.free = undefined;
    this.overhead = false;
    this.joke = undefined;
    this.hold = 0;
    this.struck = undefined;
    if (this.manual) {
      this.mode = "EXPLORING";
      this.line = false;
    }
    this.message = "";
  }
  private white(balls: readonly Ball[]) {
    return balls.find((b) => b.id === 0 && b.state === "REST");
  }
  // Raise the cue only as far as the obstacles behind the ball require. The
  // chosen elevation returns when they no longer interfere. The direction and
  // the contact point always remain those of the player.
  private fit(white: Vec, balls: readonly Ball[]) {
    this.raised = "";
    const wanted = { ...this.aim, elevationRad: this.tilt };
    const e = clearElevation(white, wanted, balls);
    if (e !== undefined && e > this.tilt) {
      const o = obstruction(white, wanted, balls);
      if (o) this.raised = describe(o);
    }
    this.aim.elevationRad = e ?? this.tilt;
  }
  private blocked(white: Vec, balls: readonly Ball[]) {
    if (!reachable(this.body, white, this.aim.azimuthRad))
      return `Fuera de alcance · ${by("pulsa E", "levántate")} y rodea la mesa para esta dirección`;
    const o = obstruction(white, this.aim, balls);
    if (o)
      return `Taco bloqueado por ${describe(o)} · sube el punto de contacto${by(" con Q", "")} o cambia de dirección`;
    return "";
  }
  private allowed(balls: readonly Ball[]) {
    const b = this.white(balls);
    if (!b) {
      this.message = "La blanca no está disponible";
      return false;
    }
    if (!this.preparing) this.fit(b.p, balls);
    const reason = this.blocked(b.p, balls);
    if (reason) {
      this.message = reason;
      return false;
    }
    return true;
  }
  key(code: string, down: boolean, balls: readonly Ball[]) {
    if (!down) {
      if (code === "KeyQ" && this.keys.has(code) && this.mode === "AIMING")
        this.spinning = !this.spinning && !this.turned;
      this.keys.delete(code);
      if (code === "AltLeft" || code === "AltRight") this.free = undefined;
      return;
    }
    if (this.keys.has(code)) return;
    this.keys.add(code);
    if (code === "KeyQ") this.turned = false;
    this.message = "";
    this.joke = undefined;
    if (code === "KeyE" && this.aiming) {
      this.cancel();
      this.free = undefined;
      this.body.yaw = this.aim.azimuthRad;
      this.mode = "EXPLORING";
      this.saved = false;
      return;
    }
    if (this.preparing || this.mode === "IMPACT") return;
    if (this.holding) {
      if (this.activeShot) return;
      // The balls already stopped: a key ends the pause instead of being lost.
      this.hold = 0;
    }
    if (code === "KeyO") {
      if (!this.policy.overheadCameraEnabled) {
        this.message = "Vista cenital desactivada";
        return;
      }
      this.overhead = !this.overhead;
      this.free = undefined;
      return;
    }
    if (this.overhead) return;
    if (code === "AltLeft" || code === "AltRight") {
      this.free = { yaw: this.yaw, pitch: this.pitch };
      return;
    }
    if (this.looking) return;
    if (code === "KeyC" && !this.manual) {
      if (this.mode === "INSPECTING") {
        const b = this.white(balls);
        if (
          this.inspectFromAim &&
          b &&
          !this.activeShot &&
          reachable(this.body, b.p, this.aim.azimuthRad)
        )
          this.mode = "AIMING";
        else this.mode = this.activeShot ? "BALLS_MOVING" : "EXPLORING";
      } else {
        this.inspectFromAim = this.aiming;
        if (this.aiming) this.body.yaw = this.aim.azimuthRad;
        this.mode = "INSPECTING";
      }
      return;
    }
    if (this.mode === "INSPECTING" || this.activeShot) return;
    if (code === "KeyF") {
      // One stands up to do it. The aim waits.
      if (this.aiming) this.body.yaw = this.aim.azimuthRad;
      if (this.manual) this.line = false;
      this.mode = "EXPLORING";
      this.spinning = false;
      this.emote("chalk");
      return;
    }
    if (code === "KeyV") {
      if (this.manual) {
        this.mode = "EXPLORING";
        this.line = false;
        return;
      }
      if (this.aiming) this.body.yaw = this.aim.azimuthRad;
      this.pinned = false;
      this.hand = {
        ...{ f: 0.48, s: arm.side, span: arm.long, tip: 0.03 },
        // Towards where one looks, not beside it.
        off: -this.lefty * Math.asin(arm.side / arm.long),
      };
      this.reference.height = 0;
      this.carry(balls);
      this.mode = "MANUAL_ALIGNMENT";
      this.line = false;
      return;
    }
    if (this.manual) {
      if (code === "KeyL") {
        if (this.policy.manualAxisExtensionEnabled) this.line = !this.line;
        else this.message = "Prolongación desactivada en ajustes";
      }
      return;
    }
    if (code === "KeyE") {
      const b = this.white(balls);
      if (!b) {
        this.message = "Sin blanca · reinicia la mesa";
        return;
      }
      if (!reachable(this.body, b.p, this.body.yaw)) {
        this.message = "Acércate y mira hacia la blanca";
        return;
      }
      if (
        this.dynamic !== (this.aim.contactModel === "dynamic") ||
        !this.saved ||
        !reachable(this.body, b.p, this.aim.azimuthRad)
      ) {
        this.aim = initialAim(this.body.yaw, this.dynamic);
        this.tilt = level;
      }
      this.mode = "AIMING";
      this.spinning = false;
      this.lateral = 0;
      this.lift = 0;
      this.saved = true;
    }
  }
  wheel(delta: number) {
    if (this.preparing || this.looking || this.overhead) return;
    const step = Math.sign(delta);
    if (this.manual)
      this.hand.tip = clamp(this.hand.tip - 0.012 * step, 0.01, 0.34);
    if (this.aiming)
      this.tilt = this.aim.elevationRad = clamp(
        this.aim.elevationRad - (step * Math.PI) / 360,
        0,
        this.dynamic ? steepLimit : maxElevation,
      );
    this.message = "";
  }
  press(t: number, balls: readonly Ball[]) {
    if (this.manual) {
      this.pinned = true;
      return;
    }
    // A click settles the point and may start the stroke at once.
    if (!this.keys.has("KeyQ")) this.spinning = false;
    if (
      this.mode !== "AIMING" ||
      this.looking ||
      this.overhead ||
      this.adjusting ||
      this.activeShot
    )
      return;
    if (!this.allowed(balls)) return;
    this.message = "";
    this.stroke.arm(t);
    this.mode = "STROKE_READY";
  }
  mouse(
    x: number,
    y: number,
    t: number,
    balls: readonly Ball[],
  ): Strike | undefined {
    if (![x, y, t].every(Number.isFinite) || this.overhead) return;
    if (this.preparing) {
      if (!y) return;
      this.mode = "STROKING";
      const hit = this.stroke.sample(
        t,
        y * this.settings.gain * (this.settings.reverse ? 1 : -1),
        this.settings.deadZone,
      );
      if (!hit) return;
      if (!this.allowed(balls)) {
        this.cancel();
        return;
      }
      this.mode = "IMPACT";
      this.activeShot = true;
      this.saved = false;
      this.body.yaw = this.aim.azimuthRad;
      this.body.pitch = -0.45;
      this.hold = holdSeconds;
      const b = this.white(balls);
      if (b)
        this.struck = {
          white: [...b.p],
          aim: { ...this.aim },
          bridge: reach(this.body, b.p, this.aim.azimuthRad) === "bridge",
          s: 0,
        };
      return { ...this.aim, cueSpeedMps: hit.speed };
    }
    if (this.holding) return;
    const k = 0.002 * this.settings.sensitivity * (this.fine ? 0.2 : 1);
    if (this.free || (!this.aiming && !this.manual)) {
      const look = this.free ?? this.body;
      look.yaw -= x * k;
      look.pitch = clamp(
        look.pitch - y * k * (this.settings.invertY ? -1 : 1),
        -1.55,
        1.28,
      );
    } else if (this.manual) {
      // The wrist turns the cue. Where it can no more, the arm goes with it.
      const { hand } = this;
      if (this.pinned) this.swing(x * k);
      else {
        const want = hand.off - x * k * 0.6;
        hand.off = clamp(want, -arm.wrist, arm.wrist);
        this.body.yaw += want - hand.off;
        this.push(-y * k * 0.5);
      }
      this.carry(balls);
    } else if (this.adjusting) {
      if (x || y) this.turned = true;
      this.contact(x * k * 0.052, -y * k * 0.052);
    } else {
      this.aim.azimuthRad -= x * k * 0.3;
      this.lift = clamp(this.lift - y * k * 0.15, -0.04, 0.5);
    }
    this.message = "";
  }
  // The same point chosen with a finger, in radii of the white: from where it
  // is now, or from the centre of the ball.
  spin(x: number, y: number, from: "here" | "centre") {
    if (this.mode !== "AIMING") return;
    const { radius } = bed.table;
    if (from === "centre")
      this.aim.tipOffsetXMeter = this.aim.tipOffsetZMeter = 0;
    this.contact(x * radius, y * radius);
    this.message = "";
  }
  // Where the tip meets the white, within what the model allows.
  private contact(side: number, up: number) {
    const u = this.aim.tipOffsetXMeter + side,
      v = this.aim.tipOffsetZMeter + up;
    const factor = Math.max(
      1,
      Math.hypot(u, v) / offsetLimit(bed.table.radius),
    );
    this.aim.tipOffsetXMeter = u / factor;
    this.aim.tipOffsetZMeter = v / factor;
  }
  // Back to where a practice shot was taken, on foot and with nothing pending.
  back({
    x,
    y,
    yaw,
    pitch,
  }: {
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  }) {
    this.release();
    Object.assign(this.body, { x, y, yaw, pitch });
    // The shot that was under way no longer exists.
    this.activeShot = false;
    this.mode = "EXPLORING";
  }
  // What the other player may see. Reads the state and changes nothing.
  pose(balls: readonly Ball[]): Pose {
    const { x, y, yaw, pitch } = this.body,
      b = this.white(balls),
      held = this.struck,
      aiming = this.aiming && !this.obstructed && b;
    const aim = held?.aim ?? this.aim;
    return {
      x,
      y,
      yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      pitch,
      crouch: clamp(-this.height / 0.62, 0, 1),
      aim:
        held || aiming
          ? {
              azimuthRad: Math.atan2(
                Math.sin(aim.azimuthRad),
                Math.cos(aim.azimuthRad),
              ),
              elevationRad: aim.elevationRad ?? 0,
              tipOffsetXMeter: aim.tipOffsetXMeter ?? 0,
              tipOffsetZMeter: aim.tipOffsetZMeter ?? 0,
              stroke: clamp(
                held ? held.s : this.preparing ? this.stroke.s : -readyDistance,
                -0.6,
                0.1,
              ),
              rest: held
                ? held.bridge
                : !!b && reach(this.body, b.p, aim.azimuthRad) === "bridge",
            }
          : null,
      rule: this.manual
        ? {
            x: this.reference.x,
            y: this.reference.y,
            yaw: Math.atan2(
              Math.sin(this.reference.yaw),
              Math.cos(this.reference.yaw),
            ),
            height: this.reference.height,
            held: this.reference.held,
            hand: this.reference.hand,
          }
        : null,
      grip: this.settings.grip,
      left: this.settings.left,
      outfit: this.settings.outfit,
      stick: this.settings.stick,
      emote: this.joke ? { name: this.joke.name, take: this.joke.take } : null,
    };
  }
  observe() {
    this.activeShot = true;
    this.mode = "BALLS_MOVING";
  }
  acknowledge(rest: boolean) {
    if (!this.activeShot) return;
    if (rest) {
      this.activeShot = false;
      if (this.mode !== "INSPECTING") this.mode = "EXPLORING";
    } else if (this.mode === "IMPACT") this.mode = "BALLS_MOVING";
  }
  update(seconds: number, balls: readonly Ball[]): PlayerView {
    const dt = clamp(seconds, 0, 0.1);
    const held = this.holding;
    if (held) {
      this.hold = Math.max(0, this.hold - dt);
      this.rise = 0.8;
    } else this.rise = Math.max(0, this.rise - dt);
    const axis = (a: string, b: string) =>
      Number(this.keys.has(a)) - Number(this.keys.has(b));
    // Over the cue the stick is not on screen, so it moves nothing.
    const { x: px, y: py } = this.aiming ? { x: 0, y: 0 } : this.pad,
      push = Math.min(1, Math.hypot(px, py)),
      // Most of the way is a walk, slow or not. The rest is the run.
      gait = push ? Math.min(1, push / 0.85) / push : 0,
      haste = clamp((push - 0.85) / 0.15, 0, 1);
    const f = axis("KeyW", "KeyS") + py * gait,
      r = axis("KeyD", "KeyA") + px * gait;
    // Z does the same as Ctrl, which with W closes the tab in some browsers.
    const vertical =
      Number(this.keys.has("Space")) -
      Number(this.keys.has("ControlLeft") || this.keys.has("KeyZ"));
    const scale = (dt * (this.fine ? 0.32 : 1)) / Math.max(1, Math.hypot(f, r));
    if (!this.preparing && !this.overhead && !held) {
      this.height = clamp(this.height + vertical * dt * 0.65, -1.2, 0.32);
      if (this.manual && !this.looking) {
        // The feet walk and the cue goes with them. The arrows move the hand.
        const step = dt * (this.fine ? 0.08 : 0.4);
        this.push(step * axis("ArrowUp", "ArrowDown"));
        this.swing(step * axis("ArrowRight", "ArrowLeft"));
        walk(this.body, scale * f, scale * r);
        const least = this.carry(balls);
        this.reference.height +=
          (least - this.reference.height) * (1 - Math.exp(-dt * 12));
        this.carry(balls);
      } else if (this.aiming) {
        if (!this.looking) {
          // The arrows need neither mouse nor touchpad.
          const side = axis("ArrowRight", "ArrowLeft"),
            up = axis("ArrowUp", "ArrowDown"),
            step = dt * (this.fine ? 0.003 : 0.012);
          if (side || up) this.contact(side * step, up * step);
          this.lateral = clamp(this.lateral + scale * r * 0.12, -0.15, 0.15);
          this.lift = clamp(this.lift + f * scale * 0.38, -0.04, 0.5);
        }
      } else {
        const distance =
          scale * (this.shift && !this.manual ? 2.85 : 1.55 + 1.3 * haste);
        walk(this.body, distance * f, distance * r);
      }
    }
    let { x, y, yaw, pitch } = this.body;
    let z = clamp(this.settings.eye + bed.floor + this.height, 0.16, 1.18);
    const b = this.white(balls);
    const view: PlayerView = {
      eye: [x, y, z],
      yaw,
      pitch,
      fov: this.settings.fov,
      overhead: this.overhead && this.policy.overheadCameraEnabled,
      grip: this.settings.grip,
      left: this.settings.left,
      outfit: this.settings.outfit,
      stick: this.settings.stick,
    };
    if (this.manual) {
      z = Math.max(z, arm.high + 0.12);
      // The eyes follow the tip, leaning over the rail a little.
      const { x: tx, y: ty, height } = this.reference;
      x += 0.08 * Math.cos(yaw);
      y += 0.08 * Math.sin(yaw);
      yaw = Math.atan2(ty - y, tx - x);
      pitch = Math.atan2(height - 0.05 - z, Math.hypot(tx - x, ty - y)) - 0.07;
      view.cue = referencePose(this.reference);
      view.hold = this.reference.held;
      if (this.line && this.policy.manualAxisExtensionEnabled) {
        const projected = projectAxis(this.reference);
        if (projected) view.line = projected;
      }
    } else if ((this.aiming || this.mode === "IMPACT") && b) {
      yaw = this.aim.azimuthRad;
      if (this.mode === "AIMING") this.fit(b.p, balls);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const behind = clamp(
        (b.p[0] - x) * c + (b.p[1] - y) * s - 0.26,
        0.48,
        1.1,
      );
      const side = this.lateral + (this.settings.left ? -0.017 : 0.017);
      const tx = b.p[0] - behind * c + side * s,
        ty = b.p[1] - behind * s - side * c;
      // The mechanical bridge lets the head follow the line from further away.
      const lean = reach(this.body, b.p, yaw) === "bridge" ? 1 : 0.49;
      const limit = Math.max(1, Math.hypot(tx - x, ty - y) / lean);
      x += (tx - x) / limit;
      y += (ty - y) / limit;
      z = clamp(
        0.14 +
          behind * Math.tan(this.aim.elevationRad) +
          this.lift +
          this.height,
        Math.min(0.92, 0.105 + behind * Math.tan(this.aim.elevationRad)),
        0.92,
      );
      pitch = Math.atan2(b.p[2] - z, behind);
      const reason = this.blocked(b.p, balls);
      if (!reason) {
        if (this.obstructed) this.message = "";
        this.obstructed = false;
        view.bridge = reach(this.body, b.p, yaw) === "bridge";
        const s =
          this.mode === "IMPACT"
            ? 0
            : this.preparing
              ? this.stroke.s
              : -readyDistance;
        view.cue = cuePose(b.p, this.aim, s);
        view.stroke = s;
      } else {
        this.message = reason;
        this.obstructed = true;
      }
    }
    if (!held) this.struck = undefined;
    else if (this.struck && !view.cue) {
      // The cue stays down while the head does. It draws back if the white
      // stops or returns, so that they are never seen crossing.
      const { white, aim, bridge } = this.struck,
        ball = balls.find((x) => !x.id);
      const { direction } = cuePose(white, aim, 0);
      const away = ball?.v.reduce((n, v, i) => n + v * (direction[i] ?? 0), 0);
      if (away !== undefined && away < 0.05)
        this.struck.s = Math.max(-0.25, this.struck.s - dt * 0.9);
      view.cue = cuePose(white, aim, this.struck.s);
      view.bridge = bridge;
      view.stroke = this.struck.s;
    }
    if (this.joke) {
      // Real time from its first frame, so that a slow machine neither
      // stretches nor skips it.
      if (this.joke.shown) this.joke.left -= Math.max(0, seconds);
      this.joke.shown = true;
      const { name, take, left } = this.joke,
        age = gestures[name].seconds - left;
      // The cube goes over the tip a few times.
      if (name === "chalk")
        while (this.rubbing < 4 && age > 0.7 + 0.5 * this.rubbing) {
          this.rubbing++;
          this.rubs++;
        }
      if (left <= 0) this.joke = undefined;
      else if (name === "poke") {
        // Seen from one's own eyes: the cue goes out and comes back.
        const out = thrust(age),
          c = Math.cos(this.body.yaw),
          s = Math.sin(this.body.yaw),
          far = 0.62 + 0.75 * out,
          side = 0.16 * (1 - 0.6 * out) * (this.settings.left ? -1 : 1);
        view.cue = {
          center: [
            this.body.x + far * c + side * s,
            this.body.y + far * s - side * c,
            this.settings.eye + bed.floor - 0.3,
          ],
          direction: [c, s, 0],
        };
      } else {
        view.emote = { name, take };
        const shot = stage(this.body);
        [x, y, z] = shot.eye;
        ({ yaw, pitch } = shot);
      }
    }
    if (this.free) {
      yaw = this.free.yaw;
      pitch = this.free.pitch;
    }
    if (held)
      return { ...view, eye: this.eye, yaw: this.yaw, pitch: this.pitch };
    // Stand up calmly after a shot instead of jumping to eye level.
    const rate =
      view.emote && this.settings.reduced
        ? 1000
        : this.settings.reduced
          ? 26
          : view.emote || this.rise > 0
            ? 5
            : 15;
    const mix = 1 - Math.exp(-dt * rate);
    // Smooth transitions without moving the collision body.
    this.eye = [
      this.eye[0] + (x - this.eye[0]) * mix,
      this.eye[1] + (y - this.eye[1]) * mix,
      this.eye[2] + (z - this.eye[2]) * mix,
    ];
    this.yaw +=
      Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * mix;
    this.pitch += (pitch - this.pitch) * mix;
    // A push shakes the head and leaves no trace on the aim.
    this.shock = this.shock < 0.01 ? 0 : this.shock * Math.exp(-dt * 5);
    const t = this.shock * 9;
    return {
      ...view,
      eye: this.eye,
      yaw: this.yaw + 0.05 * this.shock * Math.sin(t * 2.3),
      pitch: this.pitch - 0.07 * this.shock * Math.cos(t * 1.7),
    };
  }
}
