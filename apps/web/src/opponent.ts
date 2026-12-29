import type { Plan, Result, Request } from "@rps/bot";
import {
  cuePose,
  reach,
  type CuePose,
  type Planar,
} from "./player/geometry.js";
import type { FigureView } from "./figure/stance.js";
import { type Emote, gestures, jokes } from "./figure/emotes.js";
import { Walker } from "./figure/walker.js";
import type { Vec } from "@rps/physics";

export interface BotView {
  body: Planar;
  cue: CuePose;
  lean: number;
  stroke: number;
}
export function prepare(plan: Plan, body: Planar, p: Vec, ms: number) {
  const { cmd } = plan;
  const lean = Math.min(1, ms / 450);
  const rotate = (1 - lean) ** 2 * 0.08;
  const duration = 320 / cmd.cueSpeedMps;
  const swing = Math.min(1, Math.max(0, (ms - 1000) / duration));
  const back = Math.max(0, Math.min(1, (ms - 550) / 450));
  const s =
    ms < 1000
      ? -0.045 - (0.115 * (1 - Math.cos(Math.PI * back))) / 2
      : -0.16 * (1 - swing * swing);
  const cue = cuePose(p, cmd, s);
  // Approach above the table, then use the chosen axis for the entire stroke.
  cue.center[2] += (1 - lean) * 0.14;
  const [x, y] = cue.direction;
  cue.direction[0] = x * Math.cos(rotate) - y * Math.sin(rotate);
  cue.direction[1] = x * Math.sin(rotate) + y * Math.cos(rotate);
  return { view: { body, cue, lean, stroke: s }, contact: swing === 1 };
}

export function opponent(
  accept: (plan: Plan) => Planar | undefined,
  fail: (text: string) => void,
) {
  let worker: Worker | undefined,
    timer = 0,
    waiting = false;
  // Its figure walks to the shot. The command is already decided and fixed.
  const walker = new Walker();
  // It answers a joke with another one once the player finishes, if it is idle.
  let heard: { take: number; until: number } | undefined,
    reply: { name: Emote; take: number; from: number } | undefined;
  let clock = 0,
    blows = 0,
    held:
      | { view: BotView; rest: boolean; power: boolean; until: number }
      | undefined;
  let ready: { plan: Plan; body: Planar; start?: number } | undefined;
  function cancel() {
    window.clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    ready = undefined;
    waiting = false;
  }
  function error(message: string) {
    cancel();
    waiting = true;
    fail(message);
  }
  return {
    cancel,
    start(data: Request) {
      if (waiting) return;
      waiting = true;
      const current = new Worker(new URL("./bot.worker.ts", import.meta.url), {
        type: "module",
      });
      worker = current;
      timer = window.setTimeout(
        () => error("Tiempo de búsqueda agotado"),
        9000,
      );
      current.onerror = () => {
        if (current === worker) error("Error en el cálculo del rival");
      };
      current.onmessage = ({ data }: MessageEvent<Result>) => {
        if (current !== worker) return;
        cancel();
        waiting = true;
        const { plan } = data;
        if (!plan)
          return error(
            data.interrupted
              ? "Tiempo de búsqueda agotado"
              : "Sin salida legal verificada",
          );
        const body = accept(plan);
        if (!body) return error("Tiro descartado");
        ready = { body, plan };
        walker.go(body);
      };
      current.postMessage(data);
    },
    // Where the match finds it standing.
    stand(body: Planar) {
      held = undefined;
      reply = heard = undefined;
      walker.rest();
      walker.body = body;
    },
    // What is seen of it, also while the other player has the turn.
    figure(
      now: number,
      outfit: number,
      stick: number,
      joke?: { name: Emote; take: number },
    ): FigureView | undefined {
      const dt = Math.min(0.1, Math.max(0, now - clock) / 1000);
      clock = now;
      if (!ready) walker.rest();
      walker.step(dt);
      const { body } = walker;
      if (!body) return;
      if (held && now > held.until) held = undefined;
      if (
        joke &&
        joke.name !== "ouch" &&
        joke.name !== "poke" &&
        joke.take !== heard?.take
      ) {
        heard = {
          take: joke.take,
          until: now + gestures[joke.name].seconds * 1000,
        };
        const i = jokes.indexOf(joke.name);
        reply = {
          name: jokes[(i + joke.take) % jokes.length] ?? "finger",
          take: joke.take,
          from: heard.until + 400,
        };
      }
      // A blow is felt anywhere, except over the cue.
      const busy =
        !!ready ||
        !!held ||
        (reply?.name !== "ouch" && (waiting || !walker.arrived));
      if (
        reply &&
        now >= reply.from &&
        (busy || now > reply.from + gestures[reply.name].seconds * 1000)
      )
        reply = undefined;
      return {
        ...body,
        pitch: -0.35,
        crouch: 0,
        emote:
          reply && now >= reply.from
            ? { name: reply.name, take: reply.take }
            : undefined,
        cue: held?.view.cue,
        stroke: held?.view.stroke ?? 0,
        rest: !!held?.rest,
        grip: held?.power ? "closed" : "open",
        left: false,
        outfit,
        stick,
      };
    },
    // A ball that left the table hit it.
    hurt(now: number) {
      reply = { name: "ouch", take: 1000 + ++blows, from: now };
    },
    get body() {
      return walker.body;
    },
    get waiting() {
      return waiting;
    },
    update(now: number, p: Vec) {
      if (!ready) return;
      const { plan, body } = ready;
      if (walker.arrived) ready.start ??= now;
      const step = prepare(plan, body, p, now - (ready.start ?? now));
      if (ready.start === undefined) return { ...step, cmd: plan.cmd };
      held = {
        view: step.view,
        rest: reach(body, p, plan.cmd.azimuthRad) === "bridge",
        power: plan.cmd.cueSpeedMps > 2.5,
        until: now + (step.contact ? 600 : 100),
      };
      if (step.contact) cancel();
      return { ...step, cmd: plan.cmd };
    },
  };
}
