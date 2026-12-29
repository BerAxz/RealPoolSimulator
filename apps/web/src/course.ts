import { type Ball, ball } from "@rps/physics";
import {
  lagging,
  type Match,
  type Mode,
  modes,
  opening,
  start,
  tableFor,
} from "@rps/rules";

// Situations of each mode, played on its real table and judged by its real
// rules. Whoever learns has the first seat and nobody plays the other.
export type Lesson = {
  text: string;
  match: Match;
  balls: Ball[];
  // Whether the shot did what was asked.
  done: (after: Match) => boolean;
};
type Spot = readonly [id: number, x: number, y: number];
export type Topic = Mode | "lag";

function lesson(
  mode: Mode,
  text: string,
  spots: readonly Spot[],
  state: Partial<Match>,
  done: Lesson["done"],
): Lesson {
  const { radius } = tableFor(mode);
  return {
    text,
    done,
    match: {
      ...start(1, mode),
      ...{ phase: "play", hand: null, message: "" },
      ...state,
    },
    balls: spots.map(([id, x, y]) =>
      ball(id, x, y, undefined, undefined, radius),
    ),
  };
}
const mine = (m: Match) => m.turn === 1 && !m.hand && m.phase === "play";
const won = (m: Match) => m.winner === 1;
const white: Spot = [0, -0.5, -0.3];
// In front of the far corner, almost in line with the white.
const easy = (id: number): Spot => [id, 0.9, 0.42];

export function lessons(topic: Topic): Lesson[] {
  switch (topic) {
    case "lag": {
      const match = lagging("eight");
      return [
        {
          match,
          balls: opening(match, 1),
          text: "Así se decide el saque en los torneos. Golpea recto: la bola tiene que tocar la banda del fondo y volver. Saca quien la deje más cerca de la banda de este lado.",
          done: (m) => (m.lag[0] ?? -1) >= 0,
        },
      ];
    }
    case "eight":
      return [
        lesson(
          topic,
          "La mesa está abierta: la primera bola que metas decide tu grupo. Mete la 3 y jugarás con las lisas, de la 1 a la 7.",
          [white, easy(3), [11, 0.3, -0.45], [8, 0, 0.4]],
          {},
          (m) => m.solids === 1,
        ),
        lesson(
          topic,
          "Vas con lisas. Toca siempre primero una de las tuyas: si tocas antes una rayada o la 8, es falta y el rival coloca la blanca donde quiera. Mete la 5.",
          [white, easy(5), [2, -0.9, 0.4], [11, 0.3, -0.45], [8, 0, 0.4]],
          { solids: 1 },
          mine,
        ),
        lesson(
          topic,
          "Ya no te quedan lisas. Ahora sí: mete la 8 y ganas. Si entra antes de tiempo o con falta, pierdes.",
          [white, easy(8), [11, 0.3, -0.45], [14, 0, 0.4]],
          { solids: 1 },
          won,
        ),
      ];
    case "nine":
      return [
        lesson(
          topic,
          "Toca siempre primero la bola más baja de la mesa. Ahora es la 1: métela para seguir tirando.",
          [white, easy(1), [4, 0.3, -0.45], [9, 0, 0.4]],
          {},
          mine,
        ),
        lesson(
          topic,
          "Gana quien mete la 9, aunque sea de rebote en otra. Toca primero la 2 y empújala contra la 9.",
          [white, [2, 0.84, 0.387], [9, 1.05, 0.504], [5, 0, 0.4]],
          {},
          won,
        ),
      ];
    case "colors":
      return [
        lesson(
          topic,
          "Cada color tiene dos bolas, una lisa y una rayada. Mete la 3 para abrir la pareja roja.",
          [white, easy(3), [11, 0.3, -0.45], [6, 0, 0.4], [14, 0.5, -0.2]],
          {},
          mine,
        ),
        lesson(
          topic,
          "Con la pareja abierta hay que tocar primero la otra roja, la 11. Quien la mete se lleva la pareja, aunque la abriera el rival. Gana quien junta 4.",
          [white, easy(11), [6, 0, 0.4], [14, 0.5, -0.2]],
          {},
          (m) => m.scores[0] === 1,
        ),
      ];
    case "numbers":
      return [
        lesson(
          topic,
          "Toca primero la más baja. Cada bola que metes suma su número: mete la 4 y ganas 4 puntos. Una falta es un pillo y da puntos al rival.",
          [white, easy(4), [12, 0.3, -0.45], [9, 0, 0.4]],
          {},
          (m) => (m.scores[0] ?? 0) >= 4 && mine(m),
        ),
        lesson(
          topic,
          "Gana quien llega a 61. Tienes 52: mete la 9 y se acabó.",
          [white, easy(9), [12, 0.3, -0.45], [15, 0, 0.4]],
          { scores: [52, 40] },
          won,
        ),
      ];
    case "cutthroat":
      return [
        lesson(
          topic,
          "Son tres jugadores. Tus bolas van de la 1 a la 5 y no quieres que caigan. Mete las de los otros dos: empieza por la 7.",
          [white, easy(7), [2, 0, 0.4], [3, 0.5, -0.2], [12, 0.3, -0.45]],
          { scores: [2, 1, 1] },
          (m) => m.scores[1] === 0 && m.turn === 1 && !m.respot.length,
        ),
        lesson(
          topic,
          "Quien se queda sin bolas deja de tirar. Gana el último con bolas en la mesa: mete la 12 y solo quedarás tú.",
          [white, easy(12), [2, 0, 0.4], [3, 0.5, -0.2]],
          { scores: [2, 0, 1] },
          won,
        ),
      ];
    case "snooker": {
      const from: Spot = [0, -0.6, -0.4],
        near = (id: number): Spot => [id, 1.3, 0.62];
      return [
        lesson(
          topic,
          "Se alternan roja y color. Primero una roja, que vale 1 punto. Métela.",
          [from, near(1), [2, 0.9, -0.3], [21, 1.46, 0], [19, 0, 0]],
          { stage: "reds" },
          (m) => m.stage === "colour" && mine(m),
        ),
        lesson(
          topic,
          "Después de una roja toca un color, el que quieras: amarilla 2, verde 3, marrón 4, azul 5, rosa 6 y negra 7. Mete la negra. Mientras queden rojas, los colores vuelven a la mesa.",
          [from, near(21), [2, 0.9, -0.3], [19, 0, 0]],
          { stage: "colour", scores: [1, 0], run: 1 },
          (m) => (m.scores[0] ?? 0) >= 8,
        ),
        lesson(
          topic,
          "Sin rojas, los colores caen por orden de valor. Si tocas antes otra bola, el rival gana puntos. Mete la amarilla.",
          [from, near(16), [19, 0, 0.3], [21, 1.46, 0]],
          { stage: "clear", scores: [30, 20] },
          (m) => (m.scores[0] ?? 0) === 32,
        ),
      ];
    }
    case "powers":
      return [
        lesson(
          topic,
          "Cualquier bola vale, en cualquier tronera. Mete una con un tiro normal y ganas un poder.",
          [white, easy(3), [5, -0.2, 0.4], [11, 0.3, -0.35]],
          {},
          (m) => !!m.power,
        ),
        lesson(
          topic,
          "Tienes el tigre. Correrá por la línea de tu taco y volverá al chocar con la banda. Llévate al menos tres bolas: cada una vale 1 punto y a 100 se gana.",
          [
            [0, -0.8, 0],
            [1, -0.1, 0.03],
            [2, 0.1, -0.05],
            [3, 0.3, 0.05],
            [4, 0.5, -0.02],
            [5, 0.7, 0.04],
            [6, 0.2, 0.3],
          ],
          { power: "tiger" },
          (m) => m.run >= 3,
        ),
      ];
    case "carom":
      return [
        lesson(
          topic,
          "No hay troneras. Tu blanca tiene que tocar las otras dos bolas en el mismo tiro: eso es una carambola y vuelves a tirar.",
          [
            [0, -0.6, 0],
            [1, 0.1, 0.05],
            [2, 0.24, -0.075],
          ],
          {},
          (m) => m.scores[0] === 1,
        ),
        lesson(
          topic,
          "Gana quien llega a 15. Llevas 14: haz una más.",
          [
            [0, -0.6, 0.3],
            [1, 0.2, 0.2],
            [2, 0.34, 0.06],
          ],
          { scores: [14, 11] },
          won,
        ),
      ];
  }
}
export const topics: readonly { id: Topic; name: string; about: string }[] = [
  { id: "lag", name: "¿Quién saca?", about: "El tiro a banda de los torneos" },
  ...(Object.keys(modes) as Mode[]).map((id) => ({
    id,
    name: modes[id].name,
    about: modes[id].goal,
  })),
];
