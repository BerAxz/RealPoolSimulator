import { type Ball, ball, type Event, inactive } from "@rps/physics";
import type { Match, Seat } from "./index.js";
import { type Mode, modes, tableFor } from "./modes.js";
import { baulk } from "./snooker.js";

// WPA 1.2, lagging for the break. Everybody plays one ball to the foot rail
// and back. Whoever leaves it closest to the head rail breaks. The players
// shoot one after the other here, each along their own lane.
const lane = (mode: Mode, seat: Seat) => {
  const { halfWidth } = tableFor(mode),
    half = halfWidth / modes[mode].seats;
  return { y: -halfWidth + half * (2 * seat - 1), half };
};
export const pending = (s: Match) =>
  ([1, 2, 3] as const).find(
    (n) =>
      n <= modes[s.mode].seats && !s.gone.includes(n) && s.lag[n - 1] === null,
  );
// Ball 0 is always the one of whoever plays. Those already played stay where
// they stopped, with the number of their seat.
export function lined(s: Match, rest: readonly Ball[] = []): Ball[] {
  const { id, halfLength, radius } = tableFor(s.mode);
  const x = (id === 1 ? baulk : -halfLength / 2) - 0.01;
  return [
    ball(0, x, lane(s.mode, s.turn).y, undefined, undefined, radius),
    ...rest,
  ];
}
type Fact = Pick<Event, "type" | "id" | "tick"> & Partial<Event>;
export function judge(s: Match, events: readonly Fact[]): Match {
  const { halfLength, halfWidth, radius } = tableFor(s.mode);
  const own = events.filter((e) => e.id === 0);
  const { y, half } = lane(s.mode, s.turn);
  let foot = 0,
    last = -Infinity,
    side = own.some((e) => e.type === "jaw" || e.type === "liner");
  for (const e of own) {
    if (e.type !== "rail" || e.x === undefined || e.y === undefined) continue;
    if (Math.abs(e.y) > halfWidth - radius - 0.002) side = true;
    else if (e.x > halfLength - radius - 0.002) {
      // One contact may be resolved in several steps.
      if (e.tick - last > 24) foot++;
      last = e.tick;
    }
  }
  const fault = own.some((e) => e.type === "pocket" || e.type === "off")
    ? "La bola se fue de la mesa"
    : events.some((e) => e.type === "ball")
      ? "Tocó otra bola"
      : side
        ? "Tocó una banda lateral"
        : own.some((e) => Math.abs((e.y ?? y) - y) > half)
          ? "Se cruzó de lado"
          : foot > 1
            ? "Tocó dos veces la banda del fondo"
            : !foot
              ? "No llegó a la banda del fondo"
              : "";
  return {
    ...s,
    // The distance is known once the ball stops.
    lag: s.lag.map((d, i) => (i === s.turn - 1 ? (fault ? -1 : 0) : d)),
    message: fault ? `Tiro nulo · ${fault}` : "Buen tiro",
  };
}
// Two balls closer than this are a tie.
const tie = 0.001;
export function settleLag(
  s: Match,
  after: readonly Ball[],
  begin: (seat: Seat) => Match,
): { balls: Ball[]; match: Match } {
  const { halfLength, radius } = tableFor(s.mode),
    { y, half } = lane(s.mode, s.turn),
    own = after.find((b) => b.id === 0);
  let d = s.lag[s.turn - 1] ?? -1,
    { message } = s;
  if (d >= 0) {
    if (!own || inactive(own) || Math.abs(own.p[1] - y) > half) {
      d = -1;
      message = "Tiro nulo · Se cruzó de lado";
    } else {
      d = Math.max(0, own.p[0] + halfLength - radius);
      message = `A ${Math.round(d * 100)} cm de la banda`;
    }
  }
  const lag = s.lag.map((v, i) => (i === s.turn - 1 ? d : v)),
    match = { ...s, lag, message };
  const rest = after.filter((b) => b.id && !inactive(b));
  if (own && d >= 0) rest.push({ ...own, id: s.turn });
  const turn = pending(match);
  if (turn) {
    const next = { ...match, turn, breaker: turn };
    return { match: next, balls: lined(next, rest) };
  }
  const good = lag.flatMap((v, i) =>
    v !== null && v >= 0 ? [{ v, seat: (i + 1) as Seat }] : [],
  );
  good.sort((a, b) => a.v - b.v);
  const [best, second] = good;
  if (!best || (second && second.v - best.v < tie)) {
    const again = lagging(s.mode, s.gone);
    return {
      match: {
        ...again,
        message: best ? "Empate · se repite" : "Todos nulos · se repite",
      },
      balls: lined(again),
    };
  }
  // The table still has to be racked for the break.
  return { match: { ...begin(best.seat), lag }, balls: [...after] };
}
export function lagging(mode: Mode, gone: Seat[] = []): Match {
  const { seats } = modes[mode];
  const turn = ([1, 2, 3] as const).find((n) => !gone.includes(n)) ?? 1;
  const each = <T>(v: T) => Array.from({ length: seats }, () => v);
  return {
    ...{ mode, turn, breaker: turn, phase: "lag", solids: null, hand: null },
    ...{ choices: [], message: "Tiro a banda", winner: null, respot: [] },
    ...{ scores: each(mode === "cutthroat" ? 5 : 0), fouls: each(0), gone },
    ...{ run: 0, stage: "reds", free: false, swap: false },
    lag: each<number | null>(null),
    power: null,
    trace: null,
    drawn: [],
  };
}
