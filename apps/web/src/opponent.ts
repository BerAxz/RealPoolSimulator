import type { Plan, Result, Request } from "@rps/bot";
import { cuePose, type CuePose, type Planar } from "@rps/shared";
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
        3000,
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
      };
      current.postMessage(data);
    },
    get waiting() {
      return waiting;
    },
    update(now: number, p: Vec) {
      if (!ready) return;
      const { plan, body } = ready;
      ready.start ??= now;
      const step = prepare(plan, body, p, now - ready.start);
      if (step.contact) cancel();
      return { ...step, cmd: plan.cmd };
    },
  };
}
