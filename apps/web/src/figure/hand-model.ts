import type { Part } from "./model.js";
import { type Bone, ball, cone, type Point } from "./sculpt.js";

// A left hand, palm down. X points to the fingers and Y to the little finger.
// The right hand is its mirror image.
export const wrist: Point = [0, 0, 0];
export const roots: Point[] = [
  [0.024, -0.02, -0.004],
  [0.088, -0.026, 0.001],
  [0.092, -0.004, 0.003],
  [0.087, 0.017, 0.001],
  [0.077, 0.036, -0.003],
];
const chain = (from: Point, angle: number, lengths: number[]): Point[] => {
  let [x, y, z] = from;
  return lengths.map((l) => {
    x += l * Math.cos(angle);
    y += l * Math.sin(angle);
    z -= 0.001;
    return [x, y, z];
  });
};
export const digits: Point[][] = [
  chain(roots[0] ?? wrist, -0.72, [0.043, 0.032, 0.026]),
  chain(roots[1] ?? wrist, -0.16, [0.042, 0.025, 0.02]),
  chain(roots[2] ?? wrist, -0.01, [0.046, 0.028, 0.021]),
  chain(roots[3] ?? wrist, 0.14, [0.042, 0.026, 0.02]),
  chain(roots[4] ?? wrist, 0.34, [0.033, 0.02, 0.018]),
];
export const bones: Bone[] = [
  { a: [-0.06, 0, 0], b: wrist },
  { a: wrist, b: roots[2] ?? wrist },
];
const thickness = digits.map((points, i) => {
  let from = roots[i] ?? wrist;
  const r = i ? [0.0098, 0.0088, 0.0079, 0.0066] : [0.014, 0.0115, 0.01, 0.008];
  if (i === 4) for (let j = 0; j < 4; j++) r[j] = (r[j] ?? 0) * 0.88;
  return points.map((to, j) => {
    bones.push({ a: from, b: to });
    const part = cone(from, to, r[j] ?? 0.008, r[j + 1] ?? 0.007);
    from = to;
    return part;
  });
});
const palm = roots
  .slice(1)
  .map((root, i) =>
    cone(
      [0.012, (i - 1.5) * 0.013, -0.001],
      root,
      0.0145,
      0.0112,
      [1, 1, 0.95],
    ),
  );
const pale = (skin: number) =>
  [16, 8, 0].reduce((sum, shift) => {
    const c = (skin >> shift) & 255,
      light = (0xffe3da >> shift) & 255;
    return sum | (((c + light) >> 1) << shift);
  }, 0);
// The own hand fills the screen. Across the table a coarser one looks the same.
export function handParts(skin: number, coarse = 1): Part[] {
  const nail = pale(skin);
  return [
    {
      mold: {
        cones: [
          cone([-0.05, 0, 0], [0.012, 0, 0], 0.0215, 0.024, [1, 1.12, 0.78]),
          ...palm,
          cone([0.02, -0.014, -0.006], roots[0] ?? wrist, 0.016, 0.0145),
          ...thickness.flat(),
        ],
        blend: 0.0055,
        cell: 0.0031 * coarse,
      },
      color: skin,
      bones: bones.map((_, i) => i),
      soft: 0.007,
    },
    {
      mold: {
        cones: digits.map(([, a = wrist, b = wrist]) =>
          ball(
            [
              a[0] + (b[0] - a[0]) * 0.9,
              a[1] + (b[1] - a[1]) * 0.9,
              b[2] + 0.0052,
            ],
            0.0048,
            [1.15, 0.95, 0.5],
          ),
        ),
        blend: 1e-5,
        cell: 0.0021 * Math.min(1.3, coarse),
      },
      color: nail,
      bones: [4, 7, 10, 13, 16],
      soft: 0.001,
    },
  ];
}
