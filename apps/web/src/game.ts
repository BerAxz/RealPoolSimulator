import { type Level, type Plan, pose } from "@rps/bot";
import {
  type Ball,
  ball,
  chalkSpent,
  inactive,
  type Event as PhysicsEvent,
  PhysicsWorld,
  type PowerKind,
  type Strike,
  type Trace,
  tipFriction,
} from "@rps/physics";
import type { Guide } from "@rps/prediction";
import type { Action, State } from "@rps/protocol";
import {
  adjudicate,
  baulk,
  type Choice,
  called,
  choose,
  conclude,
  distance,
  group,
  head,
  headOptions,
  layout,
  live,
  loser,
  type Match,
  modes,
  opening,
  other,
  partner,
  place,
  playable,
  powerNames,
  type Seat,
  seats,
  semicircle,
  spot,
  stalemate,
  start,
  tableFor,
  goal as target,
  targets,
} from "@rps/rules";
import { bed, places } from "./bed.js";
import { type Lesson, lessons, type Topic, topics } from "./course.js";
import { ask as confirm } from "./dialog.js";
import { chip, hud, ids, type Option, type SeatView } from "./hud.js";
import type { Reaction } from "./music.js";
import type { Player } from "./player/control.js";
import { reaction } from "./reaction.js";
import { by, held as captured, touch } from "./touch.js";

type Stand = { x: number; y: number; yaw: number; pitch: number };
type Shot = {
  before: Ball[];
  cmd: Strike;
  events: PhysicsEvent[];
  // Where the player shot from.
  body: Stand;
};
type Host = {
  // Brings the table of a game.
  furnish: (table: number) => void;
  cancelBot: () => void;
  // A fresh table sends the player back to the head rail.
  load: (balls: Ball[], repeat?: Strike, fresh?: boolean) => void;
  balls: () => Ball[];
  body: () => Stand;
  stand: (body: Stand) => void;
  release: () => void;
  enter: () => void;
  carry: (ball?: { id: number; x: number; y: number; ok: boolean }) => void;
  clear: () => void;
  // Balls that fall on the table to fill it again.
  rain: (ids: number[]) => void;
  // What the powers draw is only loaded when somebody is going to play them.
  arm: () => void;
  award: () => void;
  // The stands, where there are any.
  react: (kind: Reaction) => void;
  // Back to the list of what can be learned.
  learn: () => void;
  // Shows or hides the pause, and on which of its pages when it matters.
  pause: (open: boolean, page?: string) => void;
};
export type Setup = {
  match?: Match | undefined;
  tutorial?: boolean;
  level?: Level | undefined;
  topic?: Topic | undefined;
  // Thrusts with the cue between players.
  pokes?: boolean | undefined;
};
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const select = (id: string) => el<HTMLSelectElement>(id);
const input = (id: string) => el<HTMLInputElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
const tab = (page: string) =>
  document.querySelector(`#tabs [data-page=${page}]`) as HTMLButtonElement;
// Speed used to draw the aiming line. The gesture always decides the real one.
const reference = 2;
const levels = { easy: "fácil", medium: "medio", hard: "difícil" };
const exercises = [
  "Practica el saque con la mesa completa.",
  "Pasea la blanca y controla dónde queda.",
  "Golpea de lleno y controla la parada.",
  "Roza la bola por un lado para cambiar su dirección.",
  `Baja el punto de golpe${by(" con Q", "")} para que la blanca retroceda.`,
  `Sube el punto de golpe${by(" con Q", "")} para que la blanca siga avanzando.`,
  `Lleva el punto de golpe a un lado${by(" con Q", "")} y mira el rebote.`,
  `Con ${by("V", "Regla")} usa el taco como regla y busca la línea a la tronera.`,
];
function exercise(i: number) {
  const white = ball(0, -0.68, 0);
  if (!i) return layout(42);
  if (i === 1 || i === 6) return [white];
  return [white, ball(1, i === 3 ? -0.25 : -0.34, i === 3 ? 0.035 : 0)];
}
const basics = [
  `Mira hacia la mesa: la blanca sigue tu vista. ${by("Haz clic para dejarla", "Desliza el dedo para mirar y toca Dejar aquí")}.`,
  `Camina con ${by("W, A, S y D", "la palanca de la izquierda")} hasta quedar detrás de la blanca.`,
  `Mira hacia la blanca y ${by("pulsa E para apuntar", "toca Apuntar")}.`,
  by(
    "Pulsa Q y mueve el ratón, o usa las flechas, para elegir dónde golpear. Pulsa Q otra vez.",
    "Desliza para girar el taco. En la bola de la izquierda, mueve el punto para elegir dónde golpear.",
  ),
  by(
    "Mantén el clic izquierdo y lleva el ratón hacia ti para retirar el taco.",
    "Pon el dedo en el taco de la derecha y bájalo para retirarlo.",
  ),
  by(
    "Sin soltar el clic, empuja el ratón hacia delante para golpear.",
    "Sin levantar el dedo, súbelo para golpear. Cuanto más rápido, más fuerte.",
  ),
  `¡Tu primer tiro! ${by("Pulsa Esc", "Toca la pausa")} para volver al menú.`,
];
const about: Record<PowerKind, string> = {
  giant: "crecerá y arrollará lo que pille",
  tiger: "el tigre correrá por la línea del taco",
  fire: "la blanca quemará lo que toque",
  ninjas: "golpearán las bolas cercanas a tu línea",
  kraken: "se llevará bolas cercanas a tu línea",
  hole: "se abrirá donde la blanca toque la primera bola",
  ice: "congela tu línea y rómpela con la blanca",
  thunder: "caerá en tu línea y saltará de bola en bola",
  fans: "las troneras se abren y se tragan lo que esté cerca",
  tilt: "la mesa se inclina hacia la tronera a la que apuntes",
  tank: "tres cañonazos en tu línea y la blanca sale al final",
};
const icons: Record<PowerKind, string> = {
  giant: "🪨",
  tiger: "🐅",
  fire: "🔥",
  ninjas: "🥷",
  kraken: "🐙",
  hole: "🌌",
  ice: "❄️",
  thunder: "⚡",
  fans: "🌀",
  tilt: "🫴",
  tank: "🎖️",
};
// What stays on the table for whoever comes next.
const remains: Record<Trace["kind"], readonly [string, string]> = {
  ice: ["Bolas congeladas", "Dales fuerte para romper el hielo"],
  kraken: ["Tentáculo de guardia", "Esa tronera está tapada y hay un charco"],
  hole: ["Gravedad suelta", "Las bolas se desvían al pasar cerca"],
  tilt: ["Mesa desnivelada", "Todo cae un poco hacia un lado"],
  tank: ["Mina en la mesa", "Estalla con la primera bola que la pise"],
};
const far = (d: number) =>
  d < 0 ? "Tiro nulo" : `A ${Math.round(d * 100)} cm`;
// A colour whose other ball is already down.
const alone = (id: number, left: readonly number[]) =>
  !!id && id !== 8 && !left.includes(partner(id));
export function game(host: Host) {
  const desk = el("desk"),
    feedback = el("feedback"),
    guide = select("guide"),
    view = hud();
  let match: Match | undefined,
    hand = false,
    held: { id: number; x: number; y: number; ok: boolean } | undefined,
    active: Shot | undefined,
    last: Shot | undefined,
    // The practice table as it was set, for when its balls run out.
    full: Ball[] = [],
    lesson = -1,
    // Rules of a mode, one situation after another.
    course: { topic: Topic; list: Lesson[]; step: number } | undefined,
    judged: boolean | undefined,
    lobby = false,
    lockedGuide: Guide = "OFF";
  // Balls on the table after the last turn of a room.
  let shown: number[] | undefined;
  let remote: State | undefined, send: ((a: Action) => void) | undefined;
  let dynamic = false,
    retry = false,
    stuck = false,
    arranging = false,
    difficulty: Level | undefined,
    seed = 0,
    thrusts = false;
  // Chalk on the tip of each player of this table.
  let tips = [1, 1, 1];
  // Whose cue answers to these controls.
  const holder = () => (!match || difficulty || course ? 0 : match.turn - 1);
  const history: Shot[] = [];
  const absent = () =>
    !!remote?.players.some(
      (p, i) => !p.online && !match?.gone.includes((i + 1) as Seat),
    );
  const viewer = () => remote?.seat === null;
  const observer = () =>
    !!remote &&
    (!match || match.turn !== remote.seat || remote.moving || absent());
  const robot = () =>
    !!difficulty && !!match && match.turn !== 1 && !match.winner;
  // The seat of whoever sits here, or none when two people share the table.
  const mine = (): Seat | undefined =>
    remote ? (remote.seat ?? undefined) : difficulty || course ? 1 : undefined;
  function name(seat: Seat) {
    if (seat === mine()) return "Tú";
    if (remote) return remote.players[seat - 1]?.name ?? "Rival";
    if (difficulty)
      return match?.mode === "cutthroat"
        ? `Bot ${seat - 1} ${levels[difficulty]}`
        : `Bot ${levels[difficulty]}`;
    if (course) return seat === 3 ? "Otro rival" : "Rival";
    return `Jugador ${seat}`;
  }
  const turn = (seat: Seat) =>
    seat === mine()
      ? "Tu turno"
      : difficulty && match?.mode !== "cutthroat"
        ? "Turno del bot"
        : `Turno de ${name(seat)}`;
  const lessonText = () =>
    course
      ? `${topics.find((t) => t.id === course?.topic)?.name} · ${course.step + 1} de ${course.list.length}. ${course.list[course.step]?.text}`
      : (basics[lesson] ?? "");
  function hint() {
    el("lesson").hidden = lesson < 0 && !course;
    el("lesson").textContent = lessonText();
  }
  function level() {
    return match ? lockedGuide : (guide.value as Guide);
  }
  function spell() {
    const m = match?.mode === "powers" && !match.winner ? match : undefined,
      power = m?.power,
      left = m?.trace && remains[m.trace.kind];
    view.power(
      power
        ? { icon: icons[power], name: powerNames[power], text: about[power] }
        : undefined,
      m?.trace && left
        ? { icon: icons[m.trace.kind], name: left[0], text: left[1] }
        : undefined,
    );
  }
  function show() {
    spell();
    if (!match) return view.seats(undefined);
    const m = match;
    const left = live(host.balls()).map((b) => b.id);
    const row = (list: number[]) =>
      list.map((id) => ({ id, down: !left.includes(id) }));
    const seat = (n: Seat): SeatView => {
      const base = { name: name(n), active: !m.winner && m.turn === n };
      const score = m.scores[n - 1] ?? 0;
      if (m.phase === "lag") {
        const d = m.lag[n - 1];
        return {
          ...base,
          balls: [],
          label: m.gone.includes(n)
            ? "Se retiró"
            : typeof d !== "number"
              ? "Por tirar"
              : far(d),
        };
      }
      const series = base.active && m.run ? ` · serie de ${m.run}` : "";
      if (m.mode === "snooker")
        return {
          ...base,
          balls: [],
          label: `${score} ${score === 1 ? "punto" : "puntos"}${series}`,
        };
      if (m.mode === "carom")
        return {
          ...base,
          // The colour of the cue ball of each seat.
          balls: [{ id: n - 1, down: false }],
          label: `${score} de ${distance}${series}`,
        };
      if (m.mode === "nine") {
        const fouls = m.fouls[n - 1] ?? 0;
        return {
          ...base,
          balls: [],
          slots: { filled: fouls, total: 3 },
          label:
            fouls === 2
              ? "¡Una falta más y pierde!"
              : `${fouls} de 3 faltas seguidas`,
        };
      }
      if (m.mode === "powers")
        return {
          ...base,
          balls: [],
          label: `${score} de ${target} puntos`,
        };
      if (m.mode === "numbers")
        return { ...base, balls: [], label: `${score} de 61 puntos` };
      if (m.mode === "colors")
        return {
          ...base,
          balls: [],
          slots: { filled: score, total: 4 },
          label: `${score} de 4 parejas`,
        };
      if (m.mode === "cutthroat") {
        const own = Array.from({ length: 5 }, (_, i) => n * 5 - 4 + i);
        return {
          ...base,
          balls: row(own),
          label: m.gone.includes(n)
            ? "Se retiró"
            : score
              ? `Le queda${score === 1 ? "" : "n"} ${score}`
              : "Fuera, salvo falta",
        };
      }
      const g = group({ ...m, turn: n });
      if (!g)
        return {
          ...base,
          balls: [],
          slots: { filled: 0, total: 7 },
          label: "Mesa abierta",
        };
      const rest = ids(g).filter((id) => left.includes(id)).length;
      return {
        ...base,
        balls: row(rest ? ids(g) : [...ids(g), 8]),
        label: !rest
          ? "¡Va por la 8!"
          : `${g === "lisas" ? "Lisas" : "Rayadas"} · ${rest === 1 ? "queda 1" : `quedan ${rest}`}`,
      };
    };
    const status = m.winner
      ? "Fin de la partida"
      : absent()
        ? "Esperando a tu rival…"
        : active || remote?.moving
          ? "Bolas en juego"
          : m.phase === "lag"
            ? "Tiro a banda"
            : m.phase === "break"
              ? "Saque"
              : hand || (m.hand && m.turn !== mine())
                ? "Bola en mano"
                : m.turn === mine()
                  ? "Tu turno"
                  : mine()
                    ? "Turno rival"
                    : name(m.turn);
    const ordered =
      m.mode === "nine" ||
      m.mode === "numbers" ||
      m.mode === "snooker" ||
      (m.mode === "colors" && left.some((id) => alone(id, left)));
    view.seats(
      seats(m).map(seat),
      status,
      !ordered || m.winner
        ? []
        : m.mode === "snooker"
          ? on(m)
          : targets(m, host.balls()).slice(0, 4),
    );
  }
  // The balls that may be played in snooker, with one red for all of them.
  const on = (m: Match) => {
    const list = targets(m, host.balls());
    return [
      ...list.filter((id) => id < 16).slice(0, 1),
      ...list.filter((id) => id > 15),
    ];
  };
  let streak = 0;
  // Tell what the last shot changed, from the point of view of this screen.
  function announce(before: Match | undefined, after: Match) {
    view.quiet();
    const answer = reaction(before, after, streak);
    streak = answer.streak;
    if (answer.heard) host.react(answer.heard);
    const me = mine();
    if (after.winner) return;
    if (after.phase === "lag") {
      const own = after.turn === me;
      view.say({
        title: own ? "Tu tiro a banda" : `Tiro a banda de ${name(after.turn)}`,
        text:
          before?.phase !== "lag"
            ? "Ida y vuelta a la banda del fondo. Saca quien quede más cerca"
            : after.lag.some((d) => d !== null)
              ? `${name(before.turn)}: ${after.message}`
              : after.message,
      });
      return;
    }
    if (after.phase === "break" && after.lag.length) {
      view.say({
        kind: after.turn === me ? "good" : "",
        title: after.turn === me ? "Sacas tú" : `Saca ${name(after.turn)}`,
        text: after.lag
          .map((d, i) =>
            d === null ? "" : `${name((i + 1) as Seat)}: ${far(d)}`,
          )
          .filter(Boolean)
          .join(" · "),
      });
      return;
    }
    if (after.phase === "break") {
      view.say({
        title: after.turn === me ? "Sacas tú" : `Saca ${name(after.turn)}`,
        text: `${modes[after.mode].name} · ${modes[after.mode].goal}`,
      });
      return;
    }
    // Whoever has to choose already reads the reason next to the options.
    if (after.phase === "choice" && (!me || after.turn === me)) return;
    const foul = /^(Falta(?: de \d+)?|Pillo de \d+) · /.exec(after.message);
    if (foul || after.phase === "choice")
      view.say({
        kind: "bad",
        title: foul?.[1] ?? "Saque",
        text: after.message.slice(foul?.[0].length ?? 0),
      });
    if (after.solids && !before?.solids) {
      const seat = me ?? before?.turn ?? after.turn;
      const g = group({ ...after, turn: seat }) ?? "lisas";
      view.say({
        title: me ? `Juegas con ${g}` : `${name(seat)} juega con ${g}`,
        text: `${name(other(seat))} va con ${g === "lisas" ? "rayadas" : "lisas"}`,
        balls: ids(g),
      });
    }
    if (after.phase !== "play") return;
    if (after.mode === "powers" && !foul) {
      const { power, run } = after;
      if (power) host.award();
      if (power)
        view.say({
          kind: "power",
          title: `¡${powerNames[power]}!`,
          text:
            after.turn === me || !me
              ? `+${run} · Vuelve a tirar: ${about[power]}`
              : `+${run} para ${name(after.turn)}, y tira otra vez`,
        });
      else {
        if (before?.power)
          view.say({
            kind: run ? "good" : "",
            title: run ? `+${run}` : "Nada…",
            text: run
              ? `${powerNames[before.power]} · ${run} ${run === 1 ? "bola" : "bolas"}`
              : "El poder no se llevó ninguna",
          });
        view.say({
          title: turn(after.turn),
          text: "Mete una bola y gana un poder",
        });
      }
      return;
    }
    const stays = before?.turn === after.turn && before.phase === "play";
    const g = group(after);
    const next = after.respot.length ? [] : targets(after, host.balls());
    const eight = !!g && next.every((id) => id === 8);
    // What the mode asks of the next shot.
    const goal =
      after.mode === "snooker"
        ? after.free
          ? "Bola libre: juega la que quieras"
          : after.stage === "reds"
            ? "Juega una roja"
            : after.stage === "colour"
              ? "Ahora un color"
              : `Juega la ${called(next[0] ?? 0)}`
        : after.mode === "carom"
          ? "Toca las otras dos bolas"
          : after.mode === "cutthroat"
            ? "Mete las bolas de los otros"
            : after.mode === "colors"
              ? next.length === 1
                ? `Busca la pareja: la ${next[0]}`
                : "Cualquier color, menos la 8"
              : after.mode !== "eight" && next[0]
                ? `Toca primero la ${next[0]}`
                : "";
    view.say({
      title: stays
        ? after.mode === "carom"
          ? "¡Carambola!"
          : after.mode === "snooker"
            ? `¡${after.message}!`
            : "¡Buena!"
        : turn(after.turn),
      text: after.message.startsWith("Empate")
        ? after.message
        : after.hand
          ? after.turn === me || !me
            ? "Bola en mano · coloca la blanca"
            : "Coloca la blanca"
          : goal
            ? goal
            : eight
              ? "Solo queda la 8"
              : stays
                ? "Sigue tirando"
                : g
                  ? g === "lisas"
                    ? "Lisas"
                    : "Rayadas"
                  : "Mesa abierta",
      kind: stays ? "good" : "",
    });
  }
  function permissions() {
    const playing = !!match && !match.winner;
    const freeze = !!remote || playing || !!active;
    for (const id of [
      "manualAxisExtensionEnabled",
      "overheadCameraEnabled",
      "advanced",
    ])
      input(id).disabled = freeze;
    guide.disabled = freeze;
    button("undo").disabled = !returnable();
    button("repeat").disabled = !last || !!active;
    tab("net").hidden = !remote && !lobby;
    tab("practice").hidden = !!match || !!remote || lobby;
    button("draw").hidden =
      !!remote || !!course || match?.phase !== "play" || !!active;
    button("rematch").hidden = !!remote || !match?.winner;
    button("exit").hidden = !!remote;
    button("enter").hidden = !!match?.winner || lobby || (!!remote && !match);
    desk.dataset.kind = match || remote || lobby ? "match" : "practice";
    const me = mine();
    el("title").textContent = match?.winner
      ? me
        ? match.winner === me
          ? "¡Ganaste!"
          : "Esta vez no"
        : `¡Gana ${name(match.winner)}!`
      : course
        ? "Tutorial"
        : match
          ? "Pausa"
          : lobby || remote
            ? "Partida online"
            : lesson >= 0
              ? "Tutorial"
              : "Práctica";
    el("result").hidden = !match?.winner;
    el("result").textContent = !match?.winner
      ? ""
      : match.message === "8 legal"
        ? match.winner === me
          ? "Metiste la 8 y cerraste la mesa."
          : `${name(match.winner)} metió la 8 y cerró la mesa.`
        : match.mode === "eight"
          ? `${other(match.winner) === me ? "Perdiste" : `${name(other(match.winner))} perdió`} la mesa. ${match.message}.`
          : `${modes[match.mode].name} · ${match.message}.`;
    show();
    // With nothing under way there is only the room, or the table to practise.
    host.pause(
      !desk.hidden,
      remote || lobby
        ? match && !match.winner
          ? undefined
          : "net"
        : match
          ? undefined
          : "practice",
    );
  }
  // Whoever looks on, or arranges the balls, has a bar instead of this card.
  function panel(open: boolean) {
    desk.hidden = !open || viewer() || arranging;
    permissions();
  }
  function load(balls: Ball[], repeat?: Strike, fresh = false) {
    host.clear();
    host.load(balls, repeat, fresh);
    permissions();
  }
  // Ball in hand. It follows the gaze over the cloth and a click leaves it.
  function lay(id: number, x: number, y: number) {
    return place(host.balls(), id, x, y, match?.hand ?? "any", bed.table);
  }
  function hover(p: readonly [number, number] | null) {
    if (!held || !p) return;
    const limit = (v: number, a: number, b: number) =>
      Math.min(b, Math.max(a, v));
    const edge = 1e-4,
      { halfLength, halfWidth, radius } = bed.table,
      kitchen = match?.hand === "head",
      snooker = match?.mode === "snooker";
    let x = limit(
        p[0],
        radius + edge - halfLength,
        (!kitchen ? halfLength - radius : snooker ? baulk : head) - edge,
      ),
      y = limit(p[1], radius + edge - halfWidth, halfWidth - radius - edge);
    if (kitchen && snooker) {
      // Inside the D.
      const k = Math.max(1, Math.hypot(x - baulk, y) / (semicircle - edge));
      x = baulk + (x - baulk) / k;
      y /= k;
    }
    if (x === held.x && y === held.y) return;
    const fits = (x: number) => {
      try {
        lay(id, x, y);
        return true;
      } catch {
        return false;
      }
    };
    const { id } = held;
    let ok = fits(x);
    // The colours of the baulk line are where the eye goes first. Behind them.
    if (!ok && kitchen && snooker)
      for (let d = 0.005; !ok && d <= 0.12; d += 0.005)
        if (fits(x - d)) {
          x -= d;
          ok = true;
        }
    held = { id: held.id, x, y, ok };
    host.carry(held);
  }
  function lift(id: number) {
    const b = host.balls().find((b) => b.id === id && !inactive(b));
    held = { id, x: NaN, y: NaN, ok: false };
    hover(
      b && !match
        ? [b.p[0], b.p[1]]
        : [bed.table.id === 1 ? baulk - 0.1 : -0.7, 0],
    );
    host.clear();
  }
  const nearest = (p: readonly [number, number]) =>
    live(host.balls())
      .map((b) => ({ id: b.id, d: Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) }))
      .sort((a, b) => a.d - b.d)
      // A fingertip hides more than one ball and is less exact than a mouse.
      .find((b) => b.d < (touch ? 0.11 : 0.06))?.id;
  function drop() {
    if (!held) return;
    if (!held.ok) {
      view.say({ kind: "bad", title: "Ahí no cabe", text: "Prueba al lado" });
      return;
    }
    const { id, x, y } = held;
    if (send) {
      // The ball stays where it was left until the server answers.
      send({ type: "ball.place", x, y });
      held = undefined;
      return;
    }
    const next = lay(id, x, y);
    held = undefined;
    hand = false;
    host.carry();
    if (lesson === 0) {
      lesson++;
      hint();
    }
    if (!match) last = undefined;
    load(next);
    ask();
  }
  function setup({
    match: s,
    tutorial = false,
    level: ai,
    topic,
    pokes,
  }: Setup = {}) {
    // Playing again keeps what was chosen at first.
    thrusts = !!ai && (pokes ?? thrusts);
    tips = [1, 1, 1];
    course = topic && { topic, list: lessons(topic), step: 0 };
    judged = undefined;
    const first = course?.list[0];
    if (first) s = first.match;
    host.cancelBot();
    retry = stuck = false;
    // The powers throw balls into the air.
    dynamic = input("advanced").checked || s?.mode === "powers";
    if (s?.mode === "powers") host.arm();
    difficulty = ai;
    seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 42;
    match = s;
    active = last = undefined;
    history.length = 0;
    feedback.textContent = "";
    lesson = tutorial ? 0 : -1;
    hint();
    view.quiet();
    held = undefined;
    host.carry();
    hand = !!s?.hand || tutorial;
    host.furnish(s ? tableFor(s.mode).id : 0);
    // What is learned here is the rules: the line helps to make the shot.
    if (s) lockedGuide = course ? "EXTENDED" : (guide.value as Guide);
    const box = select("exercise");
    if (tutorial) box.selectedIndex = 1;
    el("task").textContent = exercises[box.selectedIndex] ?? "";
    full = exercise(box.selectedIndex);
    load(first ? first.balls : s ? opening(s, seed) : full, undefined, true);
    seed = Math.imul(seed, 1879) >>> 0;
    if (hand && !robot()) lift(0);
    if (s && !course) announce(undefined, s);
    ask();
  }
  // Rearm after the break without letting go of the mouse.
  function rack(s: Match) {
    match = s;
    hand = !!s.hand;
    load(opening(s, seed));
    seed = Math.imul(seed, 1879) >>> 0;
    if (hand && !robot()) lift(0);
    announce(undefined, s);
    ask();
  }
  function ask() {
    const options: Option[] = [];
    let title = "";
    if (course && judged !== undefined) {
      const { step, list, topic } = course,
        last = step + 1 === list.length;
      title = !judged
        ? `Así no · ${match?.message}`
        : last
          ? "¡Muy bien! Ya sabes lo principal"
          : "¡Muy bien!";
      if (judged)
        options.push(
          last
            ? {
                label: "Aprender otro modo",
                run: () => {
                  setup();
                  host.release();
                  host.learn();
                },
              }
            : { label: "Siguiente", run: () => study(step + 1) },
        );
      options.push({ label: "Repetir", run: () => study(step) });
      if (judged && last && step)
        options.push({
          label: "Desde el principio",
          run: () => setup({ topic }),
        });
    } else if (stuck) {
      title = "El bot no encuentra un tiro";
      options.push(
        {
          label: "Que lo intente otra vez",
          run: () => {
            stuck = false;
            host.cancelBot();
            ask();
          },
        },
        { label: "Rearmar la mesa", run: draw },
      );
    } else if (match && !active && !robot() && !observer()) {
      if (hand)
        for (const id of headOptions(match, host.balls())) {
          title = "Tus bolas están detrás de la línea";
          options.push({
            label: `Llevar la ${id} al punto`,
            run: () => {
              if (send) return send({ type: "ball.spot", id });
              load(spot(host.balls(), id));
              ask();
            },
          });
        }
      const snooker = match.mode === "snooker";
      const labels: Record<Choice, string> = {
        accept: !snooker
          ? "Jugar así"
          : match.free
            ? "Jugar con bola libre"
            : "Jugar yo",
        head: "Bola en mano",
        again: "Sacar yo",
        pass: snooker ? "Que tire el rival" : "Que saque el rival",
      };
      for (const choice of match.choices) {
        title = `${match.message} · ¿Qué hacemos?`;
        options.push({
          label: labels[choice],
          run: () => {
            if (!match) return;
            if (send) return send({ type: "match.choose", choice });
            match = choose(match, choice);
            if (match.phase === "break") return rack(match);
            hand = !!match.hand;
            // The turn may go back to the bot, which places the ball itself.
            if (hand && !robot()) lift(0);
            ask();
            permissions();
          },
        });
      }
    }
    view.ask(title, options);
    show();
  }
  // One situation of the tutorial, from the beginning.
  function study(step: number) {
    const next = course?.list[step];
    if (!course || !next || active) return;
    course.step = step;
    judged = undefined;
    match = next.match;
    view.quiet();
    hint();
    load(next.balls);
    ask();
  }
  async function draw() {
    if (match?.phase !== "play") return;
    const asked = match;
    host.release();
    if (
      !(await confirm(
        "¿Rearmar la mesa y empezar de nuevo sin ganador?",
        "Rearmar",
      )) ||
      match !== asked
    )
      return;
    setup({ match: stalemate(match, true, true), level: difficulty });
    host.enter();
  }
  button("draw").onclick = draw;
  button("rematch").onclick = () => {
    if (!match?.winner) return;
    setup({
      match: start(loser(match), match.mode),
      level: difficulty,
    });
    host.enter();
  };
  select("exercise").onchange = () => {
    setup();
    panel(true);
  };
  guide.onchange = () => host.clear();
  function tool(id: string, fn: () => void) {
    button(id).onclick = () => {
      if (active || match || remote) return;
      try {
        feedback.textContent = "";
        fn();
      } catch {
        feedback.textContent = "No se pudo hacer. Revisa la mesa guardada.";
      }
    };
  }
  function edit(balls: Ball[]) {
    last = undefined;
    held = undefined;
    hand = false;
    host.carry();
    load(balls);
  }
  // Free arrangement of the practice table, seen from above.
  function tray() {
    const on = live(host.balls()).map((b) => b.id);
    el("tray").replaceChildren(
      ...Array.from({ length: 16 }, (_, id) => {
        const b = document.createElement("button"),
          there = on.includes(id) || held?.id === id;
        b.type = "button";
        b.append(chip(id));
        b.classList.toggle("off", !there);
        b.ariaPressed = String(there);
        b.ariaLabel = id ? `Bola ${id}` : "Blanca";
        b.onclick = () => toggle(id);
        return b;
      }),
    );
  }
  function toggle(id: number) {
    if (!arranging || held) return;
    const balls = host.balls();
    if (!live(balls).some((b) => b.id === id)) edit(spot(balls, id));
    else if (id) take(id);
    tray();
  }
  const take = (id: number) =>
    edit(
      new PhysicsWorld(host.balls().filter((b) => b.id !== id)).snapshot()
        .balls,
    );
  function arrange(on: boolean) {
    if (
      on === arranging ||
      (on && (match || remote || active || lobby || lesson >= 0))
    )
      return false;
    if (held) {
      // The white is needed to play. Any other ball stays where it was.
      const back = !live(host.balls()).some((b) => b.id === 0);
      edit(back ? spot(host.balls(), 0) : host.balls());
    }
    arranging = on;
    if (!on) full = live(host.balls());
    if (on) {
      if (!live(host.balls()).some((b) => !b.id)) edit(spot(host.balls(), 0));
      host.release();
      tray();
    }
    panel(!on);
    return true;
  }
  button("arrange").onclick = () => arrange(true);
  button("arranged").onclick = () => {
    arrange(false);
    host.enter();
  };
  button("blank").onclick = () => {
    if (!arranging) return;
    edit(live(host.balls()).filter((b) => !b.id));
    tray();
  };
  const free = () => !match && !remote && !lobby && !arranging && lesson < 0;
  const returnable = () => free() && (!!active || !!history.length);
  // Balls and player return to where they were before the last shot, also
  // while it is still under way. Once more goes one shot further back.
  function back() {
    if (!free()) return false;
    const shot = active ?? history.pop();
    if (!shot) return false;
    active = undefined;
    feedback.textContent = "";
    edit(shot.before);
    host.stand(shot.body);
    last = shot;
    view.quiet();
    view.say({ title: "Otra vez", text: "Todo como antes del tiro" });
    permissions();
    return true;
  }
  button("undo").onclick = back;
  tool("repeat", () => {
    if (!last) return;
    load(last.before, last.cmd);
    host.enter();
  });
  const slot = () => `rps-layout-v1-${select("slot").value}`;
  tool("save", () => {
    const balls = live(host.balls());
    if (!balls.some((b) => !b.id)) throw Error();
    localStorage.setItem(
      slot(),
      JSON.stringify(balls.map((b) => [b.id, b.p[0], b.p[1], b.q])),
    );
    feedback.textContent = "Mesa guardada";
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
    full = balls;
  });
  function finish(after: Ball[], left?: Trace) {
    if (!active) return;
    const shot = active;
    active = undefined;
    const task = course?.list[course.step];
    if (match && task) {
      const result = conclude(
        adjudicate(match, shot.before, shot.events),
        after,
      ).match;
      judged = task.done(result);
      // The table stays as it was left until the player goes on.
      match = {
        ...result,
        ...{ phase: match.phase, turn: 1, hand: null, choices: [] },
        winner: null,
      };
      ask();
    } else if (match) {
      const before = match;
      match = adjudicate(match, shot.before, shot.events, left);
      retry = stuck = false;
      seed = (seed + 11743) >>> 0;
      const table = conclude(match, after),
        moved = table.balls !== after;
      const had = live(after).map((b) => b.id),
        fresh = live(table.balls)
          .map((b) => b.id)
          .filter((id) => id && !had.includes(id));
      ({ match, balls: after } = table);
      if (before.phase === "lag" && match.phase === "break") {
        rack(match);
        permissions();
        return;
      }
      announce(before, match);
      if (robot() && match.phase === "choice")
        match = choose(
          match,
          match.choices.includes("head") ? "head" : "accept",
        );
      hand = !!match.hand && playable(match);
      if (robot() && hand) {
        const id = headOptions(match, after)[0];
        if (id !== undefined) after = spot(after, id);
      }
      if (moved || hand || robot()) load(after);
      if (match.mode === "powers" && fresh.length) host.rain(fresh);
      if (hand && !robot()) lift(0);
      ask();
      if (match.winner) {
        host.release();
        panel(true);
      }
    } else {
      last = shot;
      history.push(shot);
      if (history.length > 32) history.shift();
      el("view").dataset.speed = shot.cmd.cueSpeedMps.toFixed(2);
      const numbered = (balls: Ball[]) => live(balls).filter((b) => b.id);
      if (
        lesson < 0 &&
        numbered(shot.before).length &&
        !numbered(after).length
      ) {
        // Nothing left to pocket: the same table again. R still goes back.
        const again = numbered(full).length ? full : exercise(0);
        load(again);
        host.rain(numbered(again).map((b) => b.id));
        view.say({
          kind: "good",
          title: "¡Mesa limpia!",
          text: "Las bolas vuelven a su sitio",
        });
      } else if (after.some((b) => !b.id && inactive(b))) {
        hand = true;
        lift(0);
        view.say({
          title: "Blanca dentro",
          text: `Vuelve a colocarla${by(", o R para repetir", " o toca Repetir")}`,
        });
      }
      if (!captured()) panel(true);
    }
    permissions();
  }
  permissions();
  return {
    // The icons follow the balls on the table.
    redraw() {
      show();
      if (arranging) tray();
    },
    online(s: State, transmit: (a: Action) => void) {
      const previous = remote,
        before = match;
      if (!previous || s.revision > previous.revision)
        feedback.textContent = "";
      // Online tables always allow jumps, the cue as a ruler and the view
      // from above.
      dynamic = true;
      remote = s;
      send = transmit;
      lobby = false;
      match = s.match ?? undefined;
      difficulty = undefined;
      if (s.settings.mode === "powers") host.arm();
      lesson = -1;
      course = undefined;
      judged = undefined;
      hint();
      active = last = undefined;
      history.length = 0;
      lockedGuide = guide.value = s.settings.aimGuide;
      for (const key of [
        "manualAxisExtensionEnabled",
        "overheadCameraEnabled",
      ] as const)
        input(key).checked = true;
      input("advanced").checked = true;
      held = undefined;
      hand = !!match?.hand && playable(match) && !s.placed && !observer();
      host.clear();
      host.carry();
      if (hand) lift(0);
      if (match && (!before || s.turnId !== previous?.turnId))
        announce(before, match);
      // The server fills the table together with the end of the turn.
      if (
        match?.mode === "powers" &&
        previous &&
        s.matchId === previous.matchId
      ) {
        const had = live(previous.snapshot.balls).length;
        const now = live(s.snapshot.balls);
        if (now.length > had) {
          const on = shown ?? [];
          host.rain(
            now.map((b) => b.id).filter((id) => id && !on.includes(id)),
          );
        }
      }
      shown = live(s.snapshot.balls).map((b) => b.id);
      if (viewer()) panel(false);
      else if (!previous || !match || match.winner || absent()) {
        host.release();
        panel(true);
      }
      ask();
      permissions();
    },
    lobby() {
      setup();
      lobby = true;
      permissions();
      panel(true);
    },
    get dynamic() {
      return dynamic;
    },
    get watching() {
      return observer();
    },
    get viewing() {
      return viewer();
    },
    get arranging() {
      return arranging;
    },
    // What the bar says to whoever looks on.
    get news() {
      if (!remote) return "";
      if (!match) return "Esperando a que empiece la partida";
      return match.winner
        ? `¡Gana ${name(match.winner)}! · ${match.message}`
        : "Arrastra sobre la mesa para rayar. Los jugadores no lo ven.";
    },
    commit(cmd: Strike, body: { x: number; y: number }) {
      if (!send) return false;
      const a = cmd.azimuthRad;
      send({
        type: "shot.commit",
        body: { x: body.x, y: body.y },
        cmd: { ...cmd, azimuthRad: Math.atan2(Math.sin(a), Math.cos(a)) },
        shotId: crypto.randomUUID(),
      });
      return true;
    },
    // How much chalk is left on this cue, from 0 to 1.
    get chalk() {
      return remote
        ? (remote.chalk[(remote.seat ?? 0) - 1] ?? 1)
        : (tips[holder()] ?? 1);
    },
    rub(level: number) {
      if (!remote) tips[holder()] = Math.min(1, (tips[holder()] ?? 1) + level);
    },
    // The stroke with the grip of its tip, which it wears.
    grip(cmd: Strike): Strike {
      if (remote) return cmd;
      const i = holder(),
        level = tips[i] ?? 1;
      tips[i] = Math.max(0, level - chalkSpent(cmd, bed.table.radius));
      return { ...cmd, tipMu: tipFriction(level) };
    },
    slipped() {
      view.say({
        kind: "bad",
        title: "¡Pifia!",
        text: `El taco resbaló. Ponle tiza${by(" con F", "")}`,
      });
    },
    // Whether the cue may also be used on the others.
    get pokes() {
      return remote ? remote.settings.pokes && !!remote.seat : thrusts;
    },
    poked(seat: Seat | undefined, by: Seat | undefined) {
      const me = mine();
      if (seat && seat === me)
        view.say({
          kind: "bad",
          title: "¡Ay!",
          text: `${by ? name(by) : "Alguien"} te dio con el taco`,
        });
      else if (by === me || !by)
        view.say({
          kind: "good",
          title: "¡Toma!",
          text: "Le diste con el taco",
        });
    },
    // A ball flew off the table into somebody.
    blow(own: boolean) {
      view.say(
        own
          ? { kind: "bad", title: "¡Pelotazo!", text: "Te dio de lleno" }
          : { kind: "good", title: "¡Pelotazo!", text: "Le dio de lleno" },
      );
    },
    setup,
    panel,
    finish,
    level,
    reference,
    hints: view.hints,
    get playing() {
      return !!match && !match.winner && !course;
    },
    get paused() {
      return !desk.hidden;
    },
    get placing() {
      return !!held;
    },
    // Whoever plays has the yellow ball of carom.
    get yellow() {
      return match?.mode === "carom" && match.turn === 2;
    },
    // The one that goes with the next stroke.
    get power() {
      return match?.power ?? null;
    },
    get trace() {
      return match?.trace ?? null;
    },
    get seat() {
      return remote?.seat ?? undefined;
    },
    // Balls under way for the match, wherever they are computed.
    get rolling() {
      return !!active || !!remote?.moving;
    },
    get versus() {
      return !!difficulty && !!match;
    },
    get botTurn() {
      return robot();
    },
    get search() {
      return robot() && match && difficulty && !active && !stuck
        ? { level: difficulty, seed, match, retry }
        : undefined;
    },
    accept(plan: Plan) {
      if (!robot() || !match || active || !!plan.placement !== hand) return;
      const balls = plan.placement
        ? place(host.balls(), 0, ...plan.placement, match.hand, bed.table)
        : host.balls();
      const body = pose(balls, plan.cmd, bed.table);
      if (!body || !playable(match)) return;
      hand = false;
      if (plan.placement) load(balls);
      permissions();
      return body;
    },
    // The first failure searches again with other escapes on its own.
    fail() {
      if (retry) stuck = true;
      else {
        retry = true;
        host.cancelBot();
      }
      ask();
    },
    get blocked() {
      if (viewer()) return false;
      if (lobby || (remote && !match)) return true;
      return !!match?.winner;
    },
    canShoot() {
      return (
        !observer() &&
        !robot() &&
        !active &&
        !hand &&
        !held &&
        judged === undefined &&
        (!match || playable(match))
      );
    },
    // Keys that belong to the match rather than to the body of the player.
    command(code: string) {
      if (view.pick(code)) return true;
      if (code === "KeyG" && !remote && !match && !active) {
        guide.selectedIndex = (guide.selectedIndex + 1) % 3;
        host.clear();
        view.quiet();
        view.say({
          title: "Línea de puntería",
          text: guide.selectedOptions[0]?.text ?? "",
        });
        return true;
      }
      if (code === "KeyR" && course) {
        study(course.step);
        return true;
      }
      if (code === "KeyM") return arrange(!arranging);
      if (code === "KeyR") return back();
      if (code === "KeyB" && !held && !active) {
        if (
          match
            ? match.hand && playable(match) && !robot() && !observer()
            : !remote
        ) {
          hand = true;
          lift(0);
        }
        return true;
      }
      return false;
    },
    get returnable() {
      return returnable();
    },
    get practising() {
      return !match && !remote && !active && lesson < 0;
    },
    get movable() {
      return (
        !held &&
        !active &&
        (match
          ? !!match.hand && playable(match) && !robot() && !observer()
          : !remote)
      );
    },
    hover,
    drop,
    arrange,
    // Dragging a ball: press to take it, release to leave it. Out of the
    // table it is put away.
    press(p: readonly [number, number] | null) {
      if (!arranging || held || !p) return;
      const id = nearest(p);
      if (id !== undefined) lift(id);
    },
    release(p: readonly [number, number] | null) {
      if (!arranging || !held) return;
      const { id } = held;
      const out =
        !p ||
        Math.abs(p[0]) > bed.table.halfLength + 0.1 ||
        Math.abs(p[1]) > bed.table.halfWidth + 0.1;
      if (!out && held.ok) drop();
      else {
        held = undefined;
        host.carry();
        if (out && id) take(id);
        else if (!out)
          view.say({
            kind: "bad",
            title: "Ahí no cabe",
            text: "La bola vuelve a su sitio",
          });
      }
      tray();
    },
    begin(cmd: Strike) {
      active = {
        before: host.balls(),
        events: [],
        cmd,
        body: host.body(),
      };
      if (lesson === 5) {
        lesson = 6;
        hint();
      }
      feedback.textContent = "";
      delete el("view").dataset.speed;
      view.quiet();
      if (!robot()) panel(false);
      ask();
      permissions();
      host.clear();
    },
    events(events: PhysicsEvent[]) {
      if (active) active.events.push(...events);
    },
    tutorial(p: Player) {
      if (
        (lesson === 1 &&
          (Math.abs(p.body.x - places().breaker.x) > 0.005 ||
            Math.abs(p.body.y) > 0.005)) ||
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
