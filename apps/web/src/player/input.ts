import { type Ball, slipLimit, type Strike, tipFriction } from "@rps/physics";
import { bed } from "../bed.js";
import { outfits } from "../figure/body.js";
import { guard } from "../guard.js";
import { emoteMenu, type Hint } from "../hud.js";
import { relabel } from "../rig.js";
import { sticks } from "../sticks.js";
import { by, touch } from "../touch.js";
import { Player, type PlayerView } from "./control.js";
import { type Act, grain, type Kind, pad } from "./pad.js";
import { calibratedGain, clamp, readyDistance, Stroke } from "./stroke.js";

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
  // Thrusts with the cue at the others, when the match has them.
  pokes: () => boolean;
  poke: () => void;
  rub: (times: number) => void;
  observeGesture: (p: Player) => void;
  canShoot: () => boolean;
  balls: () => readonly Ball[];
  fire: (cmd: Strike) => void;
  redraw: () => void;
  restart: () => void;
  closePanels: () => void;
  // The player took the controls or let them go.
  switched: () => void;
}

function element<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw Error(id);
  return el as T;
}
const chalkKey = ["F", "Tiza al taco"] as const;
const jokeKey = ["X", "Gestos"] as const;
const walkKeys = ["W A S D", "Caminar · Shift para correr"] as const;
function hints(
  p: Player,
  placing: boolean,
  movable: boolean,
  practising: boolean,
  returnable: boolean,
  crouch: string,
  pokes: boolean,
): Hint[] {
  const thrust = pokes ? [["Clic", "Pegar con el taco"] as const] : [];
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
      ["Ratón ↔", "Girar el taco"],
      ["Ratón ↕", "Estirar o recoger el brazo"],
      ["Mantener clic", "Girar sobre la punta"],
      ["W A S D", "Caminar con el taco"],
      ["Rueda", "Altura de la punta"],
      ["L", "Prolongar la línea"],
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
      chalkKey,
      ["T", "Cambiar agarre"],
      ["Alt", "Mirar alrededor"],
      ["E", "Levantarse"],
    ];
  if (p.mode === "INSPECTING")
    return [walkKeys, [crouch, "Bajar o subir"], ["C", "Volver"]];
  if (p.moving)
    return [
      ...again,
      walkKeys,
      ...thrust,
      ["C", "Mirar de cerca"],
      chalkKey,
      jokeKey,
    ];
  return [
    walkKeys,
    ["E", "Apuntar"],
    chalkKey,
    ...thrust,
    ...again,
    ...(movable ? [["B", "Mover la blanca"] as const] : []),
    ...(practising ? [["M", "Acomodar bolas"] as const] : []),
    ["C", "Mirar de cerca"],
    ["V", "Taco como regla"],
    jokeKey,
  ];
}
// The same for whoever plays with fingers: a button for each thing, and none
// for the view, which is moved over the table itself.
function acts(
  p: Player,
  now: {
    placing: boolean;
    movable: boolean;
    practising: boolean;
    returnable: boolean;
    online: boolean;
    pokes: boolean;
  },
): Act[] {
  const above: Act = {
    code: "KeyO",
    label: p.overhead ? "Volver" : "Arriba",
    icon: "above",
    main: p.overhead,
  };
  const again: Act[] = now.returnable
    ? [{ code: "KeyR", label: "Repetir", icon: "back" }]
    : [];
  const talk: Act[] = now.online
    ? [{ code: "Enter", label: "Chat", icon: "talk" }]
    : [];
  const thrust: Act[] = now.pokes
    ? [{ code: "Poke", label: "Pegar", icon: "poke" }]
    : [];
  const joke: Act = { code: "KeyX", label: "Gestos", icon: "joke" };
  if (p.mode === "IMPACT" || p.preparing) return [];
  if (p.overhead) return [above];
  const seen = p.policy.overheadCameraEnabled ? [above] : [];
  if (now.placing)
    return [
      { code: "Click", label: "Dejar aquí", icon: "done", main: true },
      ...again,
      ...talk,
    ];
  if (p.manual)
    return [
      { code: "KeyV", label: "Dejar", icon: "done", main: true },
      ...(p.policy.manualAxisExtensionEnabled
        ? [{ code: "KeyL", label: "Línea", icon: "line" } as const]
        : []),
    ];
  const line: Act[] = now.practising
    ? [{ code: "KeyG", label: "Línea", icon: "line" }]
    : [];
  if (p.aiming)
    return [
      { code: "KeyE", label: "Levantarse", icon: "stand" },
      ...seen,
      ...line,
      ...talk,
    ];
  if (p.moving) return [...again, ...thrust, ...seen, joke, ...talk];
  return [
    { code: "KeyE", label: "Apuntar", icon: "aim", main: true },
    ...(now.movable
      ? [{ code: "KeyB", label: "Blanca", icon: "white" } as const]
      : []),
    ...again,
    ...thrust,
    ...seen,
    ...talk,
    joke,
    { code: "KeyV", label: "Regla", icon: "rule" },
    ...(now.practising
      ? [{ code: "KeyM", label: "Bolas", icon: "rack" } as const]
      : []),
    ...line,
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
    const had = active;
    pending = false;
    active = false;
    calibrating = false;
    jokes.close();
    player.release();
    calibrator.cancel();
    last = 0;
    document.body.classList.remove("locked");
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    // The browser tells when the mouse is free, always a little later.
    if (touch && had) queueMicrotask(hooks.switched);
    hooks.redraw();
  }
  function failed() {
    if (active) return;
    pending = false;
    calibrating = false;
    info.textContent = "Pulsa otra vez para tomar el control con el ratón.";
    hooks.denied();
  }
  function take() {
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
    hooks.switched();
  }
  async function lock(training: boolean) {
    if (active || pending) return;
    if (touch) {
      hooks.closePanels();
      calibrating = training;
      samples = [];
      take();
      // Going back, with the button or the gesture of the phone, pauses the
      // game first instead of leaving the page.
      if (history.state !== "playing") history.pushState("playing", "");
      return;
    }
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
    if (document.pointerLockElement === canvas && pending && !document.hidden)
      return take();
    release();
    hooks.switched();
  });
  window.addEventListener("popstate", () => {
    if (touch) release();
  });
  document.addEventListener("pointerlockerror", () => {
    // A rejected raw request can still be followed by the adjusted request.
    window.setTimeout(() => {
      if (pending && document.pointerLockElement !== canvas) failed();
    }, 300);
  });
  const locked = () =>
    active &&
    (touch || document.pointerLockElement === canvas) &&
    !document.hidden;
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
  // The hand takes the cue, or leaves the ball it was carrying.
  function arm(t: number) {
    hooks.hush();
    if (calibrating) calibrator.arm(t);
    else if (hooks.placing()) hooks.drop();
    else if (player.manual) player.press(t, hooks.balls());
    else if (!player.aiming && !player.manual && hooks.pokes()) poke();
    else if (!hooks.canShoot()) player.message = "Espera tu turno";
    else player.press(t, hooks.balls());
    hooks.redraw();
  }
  // At most one at a time, and never over the shot.
  function poke() {
    if (player.poking || !player.emote("poke")) return;
    hooks.poke();
  }
  function loose() {
    player.cancel();
    calibrator.cancel();
    hooks.redraw();
  }
  // Fingers also send the events of a mouse, which are not for the game.
  document.addEventListener("mousedown", (e) => {
    if (touch || !locked() || e.button !== 0) return;
    e.preventDefault();
    reported = false;
    arm(e.timeStamp);
  });
  document.addEventListener("mouseup", (e) => {
    if (!touch && e.button === 0) loose();
  });
  document.addEventListener("mousemove", (e) => {
    if (touch || !locked()) return;
    if (e.buttons & 1) reported = true;
    else if (reported) {
      reported = false;
      player.cancel();
      calibrator.cancel();
    }
    move(e.movementX, e.movementY, e.timeStamp);
  });
  function move(x: number, y: number, t: number) {
    if (calibrating) {
      const hit = calibrator.sample(
        t,
        y * setting.gain * (setting.reverse ? 1 : -1),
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
          info.textContent = `Listo. El taco ya responde a tu ${by("ratón", "dedo")}.`;
          release();
        }
      }
    } else {
      const cmd = player.mouse(x, y, t, hooks.balls());
      hooks.observeGesture(player);
      if (cmd) hooks.fire(cmd);
      // Whoever plays with fingers reads how it is done until the first shot.
      if (cmd && touch && help) {
        help = false;
        store();
      }
    }
    hooks.redraw();
  }
  const fingers = touch
    ? pad(canvas, {
        look(x, y, ms, t) {
          if (!locked() || calibrating || player.preparing) return;
          // A slow finger turns finer, as a hand does over the cue.
          const pace = Math.hypot(x, y) / Math.max(4, ms),
            k =
              player.aiming || player.manual
                ? clamp(0.5 + 1.6 * pace, 0.5, 2.4)
                : 2.4;
          move(x * k, y * k, t);
        },
        drive(x, y) {
          player.drive(x, y);
          hooks.redraw();
        },
        arm(t) {
          if (locked()) arm(t);
        },
        push(y, t) {
          if (locked() && (calibrating || player.preparing))
            move(0, y * grain, t);
        },
        release: loose,
        spin(x, y, from) {
          player.spin(x, y, from);
          hooks.observeGesture(player);
          hooks.redraw();
        },
        raise(up) {
          for (let i = 0; i < Math.abs(up); i++) player.wheel(-up);
          hooks.redraw();
        },
        press(code) {
          if (!locked()) return;
          if (code === "Enter") hooks.talk();
          else if (code === "Click") arm(performance.now());
          else if (code === "Poke") poke();
          else {
            command(code);
            player.key(code, false, hooks.balls());
          }
        },
        pause: release,
      })
    : undefined;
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
    command(e.code);
  });
  // A key, or the button on screen that does the same.
  function command(code: string) {
    if (code === "KeyH") {
      help = !help;
      store();
      hooks.redraw();
      return;
    }
    if (code === "KeyT") {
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
      jokes.key(code)
    ) {
      hooks.redraw();
      return;
    }
    jokes.close();
    if (!player.preparing && !player.aiming && hooks.command(code)) {
      hooks.redraw();
      return;
    }
    if (code === "KeyG" && player.mode === "AIMING") hooks.command(code);
    if (hooks.placing() && ["KeyE", "KeyV", "KeyX", "KeyF"].includes(code)) {
      player.message = `Primero deja la bola${by(" con un clic", "")}`;
      hooks.redraw();
      return;
    }
    player.key(code, true, hooks.balls());
    if (code === "ControlLeft" && !shield.safe && !warned && !player.aiming) {
      warned = true;
      player.message =
        "Agáchate con Z: aquí Ctrl + W es del navegador y cierra la pestaña";
    }
    hooks.redraw();
  }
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
  // What to do now, for whoever has not taken a shot on this phone yet.
  function advice() {
    if (!touch || !help || !element("lesson").hidden || !hooks.canShoot())
      return "";
    if (player.mode === "EXPLORING" && !player.overhead && !player.joking)
      return "Camina con la palanca y desliza el dedo para mirar. Mira a la blanca y toca Apuntar";
    return player.mode === "AIMING" && !player.overhead
      ? "Desliza para girar el taco. Bájalo con el dedo y súbelo para golpear"
      : "";
  }
  const tin = element("chalk");
  tin.onclick = () => {
    if (!touch || !locked() || calibrating || player.preparing) return;
    command("KeyF");
    player.key("KeyF", false, hooks.balls());
  };
  // What is left on the tip, and how far from the centre it still grips.
  function chalk() {
    const level = Math.round(player.chalk * 100);
    tin.style.setProperty("--level", `${level}%`);
    tin.classList.toggle("low", level < 35);
    tin.ariaLabel = tin.title = `Tiza: ${level} %`;
    const size = 100 * slipLimit(tipFriction(player.chalk));
    element("hold").style.inset = `${50 - size / 2}%`;
    element("white").classList.toggle("slips", player.slippery);
  }
  function hud() {
    chalk();
    const tip = element("tip"),
      marker = element("contact");
    marker.hidden = calibrating || !player.aiming;
    const text = calibrating
      ? `Golpe ${["suave", "medio", "fuerte"][samples.length]} · ${samples.length + 1} de 3. ${by("Mantén el clic, lleva el ratón hacia ti y empuja.", "Baja el taco con el dedo y empuja hacia arriba.")}`
      : player.message || advice();
    tip.textContent = text;
    tip.hidden = !text;
    if (fingers) {
      const kind: Kind =
        calibrating || player.overhead
          ? "still"
          : player.aiming
            ? "aim"
            : player.manual
              ? "rule"
              : "walk";
      fingers.show(
        kind,
        calibrating
          ? []
          : acts(player, {
              placing: hooks.placing(),
              movable: hooks.movable(),
              practising: hooks.practising(),
              returnable: hooks.returnable(),
              online: hooks.online(),
              pokes: hooks.pokes(),
            }),
        calibrating
          ? calibrator.s
          : kind !== "aim"
            ? undefined
            : player.preparing
              ? player.stroke.s
              : -readyDistance,
      );
    } else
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
              hooks.pokes(),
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
      point.style.left = `${50 + (50 * x) / bed.table.radius}%`;
      point.style.top = `${50 - (50 * z) / bed.table.radius}%`;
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
      const rubbed = player.rubbed();
      if (rubbed) hooks.rub(rubbed);
      if (player.aiming && player.keys.size > 0) hooks.observeGesture(player);
      if (
        !lastView ||
        ((player.manual || player.aiming) &&
          (player.keys.size > 0 || player.driving)) ||
        lastView.overhead !== view.overhead ||
        lastView.stroke !== view.stroke ||
        player.poking ||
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
