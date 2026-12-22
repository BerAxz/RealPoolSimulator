import type { State, Action } from "@rps/protocol";
import { pose, type Plan, type Level } from "@rps/bot";
import {
  inactive,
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
  cancelBot: () => void;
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
  let remote: State | undefined, send: ((a: Action) => void) | undefined;
  const observer = () =>
    !!remote &&
    (!match ||
      match.turn !== remote.seat ||
      remote.moving ||
      remote.players.some((p) => !p.online));
  let dynamic = false;
  let retry = false;
  let difficulty: Level | undefined,
    botCall: Call = null,
    botStatus = "",
    seed = 0;
  const robot = () => !!difficulty && match?.turn === 2 && !match.winner;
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
    if (remote?.moving) return remote.call;
    if (observer()) return null;
    if (robot()) return botCall;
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
        : (remote ? "En línea · J" : "Local · J") +
          match.turn +
          " · " +
          (g ? `${g} · ${rest.join(", ")}` : "Mesa abierta");
      if (match.message !== "Mesa abierta") text += ` · ${match.message}`;
      if (robot()) {
        text +=
          " · Bot " +
          select("difficulty").selectedOptions[0]?.text +
          " · " +
          botStatus;
        if (c)
          text +=
            c === "safety"
              ? " · Seguridad"
              : ` · ${c.ball} → ${mouth.options[c.pocket + 1]?.text}`;
      } else if (hand) text += " · Blanca en mano";
      else if (c)
        text +=
          c === "safety"
            ? " · Seguridad"
            : ` · ${c.ball} → ${mouth.options[c.pocket + 1]?.text}`;
      else if (!observer() && match.phase === "play")
        text += " · Canta en Menú";
    } else if (metric) text += ` · ${metric}`;
    if (!observer() && level() !== "OFF" && !active && !robot())
      text += `\n${level()} ≈ ${reference()} m/s`;
    if (dynamic) text += " · Física 3D experimental";
    score.textContent = remote
      ? "Tú J" +
        remote.seat +
        " · " +
        (match ? text : "Sala privada") +
        (remote.players.some((p) => !p.online) ? " · Rival ausente" : "")
      : text;
  }
  function permissions() {
    el("net").hidden = !remote && (!!active || (!!match && !match.winner));
    const freeze = !!remote || (!!match && !match.winner) || !!active;
    for (const id of ["manualAxisExtensionEnabled", "overheadCameraEnabled"])
      input(id).disabled = freeze;
    input("advanced").disabled = freeze;
    guide.disabled = speed.disabled = freeze;
    if (speed.parentElement)
      speed.parentElement.hidden = !!match && !match.winner;
    button("lab").disabled = freeze;
    button("newRack").hidden = !!match || !!active;
    select("difficulty").disabled = freeze;
    button("bot").disabled = freeze;
    button("local").disabled = !!match && !match.winner;
    button("undo").disabled = !history.length;
    button("repeat").disabled = !last;
    el("practice").hidden = !!match || !!active;
    el("match").hidden = !match || !!active;
    el("editor").hidden = robot() || !!active || (!!match && !hand);
    el("remove").hidden = !!match;
    piece.disabled = !!match;
    el("calls").hidden = robot() || match?.phase !== "play";
    button("draw").hidden = match?.phase !== "play";
    button("rematch").hidden = !match?.winner;
    mode.hidden = !!active;
    button("exit").hidden = !!active || !!remote;
    el("assistance").hidden = !!active;
    el("title").textContent = active
      ? "Pausa"
      : match
        ? "Bola 8 · Local"
        : "Mesa de práctica";
    el("region").textContent = hand
      ? match?.hand === "head"
        ? "Mano · X menor que −0,635"
        : "Mano · Toda la mesa"
      : "Colocación libre";
    if (match) piece.value = "0";
    if (robot())
      el("playerInfo").textContent =
        "Turno del bot · Puedes entrar para observar";
    else if (hand)
      el("playerInfo").textContent = "Menú · Confirma la posición de la blanca";
    else if (match?.phase === "choice")
      el("playerInfo").textContent = "Menú · Elige cómo continuar";
    else if (match?.winner) el("playerInfo").textContent = "Partida finalizada";
    else if (match)
      el("playerInfo").textContent = "Esc para abrir el menú y cantar";

    if (remote) {
      mode.hidden =
        el("practice").hidden =
        el("assistance").hidden =
        button("draw").hidden =
        button("rematch").hidden =
        button("newRack").hidden =
          true;
      if (observer()) {
        el("calls").hidden = el("editor").hidden = true;
        el("playerInfo").textContent = "En línea · Observación";
      }
      el("title").textContent = "Bola 8 · Sala privada";
    }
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
      (!!difficulty || confirm(`Jugador 2 · ¿Aceptar ${action}?`))
    );
  }
  function setup(s?: Match, tutorial = false, ai?: Level) {
    host.cancelBot();
    button("retryBot").hidden = true;
    retry = false;
    dynamic = input("advanced").checked;
    difficulty = ai;
    seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 42;
    botCall = null;
    botStatus = "Pensando…";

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
    panel(!robot() && (!!s || tutorial || !desk.hidden));
    load(s ? layout(seed) : exercise(i));
    seed = Math.imul(seed, 1879) >>> 0;
    decisions();
  }
  function decisions() {
    const area = el("decisions");
    area.replaceChildren();
    if (!match || robot() || observer()) return;
    mouth.value = "";
    if (hand)
      for (const id of headOptions(match, host.balls())) {
        const b = document.createElement("button");
        b.textContent = `Reponer la ${id} en el punto de pie`;
        b.onclick = () => {
          if (send) return send({ type: "ball.spot", id });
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
        if (send) return send({ type: "match.choose", choice });
        match = choose(match, choice);
        if (match.phase === "break") {
          setup(match, false, difficulty);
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
  button("bot").onclick = () => {
    if (!match || match.winner)
      setup(
        start(select("breaker").selectedIndex ? 2 : 1),
        false,
        select("difficulty").value as Level,
      );
  };
  button("retryBot").onclick = () => {
    retry = true;
    feedback.textContent = "";
    botStatus = "Pensando…";
    button("retryBot").hidden = true;
    host.cancelBot();
    panel(false);
    permissions();
  };
  button("local").onclick = () => {
    if (!match || (match.winner && votes("revancha")))
      setup(start(select("breaker").selectedIndex ? 2 : 1));
  };
  button("draw").onclick = () => {
    if (match && votes("estancamiento"))
      setup(stalemate(match, true, true), false, difficulty);
  };
  button("rematch").onclick = () => {
    if (match && votes("revancha"))
      setup(start(match.breaker === 1 ? 2 : 1), false, difficulty);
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
    if (send)
      return send({
        type: "ball.place",
        x: x.valueAsNumber,
        y: y.valueAsNumber,
      });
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
      botCall = null;
      botStatus = "Pensando…";
      retry = false;
      seed = (seed + 11743) >>> 0;
      host.release();
      const respot = wasBreak && after.some((b) => b.id === 8 && inactive(b));
      if (respot) after = spot(after, 8);
      if (robot() && match.phase === "choice") {
        match = choose(
          match,
          match.choices.includes("head") ? "head" : "accept",
        );
      }
      hand = !!match.hand;
      panel(!robot());
      if (robot() && hand) {
        const id = headOptions(match, after)[0];
        if (id !== undefined) after = spot(after, id);
      }
      if (respot || hand || robot()) load(after);
      decisions();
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
      if (after.some((b) => !b.id && inactive(b))) {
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
    online(s: State, transmit: (a: Action) => void) {
      const previous = remote;
      if (!previous || s.revision > previous.revision)
        feedback.textContent = "";
      dynamic = s.settings.experimental;
      remote = s;
      send = transmit;
      match = s.match ?? undefined;
      difficulty = undefined;
      lesson = -1;
      hint();
      active = last = undefined;
      history.length = 0;
      lockedGuide = guide.value = s.settings.aimGuide;
      for (const key of [
        "manualAxisExtensionEnabled",
        "overheadCameraEnabled",
      ] as const)
        input(key).checked = s.settings[key];
      hand = !!match?.hand && !s.placed && !match.winner;
      if (hand) {
        x.value = "-0.7";
        y.value = "0";
      }
      host.clear();
      host.mark();
      if (
        !previous ||
        !match ||
        match.winner ||
        (previous.moving && !s.moving) ||
        s.players.some((p) => !p.online)
      ) {
        host.release();
        panel(true);
      }
      if (
        s.moving ||
        (s.placed && !previous?.placed && match?.phase === "break")
      )
        panel(false);
      decisions();
      permissions();
    },
    get dynamic() {
      return dynamic;
    },
    get watching() {
      return observer();
    },
    commit(cmd: Strike, body: { x: number; y: number }) {
      if (!send) return false;
      const a = cmd.azimuthRad;
      send({
        type: "shot.commit",
        body: { x: body.x, y: body.y },
        cmd: { ...cmd, azimuthRad: Math.atan2(Math.sin(a), Math.cos(a)) },
        call: call(),
        shotId: crypto.randomUUID(),
      });
      return true;
    },
    setup,
    panel,
    finish,
    show,
    level,
    reference,
    get playing() {
      return !!match && !match.winner;
    },
    get botTurn() {
      return robot();
    },
    get search() {
      return robot() && match && difficulty && !active
        ? { level: difficulty, seed, match, retry }
        : undefined;
    },
    accept(plan: Plan) {
      if (!robot() || !match || active || !!plan.placement !== hand) return;
      const balls = plan.placement
        ? place(host.balls(), 0, ...plan.placement, match.hand)
        : host.balls();
      const body = pose(balls, plan.cmd);
      if (!body || !validCall(match, balls, plan.call)) return;
      hand = false;
      botCall = plan.call;
      botStatus = "Preparando";
      if (plan.placement) {
        host.release();
        load(balls);
      }
      permissions();
      return body;
    },
    fail(message: string) {
      botStatus = message;
      feedback.textContent = retry
        ? "Puedes acordar estancamiento o cambiar de modalidad."
        : "Prueba otras salidas por banda o acuerda un estancamiento.";
      host.release();
      panel(true);
      button("retryBot").hidden = false;
      permissions();
    },
    get blocked() {
      if (remote && observer()) return !match;
      if (robot()) return false;
      return hand || match?.phase === "ended" || match?.phase === "choice";
    },
    canShoot() {
      return (
        !observer() &&
        !robot() &&
        !active &&
        !hand &&
        (!match || validCall(match, host.balls(), call()))
      );
    },
    cycle() {
      if (!remote && !match && !active) {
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
      if (robot()) botStatus = "Tiro en curso";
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
