import { type Ball, ball, diameter, rack } from "@rps/physics";

export const modes = {
  eight: {
    name: "Bola 8",
    seats: 2,
    goal: "Mete tu grupo y después la 8",
  },
  nine: {
    name: "Bola 9",
    seats: 2,
    goal: "Toca siempre primero la más baja. Gana quien mete la 9",
  },
  colors: {
    name: "Colores",
    seats: 2,
    goal: "Mete las dos bolas del mismo color. Gana quien junta 4 parejas",
  },
  numbers: {
    name: "Números",
    seats: 2,
    goal: "Toca siempre primero la más baja. Cada bola suma su número: a 61",
  },
  cutthroat: {
    name: "Cutthroat",
    seats: 3,
    goal: "Mete las bolas de los otros dos. Gana el último con bolas en la mesa",
  },
} as const;
export type Mode = keyof typeof modes;

// The balls whose place in the rack is fixed, counted from the apex by rows.
const fixed: Partial<Record<Mode, Record<number, number>>> = {
  nine: { 0: 1, 4: 9 },
  numbers: { 0: 1, 4: 15, 10: 2, 14: 3 },
  cutthroat: { 0: 1, 10: 6, 14: 11 },
};
export function racked(seed: number, mode: Mode): Ball[] {
  const white = ball(0, -0.7, 0);
  const places = fixed[mode];
  if (!places) return [white, ...rack(seed).slice(1)];
  const rows = mode === "nine" ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 5];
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
