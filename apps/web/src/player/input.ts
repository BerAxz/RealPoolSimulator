import type { Ball, Strike } from "@rps/physics";
import { Player, type PlayerView } from "./control.js";
import { calibratedGain, Stroke } from "./stroke.js";

export interface Hooks {
  cycle: () => void;
  observeGesture: (p: Player) => void;
  canShoot: () => boolean;
  balls: () => readonly Ball[];
  fire: (cmd: Strike) => void;
  redraw: () => void;
  restart: () => void;
  closePanels: () => void;
}

const modes = {
  EXPLORING: "Exploración",
  INSPECTING: "Inspección",
  AIMING: "Puntería",
  STROKE_READY: "Preparación",
  STROKING: "Gesto de tiro",
  IMPACT: "Contacto",
  BALLS_MOVING: "Bolas en movimiento",
  MANUAL_ALIGNMENT: "Alineación manual",
};
function element<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw Error(id);
  return el as T;
}
function hints(p: Player) {
  if (p.overhead) return "O   Volver a la mesa";
  if (p.looking) return "Suelta Alt para volver a tu vista anterior";
  if (p.manual)
    return "Ratón   Orientar     WASD   Desplazar     Rueda   Altura     L   Prolongar     Alt   Mirar     V   Salir";
  if (p.mode === "INSPECTING")
    return "WASD   Caminar     Ctrl / Espacio   Altura     C   Volver";
  if (p.moving) return "WASD   Caminar     C   Inspeccionar";
  if (p.preparing)
    return "Retrocede y avanza el ratón     ·     Suelta antes de tocar la blanca para cancelar";
  if (p.adjusting)
    return "Mueve el ratón sobre la blanca     ·     Suelta Q para fijar el punto";
  if (p.aiming)
    return "Clic sostenido   Mover taco     Q   Efecto     Rueda   Inclinación     Alt   Mirar     E   Levantarse";
  return "WASD   Caminar     E   Apuntar     C   Inspeccionar     V   Alinear     Ctrl / Espacio   Altura";
}
export function bindPlayer(canvas: HTMLCanvasElement, hooks: Hooks) {
  let player = new Player();
  let playing = false,
    active = false,
    pending = false,
    adjusted = false,
    calibrating = false;
  let last = 0;
  let lastView: PlayerView | undefined;
  let samples: number[] = [];
  const calibrator = new Stroke();
  const enter = element<HTMLButtonElement>("enter");
  const info = element("playerInfo");
  const calibration = element("calibrate");
  const setting = player.settings,
    policy = player.policy;
  const input = (id: string) => element<HTMLInputElement>(id);
  const store = () => {
    try {
      localStorage.setItem(
        "rps-controls-v1",
        JSON.stringify({ ...setting, ...policy, revision: 2 }),
      );
    } catch {
      /* Local storage may be disabled. */
    }
  };
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem("rps-controls-v1") ?? "{}") ?? {};
  } catch {
    /* Use defaults. */
  }
  // Settings saved before the lower initial gain keep every other choice.
  if (saved.revision !== 2 && saved.gain === 0.001) delete saved.gain;
  for (const key of [
    "sensitivity",
    "gain",
    "deadZone",
    "eye",
    "fov",
  ] as const) {
    const slider = input(key);
    const factor = Number(slider.dataset.scale ?? 1);
    const value = saved[key];
    slider.value = String(
      (typeof value === "number" && Number.isFinite(value)
        ? value
        : setting[key]) * factor,
    );
    const apply = () => {
      setting[key] = slider.valueAsNumber / factor;
      element(`${key}Value`).textContent =
        slider.value + (slider.dataset.unit ?? "");
      hooks.redraw();
    };
    slider.oninput = () => {
      apply();
      store();
    };
    apply();
  }
  for (const key of ["left", "reduced", "invertY", "reverse"] as const) {
    const box = input(key);
    box.checked = setting[key] = saved[key] === true;
    box.onchange = () => {
      setting[key] = box.checked;
      store();
      hooks.redraw();
    };
  }
  for (const key of [
    "overheadCameraEnabled",
    "manualAxisExtensionEnabled",
  ] as const) {
    const box = input(key);
    box.checked = policy[key] = saved[key] === true;
    box.onchange = () => {
      policy[key] = box.checked;
      store();
      hooks.redraw();
    };
  }
  function release() {
    pending = false;
    active = false;
    calibrating = false;
    player.release();
    calibrator.cancel();
    last = 0;
    document.body.classList.remove("locked");
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    hooks.redraw();
  }
  function failed() {
    if (active) return;
    pending = false;
    calibrating = false;
    info.textContent =
      "No se pudo capturar el ratón. Haz clic de nuevo para entrar.";
  }
  async function lock(training: boolean) {
    if (active || pending) return;
    if (!canvas.requestPointerLock) {
      info.textContent = "Este navegador no admite Pointer Lock.";
      return;
    }
    hooks.closePanels();
    pending = true;
    calibrating = training;
    samples = [];
    adjusted = false;
    try {
      const request = canvas.requestPointerLock({ unadjustedMovement: true });
      if (!request) adjusted = true;
      await request;
    } catch (err) {
      if (!pending) return;
      if (err instanceof DOMException && err.name === "NotSupportedError") {
        adjusted = true;
        try {
          await canvas.requestPointerLock();
        } catch {
          failed();
        }
      } else failed();
    }
  }
  enter.onclick = () => lock(false);
  calibration.onclick = () => lock(true);
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement !== canvas) {
      release();
      return;
    }
    if (!pending || document.hidden) {
      release();
      return;
    }
    pending = false;
    active = true;
    last = 0;
    document.body.classList.add("locked");
    if (!calibrating) {
      playing = true;
      enter.textContent = "Continuar";
      info.textContent = "Haz clic en Continuar para recuperar el ratón";
    }
    element("inputStatus").textContent = adjusted
      ? "Ratón ajustado"
      : "Ratón relativo";
    hooks.redraw();
  });
  document.addEventListener("pointerlockerror", () => {
    // A rejected raw request can still be followed by the adjusted request.
    window.setTimeout(() => {
      if (pending && document.pointerLockElement !== canvas) failed();
    }, 300);
  });
  const locked = () =>
    active && document.pointerLockElement === canvas && !document.hidden;
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) release();
  });
  window.addEventListener("pagehide", release);
  document.addEventListener("pointercancel", () => {
    hooks.redraw();
    player.cancel();
    calibrator.cancel();
  });
  document.addEventListener("mousedown", (e) => {
    if (!locked() || e.button !== 0) return;
    if (calibrating) calibrator.arm(e.timeStamp);
    else if (!hooks.canShoot())
      player.message = "Esc · Canta bola y tronera o declara seguridad";
    else player.press(e.timeStamp, hooks.balls());
    hooks.redraw();
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) {
      player.cancel();
      calibrator.cancel();
      hooks.redraw();
    }
  });
  function move(e: MouseEvent) {
    if (!locked()) return;
    if (!(e.buttons & 1)) {
      player.cancel();
      calibrator.cancel();
    }
    if (calibrating) {
      const hit = calibrator.sample(
        e.timeStamp,
        e.movementY * setting.gain * (setting.reverse ? 1 : -1),
        setting.deadZone,
      );
      if (hit) {
        samples.push(hit.speed);
        if (samples.length === 3) {
          const slider = input("gain");
          slider.value = String(calibratedGain(setting.gain, samples) * 1000);
          slider.dispatchEvent(new Event("input"));
          info.textContent = `Calibración guardada · ${slider.value} mm por unidad`;
          release();
        }
      }
    } else {
      const cmd = player.mouse(
        e.movementX,
        e.movementY,
        e.timeStamp,
        hooks.balls(),
      );
      hooks.observeGesture(player);
      if (cmd) hooks.fire(cmd);
    }
    hooks.redraw();
  }
  document.addEventListener("mousemove", move);
  window.addEventListener("keydown", (e) => {
    if (!locked()) return;
    if (e.code === "Escape") {
      release();
      return;
    }
    if (e.ctrlKey && ["KeyW", "KeyR", "KeyD"].includes(e.code))
      e.preventDefault();
    if (e.metaKey || e.code === "Tab") return;
    e.preventDefault();
    if (calibrating || e.repeat) return;
    if (e.code === "KeyG" && !player.preparing && !player.moving) hooks.cycle();
    player.key(e.code, true, hooks.balls());
    hooks.redraw();
  });
  window.addEventListener("keyup", (e) => {
    player.key(e.code, false, hooks.balls());
    hooks.redraw();
  });
  document.addEventListener(
    "wheel",
    (e) => {
      if (!locked() || calibrating) return;
      e.preventDefault();
      player.wheel(e.deltaY);
      hooks.redraw();
    },
    { passive: false },
  );
  function hud() {
    const status = element("mode"),
      help = element("instructions");
    const marker = element("contact");
    marker.hidden = calibrating || !player.aiming;
    if (calibrating) {
      status.textContent = `Calibración · ${["Suave", "Media", "Fuerte"][samples.length]}`;
      help.textContent =
        "Mantén el clic, retrocede y avanza el ratón. Suelta entre gestos.   " +
        samples.length +
        " / 3";
      return;
    }
    status.textContent = player.overhead
      ? "Cenital"
      : player.looking
        ? "Mirada libre"
        : modes[player.mode];
    help.textContent = player.message || hints(player);
    if (player.aiming) {
      const {
        tipOffsetXMeter: x,
        tipOffsetZMeter: z,
        elevationRad: e,
      } = player.aim;
      const point = element("point");
      point.style.left = `${50 + (50 * x) / 0.028575}%`;
      point.style.top = `${50 - (50 * z) / 0.028575}%`;
      element("degrees").textContent =
        `${((e * 180) / Math.PI).toFixed(1)}°` +
        (player.raised ? ` · libra ${player.raised}` : "") +
        (lastView?.bridge ? " · puente" : "");
    }
  }
  function reset() {
    player = new Player();
    player.settings = setting;
    player.policy = policy;
    playing = false;
    lastView = undefined;
    last = 0;
    enter.textContent = "Jugar en primera persona";
    info.textContent = "Ratón y teclado · Esc para liberar";
    hooks.restart();
  }
  element("newRack").onclick = reset;
  return {
    reset,
    release,
    get current() {
      return player;
    },
    get aiming() {
      return (
        locked() &&
        !calibrating &&
        player.mode === "AIMING" &&
        !player.looking &&
        !player.overhead
      );
    },
    get captured() {
      return active || pending;
    },
    acknowledge(rest: boolean) {
      player.acknowledge(rest);
    },
    update(now: number) {
      if (active) hud();
      if (!playing) return;
      const view = player.update(last ? (now - last) / 1000 : 0, hooks.balls());
      last = now;
      if (
        !lastView ||
        (player.manual && player.keys.size > 0) ||
        lastView.overhead !== view.overhead ||
        Math.abs(view.pitch - lastView.pitch) > 1e-6 ||
        Math.abs(view.yaw - lastView.yaw) > 1e-6 ||
        view.eye.some((n, i) => Math.abs(n - (lastView?.eye[i] ?? 0)) > 1e-6)
      )
        hooks.redraw();
      lastView = view;
      document.body.dataset.mode = player.mode;
      return view;
    },
  };
}
