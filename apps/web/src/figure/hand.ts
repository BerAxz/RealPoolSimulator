import * as T from "three";
import { bones, roots, wrist } from "./hand-model.js";
import type { FineMesh } from "./hd/build.js";
import type { Mesh } from "./model.js";
import { frame, type Rig, rig, vector } from "./rig.js";
import type { Point } from "./sculpt.js";

export type Hand = Rig;
export const hand = (data: Mesh | FineMesh, mirrored: boolean) =>
  rig(
    data,
    bones,
    bones.map(() => [0, 1, 0]),
    mirrored,
  );

// Joints around the shaft. The cue runs along X through the origin and Z is
// up. `drop` is the height of the cue above whatever supports the hand.
export interface Grasp {
  wrist: Point;
  palm: Point;
  side: Point;
  digits: Point[];
}
export type Grip = "open" | "closed";
export const usual = 0.05;
const planted: Point[] = [
  [0.034, 0.041, -0.013],
  [0.06, 0.046, -0.029],
  [0.075, 0.048, -0.0435],
  [0.024, 0.067, -0.017],
  [0.048, 0.075, -0.032],
  [0.062, 0.079, -0.0435],
  [0.001, 0.088, -0.023],
  [0.019, 0.098, -0.034],
  [0.033, 0.104, -0.0437],
];
const base = {
  wrist: [-0.103, 0.047, -0.021],
  palm: [0.089, -0.012, 0.012],
  side: [0.1, 1, -0.2],
} satisfies Partial<Grasp>;
const grasps: Record<Grip, Grasp> = {
  // The cue slides in the V between the raised thumb and the knuckle.
  open: {
    ...base,
    digits: [
      [-0.045, -0.004, -0.0165],
      [-0.016, -0.0155, -0.006],
      [0.009, -0.0165, 0.007],
      [0.032, 0.0165, -0.0135],
      [0.056, 0.017, -0.029],
      [0.071, 0.017, -0.0435],
      ...planted,
    ],
  },
  // The index finger loops over the cue and closes on the thumb.
  closed: {
    ...base,
    digits: [
      [-0.044, -0.006, -0.019],
      [-0.016, -0.016, -0.0165],
      [0.008, -0.0135, -0.0155],
      [0.021, 0.0165, 0.012],
      [0.022, -0.0055, 0.0185],
      [0.013, -0.0175, 0.0015],
      ...planted,
    ],
  },
};
// The back hand hangs from the forearm and wraps the butt.
const wrap: Grasp = {
  wrist: [-0.004, 0.017, 0.091],
  palm: [0.004, 0.012, -0.091],
  side: [-1, 0, 0],
  digits: [
    [0.031, 0.0, 0.034],
    [0.036, -0.0175, 0.013],
    [0.034, -0.021, -0.01],
    ...[0.03, 0.0095, -0.011, -0.03].flatMap((x): Point[] => [
      [x, 0.0195, -0.017],
      [x, -0.003, -0.0255],
      [x, -0.0215, -0.0105],
    ]),
  ],
};
// Relaxed hand at the side of the body, pointing along X.
const loose: Grasp = {
  wrist: [0, 0, 0],
  palm: [1, 0, 0],
  side: [0, 1, 0],
  digits: [
    [0.052, -0.041, -0.012],
    [0.078, -0.052, -0.022],
    [0.1, -0.055, -0.032],
    ...[-0.028, -0.004, 0.018, 0.038].flatMap((y, i): Point[] => {
      const x = [0.088, 0.092, 0.087, 0.077][i] ?? 0.08;
      return [
        [x + 0.038, y, -0.012],
        [x + 0.055, y, -0.03],
        [x + 0.062, y, -0.048],
      ];
    }),
  ],
};
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export function blend(a: Grasp, b: Grasp, t: number): Grasp {
  return {
    wrist: mix(a.wrist, b.wrist, t),
    palm: mix(a.palm, b.palm, t),
    side: mix(a.side, b.side, t),
    digits: a.digits.map((p, i) => mix(p, b.digits[i] ?? p, t)),
  };
}
// The fingertips stay on the support while the knuckles rise with the cue.
export function support(closed: number, drop: number): Grasp {
  const g = blend(grasps.open, grasps.closed, closed),
    // Fingers reach so high. Above that the whole hand rises with the cue.
    h = Math.min(0.105, Math.max(0.036, drop)),
    extra = usual - h;
  const adapt = ([x, y, z]: Point): Point => {
    const low = Math.min(1, Math.max(0, -z / 0.0435));
    return [x * (1 + extra * 2 * low), y, z + extra * low];
  };
  return {
    ...g,
    wrist: [
      g.wrist[0] - extra * 0.25,
      g.wrist[1],
      g.wrist[2] + extra * (extra < 0 ? 0.25 : 0.5),
    ],
    palm: [g.palm[0], g.palm[1], g.palm[2] + extra * (extra < 0 ? -0.1 : -0.4)],
    digits: g.digits.map(adapt),
  };
}
// Closed hand, pointing along X with the palm towards -Z.
const curled = (y: number, x: number): Point[] => [
  [x + 0.012, y, -0.034],
  [x - 0.016, y * 0.95, -0.049],
  [x - 0.03, y * 0.95, -0.03],
];
const knuckles = [
  [-0.028, 0.088],
  [-0.004, 0.092],
  [0.018, 0.087],
  [0.038, 0.077],
] as const;
const thumb: Point[] = [
  [0.046, -0.038, -0.03],
  [0.072, -0.03, -0.052],
  [0.085, -0.006, -0.062],
];
export const fist: Grasp = {
  ...loose,
  digits: [...thumb, ...knuckles.flatMap(([y, x]) => curled(y, x))],
};
export const middle: Grasp = {
  ...loose,
  digits: [
    ...thumb,
    ...knuckles.flatMap(([y, x], i): Point[] =>
      i === 1
        ? [
            [x + 0.046, y, 0],
            [x + 0.075, y, 0.001],
            [x + 0.096, y, 0.001],
          ]
        : curled(y, x),
    ),
  ],
};
// Thumb and index hold the chalk between their tips.
const held: Point = [0.128, -0.026, -0.04];
export const pinch: Grasp = {
  ...loose,
  digits: [
    [0.054, -0.044, -0.026],
    [0.088, -0.045, -0.043],
    [0.114, -0.034, -0.05],
    [0.124, -0.028, -0.004],
    [0.139, -0.027, -0.018],
    [0.137, -0.018, -0.036],
    [0.128, -0.002, -0.012],
    [0.142, -0.004, -0.032],
    [0.138, -0.006, -0.046],
    ...curled(0.018, 0.087),
    ...curled(0.038, 0.077),
  ],
};
// Where the wrist goes for the chalk to be at a point.
export function pinched(at: Point, fingers: Point, little: Point): Point {
  const x = vector(fingers).normalize(),
    y = vector(little);
  y.addScaledVector(x, -y.dot(x)).normalize();
  const z = x.clone().cross(y);
  return vector(at)
    .addScaledVector(x, -held[0])
    .addScaledVector(y, -held[1])
    .addScaledVector(z, -held[2])
    .toArray();
}
export const chalkAt = ({ origin, axes, sign }: Placement) =>
  vector([held[0], held[1] * sign, held[2]])
    .applyMatrix4(axes)
    .add(origin);
export { loose, wrap };

const knuckle = roots[2] ?? wrist;
const flat = frame(vector(knuckle), new T.Vector3(0, 1, 0)).invert();

export interface Placement {
  origin: T.Vector3;
  // Orientation of the grasp in table space.
  axes: T.Matrix4;
  // 1 for a left hand and -1 for a right hand.
  sign: number;
}
export const wristOf = (g: Grasp, { origin, axes, sign }: Placement) =>
  vector([g.wrist[0], g.wrist[1] * sign, g.wrist[2]])
    .applyMatrix4(axes)
    .add(origin);
export function pose(
  target: Hand,
  g: Grasp,
  place: Placement,
  elbow: T.Vector3,
) {
  const { origin, axes, sign } = place;
  const turn = ([x, y, z]: Point) =>
    new T.Vector3(x, y * sign, z).applyMatrix4(axes);
  const start = wristOf(g, place),
    forward = turn(g.palm).normalize(),
    side = turn(g.side);
  side.addScaledVector(forward, -side.dot(forward)).normalize();
  const back = forward.clone().cross(side).multiplyScalar(sign);
  const local = new T.Vector3();
  const root = (p: Point) =>
    local
      .set(...p)
      .applyMatrix4(flat)
      .toArray()
      .reduce(
        (sum, n, i) => sum.addScaledVector([forward, side, back][i] ?? side, n),
        start.clone(),
      );
  target.set(
    0,
    start.clone().add(elbow.clone().sub(start).setLength(0.06)),
    start,
    side,
  );
  target.set(
    1,
    start,
    start.clone().addScaledVector(forward, vector(knuckle).length()),
    side,
  );
  for (let i = 0; i < 5; i++) {
    let from = root(roots[i] ?? wrist);
    for (let j = 0; j < 3; j++) {
      const to = turn(g.digits[i * 3 + j] ?? wrist).add(origin);
      target.set(2 + i * 3 + j, from, to, side);
      from = to;
    }
  }
}
