import { type Ball, ball, inactive, snooker as table } from "@rps/physics";
import type { Match, Seat } from "./index.js";

const { halfLength, radius, diameter } = table;
export const baulk = -halfLength + 0.737;
export const semicircle = 0.292;
// Reds are 1 to 15. The colours follow by value, from the yellow to the black.
export const red = (id: number) => id > 0 && id < 16;
export const value = (id: number) => (red(id) ? 1 : id - 14);
export const colourNames = [
  "amarilla",
  "verde",
  "marrón",
  "azul",
  "rosa",
  "negra",
] as const;
export const called = (id: number) =>
  red(id) ? "roja" : (colourNames[id - 16] ?? "blanca");
export const spots: readonly (readonly [number, number])[] = [
  [baulk, -semicircle],
  [baulk, semicircle],
  [baulk, 0],
  [0, 0],
  [halfLength / 2, 0],
  [halfLength - 0.324, 0],
];
const black = 21;
export function racked(): Ball[] {
  const at = (id: number, x: number, y: number) =>
    ball(id, x, y, undefined, undefined, radius);
  const balls = [at(0, baulk - 0.1, 0)];
  const d = diameter + 1e-8,
    // Next to the pink without touching it.
    apex = halfLength / 2 + diameter + 0.0015;
  for (let row = 0; row < 5; row++)
    for (let col = 0; col <= row; col++)
      balls.push(
        at(
          balls.length,
          apex + (row * d * Math.sqrt(3)) / 2,
          d * (col - row / 2),
        ),
      );
  for (const [i, [x, y]] of spots.entries()) balls.push(at(16 + i, x, y));
  return balls;
}
// On the line or inside it.
export const inD = (x: number, y: number) =>
  x <= baulk + 1e-9 && Math.hypot(x - baulk, y) <= semicircle + 1e-9;

export function onBalls(s: Match, ids: readonly number[]) {
  const colours = ids.filter((id) => id > 15);
  if (s.free) return ids.filter(Boolean);
  if (s.stage === "colour") return colours;
  if (s.stage === "reds") return ids.filter(red);
  return colours.length ? [Math.min(...colours)] : [];
}
const standing = (balls: readonly Ball[]) => balls.filter((b) => !inactive(b));

// A colour returns to its spot, to the free one of most value or, with all of
// them taken, as close as it fits towards the top cushion.
export function respot(balls: readonly Ball[], ids: readonly number[]) {
  if (!ids.length) return balls as Ball[];
  let on = [...balls];
  for (const id of [...ids].sort((a, b) => b - a)) {
    const rest = on.filter((b) => b.id !== id);
    const fits = (x: number, y: number) =>
      Math.abs(x) <= halfLength - radius &&
      standing(rest).every(
        (b) => Math.hypot(b.p[0] - x, b.p[1] - y) > diameter + 1e-4,
      );
    const own = spots[id - 16];
    if (!own) continue;
    let to = [own, ...[...spots].reverse()].find((p) => fits(...p));
    for (const way of [1, -1])
      for (let d = 0; !to && d < 2 * halfLength; d += 0.0005)
        if (fits(own[0] + way * d, own[1])) to = [own[0] + way * d, own[1]];
    if (!to) throw Error("Sin espacio para reponer");
    on = [...rest, ball(id, ...to, undefined, undefined, radius)];
  }
  return on.sort((a, b) => a.id - b.id);
}

// Whether no ball on can be reached in a straight line at both of its edges.
// Balls on do not hide one another, and neither does a cushion.
export function snookered(s: Match, balls: readonly Ball[]) {
  const all = standing(balls).filter((b) => b.id);
  const legal = onBalls(
    { ...s, free: false },
    all.map((b) => b.id),
  );
  const others = all.filter((b) => !legal.includes(b.id));
  const hidden = (x: number, y: number) =>
    all.every((b) => {
      if (!legal.includes(b.id)) return true;
      const dx = b.p[0] - x,
        dy = b.p[1] - y,
        d = Math.hypot(dx, dy);
      if (d <= diameter) return false;
      const length = Math.sqrt(d * d - diameter * diameter);
      return [-1, 1].some((side) => {
        const a = Math.atan2(dy, dx) + side * Math.asin(diameter / d);
        const c = Math.cos(a),
          n = Math.sin(a);
        return others.some((o) => {
          const u = o.p[0] - x,
            v = o.p[1] - y;
          const t = Math.max(0, Math.min(length, u * c + v * n));
          return Math.hypot(u - t * c, v - t * n) < diameter - 1e-9;
        });
      });
    });
  const white = balls.find((b) => !b.id);
  if (!s.hand) return !!white && hidden(white.p[0], white.p[1]);
  // From in hand it has to be hidden from the whole D.
  for (let i = 0; i <= 6; i++)
    for (let k = -8; k <= 8; k++) {
      const x = baulk - (i / 6) * semicircle,
        y = (k / 8) * semicircle;
      if (
        inD(x, y) &&
        all.every((b) => Math.hypot(b.p[0] - x, b.p[1] - y) >= diameter) &&
        !hidden(x, y)
      )
        return false;
    }
  return true;
}

// Nothing is declared: the ball touched first is the one that was played.
export function adjudicate(
  s: Match,
  before: readonly Ball[],
  pots: readonly number[],
  out: readonly number[],
  contacts: readonly number[],
): Match {
  const { turn } = s,
    rival: Seat = turn === 1 ? 2 : 1;
  const ids = standing(before).map((b) => b.id);
  const legal = onBalls(s, ids),
    base = onBalls({ ...s, free: false }, ids);
  const played = contacts.length ? Math.max(...contacts) : undefined;
  const last = s.stage === "clear" ? (base[0] ?? black) : 0;
  const faults: string[] = [],
    costs = [4, value(last || 1)];
  if (pots.includes(0)) faults.push("Blanca embocada");
  if (out.includes(0)) faults.push("Blanca fuera de mesa");
  const gone = out.filter(Boolean);
  if (gone.length) faults.push("Bola fuera de mesa");
  costs.push(...gone.map(value));
  // A colour nobody touched was never declared, which costs the most.
  if (played === undefined) {
    faults.push("No tocó ninguna bola");
    if (s.stage === "colour") costs.push(7);
  } else {
    const wrong = contacts.filter((id) => !legal.includes(id));
    if (wrong.length) {
      faults.push(
        s.stage === "reds"
          ? "Había que tocar primero una roja"
          : s.stage === "colour"
            ? "Había que tocar primero un color"
            : `Había que tocar primero la ${called(last)}`,
      );
      costs.push(...wrong.map(value));
      if (s.stage === "colour") costs.push(7);
    } else if (contacts.length > 1 && !contacts.every(red)) {
      if (!s.free || contacts.some((id) => !base.includes(id) && id !== played))
        faults.push("Tocó dos bolas a la vez");
    }
    if (s.stage === "colour") costs.push(value(played));
  }
  const allowed = (id: number) =>
    s.stage === "colour"
      ? id === played
      : base.includes(id) || (s.free && id === played);
  const down = pots.filter(Boolean);
  const stray = down.filter((id) => !allowed(id));
  if (stray.length) {
    faults.push(`Entró la ${called(Math.max(...stray))}`);
    costs.push(...stray.map(value));
  }
  const foul = faults.length > 0;
  const points = foul
    ? Math.max(...costs)
    : s.stage === "reds"
      ? down.length
      : s.stage === "colour"
        ? down.length && value(played ?? 0)
        : down.length && value(last);
  const lost = [...down, ...gone];
  const stays = (id: number) => red(id) || (!foul && id === last);
  const left = ids.filter((id) => id && !(lost.includes(id) && stays(id)));
  const scores = [...s.scores],
    seat = foul ? rival : turn;
  scores[seat - 1] = (scores[seat - 1] ?? 0) + points;
  const potted = !foul && points > 0;
  const next: Match = {
    ...s,
    phase: foul ? "choice" : "play",
    turn: potted ? turn : rival,
    hand: pots.includes(0) || out.includes(0) ? "head" : null,
    choices: foul ? ["accept", "pass"] : [],
    respot: lost.filter((id) => !stays(id)).sort((a, b) => b - a),
    scores,
    run: potted ? s.run + points : 0,
    free: false,
    stage:
      potted && s.stage === "reds"
        ? "colour"
        : left.some(red)
          ? "reds"
          : "clear",
    message: foul
      ? `Falta de ${points} · ${faults.join(" · ")}`
      : potted
        ? `${points} ${points === 1 ? "punto" : "puntos"}`
        : "Cambio de turno",
  };
  // The first score or foul with only the black left ends the frame.
  if (last !== black || !(foul || potted)) return next;
  const [one = 0, two = 0] = scores;
  next.choices = [];
  if (one === two)
    return {
      ...next,
      phase: "play",
      // Instead of drawing lots, whoever did not break plays first.
      turn: s.breaker === 1 ? 2 : 1,
      hand: "head",
      run: 0,
      respot: [black],
      stage: "clear",
      message: "Empate · se repone la negra",
    };
  return {
    ...next,
    phase: "ended",
    winner: one > two ? 1 : 2,
    hand: null,
    respot: [],
    message: `${Math.max(one, two)} a ${Math.min(one, two)}`,
  };
}
