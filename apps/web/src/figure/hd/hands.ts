// Finer hands on the same joints as the simple ones, so every grip fits.
import { bones, digits, roots, wrist } from "../hand-model.js";
import { attach, ball, cone, type Point } from "../sculpt.js";
import { build, type FineMesh, grain, linear, mix, scale } from "./build.js";
import {
  add,
  bell,
  Clay,
  cut,
  mesh,
  noise,
  type Stroke,
  smooth,
} from "./clay.js";
import type { Person } from "./people.js";
import type { Weigh } from "./skeleton.js";

const at = (a: Point, b: Point, t: number, z = 0): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t + z,
];
export function handMesh(p: Person, cell: number, mirrored: boolean): FineMesh {
  const k = 1 - 0.1 * p.soft;
  const strokes: Stroke[] = [
    add(
      cone(
        [-0.06, 0, 0],
        [0.006, 0, 0],
        0.0225 * k,
        0.0225 * k,
        [1, 1.18, 0.8],
      ),
    ),
  ];
  // Back of the hand with its tendons.
  for (const [i, root] of roots.slice(1).entries()) {
    const from: Point = [0.01, (i - 1.5) * 0.0125, -0.001];
    strokes.push(
      add(cone(from, root, 0.0142 * k, 0.0106 * k, [1, 1.05, 0.95]), 0.008),
      add(
        cone(
          at(from, root, 0.35, 0.0118),
          at(root, root, 0, 0.0086),
          0.0011,
          0.0021,
        ),
        0.007,
      ),
      // Knuckle.
      add(
        ball(at(root, root, 0, 0.003), 0.0092 * k, [1.05, 0.95, 0.95]),
        0.005,
      ),
      // Hollow between two knuckles.
    );
  }
  // Heel of the palm, on both sides.
  strokes.push(
    add(
      cone(
        [0.018, -0.0155, -0.009],
        [0.045, -0.0265, -0.009],
        0.0165 * k,
        0.0125 * k,
      ),
      0.009,
    ),
    add(
      cone(
        [0.018, 0.0195, -0.008],
        [0.06, 0.0285, -0.0075],
        0.0135 * k,
        0.011 * k,
      ),
      0.009,
    ),
    add(
      cone([0.02, -0.014, -0.006], roots[0] ?? wrist, 0.0155 * k, 0.0142 * k),
      0.007,
    ),
  );
  const nails: { at: Point; along: Point; r: number }[] = [];
  for (const [i, points] of digits.entries()) {
    let from = roots[i] ?? wrist;
    const thin = (i === 4 ? 0.87 : 1) * k;
    const r = i
      ? [0.0099, 0.0086, 0.0079, 0.0062]
      : [0.0136, 0.0112, 0.0102, 0.0074];
    for (const [j, to] of points.entries()) {
      const a = (r[j] ?? 0.008) * thin,
        b = (r[j + 1] ?? 0.007) * thin;
      strokes.push(add(cone(from, to, a, b), j ? 0.0022 : 0.005));
      // Pad under each bone and a slightly wider joint.
      strokes.push(
        add(
          ball(at(from, to, 0.5, -0.0022), a * 0.94, [1.35, 0.95, 0.85]),
          0.004,
        ),
      );
      if (j) {
        strokes.push(
          add(
            ball(at(from, from, 0, 0.0006), a * 1.05, [0.85, 1.02, 1]),
            0.003,
          ),
        );
        // Wrinkles over the joint.
        for (const d of [-0.0026, 0, 0.0026])
          strokes.push(
            cut(
              cone(
                [from[0] + d, from[1] - 0.005, from[2] + a + 0.0008],
                [from[0] + d, from[1] + 0.005, from[2] + a + 0.0008],
                0.00045,
              ),
              0.0016,
            ),
          );
      }
      if (j === 2) {
        const tip = at(from, to, 0.8);
        nails.push({
          at: tip,
          along: [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
          r: b * 1.12,
        });
        strokes.push(
          add(
            ball(at(from, to, 0.86, -0.0008), b * 1.12, [1.2, 1, 0.92]),
            0.003,
          ),
          // Bed of the nail.
          cut(
            ball(
              [tip[0] + 0.001, tip[1], tip[2] + b * 1.95],
              b * 1.16,
              [1.12, 0.86, 1],
            ),
            0.0008,
          ),
        );
      }
      from = to;
    }
  }
  const clay = new Clay(
    strokes,
    0.008,
    (x, y, z) => {
      const palm = z < -0.004 && x > 0.01 && x < 0.085;
      return (
        0.00022 * noise(x * 210, y * 210, z * 210) +
        // Veins on the back.
        (z > 0.004 && x < 0.08
          ? 0.0006 * bell((y - 0.008 - 0.006 * Math.sin(x * 90)) / 0.0016) +
            0.0005 * bell((y + 0.01 - 0.2 * x) / 0.0015)
          : 0) -
        (palm
          ? 0.0008 *
              bell((y + 0.022 - 9 * (x - 0.03) ** 2 - 0.2 * x) / 0.0011) +
            0.0007 * bell((x - 0.066 - 0.25 * y) / 0.0011)
          : 0)
      );
    },
    0.001,
  );
  const skin = mix(scale(linear(p.skin), 0.86), linear(p.flush), 0.07),
    flush = linear(p.flush),
    pale = mix(skin, [0.8, 0.62, 0.55], 0.45);
  const weights = (soft: number): Weigh => {
    const all = bones.map((_, i) => i);
    return (x, y, z) => {
      const { skinIndex, skinWeight } = attach([x, y, z], bones, all, soft);
      return skinIndex.map(
        (id, i) => [id, skinWeight[i] ?? 0] as [number, number],
      );
    };
  };
  const figure = build([
    {
      shell: mesh(clay, cell, { lo: [-0.052, -1, -1], hi: [1, 1, 1] }),
      weigh: weights(0.0085),
      look: (x, y, z, _nx, _ny, nz) => {
        let color = scale(skin, 1 + 0.05 * noise(x * 120, y * 120, z * 120));
        // Redder knuckles and tips, paler palm.
        let red = 0;
        for (const [i, points] of digits.entries()) {
          const near = (q: Point, r: number) =>
            bell(Math.hypot(x - q[0], y - q[1], (z - q[2]) * 0.8) / r);
          red = Math.max(
            red,
            i
              ? 0.55 * near(roots[i] ?? wrist, 0.012) * smooth(-0.2, 0.5, nz)
              : 0,
            0.45 * near(points[0] ?? wrist, 0.009),
            0.7 * near(points[2] ?? wrist, 0.011),
          );
        }
        color = mix(color, flush, 0.34 * red);
        color = mix(color, pale, 0.42 * smooth(0.1, -0.7, nz));
        return { color, rough: 0.58, grain: grain.skin };
      },
      shade: [clay],
      spread: 0.5,
    },
    ...nails.map(({ at: q, along, r }) => {
      const l = Math.hypot(...along) || 1,
        u = [along[0] / l, along[1] / l] as const;
      const nail = new Clay(
        [
          add(
            ball(
              [q[0] + 0.0008, q[1], q[2] + r * 0.12],
              r * 1.0,
              [1.18, 0.88, 0.86],
            ),
          ),
          cut(
            ball(
              [
                q[0] + 0.0008 - u[0] * r * 2.1,
                q[1] - u[1] * r * 2.1,
                q[2] + r * 0.6,
              ],
              r * 1.3,
            ),
            0.0006,
          ),
          cut(
            ball([q[0], q[1], q[2] - r * 0.95], r * 1.35, [1.6, 1.2, 1]),
            0.0004,
          ),
        ],
        0.006,
      );
      return {
        shell: mesh(nail, Math.max(0.0011, cell * 0.55)),
        weigh: weights(0.004),
        look: (x: number, y: number) => {
          const t = ((x - q[0]) * u[0] + (y - q[1]) * u[1]) / r;
          return {
            color: mix(
              mix(skin, [0.78, 0.5, 0.44], 0.45),
              [0.82, 0.76, 0.68],
              smooth(0.82, 0.98, t),
            ),
            rough: 0.28,
            grain: grain.plain,
          };
        },
        shade: [clay],
        spread: 0.3,
      };
    }),
  ]);
  if (mirrored) {
    for (let i = 1; i < figure.position.length; i += 3) {
      figure.position[i] = -(figure.position[i] ?? 0);
      figure.normal[i] = -(figure.normal[i] ?? 0);
    }
    figure.index.reverse();
  }
  return figure;
}
