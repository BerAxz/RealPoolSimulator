import {
  type Ball,
  ball,
  diameter,
  halfLength,
  halfWidth,
  rack,
  radius,
  type Table,
  tables,
} from "@rps/physics";
import { racked as three } from "./carom.js";
import { racked as frame } from "./snooker.js";

export const modes = {
  eight: {
    name: "Bola 8",
    seats: 2,
    table: 0,
    goal: "Mete tu grupo y después la 8",
  },
  nine: {
    name: "Bola 9",
    seats: 2,
    table: 0,
    goal: "Toca siempre primero la más baja. Gana quien mete la 9",
  },
  colors: {
    name: "Colores",
    seats: 2,
    table: 0,
    goal: "Mete las dos bolas del mismo color. Gana quien junta 4 parejas",
  },
  numbers: {
    name: "Números",
    seats: 2,
    table: 0,
    goal: "Toca siempre primero la más baja. Las bolas suman su número y los pillos dan puntos al rival: a 61",
  },
  cutthroat: {
    name: "Cutthroat",
    seats: 3,
    table: 0,
    goal: "Mete las bolas de los otros dos. Gana el último con bolas en la mesa",
  },
  snooker: {
    name: "Snooker",
    seats: 2,
    table: 1,
    goal: "Una roja y un color, por turnos. Gana quien suma más puntos",
  },
  carom: {
    name: "Carambolas",
    seats: 2,
    table: 2,
    goal: "Toca con tu blanca las otras dos bolas. Gana quien llega a 15",
  },
  powers: {
    name: "Poderes",
    seats: 2,
    table: 0,
    goal: "Mete una bola, gana un poder y arrasa la mesa. Cada bola vale 1 punto: a 100",
  },
} as const;
export type Mode = keyof typeof modes;
export const tableFor = (mode: Mode): Table => tables[modes[mode].table];

// The balls whose place in the rack is fixed, counted from the apex by rows.
const fixed: Partial<Record<Mode, Record<number, number>>> = {
  powers: {},
  nine: { 0: 1, 4: 9 },
  cutthroat: { 0: 1, 10: 6, 14: 11 },
};
// Colours and numbers start without a triangle: every ball against the cushion
// in front of its diamond, the fifteen that the head rail leaves out. The 1 is
// in the middle of the foot rail. From there the odd ones follow one side of
// the table and the even ones the other.
export const railed = (mode: Mode) => mode === "colors" || mode === "numbers";
export function home(id: number): readonly [number, number] {
  // Two millimetres from the rubber. Closer than one, the engine examines every
  // ball in every pass and a shot takes ten times longer to compute.
  const x = halfLength - radius - 0.002,
    y = halfWidth - radius - 0.002,
    step = halfLength / 4;
  if (id === 1) return [x, 0];
  const side = id % 2 ? 1 : -1,
    place = Math.floor(id / 2);
  if (place === 1) return [x, side * step];
  // No diamond on the middle pocket.
  const along = [3, 2, 1, -1, -2, -3][place - 2] ?? 0;
  return [along * step, side * y];
}
export function racked(seed: number, mode: Mode): Ball[] {
  if (mode === "snooker") return frame();
  if (mode === "carom") return three();
  const white = ball(0, -0.7, 0);
  if (railed(mode))
    return [
      white,
      ...Array.from({ length: 15 }, (_, i) => ball(i + 1, ...home(i + 1))),
    ];
  const places = fixed[mode];
  if (!places) return [white, ...rack(seed).slice(1)];
  const rows =
    mode === "nine"
      ? [1, 2, 3, 2, 1]
      : mode === "powers"
        ? [1, 2, 3, 4, 5, 6, 7]
        : [1, 2, 3, 4, 5];
  const total = rows.reduce((n, row) => n + row, 0);
  const rest = Array.from({ length: total }, (_, i) => i + 1).filter(
    (id) => !Object.values(places).includes(id),
  );
  let s = seed >>> 0;
  const d = diameter + 1e-8;
  const balls = [white];
  for (const [row, size] of rows.entries())
    for (let col = 0; col < size; col++) {
      let id = places[balls.length - 1];
      if (id === undefined) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        [id] = rest.splice(Math.floor((s / 2 ** 32) * rest.length), 1);
      }
      if (id === undefined) throw Error("rack");
      balls.push(
        ball(
          id,
          0.635 + (row * d * Math.sqrt(3)) / 2,
          d * (col - (size - 1) / 2),
        ),
      );
    }
  return balls;
}
