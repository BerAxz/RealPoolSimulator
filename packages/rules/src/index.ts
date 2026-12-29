import {
  type Ball,
  ball,
  diameter,
  type Event,
  halfLength,
  halfWidth,
  inactive,
  PhysicsWorld,
  pool,
  type PowerKind,
  type Table,
  type Trace,
} from "@rps/physics";

import { adjudicate as cannon, exchange } from "./carom.js";
import { judge, lagging, lined, settleLag } from "./lag.js";
import { home, type Mode, modes, racked, railed } from "./modes.js";
import { adjudicate as unleash, refill } from "./powers.js";
import * as frame from "./snooker.js";

export { distance } from "./carom.js";
export { lagging } from "./lag.js";
export { full, goal, powerNames } from "./powers.js";
export { home, type Mode, modes, railed, tableFor } from "./modes.js";
export {
  baulk,
  called,
  red,
  semicircle,
  snookered,
  spots,
  value,
} from "./snooker.js";

export type Seat = 1 | 2 | 3;
export type Group = "lisas" | "rayadas";
export type Choice = "accept" | "head" | "again" | "pass";
export interface Match {
  mode: Mode;
  turn: Seat;
  breaker: Seat;
  // "lag" decides who breaks: one ball each to the foot rail and back.
  phase: "lag" | "break" | "play" | "choice" | "ended";
  solids: Seat | null;
  hand: "any" | "head" | null;
  choices: Choice[];
  message: string;
  winner: Seat | null;
  // One entry per seat. Points, pairs or, in cutthroat, balls still standing.
  scores: number[];
  // Consecutive fouls. Only nine-ball reads them.
  fouls: number[];
  // Balls that go back to the table before the next shot.
  respot: number[];
  // Seats that left a game of three. The others play on.
  gone: Seat[];
  // Points of the visit under way, in snooker and carom.
  run: number;
  // Snooker: what has to be played, and whether any ball will do.
  stage: "reds" | "colour" | "clear";
  free: boolean;
  // Carom: the cue balls change numbers before the next shot.
  swap: boolean;
  // Distance to the head rail that each seat left in the lag, in metres.
  // Nothing before playing it and -1 when it does not count.
  lag: (number | null)[];
  // Powers: the one that goes with the next stroke.
  power: PowerKind | null;
  // Powers: what the last one left for the next stroke.
  trace: Trace | null;
  // Powers: the ones already dealt from the deck, in order.
  drawn: readonly PowerKind[];
}
export const head = -halfLength / 2;
// The rival in a game of two.
export const other = (seat: Seat): Seat => (seat === 1 ? 2 : 1);
export const seats = (s: Pick<Match, "mode">) =>
  ([1, 2, 3] as const).slice(0, modes[s.mode].seats);
export function start(
  turn: Seat = 1,
  mode: Mode = "eight",
  gone: Seat[] = [],
): Match {
  const each = (n: number) =>
    Array.from({ length: modes[mode].seats }, () => n);
  return {
    mode,
    turn,
    breaker: turn,
    phase: "break",
    solids: null,
    hand: mode === "carom" ? null : "head",
    choices: [],
    message: "Saque",
    winner: null,
    scores: each(mode === "cutthroat" ? 5 : 0),
    fouls: each(0),
    respot: [],
    gone,
    run: 0,
    stage: "reds",
    free: false,
    swap: false,
    lag: [],
    power: null,
    trace: null,
    drawn: [],
  };
}
// Who breaks in the next game: whoever lost this one. Among three, the next in
// turn after the winner.
export function loser(s: Match): Seat {
  const winner = s.winner ?? s.breaker;
  if (modes[s.mode].seats < 3) return other(winner);
  const order = [1, 2].map((n) => (((winner - 1 + n) % 3) + 1) as Seat);
  return order.find((n) => !s.gone.includes(n)) ?? winner;
}
// Cutthroat: 1-5, 6-10 and 11-15, in the order of the seats.
export const owner = (id: number) => Math.ceil(id / 5) as Seat;
const standing = (ids: readonly number[], seat: Seat) =>
  ids.filter((id) => id && owner(id) === seat).length;
// Whoever plays after a seat. A player without balls waits until one returns.
function following(s: Match, seat: Seat, ids: readonly number[]): Seat {
  if (s.mode !== "cutthroat") return other(seat);
  for (const step of [1, 2]) {
    const n = (((seat - 1 + step) % 3) + 1) as Seat;
    if (!s.gone.includes(n) && standing(ids, n)) return n;
  }
  return seat;
}
export function group(s: Match): Group | null {
  return !s.solids ? null : s.turn === s.solids ? "lisas" : "rayadas";
}
export const live = (balls: readonly Ball[]) =>
  balls.filter((b) => !inactive(b));
export const belongs = (id: number, g: Group) =>
  g === "lisas" ? id > 0 && id < 8 : id > 8;
export const partner = (id: number) => (id > 8 ? id - 8 : id + 8);
// Colours with one of their two balls already down.
const halves = (ids: readonly number[]) =>
  ids.filter((i) => i && i !== 8 && !ids.includes(partner(i)));
export function targets(s: Match, balls: readonly Ball[]) {
  if (s.phase === "lag") return [];
  const ids = live(balls)
    .map((b) => b.id)
    .filter(Boolean);
  if (s.mode === "snooker") return frame.onBalls(s, ids);
  if (s.mode === "powers") return ids;
  if (s.mode === "carom") return s.phase === "break" ? [2] : ids;
  if (s.mode === "nine" || s.mode === "numbers")
    return ids.length ? [Math.min(...ids)] : [];
  if (s.mode === "colors") {
    const loose = halves(ids);
    return loose.length ? loose : ids.filter((i) => i !== 8);
  }
  if (s.mode === "cutthroat") return ids.filter((i) => owner(i) !== s.turn);
  const g = group(s);
  if (g) {
    const own = ids.filter((i) => belongs(i, g));
    return own.length ? own : [8];
  }
  const empty =
    !ids.some((i) => belongs(i, "lisas")) ||
    !ids.some((i) => belongs(i, "rayadas"));
  return ids.filter((i) => i !== 8 || empty);
}
// Shots are never called: any ball of the group counts in any pocket.
export const playable = (s: Match) =>
  s.phase === "lag" || s.phase === "break" || s.phase === "play";
export const layout = (seed: number, mode: Mode = "eight") =>
  racked(seed, mode);
// The table with which a match starts: the balls of the lag, or the rack.
export const opening = (s: Match, seed: number) =>
  s.phase === "lag" ? lined(s) : layout(seed, s.mode);
export function place(
  balls: readonly Ball[],
  id: number,
  x: number,
  y: number,
  region: Match["hand"] = "any",
  table: Table = pool,
) {
  const { halfLength, halfWidth, radius, pockets } = table;
  if (
    Math.abs(x) > halfLength - radius ||
    Math.abs(y) > halfWidth - radius ||
    pockets.some(
      (h) => (x - h.center[0]) * h.out[0] + (y - h.center[1]) * h.out[1] > 0,
    ) ||
    (region === "head" && (table === pool ? x >= head : !frame.inD(x, y)))
  )
    throw RangeError("Fuera de la zona autorizada");
  return new PhysicsWorld(
    [
      ...balls.filter((b) => b.id !== id),
      ball(id, x, y, undefined, undefined, radius),
    ],
    { table: table.id },
  ).snapshot().balls;
}
// WPA 1.6. Tied candidates are chosen by the incoming player.
export function headOptions(s: Match, balls: readonly Ball[]) {
  if (s.mode !== "eight" || s.phase !== "play" || s.hand !== "head") return [];
  const legal = targets(s, balls);
  const candidates = live(balls).filter((b) => legal.includes(b.id));
  const nearest = Math.max(...candidates.map((b) => b.p[0]));
  return nearest < head
    ? candidates.filter((b) => b.p[0] === nearest).map((b) => b.id)
    : [];
}
export function spot(balls: readonly Ball[], id: number) {
  const points = [-head];
  for (const b of live(balls)) {
    if (b.id === id) continue;
    const d = diameter + (b.id === 0 ? 0.0001 : 0);
    if (Math.abs(b.p[1]) < d) {
      const dx = Math.sqrt(d * d - b.p[1] ** 2);
      points.push(b.p[0] + dx, b.p[0] - dx);
    }
  }
  const order = (x: number) => (x >= -head ? x : 4 - x);
  for (const x of points.sort((a, b) => order(a) - order(b))) {
    try {
      return place(balls, id, x, 0);
    } catch {
      /* Try next tangent. */
    }
  }
  throw Error("Sin espacio en eje");
}
export function choose(s: Match, c: Choice): Match {
  if (s.phase !== "choice" || !s.choices.includes(c))
    throw Error("Opción inválida");
  // After a foul the rival may be asked to play again. The free ball was only
  // for whoever suffered it.
  if (s.mode === "snooker")
    return {
      ...s,
      phase: "play",
      choices: [],
      respot: [],
      turn: c === "pass" ? other(s.turn) : s.turn,
      free: c === "accept" && s.free,
      message: c === "accept" && s.free ? "Bola libre" : "Cambio de turno",
    };
  if (c === "again" || c === "pass")
    return start(c === "again" ? s.turn : s.breaker, s.mode, s.gone);
  return {
    ...s,
    respot: [],
    phase: "play",
    hand: c === "head" ? "head" : null,
    choices: [],
    message: "Mesa abierta",
  };
}
export function stalemate(s: Match, one: boolean, two: boolean) {
  if (s.phase !== "play" || !one || !two) throw Error("Se requiere acuerdo");
  return start(s.breaker, s.mode);
}
// Where a ball started against the cushion, or beside whatever stands there.
function rehome(balls: readonly Ball[], id: number) {
  const [x, y] = home(id),
    end = Math.abs(y) < halfWidth / 2 || Math.abs(x) > halfLength - 0.05;
  for (let i = 0; i <= 40; i++) {
    const d = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.02;
    try {
      return end ? place(balls, id, x, y + d) : place(balls, id, x + d, y);
    } catch {
      /* Try beside it. */
    }
  }
  return spot(balls, id);
}
// Balls the last shot returns to the table, already in place.
export function settle(s: Match, after: Ball[]) {
  if (s.mode === "powers") return s.winner ? after : refill(after);
  if (s.mode === "snooker") return frame.respot(after, s.respot);
  if (s.mode === "carom")
    return s.respot.length
      ? racked(0, s.mode)
      : s.swap
        ? exchange(after)
        : after;
  return s.respot.reduce(
    (balls, id) => (railed(s.mode) ? rehome(balls, id) : spot(balls, id)),
    after,
  );
}
// What the table and the match look like when the next player comes to it.
// After a lag that decides, the phase is "break" and the rack is still to come.
export function conclude(s: Match, after: Ball[]) {
  if (s.phase === "lag")
    return settleLag(s, after, (seat) => start(seat, s.mode, s.gone));
  const balls = settle(s, after);
  const free =
    s.mode === "snooker" && s.phase === "choice" && frame.snookered(s, balls);
  return { balls, match: free ? { ...s, free } : s };
}
// Leaving gives a game of two to the rival. Three become two.
export function abandon(s: Match, seat: Seat, balls: readonly Ball[]): Match {
  if (s.winner) return s;
  const gone = [...s.gone, seat];
  const ids = live(balls).map((b) => b.id);
  const rest = seats(s).filter(
    (n) =>
      !gone.includes(n) &&
      (s.mode !== "cutthroat" || s.phase === "lag" || standing(ids, n) > 0),
  );
  const [only] = rest;
  if (rest.length === 1 && only)
    return {
      ...s,
      gone,
      winner: only,
      phase: "ended",
      message: "Abandono",
      choices: [],
      hand: null,
    };
  // Those who stay lag again on a clean table.
  if (s.phase === "lag") return lagging(s.mode, gone);
  if (s.turn !== seat) return { ...s, gone };
  const turn = following({ ...s, gone }, seat, ids);
  return s.phase === "break" ? start(turn, s.mode, gone) : { ...s, gone, turn };
}

export type Fact =
  Event | { type: "off"; id: number; tick: number; withinTick?: number };
function rail(e: Fact) {
  return e.type === "rail" || e.type === "jaw" || e.type === "off";
}
function time(e: Fact) {
  return [e.tick, e.withinTick ?? 0] as const;
}
function since(e: Fact, first: Fact) {
  const [a, b] = time(e),
    [c, d] = time(first);
  return a > c || (a === c && b >= d);
}
export function adjudicate(
  s: Match,
  before: readonly Ball[],
  events: readonly Fact[],
  left?: Trace | null,
): Match {
  if (!playable(s)) throw Error("Tiro fuera de turno");
  if (s.phase === "lag") return judge(s, events);
  if (s.mode === "powers") return unleash(s, events, left);
  if (s.mode === "snooker" || s.mode === "carom") {
    const ids = (type: Fact["type"]) => [
      ...new Set(events.filter((e) => e.type === type).map((e) => e.id)),
    ];
    const hits = events.filter(
      (e): e is Event => e.type === "ball" && (e.id === 0 || e.other === 0),
    );
    const touched = (list: Event[]) => [
      ...new Set(list.map((e) => e.id || e.other || 0)),
    ];
    const [first] = hits;
    const initial = first ? touched(hits.filter((e) => since(first, e))) : [];
    return s.mode === "snooker"
      ? frame.adjudicate(s, before, ids("pocket"), ids("off"), initial)
      : cannon(s, ids("off"), initial, touched(hits));
  }
  if (s.mode !== "eight") return special(s, before, events);
  const rival = other(s.turn);
  const next: Match = {
    ...s,
    turn: rival,
    phase: "play",
    hand: null,
    choices: [],
    message: "Cambio de turno",
    respot: [],
  };
  const pots = events.filter((e): e is Event => e.type === "pocket");
  const out = events.filter((e) => e.type === "off");
  const eight = pots.find((e) => e.id === 8);
  const scratch = pots.some((e) => !e.id) || out.some((e) => !e.id);
  const hits = events.filter(
    (e): e is Event => e.type === "ball" && (e.id === 0 || e.other === 0),
  );
  const first = hits[0];
  const faults: string[] = [];
  if (scratch)
    faults.push(
      out.some((e) => !e.id) ? "Blanca fuera de mesa" : "Blanca embocada",
    );
  if (out.some((e) => e.id)) faults.push("Bola fuera de mesa");
  if (!first) faults.push("No tocó ninguna bola");
  const foul = () => `Falta · ${faults.join(" · ")}`;
  if (s.phase === "break") {
    const rails = new Set(
      events.filter((e) => rail(e) && e.id).map((e) => e.id),
    );
    next.phase = "choice";
    if (eight || out.some((e) => e.id === 8)) next.respot = [8];
    if (eight) {
      if (!faults.length) next.turn = s.turn;
      next.message = `${faults.length ? `${foul()} · ` : ""}Entró la 8 en el saque`;
      next.choices = [faults.length ? "head" : "accept", "again"];
    } else if (!pots.some((e) => e.id) && rails.size < 4) {
      next.message =
        "Saque flojo · menos de cuatro bolas a banda" +
        (faults.length ? ` · ${foul()}` : "");
      next.choices = [scratch ? "head" : "accept", "again", "pass"];
      if (faults.length && !scratch) next.choices.push("head");
    } else if (faults.length) {
      next.message = foul();
      if (scratch) {
        next.phase = "play";
        next.hand = "head";
      } else next.choices = ["accept", "head"];
    } else {
      next.phase = "play";
      if (pots.length) next.turn = s.turn;
      next.message = "Mesa abierta";
    }
    return next;
  }
  const legal = targets(s, before);
  const id = (e: Event) => e.id || e.other || 0;
  const initial = first ? hits.filter((e) => since(first, e)) : [];
  const g = group(s);
  // With the table still open, the first contact tells which ball was played.
  const onEight =
    legal.includes(8) && (!!g || initial.some((e) => id(e) === 8));
  if (first) {
    if (
      !initial.some((e) =>
        onEight ? id(e) === 8 : id(e) !== 8 && legal.includes(id(e)),
      )
    )
      faults.push("Tocó primero otra bola");
    if (!pots.length && !events.some((e) => rail(e) && since(e, first)))
      faults.push("Ninguna bola llegó a banda");
    if (s.hand === "head" && stayed(before, events, first, initial))
      faults.push(short);
  }
  const made = pots.find((e) => e.id && e.id !== 8 && (!g || belongs(e.id, g)));
  if (eight || out.some((e) => e.id === 8)) {
    next.phase = "ended";
    next.winner = eight && onEight && !faults.length ? s.turn : rival;
    next.message = faults.length
      ? foul()
      : !onEight
        ? "8 antes de tiempo"
        : "8 legal";
  } else if (faults.length) {
    next.hand = "any";
    next.message = foul();
  } else if (made) {
    next.turn = s.turn;
    next.solids = s.solids ?? (made.id < 8 ? s.turn : rival);
    next.message = "Buena bola";
  }
  return next;
}

const short = "La blanca no cruzó la línea de saque";
// From behind the head string, the first ball touched was also behind it and
// the white had not crossed the line before.
function stayed(
  before: readonly Ball[],
  events: readonly Fact[],
  first: Fact,
  initial: readonly Event[],
) {
  return (
    initial.every(
      (e) =>
        (before.find((b) => b.id === (e.id || e.other || 0))?.p[0] ?? 0) < head,
    ) &&
    !events.some(
      (e) =>
        e.type !== "off" &&
        since(first, e) &&
        ((e.id === 0 && (e.x ?? -2) >= head) ||
          (e.type === "ball" && e.other === 0 && (e.otherX ?? -2) >= head)),
    )
  );
}
// What a foul gives the rival in numbers: half the ball it should have touched,
// or the one it touched instead, rounded up.
function pillo(first: Event | undefined, target: number) {
  const id = first ? first.id || first.other || 0 : 0;
  return Math.ceil((id || target) / 2);
}
const sum = (ids: readonly number[]) => ids.reduce((n, id) => n + id, 0);
// Nine-ball, colours, numbers and cutthroat share what makes a shot legal: the
// right ball first and then a pocket or a cushion. They differ in what it wins.
function special(
  s: Match,
  before: readonly Ball[],
  events: readonly Fact[],
): Match {
  const { mode, turn } = s;
  const pots = [
    ...new Set(events.filter((e) => e.type === "pocket").map((e) => e.id)),
  ];
  const out = [
    ...new Set(events.filter((e) => e.type === "off").map((e) => e.id)),
  ];
  const hits = events.filter(
    (e): e is Event => e.type === "ball" && (e.id === 0 || e.other === 0),
  );
  const first = hits[0],
    initial = first ? hits.filter((e) => since(first, e)) : [];
  const legal =
    s.phase === "break" && mode === "cutthroat"
      ? undefined
      : targets(s, before);
  const faults: string[] = [];
  if (pots.includes(0)) faults.push("Blanca embocada");
  if (out.includes(0)) faults.push("Blanca fuera de mesa");
  if (out.some(Boolean)) faults.push("Bola fuera de mesa");
  if (!first) faults.push("No tocó ninguna bola");
  else {
    if (legal && !initial.some((e) => legal.includes(e.id || e.other || 0)))
      faults.push(
        mode === "cutthroat"
          ? "Tocó primero una bola propia"
          : legal.length === 1
            ? `Había que tocar primero la ${legal[0]}`
            : "Tocó primero otra bola",
      );
    if (railed(mode) && s.phase === "break")
      if (stayed(before, events, first, initial)) faults.push(short);
    // In numbers touching the right ball is enough.
    if (
      mode !== "numbers" &&
      !pots.length &&
      !events.some((e) => rail(e) && since(e, first))
    )
      faults.push("Ninguna bola llegó a banda");
  }
  const cushions = new Set(
    events.filter((e) => rail(e) && e.id).map((e) => e.id),
  );
  const made = pots.filter(Boolean);
  const soft =
    s.phase === "break" && !railed(mode) && !made.length && cushions.size < 4;
  if (soft && mode === "nine") faults.push("Saque flojo");
  const table = live(before).map((b) => b.id);
  const lost = [...made, ...out.filter(Boolean)];
  let left = table.filter((id) => !lost.includes(id));
  const foul = faults.length > 0;
  const next: Match = {
    ...s,
    phase: "play",
    hand: foul ? "any" : null,
    choices: [],
    respot: [],
    scores: [...s.scores],
    fouls: [...s.fouls],
    message: foul ? `Falta · ${faults.join(" · ")}` : "Cambio de turno",
  };
  const score = (n: number) => {
    next.scores[turn - 1] = (next.scores[turn - 1] ?? 0) + n;
    return next.scores[turn - 1] ?? 0;
  };
  let stays = !foul && made.length > 0;
  const win = (seat: Seat, message: string) => {
    next.winner = seat;
    next.phase = "ended";
    next.hand = null;
    next.message = message;
  };
  if (mode === "nine") {
    const streak = foul ? (s.fouls[turn - 1] ?? 0) + 1 : 0;
    next.fouls[turn - 1] = streak;
    if (made.includes(9) && !foul) win(turn, "9 legal");
    else if (streak === 3) win(other(turn), "Tres faltas seguidas");
    else if (lost.includes(9)) next.respot = [9];
  } else if (mode === "numbers") {
    if (foul) {
      next.respot = lost;
      const rival = other(turn),
        n = pillo(first, legal?.[0] ?? 0),
        total = (next.scores[rival - 1] ?? 0) + n;
      next.scores[rival - 1] = total;
      next.message = `Pillo de ${n} · ${faults.join(" · ")}`;
      if (total >= 61) win(rival, `${total} puntos`);
    } else if (
      score(sum(made)) >= 61 ||
      // Sixty each: whoever empties the table wins.
      (made.length && !left.some(Boolean))
    )
      win(turn, `${next.scores[turn - 1]} puntos`);
  } else if (mode === "colors") {
    if (foul) next.respot = lost;
    else {
      if (made.includes(8)) next.respot = [8];
      const colours = made.filter((id) => id !== 8);
      stays = colours.length > 0;
      const pairs = new Set(
        colours
          .filter((id) => !left.includes(partner(id)))
          .map((id) => Math.min(id, partner(id))),
      ).size;
      if (score(pairs) >= 4) win(turn, `${next.scores[turn - 1]} parejas`);
    }
  } else {
    const rivals = seats(s).filter((n) => n !== turn && !s.gone.includes(n));
    stays = !foul && made.some((id) => owner(id) !== turn);
    // A foul gives each rival back what it sank, or one ball lost before.
    if (foul)
      for (const seat of rivals) {
        const back = lost.filter((id) => owner(id) === seat);
        if (!back.length)
          for (let id = seat * 5 - 4; id <= seat * 5 && !back.length; id++)
            if (!left.includes(id)) back.push(id);
        next.respot.push(...back);
      }
    left = [...left, ...next.respot];
    next.scores = seats(s).map((n) => standing(left, n));
    const alive = seats(s).filter(
      (n) => !s.gone.includes(n) && standing(left, n),
    );
    const [only] = alive;
    if (!only) win(turn, "Última bola en pie");
    else if (alive.length === 1) win(only, "Última bola en pie");
    if (!alive.includes(turn)) stays = false;
  }
  next.respot.sort((a, b) => a - b);
  if (next.winner) next.respot = [];
  else {
    next.turn = stays ? turn : following(s, turn, left);
    if (stays) next.message = "Buena bola";
    if (soft && !foul) {
      next.phase = "choice";
      next.choices = ["accept", "again"];
      next.message = "Saque flojo · menos de cuatro bolas a banda";
    }
  }
  return next;
}
