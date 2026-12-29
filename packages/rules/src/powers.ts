import {
  type Ball,
  diameter,
  type Event,
  halfLength,
  halfWidth,
  inactive,
  PhysicsWorld,
  ball,
  type PowerKind,
  powers,
  type Trace,
} from "@rps/physics";
import type { Fact, Match, Seat } from "./index.js";

// Arcade mode. A ball potted with an ordinary shot wins a power, played at once
// with the next stroke of the same player. Then the turn passes.
export const goal = 50;
export const full = 28;
// With this many or fewer the table is filled again.
export const few = 10;
export const powerNames: Record<PowerKind, string> = {
  giant: "Blanca gigante",
  tiger: "Golpe del tigre",
  fire: "Tiro de fuego",
  ninjas: "Ninjas",
  kraken: "Kraken",
  hole: "Agujero negro",
  ice: "Ventisca",
  thunder: "Trueno",
  fans: "Turbinas",
  tilt: "Mesa inclinada",
  tank: "Tanque",
};

// The shot itself draws the lot: nobody can know it beforehand, and whoever
// repeats the same events gets the same result.
function lot(numbers: readonly number[]) {
  let h = 2166136261;
  for (const n of numbers) h = Math.imul(h ^ Math.round(n * 1e6), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}
// `left` is what the power of this shot leaves on the table. It lasts for the
// next stroke, whoever plays it.
export function adjudicate(
  s: Match,
  events: readonly Fact[],
  left: Trace | null = null,
): Match {
  const ids = (type: Fact["type"]) => [
    ...new Set(events.filter((e) => e.type === type).map((e) => e.id)),
  ];
  const pots = ids("pocket"),
    out = ids("off"),
    burst = ids("burst");
  const { turn, power } = s,
    rival: Seat = turn === 1 ? 2 : 1;
  const scratch = pots.includes(0)
    ? "Blanca embocada"
    : out.includes(0)
      ? "Blanca fuera de mesa"
      : "";
  // A power scores whatever it takes from the table. An ordinary shot, what
  // goes down without losing the white.
  const made = power
    ? new Set([...pots, ...out, ...burst].filter(Boolean)).size
    : scratch
      ? 0
      : pots.filter(Boolean).length;
  const scores = [...s.scores],
    total = Math.min(goal, (scores[turn - 1] ?? 0) + made);
  scores[turn - 1] = total;
  const next: Match = {
    ...s,
    scores,
    phase: "play",
    power: null,
    trace: left,
    turn: rival,
    hand: scratch ? "any" : null,
    choices: [],
    respot: [],
    run: made,
  };
  if (total >= goal)
    return {
      ...next,
      phase: "ended",
      trace: null,
      turn,
      hand: null,
      winner: turn,
      message: `${goal} puntos`,
    };
  if (!power && made) {
    const last = events.filter((e): e is Event => "x" in e).slice(-12);
    const pick = lot([
      events.length,
      ...last.flatMap((e) => [e.x ?? 0, e.y ?? 0, e.speedMps]),
    ]);
    // Like a deck of cards: all of them come out once before any comes back,
    // and the first of the new deck is never the last of the old one.
    const rest = powers.filter((k) => !s.drawn.includes(k)),
      deck = rest.length
        ? rest
        : powers.filter((k) => k !== s.drawn[s.drawn.length - 1]);
    const won = deck[pick % deck.length] ?? "giant";
    return {
      ...next,
      turn,
      power: won,
      drawn: rest.length ? [...s.drawn, won] : [won],
      message: powerNames[won],
    };
  }
  next.message = scratch
    ? `Falta · ${scratch}`
    : power
      ? `${powerNames[power]}: ${made} ${made === 1 ? "punto" : "puntos"}`
      : "Cambio de turno";
  return next;
}
// Fills the table again, away from what is already on it.
export function refill(balls: Ball[]) {
  const on = balls.filter((b) => !inactive(b));
  if (on.filter((b) => b.id).length > few) return balls;
  let seed = lot(on.flatMap((b) => [b.id, b.p[0], b.p[1]]));
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const x = halfLength - 0.1,
    y = halfWidth - 0.1,
    white = balls.find((b) => !b.id);
  // A white that is out waits to be placed by hand.
  const table = [...on];
  for (let id = 1; id <= full; id++) {
    if (on.some((b) => b.id === id)) continue;
    for (let i = 0; i < 400; i++) {
      const px = x * (2 * random() - 1),
        py = y * (2 * random() - 1);
      const gap = (b: Ball) => Math.hypot(b.p[0] - px, b.p[1] - py);
      if (table.some((b) => gap(b) < (b.id ? 1.15 : 2.4) * diameter)) continue;
      table.push(ball(id, px, py));
      break;
    }
  }
  if (white && !table.some((b) => !b.id)) table.push(white);
  return new PhysicsWorld(table).snapshot().balls;
}
