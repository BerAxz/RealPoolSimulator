import {
  inactive,
  type Event,
  type Ball,
  ball,
  PhysicsWorld,
  rack,
  pockets,
  diameter,
  radius,
  halfLength,
  halfWidth,
} from "@rps/physics";

export type Seat = 1 | 2;
export type Group = "lisas" | "rayadas";
export type Call = { ball: number; pocket: number } | "safety" | null;
export type Choice = "accept" | "head" | "again" | "pass";
export interface Match {
  turn: Seat;
  breaker: Seat;
  phase: "break" | "play" | "choice" | "ended";
  solids: Seat | null;
  hand: "any" | "head" | null;
  choices: Choice[];
  message: string;
  winner: Seat | null;
}
export const head = -halfLength / 2;
export const other = (seat: Seat) => (seat === 1 ? 2 : 1);
export function start(turn: Seat = 1): Match {
  return {
    turn,
    breaker: turn,
    phase: "break",
    solids: null,
    hand: "head",
    choices: [],
    message: "Saque",
    winner: null,
  };
}
export function group(s: Match): Group | null {
  return !s.solids ? null : s.turn === s.solids ? "lisas" : "rayadas";
}
export const live = (balls: readonly Ball[]) =>
  balls.filter((b) => !inactive(b));
const belongs = (id: number, g: Group) =>
  g === "lisas" ? id > 0 && id < 8 : id > 8;
export function targets(s: Match, balls: readonly Ball[]) {
  const ids = live(balls)
    .map((b) => b.id)
    .filter(Boolean);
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
export function validCall(s: Match, balls: readonly Ball[], call: Call) {
  if (s.phase === "break") return call === null;
  return (
    s.phase === "play" &&
    (call === "safety" ||
      (!!call &&
        Number.isInteger(call.pocket) &&
        call.pocket >= 0 &&
        call.pocket < 6 &&
        targets(s, balls).includes(call.ball)))
  );
}
export function layout(seed: number) {
  return [ball(0, -0.7, 0), ...rack(seed).slice(1)];
}
export function place(
  balls: readonly Ball[],
  id: number,
  x: number,
  y: number,
  region: Match["hand"] = "any",
) {
  if (
    Math.abs(x) > halfLength - radius ||
    Math.abs(y) > halfWidth - radius ||
    pockets.some(
      (h) => (x - h.center[0]) * h.out[0] + (y - h.center[1]) * h.out[1] > 0,
    ) ||
    (region === "head" && x >= head)
  )
    throw RangeError("Fuera de la zona autorizada");
  return new PhysicsWorld([
    ...balls.filter((b) => b.id !== id),
    ball(id, x, y),
  ]).snapshot().balls;
}
// WPA 1.6. Tied candidates are chosen by the incoming player.
export function headOptions(s: Match, balls: readonly Ball[]) {
  if (s.phase !== "play" || s.hand !== "head") return [];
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
  if (c === "again" || c === "pass")
    return start(c === "again" ? s.turn : other(s.turn));
  return {
    ...s,
    phase: "play",
    hand: c === "head" ? "head" : null,
    choices: [],
    message: "Mesa abierta",
  };
}
export function stalemate(s: Match, one: boolean, two: boolean) {
  if (s.phase !== "play" || !one || !two) throw Error("Se requiere acuerdo");
  return start(s.breaker);
}

type Fact =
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
  call: Call,
): Match {
  if (!validCall(s, before, call))
    throw Error("Canto inválido o tiro fuera de turno");
  const rival = other(s.turn);
  const next: Match = {
    ...s,
    turn: rival,
    phase: "play",
    hand: null,
    choices: [],
    message: "Cambio de turno",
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
  if (out.some((e) => e.id)) faults.push("Numerada fuera de mesa");
  if (!first) faults.push("Sin contacto");
  const foul = () => `Falta · ${faults.join(" · ")}`;
  if (s.phase === "break") {
    const rails = new Set(
      events.filter((e) => rail(e) && e.id).map((e) => e.id),
    );
    next.phase = "choice";
    if (eight) {
      if (!faults.length) next.turn = s.turn;
      next.message =
        (faults.length ? `${foul()} · ` : "") +
        "8 embocada · reponer o rearmar";
      next.choices = [faults.length ? "head" : "accept", "again"];
    } else if (!pots.some((e) => e.id) && rails.size < 4) {
      next.message =
        "Saque ilegal · menos de cuatro numeradas a banda" +
        (faults.length ? ` · ${foul()}` : "");
      next.choices = [scratch ? "head" : "accept", "again", "pass"];
      if (faults.length && !scratch) next.choices.push("head");
    } else if (faults.length) {
      next.message = foul();
      next.choices = scratch ? ["head"] : ["accept", "head"];
    } else {
      next.phase = "play";
      if (pots.length) next.turn = s.turn;
      next.message = "Mesa abierta";
    }
    return next;
  }
  const legal = targets(s, before);
  const onEight =
    legal.includes(8) &&
    (!!s.solids || (!!call && call !== "safety" && call.ball === 8));
  if (first) {
    const initial = hits.filter((e) => since(first, e));
    const id = (e: Event) => e.id || e.other || 0;
    if (
      !initial.some((e) =>
        onEight ? id(e) === 8 : id(e) !== 8 && legal.includes(id(e)),
      )
    )
      faults.push("Primera bola incorrecta");
    if (!pots.length && !events.some((e) => rail(e) && since(e, first)))
      faults.push("Sin banda tras contacto");
    if (
      s.hand === "head" &&
      initial.every(
        (e) => (before.find((b) => b.id === id(e))?.p[0] ?? 0) < head,
      ) &&
      !events.some(
        (e) =>
          e.type !== "off" &&
          since(first, e) &&
          ((e.id === 0 && (e.x ?? -2) >= head) ||
            (e.type === "ball" && e.other === 0 && (e.otherX ?? -2) >= head)),
      )
    )
      faults.push("Sin cruzar línea de saque");
  }
  const made =
    call &&
    call !== "safety" &&
    pots.some((e) => e.id === call.ball && e.other === call.pocket);
  if (eight || out.some((e) => e.id === 8)) {
    next.phase = "ended";
    next.winner = eight && made && onEight && !faults.length ? s.turn : rival;
    next.message = faults.length
      ? foul()
      : !onEight
        ? "8 anticipada"
        : !made
          ? "8 sin canto correcto"
          : "8 legal";
  } else if (faults.length) {
    next.hand = "any";
    next.message = foul();
  } else if (made && call) {
    next.turn = s.turn;
    next.solids = s.solids ?? (call.ball < 8 ? s.turn : rival);
    next.message = "Canto cumplido";
  } else if (call === "safety") next.message = "Seguridad";
  return next;
}
