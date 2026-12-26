import { type Ball, ball, carom as table } from "@rps/physics";
import type { Match, Seat } from "./index.js";

const { halfLength, radius } = table;
export const distance = 15;
// The engine always strikes ball 0, so 0 is the cue ball of whoever plays, 1
// that of the rival and 2 the red. They change numbers with the turn.
export function racked(): Ball[] {
  const line = -halfLength / 2;
  return (
    [
      [0, line, -0.1825],
      [1, line, 0],
      [2, -line, 0],
    ] as const
  ).map(([id, x, y]) => ball(id, x, y, undefined, undefined, radius));
}
export function exchange(balls: readonly Ball[]) {
  return balls
    .map((b) => (b.id < 2 ? { ...b, id: 1 - b.id } : b))
    .sort((a, b) => a.id - b.id);
}
export function adjudicate(
  s: Match,
  out: readonly number[],
  first: readonly number[],
  touched: readonly number[],
): Match {
  const { turn } = s,
    rival: Seat = turn === 1 ? 2 : 1;
  const faults: string[] = [];
  if (out.length) faults.push("Bola fuera de mesa");
  if (s.phase === "break" && !first.includes(2))
    faults.push("Había que tocar primero la roja");
  const foul = faults.length > 0,
    made = !foul && touched.includes(1) && touched.includes(2);
  const scores = [...s.scores],
    total = (scores[turn - 1] ?? 0) + Number(made);
  scores[turn - 1] = total;
  const won = total >= distance;
  return {
    ...s,
    scores,
    phase: won ? "ended" : "play",
    winner: won ? turn : null,
    turn: made ? turn : rival,
    swap: !made,
    run: made ? s.run + 1 : 0,
    // A ball that leaves the table sends the three back to the start.
    respot: out.length ? [0, 1, 2] : [],
    message: won
      ? `${total} carambolas`
      : foul
        ? `Falta · ${faults.join(" · ")}`
        : made
          ? "¡Carambola!"
          : "Cambio de turno",
  };
}
