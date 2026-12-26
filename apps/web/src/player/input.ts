import type { Ball, Strike } from "@rps/physics";
import { outfits } from "../figure/body.js";
import { guard } from "../guard.js";
import { emoteMenu, type Hint } from "../hud.js";
import { relabel } from "../rig.js";
import { sticks } from "../sticks.js";
import { Player, type PlayerView } from "./control.js";
import { calibratedGain, Stroke } from "./stroke.js";

export interface Hooks {
  // Keys and clicks of the match itself. They win over those of the body.
  command: (code: string) => boolean;
  placing: () => boolean;
  movable: () => boolean;
  practising: () => boolean;
  returnable: () => boolean;
  // Opens the chat of the room, if there is one.
  talk: () => boolean;
  typing: () => boolean;
  hush: () => void;
  online: () => boolean;
  drop: () => void;
  hints: (items: readonly Hint[]) => void;
  denied: () => void;
  // Whether closing the page now would lose something.
  playing: () => boolean;
  observeGesture: (p: Player) => void;
  canShoot: () => boolean;
  balls: () => readonly Ball[];
  fire: (cmd: Strike) => void;
  redraw: () => void;
  restart: () => void;
  closePanels: () => void;
}

function element<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw Error(id);
  return el as T;
}
const jokeKey = ["X", "Gestos"] as const;
const walkKeys = ["W A S D", "Caminar · Shift para correr"] as const;
function hints(
  p: Player,
  placing: boolean,
  movable: boolean,
  practising: boolean,
  returnable: boolean,
  crouch: string,
): Hint[] {
  const again = returnable ? [["R", "Repetir el tiro"] as const] : [];
  if (p.joking) return [["W A S D", "Dejar el gesto"], jokeKey];
  if (p.overhead) return [["O", "Volver a la mesa"]];
  if (p.looking) return [["Alt", "Suelta para volver"]];
  if (placing)
    return [
      ["Ratón", "Mover la bola"],
      ["Clic", "Dejarla ahí"],
      ...again,
      walkKeys,
    ];
  if (p.manual)
    return [
      ["Ratón", "Girar el taco"],
      ["W A S D", "Mover el taco"],
      ["Rueda", "Altura"],
      ["V", "Salir"],
    ];
  if (p.preparing)
    return [
      ["Ratón ↓", "Retirar el taco"],
      ["Ratón ↑", "Golpear"],
      ["Soltar", "Cancelar"],
    ];
  if (p.adjusting)
    return [
      ["Ratón", "Elegir dónde golpear"],
      ["Q", "Fijar"],
      ["Clic", "Fijar y golpear"],
    ];
  if (p.aiming)
    return [
      ["Clic", "Mantener y golpear"],
      ["Q o flechas", "Efecto"],
      ["Rueda", "Inclinar el taco"],
      ["T", "Cambiar agarre"],
      ["Alt", "Mirar alrededor"],
      ["E", "Levantarse"],
    ];
  if (p.mode === "INSPECTING")
    return [walkKeys, [crouch, "Bajar o subir"], ["C", "Volver"]];
  if (p.moving) return [...again, walkKeys, ["C", "Mirar de cerca"], jokeKey];
  return [
    walkKeys,
    ["E", "Apuntar"],
    ...again,
    ...(movable ? [["B", "Mover la blanca"] as const] : []),
    ...(practising ? [["M", "Acomodar bolas"] as const] : []),
    ["C", "Mirar de cerca"],
    ["V", "Taco como regla"],
    jokeKey,
  ];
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
  const shield = guard(input("immersive"), {
    busy: () => active || pending || hooks.playing(),
    changed: () => hooks.redraw(),
  });
  // Never over a shot nor with a ball in the hand.
  const jokes = emoteMenu((name) => {
    if (hooks.placing() || !locked() || calibrating) return false;
    const done = player.emote(name);
    if (done) hooks.redraw();
    return done;
  });
  const store = () => {
    try {
      localStorage.setItem(
        "rps-controls-v1",
        JSON.stringify({
          ...setting,
          ...policy,
          hints: help,
          immersive: input("immersive").checked,
          revision: 3,
        }),
      );
    } catch {
      /* Local storage may be disabled. */
    }
  };
  let help = true;
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem("rps-controls-v1") ?? "{}") ?? {};
  } catch {
    /* Use defaults. */
  }
  help = saved.hints !== false;
  input("immersive").checked = saved.immersive !== false;
  input("immersive").addEventListener("change", store);
  const grip = element<HTMLSelectElement>("grip"),
    outfit = element<HTMLSelectElement>("outfit"),
    stick = element<HTMLSelectElement>("stick");
  for (const [i, { name }] of outfits.entries())
    outfit.add(new Option(name, String(i)));
  for (const [i, { name }] of sticks.entries())
    stick.add(new Option(name, String(i)));
  setting.grip = saved.grip === "closed" ? "closed" : "open";
  setting.outfit = outfits[saved.outfit as number]
    ? (saved.outfit as number)
    : 0;
  setting.stick = sticks[saved.stick as number] ? (saved.stick as number) : 0;
  grip.value = setting.grip;
  outfit.value = String(setting.outfit);
  stick.value = String(setting.stick);
  grip.onchange =
    outfit.onchange =
    stick.onchange =
      () => {
        setting.grip = grip.value === "closed" ? "closed" : "open";
        setting.outfit = outfit.selectedIndex;
        setting.stick = stick.selectedIndex;
        store();
        hooks.redraw();
      };
  // Settings saved before the lower initial gain keep every other choice.
  const revision = Number(saved.revision);
  if (!(revision >= 2) && saved.gain === 0.001) delete saved.gain;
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
    // They were off by default before the third revision.
    box.checked = policy[key] = !(revision >= 3) || saved[key] !== false;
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
    jokes.close();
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
    info.textContent = "Pulsa otra vez para tomar el control con el ratón.";
    hooks.denied();
  }
  async function lock(training: boolean) {
    if (active || pending) return;
    if (!canvas.requestPointerLock) {
      info.textContent = "Este navegador no permite jugar con el ratón.";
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
      // Let go in the meantime, and whoever did it already opened the panel.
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
    void shield.enter();
    if (!calibrating) {
      playing = true;
      relabel(enter, "Continuar");
      info.textContent = adjusted
        ? "Tu navegador acelera el ratón. Los golpes pueden variar un poco."
        : "";
    }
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
  // Losing the page while the mouse was still being asked for has to leave
  // something to click, or the game would stay without controls.
  function left() {
    const waiting = pending;
    release();
    if (waiting) hooks.denied();
  }
  window.addEventListener("blur", left);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) left();
  });
  window.addEventListener("pagehide", release);
  document.addEventListener("pointercancel", () => {
    hooks.redraw();
    player.cancel();
    calibrator.cancel();
  });
  // Firefox and its relatives (Zen) may report no buttons in the movements of
  // a captured mouse. Only a browser seen reporting this press is believed
  // when it stops doing so. Otherwise the release event ends the stroke.
  let reported = false,
    warned = false;
  document.addEventListener("dragstart", (e) => {
    if (active) e.preventDefault();
  });
  document.addEventListener("mousedown", (e) => {
    if (!locked() || e.button !== 0) return;
    e.preventDefault();
    hooks.hush();
    reported = false;
    if (calibrating) calibrator.arm(e.timeStamp);
    else if (hooks.placing()) hooks.drop();
    else if (!hooks.canShoot()) player.message = "Espera tu turno";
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
    if (e.buttons & 1) reported = true;
    else if (reported) {
      reported = false;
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
          slider.value = String(
            calibratedGain(setting.gain, samples) *
              Number(slider.dataset.scale),
          );
          slider.dispatchEvent(new Event("input"));
          info.textContent = "Listo. El taco ya responde a tu ratón.";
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
      // With the keyboard lent the browser leaves this key to the game.
      e.preventDefault();
      release();
      return;
    }
    // Writing with the mouse captured: the keys belong to the message.
    if (hooks.typing()) return;
    if (/^(Numpad)?Enter$/.test(e.code) && !player.preparing && hooks.talk()) {
      e.preventDefault();
      player.keys.clear();
      return;
    }
    if (e.metaKey || e.code === "Tab") return;
    e.preventDefault();
    if (calibrating || e.repeat) return;
    if (e.code === "KeyH") {
      help = !help;
      store();
      hooks.redraw();
      return;
    }
    if (e.code === "KeyT") {
      if (player.preparing || player.manual || player.overhead) return;
      grip.value = setting.grip === "open" ? "closed" : "open";
      grip.dispatchEvent(new Event("change"));
      player.message =
        setting.grip === "open"
          ? "Agarre normal: el taco se apoya sobre el pulgar"
          : "Agarre cerrado: el índice rodea el taco";
      return;
    }
    if (
      !player.aiming &&
      !player.manual &&
      !player.overhead &&
      !hooks.placing() &&
      jokes.key(e.code)
    ) {
      hooks.redraw();
      return;
    }
    jokes.close();
    if (!player.preparing && !player.aiming && hooks.command(e.code)) {
      hooks.redraw();
      return;
    }
    if (e.code === "KeyG" && player.mode === "AIMING") hooks.command(e.code);
    if (hooks.placing() && ["KeyE", "KeyV", "KeyX"].includes(e.code)) {
      player.message = "Primero deja la bola con un clic";
      hooks.redraw();
      return;
    }
    player.key(e.code, true, hooks.balls());
    if (e.code === "ControlLeft" && !shield.safe && !warned && !player.aiming) {
      warned = true;
      player.message =
        "Agáchate con Z: aquí Ctrl + W es del navegador y cierra la pestaña";
    }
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
    const tip = element("tip"),
      marker = element("contact");
    marker.hidden = calibrating || !player.aiming;
    const text = calibrating
      ? `Golpe ${["suave", "medio", "fuerte"][samples.length]} · ${samples.length + 1} de 3. Mantén el clic, lleva el ratón hacia ti y empuja.`
      : player.message;
    tip.textContent = text;
    tip.hidden = !text;
    hooks.hints([
      ...(calibrating || !help
        ? []
        : hints(
            player,
            hooks.placing(),
            hooks.movable(),
            hooks.practising(),
            hooks.returnable(),
            shield.safe ? "Ctrl Espacio" : "Z Espacio",
          )),
      ...(help && hooks.online() ? [["Intro", "Chat"] as const] : []),
      ["H", help ? "Ocultar ayuda" : "Ayuda"],
      ["Esc", "Pausa"],
    ]);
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
        `${Math.round((e * 180) / Math.PI)}°` +
        (player.raised ? ` · sobre ${player.raised}` : "") +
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
    relabel(enter, "Jugar");
    info.textContent = "";
    hooks.restart();
  }
  return {
    reset,
    release,
    enter: () => lock(false),
    shield,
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
      if (player.aiming && player.keys.size > 0) hooks.observeGesture(player);
      if (
        !lastView ||
        ((player.manual || player.aiming) && player.keys.size > 0) ||
        lastView.overhead !== view.overhead ||
        lastView.stroke !== view.stroke ||
        !lastView.cue !== !view.cue ||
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
