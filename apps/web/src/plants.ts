import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random } from "./materials.js";

// Plants made leaf by leaf, with Z up and the origin at the soil. Every leaf
// is a strip folded along its nerve, with its own colour in the vertices.
type V = [number, number, number];
type Leaf = {
  // Its nerve from the stalk to the tip, and how wide it is on the way.
  line: (t: number) => V;
  wide: (t: number) => number;
  // Sinks its middle, or lifts it when negative.
  fold: number;
  color: (t: number, side: number) => T.Color;
  steps: number;
};
function foliage() {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    index: number[] = [];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    along = new T.Vector3(),
    across = new T.Vector3(),
    up = new T.Vector3(),
    n = new T.Vector3();
  return {
    leaf({ line, wide, fold, color: paint, steps }: Leaf) {
      const first = position.length / 3;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        a.set(...line(t));
        b.set(...line(Math.min(1, t + 0.02)));
        along.copy(b).sub(a);
        if (along.lengthSq() < 1e-12)
          along.copy(a).sub(b.set(...line(t - 0.02)));
        along.normalize();
        across.set(along.y, -along.x, 0);
        if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
        across.normalize();
        up.crossVectors(across, along).normalize();
        if (up.z < 0) up.negate();
        const w = wide(t);
        for (const side of [-1, 0, 1]) {
          const drop = side ? fold * w : 0;
          position.push(
            a.x + across.x * w * side + up.x * drop,
            a.y + across.y * w * side + up.y * drop,
            a.z + across.z * w * side + up.z * drop,
          );
          n.copy(up)
            .addScaledVector(across, -side * fold * 1.2)
            .normalize();
          normal.push(n.x, n.y, n.z);
          paint(t, side).toArray(color, color.length);
        }
        if (i < steps) {
          const k = first + i * 3;
          index.push(k, k + 1, k + 4, k, k + 4, k + 3);
          index.push(k + 1, k + 2, k + 5, k + 1, k + 5, k + 4);
        }
      }
    },
    done() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
      g.setIndex(index);
      return g;
    },
  };
}
const shade = (hex: number, k: number) => new T.Color(hex).multiplyScalar(k);

// Areca palm: arched canes with leaflets on both sides.
export function palm(seed = 3, tall = 1.5, pairs = 17) {
  const rand = random(seed),
    plant = foliage();
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + 0.5 * rand(),
      high = tall * (0.62 + 0.38 * rand()),
      out = 0.16 + 0.4 * rand(),
      from: V = [0.045 * Math.cos(a), 0.045 * Math.sin(a), 0];
    const cane = (t: number): V => [
      from[0] + out * Math.cos(a) * t ** 1.9,
      from[1] + out * Math.sin(a) * t ** 1.9,
      high * (t - 0.24 * t ** 3.2),
    ];
    const tone = 0.75 + 0.5 * rand();
    plant.leaf({
      line: cane,
      wide: (t) => 0.0065 * (1 - 0.75 * t),
      fold: -0.9,
      color: (t) => shade(t < 0.4 ? 0x9a9a45 : 0x6f8a36, tone),
      steps: 9,
    });
    for (let n = 0; n < pairs; n++)
      for (const side of [-1, 1]) {
        const at = 0.34 + (0.65 * (n + 0.3 * rand())) / pairs,
          root = cane(at),
          u = n / (pairs - 1),
          long =
            0.27 * Math.sin(Math.PI * (0.2 + 0.72 * u)) * (0.9 + 0.2 * rand()),
          turn = a + side * (1.12 - 0.62 * u),
          rise = 0.42 - 0.2 * u + 0.15 * rand(),
          sag = 0.55 + 0.35 * rand(),
          k = tone * (0.75 + 0.4 * rand());
        plant.leaf({
          line: (t) => [
            root[0] + long * t * Math.cos(turn),
            root[1] + long * t * Math.sin(turn),
            root[2] + long * (rise * t - sag * t * t),
          ],
          wide: (t) =>
            0.0135 *
            (17 / pairs) ** 0.6 *
            Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t)) ** 0.7,
          fold: 0.5,
          color: (t) =>
            shade(u > 0.85 ? 0x7fa040 : 0x4c7f33, k * (0.75 + 0.5 * t)),
          steps: 3,
        });
      }
  }
  return plant.done();
}
// Bird of paradise: large blades on long stalks.
export function banana(seed = 5, tall = 1.35) {
  const rand = random(seed),
    plant = foliage();
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + 0.4 * rand(),
      high = tall * (0.4 + 0.42 * rand()),
      out = 0.08 + 0.17 * rand(),
      long = 0.42 + 0.2 * rand(),
      half = 0.075 + 0.03 * rand(),
      k = 0.7 + 0.5 * rand();
    const top: V = [out * Math.cos(a), out * Math.sin(a), high];
    plant.leaf({
      line: (t) => [
        top[0] * (0.2 + 0.8 * t * t),
        top[1] * (0.2 + 0.8 * t * t),
        high * t,
      ],
      wide: (t) => 0.009 * (1 - 0.45 * t),
      fold: -0.9,
      color: () => shade(0x5d7d38, k),
      steps: 5,
    });
    const lean = 0.35 + 0.35 * rand();
    plant.leaf({
      line: (t) => [
        top[0] + long * Math.cos(a) * (lean * t + 0.5 * t * t),
        top[1] + long * Math.sin(a) * (lean * t + 0.5 * t * t),
        high + long * (0.95 * t - 0.62 * t * t),
      ],
      wide: (t) =>
        half * Math.sin(Math.PI * Math.min(1, 0.05 + 0.95 * t)) ** 0.62,
      fold: 0.34,
      color: (t, side) =>
        shade(side ? 0x2f6b38 : 0x86a85a, k * (0.8 + 0.35 * t)),
      steps: 9,
    });
  }
  return plant.done();
}
// Ornamental grass with its plumes, along a box of that length.
export function grass(long: number, seed = 9, tall = 0.5) {
  const rand = random(seed),
    plant = foliage();
  const many = Math.round(long * 150);
  for (let i = 0; i < many; i++) {
    const x = (rand() - 0.5) * long,
      y = (rand() - 0.5) * 0.13,
      a = 2 * Math.PI * rand(),
      high = tall * (0.45 + 0.55 * rand()),
      out = high * (0.2 + 0.5 * rand()),
      k = 0.6 + 0.6 * rand();
    plant.leaf({
      line: (t) => [
        x + out * Math.cos(a) * t ** 2.1,
        y + 0.55 * out * Math.sin(a) * t ** 2.1,
        high * (t - 0.3 * t ** 3),
      ],
      wide: (t) => 0.0042 * (1 - t) ** 0.6 + 0.0004,
      fold: 0.5,
      color: (t) => shade(t > 0.7 ? 0xa39a52 : 0x5f8038, k * (0.55 + 0.6 * t)),
      steps: 4,
    });
  }
  for (let i = 0; i < long * 9; i++) {
    const x = (rand() - 0.5) * long,
      a = 2 * Math.PI * rand(),
      high = tall * (1 + 0.35 * rand()),
      out = 0.05 + 0.08 * rand(),
      k = 0.75 + 0.35 * rand();
    const stalk = (t: number): V => [
      x + out * Math.cos(a) * t * t,
      0.5 * out * Math.sin(a) * t * t,
      high * t,
    ];
    plant.leaf({
      line: stalk,
      wide: () => 0.0016,
      fold: 0,
      color: () => shade(0x8d8a4c, k),
      steps: 4,
    });
    for (let n = 0; n < 16; n++) {
      const root = stalk(0.68 + (0.32 * n) / 16),
        b = n * 2.4;
      plant.leaf({
        line: (t) => [
          root[0] + 0.022 * Math.cos(b) * t,
          root[1] + 0.022 * Math.sin(b) * t,
          root[2] + 0.055 * t - 0.012 * t * t,
        ],
        wide: (t) => 0.0045 * (1 - t) + 0.0006,
        fold: 0.4,
        color: () => shade(0xd9c3a0, k),
        steps: 1,
      });
    }
  }
  return plant.done();
}
export const leafy = () =>
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    side: T.DoubleSide,
  });
// A turned pot, and the earth in it.
export function pot(r: number, h: number) {
  const outline = [
    [0, 0],
    [r * 0.66, 0],
    [r * 0.72, h * 0.03],
    [r * 0.93, h * 0.55],
    [r, h * 0.94],
    [r, h],
    [r * 0.9, h],
    [r * 0.88, h * 0.9],
  ] as const;
  return new T.LatheGeometry(
    outline.map(([x, y]) => new T.Vector2(x, y)),
    40,
  ).rotateX(Math.PI / 2);
}
export const soil = (r: number) => new T.CircleGeometry(r * 0.89, 28);

// Crown of a street tree: clumps of cards that the material cuts into leaves.
export function crown(seed = 21) {
  const rand = random(seed),
    parts: T.BufferGeometry[] = [];
  const clumps: [number, number, number, number][] = [
    [0, 0, 0.35, 0.72],
    [0.5, 0.1, 0, 0.56],
    [-0.45, 0.28, 0.05, 0.55],
    [-0.12, -0.52, 0, 0.55],
    [0.2, 0.45, 0.25, 0.5],
    [0.1, -0.15, 0.75, 0.48],
  ];
  const n = new T.Vector3(),
    q = new T.Quaternion(),
    z = new T.Vector3(0, 0, 1),
    m = new T.Matrix4(),
    one = new T.Vector3(1, 1, 1),
    at = new T.Vector3();
  for (const [x, y, h, r] of clumps)
    for (let i = 0; i < 26; i++) {
      const v = 1 - (2 * (i + 0.5)) / 26,
        a = i * 2.4 + rand(),
        k = Math.sqrt(1 - v * v);
      n.set(k * Math.cos(a), k * Math.sin(a), v);
      at.set(x, y, h).addScaledVector(n, r * (0.78 + 0.22 * rand()));
      // Leaning at random, so that none shows its edge from everywhere.
      const face = n
        .clone()
        .add(new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.2))
        .normalize();
      q.setFromUnitVectors(z, face);
      const card = new T.PlaneGeometry(0.62, 0.62)
        .rotateZ(rand() * 6)
        .applyMatrix4(m.compose(at, q, one));
      const normals = card.getAttribute("normal");
      for (let j = 0; j < 4; j++) normals.setXYZ(j, n.x, n.y, n.z);
      parts.push(card);
    }
  const all = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return all;
}
