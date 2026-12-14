import {
  type Ball,
  ball,
  PhysicsWorld,
  type Strike,
  type Event as PhysicsEvent,
  pockets,
} from "@rps/physics";
import {
  type Choice,
  type Call,
  type Match,
  start,
  adjudicate,
  choose,
  group,
  headOptions,
  layout,
  live,
  place,
  spot,
  stalemate,
  targets,
  validCall,
} from "@rps/rules";
import type { Guide } from "@rps/prediction";
import type { Player } from "./player/control.js";

type Shot = { before: Ball[]; cmd: Strike; events: PhysicsEvent[]; call: Call };
type Host = {
  load: (balls: Ball[], repeat?: Strike) => void;
  balls: () => Ball[];
  release: () => void;
  mark: (x?: number, y?: number) => void;
  clear: () => void;
};
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const select = (id: string) => el<HTMLSelectElement>(id);
const input = (id: string) => el<HTMLInputElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
const exercises = [
  "Practica el saque con el rack completo.",
  "Explora el paño y controla dónde queda la blanca.",
  "Busca un contacto frontal y controla la parada.",
  "Roza la bola por un lado para cambiar su dirección.",
  "Q · Baja la punta y golpea antes de perder el giro.",
  "Q · Sube la punta para que la blanca siga avanzando.",
  "Q · Desplaza la punta a un lado y observa el rebote.",
  "V · Compara el eje del taco con una tronera y vuelve a la blanca.",
];
function exercise(i: number) {
  const white = ball(0, -0.68, 0);
  if (!i) return layout(42);
  if (i === 1 || i === 6) return [white];
  return [white, ball(1, i === 3 ? -0.25 : -0.34, i === 3 ? 0.035 : 0)];
}
const lessons = [
  "Coloca la blanca con Confirmar posición y entra en primera persona.",
  "Camina con W, A, S o D cerca de la blanca.",
  "Mira hacia la blanca y pulsa E para apuntar.",
  "Mantén Q y mueve el ratón para dar efecto. Suelta Q.",
  "Mantén clic izquierdo y retira el taco hacia ti unos centímetros.",
  "Avanza el ratón manteniendo el clic hasta golpear.",
  "Tiro completado · Esc para volver al menú.",
];
export function game(host: Host) {
  const desk = el("desk"),
    score = el("score"),
    feedback = el("feedback"),
    menu = button("menu"),
    mode = el<HTMLDetailsElement>("modes");
  const guide = select("guide"),
    speed = input("speed"),
    piece = select("piece"),
    x = input("px"),
    y = input("py"),
    called = select("called"),
    mouth = select("mouth");
  let match: Match | undefined,
    hand = false,
    active: Shot | undefined,
    last: Shot | undefined,
    lesson = -1,
    metric = "",
    lockedGuide: Guide = "OFF";
  const history: Shot[] = [];
  for (let i = 0; i <= 15; i++)
    piece.add(new Option(i ? String(i) : "Blanca", String(i)));
  mouth.add(new Option("Elige tronera", ""));
  for (const p of pockets)
    mouth.add(
      new Option(
        (p.center[0] === 0 ? "Centro" : p.center[0] < 0 ? "Cabecera" : "Pie") +
          (p.center[1] > 0 ? " · norte" : " · sur"),
        String(p.id),
      ),
    );
  function hint() {
    el("lesson").hidden = lesson < 0;
    el("lesson").textContent = lessons[lesson] ?? "";
  }
  function call(): Call {
    if (
      match?.phase !== "play" ||
      !called.value ||
      (called.value !== "safety" && !mouth.value)
    )
      return null;
    return called.value === "safety"
      ? "safety"
      : { ball: Number(called.value), pocket: Number(mouth.value) };
  }
  function level() {
    return match ? lockedGuide : (guide.value as Guide);
  }
  function reference() {
    return match
      ? 2
      : speed.validity.valid && speed.valueAsNumber > 0
        ? speed.valueAsNumber
        : 2;
  }
  function show() {
    let text = "Práctica libre";
    if (match) {
      const g = group(match),
        c = call();
      const rest = targets(match, host.balls());
      text = match.winner
        ? `Gana J${match.winner}`
        : "Local · J" +
          match.turn +
          " · " +
          (g ? `${g} · ${rest.join(", ")}` : "Mesa abierta");
      if (match.message !== "Mesa abierta") text += ` · ${match.message}`;
      if (hand) text += " · Blanca en mano";
      else if (c)
        text +=
          c === "safety"
            ? " · Seguridad"
            : ` · ${c.ball} → ${mouth.selectedOptions[0]?.text}`;
      else if (match.phase === "play") text += " · Canta en Menú";
    } else if (metric) text += ` · ${metric}`;
    if (level() !== "OFF" && !active)
      text += `\n${level()} ≈ ${reference()} m/s`;
    score.textContent = text;
  }
  function permissions() {
    const freeze = (!!match && !match.winner) || !!active;
    for (const id of ["manualAxisExtensionEnabled", "overheadCameraEnabled"])
      input(id).disabled = freeze;
    guide.disabled = speed.disabled = freeze;
    if (speed.parentElement)
      speed.parentElement.hidden = !!match && !match.winner;
    button("lab").disabled = freeze;
    button("newRack").hidden = !!match || !!active;
    button("local").disabled = !!match && !match.winner;
    button("undo").disabled = !history.length;
    button("repeat").disabled = !last;
    el("practice").hidden = !!match || !!active;
    el("match").hidden = !match || !!active;
    el("editor").hidden = !!active || (!!match && !hand);
    el("remove").hidden = !!match;
    piece.disabled = !!match;
    el("calls").hidden = match?.phase !== "play";
    button("draw").hidden = match?.phase !== "play";
    button("rematch").hidden = !match?.winner;
    mode.hidden = !!active;
    el("assistance").hidden = !!active;
    el("title").textContent = active
      ? "Pausa"
      : match
        ? "Bola 8 · Local"
        : "Menú principal";
    el("region").textContent = hand
      ? match?.hand === "head"
        ? "Mano · X menor que −0,635"
        : "Mano · Toda la mesa"
      : "Colocación libre";
    if (match) piece.value = "0";
    if (hand)
      el("playerInfo").textContent = "Menú · Confirma la posición de la blanca";
    else if (match?.phase === "choice")
      el("playerInfo").textContent = "Menú · Elige cómo continuar";
    else if (match?.winner) el("playerInfo").textContent = "Partida finalizada";
    else if (match)
      el("playerInfo").textContent = "Esc para abrir el menú y cantar";

    show();
  }
  function panel(open: boolean) {
    desk.hidden = !open;
    menu.textContent = open ? "Cerrar" : "Menú";
    if (!open) host.mark();
    else desk.scrollTop = 0;
  }
  menu.onclick = () => {
    mode.open = !match;
    panel(!!desk.hidden);
  };
  called.onchange = mouth.onchange = () => {
    host.clear();
    show();
  };
  guide.onchange = speed.oninput = () => {
    host.clear();
    show();
  };
  function load(balls: Ball[], repeat?: Strike) {
    host.mark();
    host.clear();
    host.load(balls, repeat);
    permissions();
  }
  function votes(action: string) {
    return (
      confirm(`Jugador 1 · ¿Aceptar ${action}?`) &&
      confirm(`Jugador 2 · ¿Aceptar ${action}?`)
    );
  }
  function setup(s?: Match, tutorial = false) {
    host.release();
    match = s;
    active = last = undefined;
    history.length = 0;
    metric = feedback.textContent = "";
    lesson = tutorial ? 0 : -1;
    hint();
    hand = !!s;
    if (s) {
      lockedGuide = guide.value as Guide;
      x.value = "-0.7";
      y.value = "0";
    }
    const i = select("exercise").selectedIndex;
    el("task").textContent = exercises[i] ?? "";
    mode.open = false;
    if (tutorial) {
      x.value = "-.68";
      y.value = "0";
      piece.value = "0";
    }
    panel(!!s || tutorial || !desk.hidden);
    load(
      s
        ? layout(crypto.getRandomValues(new Uint32Array(1))[0] ?? 42)
        : exercise(i),
    );
    decisions();
  }
  function decisions() {
    const area = el("decisions");
    area.replaceChildren();
    if (!match) return;
    mouth.value = "";
    if (hand)
      for (const id of headOptions(match, host.balls())) {
        const b = document.createElement("button");
        b.textContent = `Reponer la ${id} en el punto de pie`;
        b.onclick = () => {
          load(spot(host.balls(), id));
          decisions();
        };
        area.append(b);
      }
    const labels: Record<Choice, string> = {
      accept: "Aceptar posición",
      head: "Mano detrás de línea",
      again: "Rearmar y sacar",
      pass: "Rearmar · repite rival",
    };
    for (const choice of match.choices) {
      const b = document.createElement("button");
      b.textContent = labels[choice];
      b.onclick = () => {
        if (!match) return;
        match = choose(match, choice);
        if (match.phase === "break") {
          setup(match);
          return;
        }
        hand = !!match.hand;
        decisions();
        permissions();
      };
      area.append(b);
    }
    called.replaceChildren(
      new Option("Elige bola", ""),
      new Option("Seguridad", "safety"),
    );
    for (const id of targets(match, host.balls()))
      called.add(new Option(String(id), String(id)));
    show();
  }
  button("train").onclick = () => {
    select("exercise").selectedIndex = 0;
    setup();
  };
  button("tutorial").onclick = () => {
    select("exercise").selectedIndex = 1;
    setup(undefined, true);
  };
  button("local").onclick = () => {
    if (!match || (match.winner && votes("revancha")))
      setup(start(select("breaker").selectedIndex ? 2 : 1));
  };
  button("draw").onclick = () => {
    if (match && votes("estancamiento")) setup(stalemate(match, true, true));
  };
  button("rematch").onclick = () => {
    if (match && votes("revancha")) setup(start(match.breaker === 1 ? 2 : 1));
  };
  select("exercise").onchange = () => setup();
  function tool(id: string, fn: () => void) {
    button(id).onclick = () => {
      if (active || (match && (!hand || id !== "place"))) return;
      try {
        feedback.textContent = "";
        fn();
      } catch {
        feedback.textContent =
          "Operación inválida. Revisa la posición, las bolas o el archivo local.";
      }
    };
  }
  function edit(balls: Ball[]) {
    last = undefined;
    metric = "";
    load(balls);
  }
  tool("place", () => {
    const next = place(
      host.balls(),
      Number(piece.value),
      x.valueAsNumber,
      y.valueAsNumber,
      match?.hand,
    );
    hand = false;
    if (lesson === 0 && !Number(piece.value)) {
      lesson++;
      hint();
    }
    edit(next);
    if (match) {
      decisions();
      if (match.phase === "break") panel(false);
    }
    feedback.textContent = "Posición confirmada";
  });
  tool("remove", () => {
    if (!Number(piece.value)) throw Error();
    edit(
      new PhysicsWorld(
        host.balls().filter((b) => b.id !== Number(piece.value)),
      ).snapshot().balls,
    );
  });
  tool("undo", () => {
    const shot = history.pop();
    if (shot) {
      edit(shot.before);
      last = shot;
      permissions();
    }
  });
  tool("repeat", () => {
    if (last) {
      panel(false);
      load(last.before, last.cmd);
    }
  });
  const slot = () => `rps-layout-v1-${select("slot").value}`;
  tool("save", () => {
    const balls = live(host.balls());
    if (!balls.some((b) => !b.id)) throw Error();
    localStorage.setItem(
      slot(),
      JSON.stringify(balls.map((b) => [b.id, b.p[0], b.p[1], b.q])),
    );
    feedback.textContent = "Escenario guardado";
  });
  tool("load", () => {
    const raw = JSON.parse(localStorage.getItem(slot()) ?? "null");
    if (!Array.isArray(raw) || raw.length > 16) throw Error();
    const balls = new PhysicsWorld(
      raw.map(([id, a, b, q]) => ({ ...ball(id, a, b), q })),
    ).snapshot().balls;
    if (balls[0]?.id !== 0) throw Error();
    history.length = 0;
    edit(balls);
  });
  function mark() {
    if (Number.isFinite(x.valueAsNumber + y.valueAsNumber))
      host.mark(x.valueAsNumber, y.valueAsNumber);
    else host.mark();
  }
  x.oninput = y.oninput = mark;
  function finish(after: Ball[]) {
    if (!active) return;
    const shot = active;
    active = undefined;
    if (match) {
      const wasBreak = match.phase === "break";
      match = adjudicate(match, shot.before, shot.events, shot.call);
      hand = !!match.hand;
      host.release();
      panel(true);
      decisions();
      if (wasBreak && after.some((b) => b.id === 8 && b.state === "POCKETED"))
        load(spot(after, 8));
      else if (hand) load(after);
    } else {
      last = shot;
      history.push(shot);
      if (history.length > 32) history.shift();
      const strike = shot.events.find((e) => e.type === "strike");
      metric =
        "Taco " +
        shot.cmd.cueSpeedMps.toFixed(2) +
        " m/s · Blanca " +
        strike?.speedMps.toFixed(2) +
        " m/s · " +
        strike?.impulseNs.toFixed(3) +
        " N·s";
      if (after.some((b) => !b.id && b.state === "POCKETED")) {
        host.release();
        panel(true);
        piece.value = "0";
        feedback.textContent = "Repón la blanca";
      }
    }
    permissions();
  }
  permissions();
  return {
    setup,
    panel,
    finish,
    show,
    level,
    reference,
    get blocked() {
      return hand || match?.phase === "ended" || match?.phase === "choice";
    },
    canShoot() {
      return (
        !active && !hand && (!match || validCall(match, host.balls(), call()))
      );
    },
    cycle() {
      if (!match && !active) {
        guide.selectedIndex = (guide.selectedIndex + 1) % 3;
        host.clear();
        show();
      }
    },
    pick(p: readonly [number, number] | null) {
      if (!p || desk.hidden || el("editor").hidden) return;
      x.value = p[0].toFixed(3);
      y.value = p[1].toFixed(3);
      mark();
    },
    begin(cmd: Strike) {
      active = { before: host.balls(), events: [], cmd, call: call() };
      if (lesson === 5) {
        lesson = 6;
        hint();
      }
      feedback.textContent = "";
      panel(false);
      permissions();
      host.clear();
    },
    events(events: PhysicsEvent[]) {
      if (active) active.events.push(...events);
    },
    tutorial(p: Player) {
      if (
        (lesson === 1 &&
          (Math.abs(p.body.x + 1.74) > 0.005 || Math.abs(p.body.y) > 0.005)) ||
        (lesson === 2 && p.aiming) ||
        (lesson === 3 &&
          Math.hypot(p.aim.tipOffsetXMeter, p.aim.tipOffsetZMeter) > 0.0002) ||
        (lesson === 4 && p.preparing && p.stroke.s < -0.05)
      ) {
        lesson++;
        hint();
      }
    },
  };
}
