import { type Emote, emotes } from "@rps/protocol";
import { fist, type Grasp, loose, middle, pinch, pinched } from "./hand.js";
import type { Point } from "./sculpt.js";

// Jokes between shots. They only move the drawn figure: neither the shot nor
// the player's position knows about them.
export const gestures: Record<
  Emote,
  // `noise` is when it sounds, in seconds from the start.
  { label: string; icon: string; seconds: number; noise?: number }
> = {
  dance: { label: "Gangnam Style", icon: "🕺", seconds: 7.3 },
  finger: { label: "Dedo de en medio", icon: "🖕", seconds: 2.8 },
  trousers: { label: "Pantalones abajo", icon: "🩳", seconds: 5 },
  chalk: { label: "Tiza al taco", icon: "🧊", seconds: 3.4 },
  fart: { label: "Tirarse un pedo", icon: "💨", seconds: 4.2, noise: 0.95 },
  poke: { label: "Toque con el taco", icon: "🤺", seconds: 0.85 },
  ouch: { label: "Pelotazo", icon: "💥", seconds: 2.9 },
};
// Those of the list. The others are not chosen.
export const jokes = emotes.filter(
  (name) => name !== "ouch" && name !== "poke",
);
export { emotes, type Emote };

// Every point is [ahead, towards the front hand, up], in metres.
export interface Act {
  pelvis: Point;
  // Lean of the trunk ahead and towards the front hand.
  tilt: readonly [number, number];
  // Extra displacement of the ankle of the front side and of the other one.
  feet: readonly [Point, Point];
  // Seen from the ground under the figure.
  front?: Reach & { grasp: Grasp };
  // The back hand never leaves the cue.
  stick?: { hand: Point; axis: Point; from: number };
  nod: number;
  // How far down the trousers are.
  drop: number;
  chalk: boolean;
  // Age of the cloud behind the figure, in seconds.
  gas?: number;
}
interface Reach {
  at: Point;
  // Where the fingers and the little finger point.
  fingers: Point;
  little: Point;
}
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
// Raises from a to b and falls from c to d.
const during = (t: number, a: number, b: number, c: number, d: number) =>
  smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const beat = 60 / 132;
// Which foot leaves the floor on every beat of the gallop.
const steps = [0, 1, 0, 0, 1, 0, 1, 1];
const still: readonly [Point, Point] = [
  [0, 0, 0],
  [0, 0, 0],
];

function dance(t: number): Act {
  const n = Math.floor(t / beat),
    phase = t / beat - n,
    hop = Math.sin(Math.PI * phase),
    lifted = steps[n % 8] ?? 0;
  const foot = (side: number): Point => [
    side === lifted ? 0.1 * hop : 0,
    0.07 * (side ? -1 : 1),
    side === lifted ? 0.17 * hop : 0,
  ];
  // The lasso takes the second half of every sixteen beats.
  const cycle = (t / beat) % 16;
  const lasso =
    smooth((cycle - 7.6) / 0.8) * (1 - smooth((cycle - 15.4) / 0.6));
  const turn = (t / beat) * Math.PI * 2,
    bounce = 0.035 * hop;
  const mix = (a: number, b: number) => a + (b - a) * lasso;
  return {
    pelvis: [-0.02, (lifted ? 0.03 : -0.03) * hop, -0.095 + bounce],
    tilt: [0.1 - 0.05 * hop, (lifted ? 0.07 : -0.07) * hop],
    feet: [foot(0), foot(1)],
    front: {
      at: [
        mix(0.34, 0.13 + 0.13 * Math.cos(turn)),
        mix(-0.07, 0.27 + 0.13 * Math.sin(turn)),
        mix(1.13 + 2 * bounce, 1.68 + bounce),
      ],
      fingers: [mix(0.8, 0.15), mix(-0.6, 0), mix(0, 1)],
      little: [mix(0.5, -1), mix(0.8, 0.2), 0],
      grasp: fist,
    },
    stick: {
      hand: [0.36, -0.02, 1.05 + 2 * bounce],
      axis: [0.42, -0.5, 1],
      from: 0.78,
    },
    nod: 0.1 + 0.12 * hop,
    drop: 0,
    chalk: false,
  };
}
function finger(t: number): Act {
  const shove = 0.035 * Math.max(0, Math.sin((t - 0.5) * 9)) ** 2;
  return {
    pelvis: [0, -0.02, 0],
    tilt: [-0.05, -0.05],
    feet: still,
    front: {
      at: [0.36 + shove, 0.12, 1.36 + shove],
      fingers: [0.06, 0.02, 1],
      little: [0, -1, 0],
      grasp: middle,
    },
    nod: -0.12,
    drop: 0,
    chalk: false,
  };
}
function trousers(t: number): Act {
  const drop = during(t, 0.55, 1.15, 3.9, 4.5);
  const bend = Math.max(
    during(t, 0.4, 1, 1.15, 1.7),
    during(t, 3.3, 3.85, 4, 4.6),
  );
  const show = during(t, 1.5, 1.8, 3.2, 3.5),
    wave = Math.sin((t - 1.5) * 9.5) * show;
  const hold = Math.max(
    during(t, 0, 0.35, 1.2, 1.5),
    during(t, 3.2, 3.6, 4.6, 5),
  );
  return {
    pelvis: [-0.1 * bend, 0.055 * wave, -0.24 * bend - 0.015 * Math.abs(wave)],
    tilt: [1.1 * bend, -0.12 * wave],
    feet: [
      [0, 0.02, 0],
      [0, -0.02, 0],
    ],
    front: {
      // On the waistband, or resting on the hip meanwhile.
      at: [
        0.06 * hold + 0.02 + 0.12 * bend,
        0.2 + 0.03 * show + 0.055 * wave,
        1.06 - 0.6 * bend,
      ],
      fingers: [0.5, -0.45, -0.75],
      little: [-0.85, 0, -0.5],
      grasp: fist,
    },
    nod: 0.25 * bend - 0.1 * show,
    drop,
    chalk: false,
  };
}
function chalk(t: number): Act {
  const working = during(t, 0.35, 0.6, 2.8, 3.1),
    turn = t * 13;
  const tip: Point = [0.36, 0.02, 1.34];
  const axis: Point = [0.02, 0.62, 1.33];
  const l = Math.hypot(...axis),
    from = 0.42;
  // The cube twists over the tip.
  const wobble = 0.5 * Math.sin(turn) * working;
  const above = 0.012 + 0.05 * (1 - working);
  const fingers: Point = [0.25 + wobble * 0.5, -0.9, -0.3],
    little: Point = [0.9, 0.25 + wobble * 0.5, 0];
  return {
    pelvis: [0, 0, 0],
    tilt: [0.06, 0.02],
    feet: still,
    front: {
      at: pinched(
        [
          tip[0] + 0.004 * Math.cos(turn),
          tip[1] + 0.004 * Math.sin(turn),
          tip[2] + above,
        ],
        fingers,
        little,
      ),
      fingers,
      little,
      grasp: pinch,
    },
    stick: {
      hand: [
        tip[0] - (axis[0] * from) / l,
        tip[1] - (axis[1] * from) / l,
        tip[2] - (axis[2] * from) / l,
      ],
      axis,
      from,
    },
    nod: 0.3,
    drop: 0,
    chalk: true,
  };
}
// Leans, lifts a leg, lets go and fans the air with a clear conscience.
function fart(t: number): Act {
  const lean = during(t, 0.15, 0.7, 1.95, 2.4),
    push = during(t, 0.8, 0.95, 1.7, 1.95),
    shake = push * Math.sin(t * 58) * 0.012,
    fan = during(t, 2.2, 2.6, 3.6, 4.1),
    wave = Math.sin(t * 17) * fan;
  return {
    pelvis: [-0.05 * lean, -0.06 * lean + shake, -0.03 * lean],
    tilt: [0.42 * lean - 0.08 * fan, -0.3 * lean],
    feet: [
      [0.02 * lean, 0.13 * lean, 0.2 * lean + shake],
      [0, -0.02 * lean, 0],
    ],
    front: {
      // On the knee that goes up, then in front of the nose.
      at: [
        0.2 + 0.08 * fan,
        0.24 - 0.16 * fan + 0.1 * wave,
        0.86 + 0.66 * fan + 0.03 * lean,
      ],
      fingers: [0.35 - 0.3 * fan, 0.45 * wave, -0.8 + 1.75 * fan],
      little: [-0.4 * (1 - fan), -1, 0],
      grasp: loose,
    },
    nod: 0.12 * lean - 0.2 * push + 0.1 * fan,
    drop: 0,
    chalk: false,
    gas: t - 0.95,
  };
}
// Folds over the blow and hops until it stops hurting.
function ouch(t: number): Act {
  const fold = during(t, 0, 0.12, 2, 2.7),
    hop = Math.abs(Math.sin(t * 8.5)) * during(t, 0.35, 0.5, 1.7, 2);
  return {
    pelvis: [
      -0.17 * fold,
      0.03 * Math.sin(t * 8.5) * fold,
      -0.13 * fold + 0.07 * hop,
    ],
    tilt: [0.75 * fold, 0.06 * Math.sin(t * 8.5) * fold],
    feet: [
      [0.03 * fold, -0.05 * fold, 0.09 * hop],
      [0.03 * fold, 0.05 * fold, 0.09 * hop],
    ],
    front: {
      at: [0.06, 0.03, 0.88 - 0.1 * fold + 0.07 * hop],
      fingers: [0.1, -0.55, -0.85],
      little: [0.2, -0.85, 0.5],
      grasp: loose,
    },
    nod: 0.35 * fold - 0.5 * during(t, 0.5, 0.8, 1.2, 1.6),
    drop: 0,
    chalk: false,
  };
}
// A thrust of the cue at whoever is in front.
function poke(t: number): Act {
  const back = during(t, 0, 0.14, 0.15, 0.24),
    out = during(t, 0.16, 0.28, 0.36, 0.75);
  return {
    pelvis: [0.12 * out - 0.05 * back, 0, -0.06 * out],
    tilt: [0.3 * out - 0.08 * back, 0],
    feet: [
      [0.24 * out, 0, 0],
      [-0.05 * out, 0, 0],
    ],
    front: {
      at: [0.46 + 0.1 * out, 0.02, 1.12],
      fingers: [0.6, -0.7, 0.1],
      little: [-0.5, -0.4, -0.75],
      grasp: fist,
    },
    stick: {
      hand: [-0.12 - 0.12 * back + 0.42 * out, -0.1, 1.06],
      axis: [1, 0.14, 0.08],
      from: 1.12,
    },
    nod: 0.05,
    drop: 0,
    chalk: false,
  };
}
const play = { poke, dance, finger, trousers, chalk, fart, ouch };
export const act = (name: Emote, seconds: number) => play[name](seconds);
