// Joints of the high resolution figures. The first ones follow the same places
// as the simple figures, so both stand, walk and strike in the same way. The
// others only soften the joints, move the face or carry what hangs loose.
import { size } from "../body.js";
import type { Point } from "../sculpt.js";

export const sides = [1, -1] as const;
const diagonal = Math.SQRT1_2;
// A point of the arm in its rest position, at 45 degrees from the body.
export const arm = (s: number, l: number): Point => [
  0,
  s * (size.shoulder + l * diagonal),
  size.shoulderHeight - l * diagonal,
];
export const kneeHeight = size.pelvis - size.thigh;
export const eye = { x: 0.0775, y: 0.0318, z: 1.6405, r: 0.0121 };
export const skull: Point = [-0.006, 0, 1.578];

const names = [
  "pelvis",
  "belly",
  "chest",
  "neck",
  "head",
  "jaw",
  "lipUp",
  "lipDown",
  "hair",
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  ...["L", "R"].flatMap((s) =>
    [
      "collar",
      "shoulder",
      "upper",
      "elbow",
      "fore",
      "twist",
      "groin",
      "thigh",
      "knee",
      "shin",
      "foot",
      "toes",
      "lidUp",
      "lidDown",
      "eye",
      "browIn",
      "browOut",
      "corner",
      "cheek",
    ].map((n) => n + s),
  ),
];
export const joints: Readonly<Record<string, number>> = Object.fromEntries(
  names.map((name, i) => [name, i]),
);
export const count = names.length;
export const joint = (name: string) => joints[name] ?? 0;
export const sided = (name: string, s: number) =>
  joint(name + (s > 0 ? "L" : "R"));
// Where each tuft of the ponytail starts, and where the last one ends.
export const tail: Point[] = [
  [-0.108, 0, 1.688],
  [-0.142, 0, 1.655],
  [-0.15, 0, 1.6],
  [-0.147, 0, 1.545],
  [-0.142, 0, 1.488],
];
// Weights of one vertex by joint. They need not add up to one.
export type Weigh = (
  x: number,
  y: number,
  z: number,
) => readonly (readonly [number, number])[];
export function pack(weigh: Weigh, position: readonly number[]) {
  const n = position.length / 3;
  const skinIndex = new Uint16Array(n * 4),
    skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const near = weigh(
      position[i * 3] as number,
      position[i * 3 + 1] as number,
      position[i * 3 + 2] as number,
    )
      .filter(([, w]) => w > 0.002)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const total = near.reduce((sum, [, w]) => sum + w, 0) || 1;
    for (const [j, [id, w]] of near.entries()) {
      skinIndex[i * 4 + j] = id;
      skinWeight[i * 4 + j] = w / total;
    }
  }
  return { skinIndex, skinWeight };
}
