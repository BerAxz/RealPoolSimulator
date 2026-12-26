// Clothes of the high resolution figures: shirt, waistcoat, trousers, shoes,
// cap and everything sewn on them.
import { size, trouserBones } from "../body.js";
import { attach, type Bone, ball, cone, type Point } from "../sculpt.js";
import {
  append,
  detailed,
  grain,
  keep,
  type Look,
  linear,
  mix,
  type Surface,
  scale,
  type Tint,
} from "./build.js";
import {
  add,
  bell,
  Clay,
  cut,
  mesh,
  noise,
  type Shell,
  type Stroke,
  smooth,
} from "./clay.js";
import type { Person } from "./people.js";
import { sheet } from "./sheet.js";
import {
  arm,
  joint,
  kneeHeight,
  sided,
  sides,
  type Weigh,
} from "./skeleton.js";

type V3 = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const V = (a: Point, s: number): Point => [a[0], a[1] * s, a[2]];
export const forearmEnd = size.upperArm + size.forearm;
const diagonal = Math.SQRT1_2;

// Distance along the arm in its rest position, and away from it.
export function onArm(x: number, y: number, z: number) {
  const a = Math.abs(y) - size.shoulder,
    b = size.shoulderHeight - z;
  return {
    along: (a + b) * diagonal,
    off: Math.hypot(x, (a - b) * diagonal),
    // Around the arm, from its outer side.
    turn: Math.atan2(x, (a - b) * diagonal),
  };
}

// ---- Weights ----
export const armWeights = (s: number, l: number): [number, number][] => [
  [sided("shoulder", s), 1 - smooth(-0.02, 0.09, l)],
  [sided("upper", s), smooth(-0.02, 0.09, l) * (1 - smooth(0.25, 0.292, l))],
  [sided("elbow", s), smooth(0.25, 0.288, l) * (1 - smooth(0.292, 0.33, l))],
  [sided("fore", s), smooth(0.288, 0.33, l) * (1 - smooth(0.4, 0.51, l))],
  [sided("twist", s), smooth(0.4, 0.51, l)],
];
export const torsoWeights: Weigh = (x, y, z) => {
  const s = y >= 0 ? 1 : -1,
    a = Math.abs(y);
  const { along, off } = onArm(x, y, z);
  const limb =
    smooth(-0.075, 0.045, along) *
    (1 - smooth(0.075, 0.12, off)) *
    smooth(0.09, 0.15, a);
  const chest = smooth(1.1, 1.24, z),
    pelvis = 1 - smooth(0.95, 1.07, z);
  const collar = 0.75 * smooth(0.04, 0.15, a) * smooth(1.29, 1.4, z);
  const trunk: [number, number][] = [
    [joint("pelvis"), pelvis],
    [joint("belly"), Math.max(0, 1 - chest - pelvis)],
    [joint("chest"), chest * (1 - collar)],
    [sided("collar", s), chest * collar],
  ];
  if (limb < 0.002) return trunk;
  return [
    ...trunk.map(([id, w]) => [id, w * (1 - limb)] as [number, number]),
    ...armWeights(s, along).map(
      ([id, w]) => [id, w * limb] as [number, number],
    ),
  ];
};
export const legWeights: Weigh = (x, y, z) => {
  const left = smooth(-0.022, 0.022, y);
  const hip = smooth(0.85, 0.985, z + 0.12 * x),
    thigh = 1 - smooth(0.82, 0.93, z + 0.12 * x);
  const out: [number, number][] = [[joint("pelvis"), hip]];
  for (const [s, side] of [
    [1, left],
    [-1, 1 - left],
  ] as const) {
    if (side < 0.002) continue;
    const upper = smooth(kneeHeight + 0.005, kneeHeight + 0.055, z),
      lower = 1 - smooth(kneeHeight - 0.055, kneeHeight - 0.005, z);
    out.push(
      [sided("groin", s), side * Math.max(0, 1 - hip - thigh)],
      [sided("thigh", s), side * thigh * upper],
      [sided("knee", s), side * thigh * Math.max(0, 1 - upper - lower)],
      [sided("shin", s), side * thigh * lower],
    );
  }
  return out;
};
const only =
  (id: number): Weigh =>
  () => [[id, 1]];

// Pushes a point out of some solids.
function over(solids: readonly Clay[], p: V3, gap: number): V3 {
  let q = p;
  for (let i = 0; i < 4; i++)
    for (const clay of solids) {
      const d = clay.at(...q);
      if (d >= gap) continue;
      const h = 0.003;
      const g: V3 = [
        clay.at(q[0] + h, q[1], q[2]) - clay.at(q[0] - h, q[1], q[2]),
        clay.at(q[0], q[1] + h, q[2]) - clay.at(q[0], q[1] - h, q[2]),
        clay.at(q[0], q[1], q[2] + h) - clay.at(q[0], q[1], q[2] - h),
      ];
      const l = Math.hypot(...g) || 1;
      const k = Math.min(0.03, gap - d) / l;
      q = [q[0] + g[0] * k, q[1] + g[1] * k, q[2] + g[2] * k];
    }
  return q;
}
// Lays a surface over some solids without tearing it where they begin.
function drape(
  at: (u: number, v: number) => V3,
  nu: number,
  nv: number,
  solids: readonly Clay[],
  gap: number,
) {
  const row = nu + 1;
  const flat = Array.from({ length: row * (nv + 1) }, (_, k) =>
    at((k % row) / nu, Math.floor(k / row) / nv),
  );
  const part = (list: readonly V3[], k: number, axis: number) =>
    (list[k] as V3)[axis as 0 | 1 | 2];
  let moved = flat.map((q) => over(solids, q, gap));
  for (let turn = 0; turn < 3; turn++) {
    for (let i = 0; i < 6; i++) {
      const last = moved;
      const shift = (k: number, axis: number) =>
        part(last, k, axis) - part(flat, k, axis);
      moved = last.map((q, k) => {
        const c = k % row,
          r = Math.floor(k / row);
        if (!r) return q;
        const near = [
          k - (c ? 1 : 0),
          k + (c < nu ? 1 : 0),
          k - row,
          k + (r < nv ? row : 0),
        ];
        const eased = (axis: number) =>
          part(flat, k, axis) +
          0.4 * shift(k, axis) +
          0.15 * near.reduce((sum, n) => sum + shift(n, axis), 0);
        return [eased(0), eased(1), eased(2)];
      });
    }
    moved = moved.map((q) => over(solids, q, gap * 0.8));
  }
  return (u: number, v: number): V3 => {
    const x = Math.min(nu - 1e-9, u * nu),
      y = Math.min(nv - 1e-9, v * nv);
    const c = Math.floor(x),
      r = Math.floor(y),
      k = r * row + c;
    const mid = (axis: number) =>
      lerp(
        lerp(part(moved, k, axis), part(moved, k + 1, axis), x - c),
        lerp(part(moved, k + row, axis), part(moved, k + row + 1, axis), x - c),
        y - r,
      );
    return [mid(0), mid(1), mid(2)];
  };
}
// First point of a solid seen from the front (or from behind).
export function facing(clay: Clay, y: number, z: number, way = 1): V3 {
  let x = 0.3 * way;
  for (let i = 0; i < 40; i++) {
    const d = clay.at(x, y, z);
    if (Math.abs(d) < 1e-5) break;
    x -= way * d * 0.85;
  }
  return [x, y, z];
}

// ---- Trunk ----
function trunk(p: Person, grow: number): Stroke[] {
  const f = p.soft,
    k = lerp(1, 0.93, f);
  const at = (r: number) => r * k + grow;
  const out: Stroke[] = [
    add(
      cone(
        [-0.006, 0, 0.94],
        [-0.002, 0, 1.04],
        at(0.104),
        at(0.1),
        [0.98, 1.38, 1],
      ),
      0.03,
    ),
    add(
      cone(
        [-0.002, 0, 1.04],
        [0, 0, 1.14],
        at(0.099),
        at(lerp(0.104, 0.098, f)),
        [0.96, 1.33, 1],
      ),
      0.04,
    ),
    add(
      cone(
        [0, 0, 1.14],
        [-0.004, 0, 1.3],
        at(lerp(0.105, 0.099, f)),
        at(0.116),
        [0.96, 1.32, 1],
      ),
      0.05,
    ),
    add(
      cone(
        [-0.014, -0.098, 1.365],
        [-0.014, 0.098, 1.365],
        at(0.074),
        at(0.074),
        [0.98, 1, 0.86],
      ),
      0.05,
    ),
    // Belly, a little.
    add(ball([0.03, 0, 1.1], at(0.078), [1, 1.2, 1.15]), 0.05),
  ];
  for (const s of sides)
    out.push(
      // Chest and shoulder blades.
      add(
        ball(
          V([0.052, 0.062, lerp(1.315, 1.292, f)], s),
          at(lerp(0.062, 0.064, f)),
          [lerp(0.9, 1.05, f), 1.05, 0.92],
        ),
        lerp(0.045, 0.035, f),
      ),
      add(ball(V([-0.05, 0.068, 1.33], s), at(0.062), [0.92, 1, 1.25]), 0.05),
      // From the neck to the shoulder.
      add(
        cone(
          V([-0.02, 0.034, 1.472], s),
          V([-0.012, 0.15, 1.424], s),
          at(0.034),
          at(0.037),
        ),
        0.045,
      ),
      add(ball(V([-0.004, 0.168, 1.402], s), at(0.05), [1, 1, 1.02]), 0.04),
    );
  return out;
}
const sleeveFolds = (
  l: number,
  turn: number,
  x: number,
  y: number,
  z: number,
) => {
  const n = noise(x * 21, y * 21, z * 21),
    m = noise(x * 47 + 5, y * 47, z * 47);
  const inner = 0.55 + 0.45 * Math.cos(turn - 0.6);
  const elbow = bell((l - 0.29) / 0.062) * inner,
    cuff = bell((l - 0.47) / 0.045),
    shoulder = bell((l - 0.075) / 0.06);
  // Pinched cloth: broad valleys and narrower ridges.
  const ridge = (v: number) => 1 - Math.abs(Math.sin(v)) ** 0.75 * 1.9;
  return (
    0.0026 * elbow * ridge(l * 105 + 2.2 * n + 0.7 * Math.sin(turn)) +
    0.0021 * cuff * ridge(l * 128 + 2.6 * n + 1.1 * Math.sin(turn * 2)) +
    0.0016 * shoulder * ridge(l * 60 + 2 * n + 1.8 * turn) +
    0.0017 * n +
    0.0009 * m
  );
};
export function sleeveStrokes(p: Person, s: number, grow = 0): Stroke[] {
  const k = lerp(1, 0.9, p.soft);
  const r = (v: number) => v * k + 0.0035 + grow;
  return [
    add(cone(arm(s, 0), arm(s, 0.13), r(0.0505), r(0.0465)), 0.035),
    add(cone(arm(s, 0.13), arm(s, size.upperArm), r(0.0465), r(0.0395)), 0.02),
    add(cone(arm(s, size.upperArm), arm(s, 0.37), r(0.04), r(0.0395)), 0.02),
    add(
      cone(arm(s, 0.37), arm(s, forearmEnd - 0.03), r(0.0395), r(0.0325)),
      0.02,
    ),
    // Cloth gathered over the cuff.
    add(ball(arm(s, 0.478), r(0.0355)), 0.012),
  ];
}
export const shirtClay = (p: Person) =>
  new Clay(
    [...trunk(p, 0.001), ...sides.flatMap((s) => sleeveStrokes(p, s))],
    0.026,
    (x, y, z) => {
      const { along, off, turn } = onArm(x, y, z);
      const limb = smooth(-0.02, 0.06, along) * (1 - smooth(0.07, 0.1, off));
      let r = limb > 0.01 ? limb * sleeveFolds(along, turn, x, y, z) : 0;
      if (limb < 0.99) {
        // Front of the shirt with its band of buttons.
        const front = smooth(0.03, 0.06, x) * (1 - limb);
        r +=
          front *
          (0.0014 * smooth(0.0155, 0.0135, Math.abs(y)) +
            0.0012 * noise(x * 30, y * 40, z * 18));
        r += (1 - limb) * 0.0012 * noise(x * 26, y * 26, z * 26);
      }
      return r;
    },
    0.005,
  );
export const vestHem = (x: number, y: number) =>
  lerp(
    0.978,
    0.99 -
      0.03 * smooth(0.075, 0.03, Math.abs(y)) +
      0.026 * smooth(0.028, 0.002, Math.abs(y + 0.004)),
    smooth(-0.02, 0.06, x),
  );
export function vestClay(p: Person) {
  const f = p.soft;
  const neck = lerp(1.225, 1.245, f);
  const strokes = trunk(p, 0.0085);
  strokes.push(
    // Neckline: a narrow V, wider at the shoulders.
    cut(
      cone([0.2, 0, neck - 0.012], [0.19, 0, 1.4], 0.004, 0.062, [2.6, 1, 1]),
      0.003,
    ),
    cut(
      cone([0.19, 0, 1.4], [0.02, 0, 1.505], 0.062, 0.074, [1.6, 1, 1]),
      0.006,
    ),
    cut(cone([-0.014, 0, 1.522], [-0.026, 0, 1.57], 0.072, 0.09), 0.006),
  );
  for (const s of sides)
    strokes.push(
      // Armholes.
      cut(
        cone(
          V([-0.004, 0.196, 1.42], s),
          V([0.002, 0.193, 1.3], s),
          0.05,
          0.047,
          [1.25, 1, 1],
        ),
        0.006,
      ),
      cut(ball(V([-0.004, 0.215, 1.41], s), 0.068, [1.2, 1, 1.25]), 0.006),
    );
  return new Clay(
    strokes,
    0.026,
    (x, y, z) => {
      const front = smooth(0.02, 0.05, x),
        back = smooth(-0.02, -0.05, x);
      let r = 0;
      // One side closes over the other.
      r +=
        front *
        0.0016 *
        smooth(-0.0155, -0.0125, y) *
        smooth(0.5, 0.2, y / 0.1);
      // Darts, creases of the waist and the strap of the back.
      const pull = noise(x * 16, y * 16, z * 34),
        fine = noise(x * 40, y * 34, z * 62);
      const waist = bell((z - 1.09) / 0.07);
      r += 0.0021 * waist * pull + 0.0009 * waist * fine + 0.0009 * pull;
      r -=
        front *
        0.0016 *
        bell((Math.abs(y) - 0.077 + 0.06 * (z - 1.1)) / 0.0035) *
        smooth(1.27, 1.22, z);
      r -= back * 0.0016 * bell(y / 0.003);
      // Rolled edge.
      return r;
    },
    0.005,
  );
}
const tidy = (shell: Shell, inside: Clay, deep: number) =>
  keep(shell, (x, y, z) => inside.at(x, y, z) > -deep);

const fabric = (
  tint: Tint,
  rough: number,
  kind: number,
  wear = 0.05,
): Surface["look"] => {
  return (x, y, z): Look => ({
    color: scale(tint, 1 + wear * noise(x * 24, y * 24, z * 24)),
    rough,
    grain: kind,
  });
};

// Round flat buttons with a rim, facing a direction.
function button(at: V3, face: V3, r: number, thick: number): Shell {
  const out: Shell = { position: [], normal: [], index: [] };
  const l = Math.hypot(...face) || 1,
    n: V3 = [face[0] / l, face[1] / l, face[2] / l];
  const up: V3 = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u: V3 = [
    up[1] * n[2] - up[2] * n[1],
    up[2] * n[0] - up[0] * n[2],
    up[0] * n[1] - up[1] * n[0],
  ];
  const m = Math.hypot(...u);
  for (let c = 0; c < 3; c++) (u as number[])[c] = (u[c] as number) / m;
  const v: V3 = [
    n[1] * u[2] - n[2] * u[1],
    n[2] * u[0] - n[0] * u[2],
    n[0] * u[1] - n[1] * u[0],
  ];
  const profile = [
    [0, 0.55, 0, 1],
    [0.5, 0.55, 0, 1],
    [0.66, 0.6, -0.5, 0.86],
    [0.78, 0.95, -0.4, 0.9],
    [0.9, 0.98, 0.4, 0.9],
    [1, 0.7, 0.95, 0.3],
    [0.97, -0.2, 1, 0],
  ] as const;
  const around = 14;
  for (const [pr, ph, nr, nh] of profile)
    for (let j = 0; j < around; j++) {
      const a = (2 * Math.PI * j) / around,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let k = 0; k < 3; k++) {
        const radial = c * (u[k] as number) + s * (v[k] as number);
        out.position.push(
          (at[k] as number) + radial * pr * r + (n[k] as number) * ph * thick,
        );
        out.normal.push(radial * nr + (n[k] as number) * nh);
      }
    }
  for (let i = 0; i + 1 < profile.length; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around,
        a = i * around + j,
        b = i * around + k;
      out.index.push(a, a + around, b, b, a + around, b + around);
    }
  return out;
}
const around = (clay: Clay, q: V3): V3 => {
  const h = 0.004;
  return [
    clay.at(q[0] + h, q[1], q[2]) - clay.at(q[0] - h, q[1], q[2]),
    clay.at(q[0], q[1] + h, q[2]) - clay.at(q[0], q[1] - h, q[2]),
    clay.at(q[0], q[1], q[2] + h) - clay.at(q[0], q[1], q[2] - h),
  ];
};

export interface Wardrobe {
  shirt: Clay;
  vest: Clay;
  neck: Clay;
}
const patterns = [grain.pin, grain.silk, grain.check, grain.wool] as const;
export function upperSurfaces(p: Person, w: Wardrobe): Surface[] {
  const { shirt, vest, neck } = w,
    f = p.soft,
    all = [shirt, vest, neck];
  const white = scale(linear(p.shirt), 0.8),
    vestTint = linear(p.vest),
    silk = linear(p.tie);
  const out: Surface[] = [];
  const linen = fabric(white, 0.82, grain.shirt, 0.03);
  // Only the visible part of the shirt.
  const box = {
    lo: [-0.2, -0.75, 0.96] as Point,
    hi: [0.25, 0.75, 1.5] as Point,
  };
  out.push({
    shell: keep(
      mesh(shirt, 0.0088, box),
      (x, y, z) =>
        onArm(x, y, z).along < 0.522 &&
        // Moving the arm uncovers more of it around the armholes.
        (vest.at(x, y, z) > -0.006 ||
          (Math.abs(y) > 0.105 && z > 1.19 && z < 1.4)),
    ),
    weigh: torsoWeights,
    look: linen,
    shade: all,
    spread: 1.3,
  });
  // The hem is cut by leaving out what hangs below it.
  const cloth = detailed(
    vest,
    0.0078,
    // The edge of the armholes lies on the sleeve, so it needs small cells.
    sides.map((s) => ({
      box: {
        lo: [-0.115, s > 0 ? 0.105 : -0.215, 1.215] as Point,
        hi: [0.105, s > 0 ? 0.215 : -0.105, 1.475] as Point,
      },
      cell: 0.0046,
    })),
    { lo: [-0.25, -0.25, 0.95], hi: [0.25, 0.25, 1.5] },
  );
  const { position } = cloth;
  // The last row of the cloth follows the edge.
  for (let i = 0; i < position.length; i += 3)
    position[i + 2] = Math.max(
      position[i + 2] as number,
      vestHem(position[i] as number, position[i + 1] as number),
    );
  out.push({
    shell: tidy(
      keep(cloth, (x, y, z) => z > vestHem(x, y) + 1e-6),
      shirt,
      0.012,
    ),
    weigh: torsoWeights,
    look: fabric(
      vestTint,
      p.index === 1 ? 0.58 : 0.86,
      patterns[p.index] ?? grain.wool,
      0.06,
    ),
    shade: all,
    spread: 1.4,
  });
  // Front buttons of the waistcoat and of the shirt.
  const brass =
    p.index === 0 || p.index === 3 ? linear(0x2b2620) : linear(0xb08d4c);
  const buttons: Shell = { position: [], normal: [], index: [] };
  for (const z of [1.012, 1.064, 1.116, 1.168, 1.214]) {
    const q = facing(vest, 0.002, z);
    append(buttons, button(q, around(vest, q), 0.0072, 0.0028));
  }
  out.push({
    shell: buttons,
    weigh: torsoWeights,
    look: () => ({ color: brass, rough: 0.3, grain: grain.plain }),
    shade: [vest],
    spread: 0.4,
  });
  const pearls: Shell = { position: [], normal: [], index: [] };
  for (const z of [1.275, 1.335, 1.395]) {
    const q = facing(shirt, 0, z);
    append(pearls, button(q, around(shirt, q), 0.0052, 0.002));
  }
  for (const s of sides)
    for (const l of [0.505, 0.522]) {
      const c = arm(s, l),
        d: V3 = [-0.25, -s * diagonal, -diagonal];
      const q: V3 = [
        c[0] + d[0] * 0.0385,
        c[1] + d[1] * 0.0385,
        c[2] + d[2] * 0.0385,
      ];
      append(pearls, button(q, d, 0.0048, 0.002));
    }
  out.push({
    shell: pearls,
    weigh: torsoWeights,
    look: () => ({ color: [0.62, 0.6, 0.55], rough: 0.25, grain: grain.plain }),
  });
  // Cuffs: a band that overlaps at the back of the wrist.
  for (const s of sides) {
    const k = lerp(1, 0.92, f);
    out.push({
      shell: sheet(
        (u, v) => {
          const a = 2 * Math.PI * u * 1.06 + 1.9,
            l = lerp(0.482, 0.5355, v),
            r = (0.0362 + 0.0012 * u) * k + 0.0008 * Math.sin(a * 3 + l * 60);
          const c = arm(s, l);
          // Two directions across the arm.
          const side: V3 = [0, s * diagonal, diagonal];
          const q = r * Math.cos(a),
            t = r * Math.sin(a) * s;
          return [c[0] + q, c[1] + side[1] * t, c[2] + side[2] * t];
        },
        44,
        4,
        0.0026,
      ),
      weigh: torsoWeights,
      look: (x, y, z) => {
        const { along } = onArm(x, y, z);
        // Stitching near both edges.
        const line = Math.max(
          bell((along - 0.4865) / 0.0011),
          bell((along - 0.531) / 0.0011),
        );
        return {
          color: scale(white, 1 - 0.14 * line),
          rough: 0.8,
          grain: grain.shirt,
        };
      },
      shade: [shirt],
      spread: 0.6,
    });
  }
  out.push(
    ...collar(p, w, white),
    ...bow(p, w, silk),
    ...pockets(p, w, vestTint, silk),
  );
  return out;
}
function collar(
  p: Person,
  { shirt, vest, neck }: Wardrobe,
  white: Tint,
): Surface[] {
  const f = p.soft,
    rx = lerp(0.0605, 0.0525, f),
    ry = lerp(0.0565, 0.049, f),
    cx = -0.012;
  const round = (a: number, r: number): [number, number] => [
    cx + Math.cos(a) * (rx + r),
    Math.sin(a) * (ry + r),
  ];
  const edge = (a: number) => 1.4785 + 0.0165 * (0.5 - 0.5 * Math.cos(a));
  const look: Surface["look"] = () => ({
    color: white,
    rough: 0.8,
    grain: grain.shirt,
  });
  const from = 0.17,
    turn = 2 * Math.PI - 2 * from;
  const stand = sheet(
    (u, v) => {
      const a = 0.02 + u * (2 * Math.PI - 0.04),
        [x, y] = round(a, 0.0005);
      return [x, y, lerp(1.418, edge(a) - 0.001, v)];
    },
    60,
    4,
    0.0022,
  );
  const fold = drape(
    (u, v) => {
      const a = from + (1 - u) * turn,
        front = smooth(1.35, 0.25, Math.min(a, 2 * Math.PI - a));
      const long = lerp(0.049, 0.062, front ** 1.5);
      const s = Math.sin(a) >= 0 ? 1 : -1;
      const [x, y] = round(
        a,
        0.003 + 0.0045 * Math.sin(Math.PI * Math.min(1, v * 2.4) * 0.5),
      );
      // The points of the collar open to the sides.
      const q: V3 = [
        x + front * 0.027 * v,
        y + s * front * 0.029 * v,
        edge(a) + 0.0012 * Math.sin(Math.PI * Math.min(1, v * 3)) - long * v,
      ];
      const away = Math.hypot(q[0] - cx, q[1]) || 1;
      const wide = (1 - front) * 0.016 * v;
      return [
        q[0] + ((q[0] - cx) / away) * wide,
        q[1] + (q[1] / away) * wide,
        q[2],
      ];
    },
    84,
    9,
    [neck, shirt, vest],
    0.0028,
  );
  const leaf = sheet(fold, 84, 9, 0.0024);
  const weigh: Weigh = (x, y, z) => {
    void x;
    void y;
    const n = 0.16 * smooth(1.455, 1.49, z);
    return [
      [joint("chest"), 1 - n],
      [joint("neck"), n],
    ];
  };
  return [
    { shell: stand, weigh, look, shade: [neck], spread: 0.5 },
    { shell: leaf, weigh, look, shade: [neck, shirt, vest], spread: 0.6 },
  ];
}
function bow(p: Person, { shirt, neck }: Wardrobe, silk: Tint): Surface[] {
  const x = lerp(0.0795, 0.0725, p.soft),
    z = 1.454;
  const wing = (s: number): Stroke[] => [
    add(
      cone(
        V([x - 0.001, 0.004, z], s),
        V([x - 0.004, 0.047, z + 0.001], s),
        0.0055,
        0.0168,
        [0.42, 1, 1],
      ),
      0.003,
    ),
    // Folded ends behind.
    add(
      cone(
        V([x - 0.005, 0.008, z - 0.002], s),
        V([x - 0.009, 0.052, z - 0.005], s),
        0.005,
        0.0145,
        [0.35, 1, 1],
      ),
      0.002,
    ),
    cut(ball(V([x - 0.004, 0.072, z], s), 0.0135, [2, 1, 2.2]), 0.002),
  ];
  const clay = new Clay(
    [
      ...sides.flatMap(wing),
      add(ball([x + 0.0015, 0, z], 0.0088, [0.8, 0.92, 1.05]), 0.002),
      // Hidden band around the collar.
      add(
        cone(
          [x - 0.008, -0.03, z + 0.001],
          [x - 0.008, 0.03, z + 0.001],
          0.005,
        ),
        0.003,
      ),
    ],
    0.012,
    (_x, y, q) => {
      const a = Math.abs(y);
      const spread = (q - z) / (0.35 + a * 22);
      return a > 0.008
        ? 0.0009 * Math.cos(spread * 900) * smooth(0.05, 0.012, a)
        : 0.0005 * Math.cos(q * 900);
    },
    0.002,
  );
  return [
    {
      shell: mesh(clay, 0.0024),
      weigh: only(joint("chest")),
      look: () => ({ color: silk, rough: 0.42, grain: grain.silk }),
      shade: [clay, neck, shirt],
      spread: 0.45,
    },
  ];
}
function pockets(
  p: Person,
  { vest }: Wardrobe,
  tint: Tint,
  silk: Tint,
): Surface[] {
  const welt = (y0: number, y1: number, z0: number, z1: number, tall: number) =>
    sheet(
      (u, v) => {
        const y = lerp(y0, y1, u),
          z = lerp(z0, z1, u) + lerp(-tall / 2, tall / 2, v);
        const q = facing(vest, y, z);
        const n = around(vest, q),
          l = Math.hypot(...n) || 1,
          k = 0.0006 + 0.0012 * Math.sin(Math.PI * Math.min(1, v * 1.3 + 0.1));
        return [
          q[0] + (n[0] / l) * k,
          q[1] + (n[1] / l) * k,
          q[2] + (n[2] / l) * k,
        ];
      },
      12,
      3,
      0.0022,
    );
  const kind = patterns[p.index] ?? grain.wool;
  const look = fabric(scale(tint, 0.86), 0.8, kind, 0);
  const all: Shell = { position: [], normal: [], index: [] };
  for (const s of sides) {
    const [a, b] = s > 0 ? [0.045, 0.108] : [-0.108, -0.045];
    append(all, welt(a, b, s > 0 ? 1.062 : 1.07, s > 0 ? 1.07 : 1.062, 0.014));
  }
  append(all, welt(0.052, 0.1, 1.292, 1.302, 0.014));
  const out: Surface[] = [
    { shell: all, weigh: torsoWeights, look, shade: [vest], spread: 0.4 },
  ];
  // Folded handkerchief.
  const puff = sheet(
    (u, v) => {
      const y = lerp(0.056, 0.095, u),
        peak =
          0.0125 +
          0.011 * bell((u - 0.3) / 0.2) +
          0.006 * bell((u - 0.75) / 0.14);
      const z = lerp(1.296, 1.304, u) + v * peak;
      const q = facing(vest, y, z);
      return [q[0] + 0.0022 + 0.0022 * v * (1 + Math.sin(u * 19)), q[1], q[2]];
    },
    30,
    5,
    0.0012,
  );
  out.push({
    shell: puff,
    weigh: torsoWeights,
    look: () => ({ color: silk, rough: 0.45, grain: grain.silk }),
    shade: [vest],
    spread: 0.4,
  });
  return out;
}

// ---- Legs ----
const leg = (s: number, z: number, x = 0, y = 0): Point => [
  x,
  s * (size.hip + y),
  z,
];
function seat(grow: number): Stroke[] {
  const out: Stroke[] = [
    add(
      cone(
        [-0.006, 0, 0.945],
        [-0.003, 0, 1.03],
        0.1 + grow,
        0.0965 + grow,
        [0.98, 1.36, 1],
      ),
    ),
  ];
  for (const s of sides)
    out.push(
      add(
        ball(V([-0.043, 0.056, 0.912], s), 0.07 + grow, [0.96, 1, 1.08]),
        0.04,
      ),
      add(ball(V([0.03, 0.045, 0.93], s), 0.062 + grow, [1, 1.1, 1.1]), 0.05),
    );
  return out;
}
const legFolds = (x: number, y: number, z: number) => {
  const s = y >= 0 ? 1 : -1;
  const a = Math.abs(y) - size.hip,
    turn = Math.atan2(a, x);
  const n = noise(x * 17 + s * 3, y * 17, z * 17),
    m = noise(x * 38, y * 38 + s, z * 38);
  const ridge = (v: number) => 1 - Math.abs(Math.sin(v)) ** 0.75 * 1.9;
  const knee = bell((z - kneeHeight) / 0.085),
    hem = bell((z - 0.125) / 0.065),
    groin = bell((z - 0.86) / 0.05) * smooth(0.0, 0.05, x);
  const crease = smooth(0.82, 0.7, z) * bell(a / 0.0055);
  return (
    0.0021 * knee * ridge(z * 78 + 2.4 * n + 0.8 * Math.sin(turn)) +
    0.0032 * hem * ridge(z * 74 + 2.4 * n + 0.6 * Math.cos(turn)) +
    0.0022 * groin * ridge(z * 70 + 26 * Math.abs(y) + 2 * n) +
    0.0019 * n +
    0.0008 * m +
    0.0022 * crease
  );
};
export function trouserClay(p: Person, grow = 0) {
  const k = lerp(1, 0.95, p.soft);
  const strokes = seat(0.002 + grow);
  const r = (v: number) => v * k + 0.0045 + grow;
  for (const s of sides)
    strokes.push(
      add(
        cone(
          leg(s, 0.9, -0.004, -0.008),
          leg(s, 0.7, 0.004),
          r(0.083),
          r(0.071),
          [1.02, 0.98, 1],
        ),
        0.03,
      ),
      add(
        cone(
          leg(s, 0.7, 0.004),
          leg(s, kneeHeight, 0.006),
          r(0.071),
          r(0.0575),
        ),
        0.02,
      ),
      add(
        cone(
          leg(s, kneeHeight, 0.006),
          leg(s, 0.36, -0.01),
          r(0.0565),
          r(0.0575),
        ),
        0.02,
      ),
      add(
        cone(
          leg(s, 0.36, -0.01),
          leg(s, 0.055, -0.004),
          r(0.0575),
          r(0.056),
          [1.05, 0.97, 1],
        ),
        0.02,
      ),
      // Pocket openings and the seam at the side.
      cut(
        cone(V([0.052, 0.128, 0.985], s), V([0.022, 0.152, 0.875], s), 0.0012),
        0.0045,
      ),
    );
  strokes.push(
    // Closing of the front.
    cut(cone([0.106, 0.006, 0.985], [0.108, 0.006, 0.88], 0.001), 0.004),
  );
  return new Clay(strokes, 0.028, legFolds, 0.007);
}
export function trouserSurface(p: Person, clay: Clay, shade: Clay[]): Surface {
  const tint = linear(p.trousers);
  return {
    shell: mesh(clay, 0.0102, {
      lo: [-0.3, -0.3, 0.036],
      hi: [0.3, 0.3, 1.02],
    }),
    weigh: legWeights,
    look: (x, y, z) => ({
      color: scale(tint, 1.12 + 0.07 * noise(x * 20, y * 20, z * 20)),
      rough: 0.88,
      grain: grain.wool,
    }),
    shade: [clay, ...shade],
    spread: 1.5,
  };
}
// ---- Shoes ----
export function shoeSurfaces(p: Person): Surface[] {
  const tint = linear(p.shoes);
  const out: Surface[] = [];
  for (const s of sides) {
    const c = s * size.hip;
    const at = (x: number, y: number, z: number): Point => [x, c + s * y, z];
    const clay = new Clay(
      [
        // Heel, instep and toe.
        add(
          cone(
            at(-0.026, 0, 0.045),
            at(-0.018, 0, 0.082),
            0.032,
            0.028,
            [1, 0.92, 1],
          ),
          0.02,
        ),
        add(
          cone(
            at(-0.02, 0, 0.088),
            at(0.075, 0.004, 0.052),
            0.034,
            0.029,
            [1, 1, 1],
          ),
          0.03,
        ),
        add(
          cone(
            at(0.03, 0.002, 0.042),
            at(0.1, 0.007, 0.038),
            0.034,
            0.036,
            [1, 1.12, 0.92],
          ),
          0.03,
        ),
        add(
          cone(
            at(0.1, 0.007, 0.036),
            at(0.15, 0.003, 0.034),
            0.036,
            0.029,
            [1, 1.1, 0.86],
          ),
          0.02,
        ),
        // Welt and sole.
        add(
          cone(
            at(-0.022, 0, 0.0155),
            at(0.03, 0.002, 0.0135),
            0.038,
            0.037,
            [1, 0.95, 0.22],
          ),
          0.003,
        ),
        add(
          cone(
            at(0.03, 0.002, 0.0135),
            at(0.1, 0.007, 0.0135),
            0.037,
            0.046,
            [1, 1, 0.2],
          ),
          0.003,
        ),
        add(
          cone(
            at(0.1, 0.007, 0.0135),
            at(0.152, 0.003, 0.0145),
            0.046,
            0.034,
            [1, 1, 0.2],
          ),
          0.003,
        ),
        add(
          cone(
            at(-0.026, 0, 0.006),
            at(-0.01, 0, 0.006),
            0.034,
            0.034,
            [1, 0.95, 0.3],
          ),
          0.002,
        ),
        // Toe cap, seam of the laces and tongue.
        cut(cone(at(0.121, -0.045, 0.045), at(0.127, 0, 0.072), 0.0012), 0.003),
        cut(cone(at(0.127, 0, 0.072), at(0.121, 0.052, 0.045), 0.0012), 0.003),
        cut(
          cone(at(0.02, -0.0125, 0.107), at(0.082, -0.0145, 0.0795), 0.0012),
          0.003,
        ),
        cut(
          cone(at(0.02, 0.0165, 0.107), at(0.082, 0.0215, 0.0795), 0.0012),
          0.003,
        ),
        ...[0.034, 0.047, 0.06, 0.073].map((x) =>
          add(
            cone(
              at(x, -0.011, 0.1155 - 0.44 * x),
              at(x + 0.004, 0.0165, 0.1155 - 0.44 * x),
              0.0021,
            ),
            0.001,
          ),
        ),
      ],
      0.016,
      (x, _y, z) =>
        // Creases where the toes bend.
        z > 0.03
          ? -0.0009 *
            Math.max(0, Math.sin(x * 420)) ** 3 *
            bell((x - 0.092) / 0.016)
          : 0,
      0.001,
    );
    const weigh: Weigh = (x) => {
      const t = smooth(0.082, 0.112, x);
      return [
        [sided("foot", s), 1 - t],
        [sided("toes", s), t],
      ];
    };
    out.push({
      shell: mesh(clay, 0.0052),
      weigh,
      look: (x, y, z) => {
        const sole = smooth(0.0205, 0.0185, z);
        const color = mix(
          scale(
            tint,
            1 +
              0.16 * noise(x * 40, y * 40, z * 40) +
              0.35 * smooth(0.12, 0.16, x),
          ),
          linear(0x0b0908),
          sole,
        );
        return { color, rough: lerp(0.3, 0.75, sole), grain: grain.leather };
      },
      shade: [clay],
      spread: 0.7,
    });
  }
  return out;
}
// ---- Cap ----
export function capSurfaces(p: Person): Surface[] {
  if (p.style !== "cap") return [];
  const tint = linear(p.vest);
  const crown = new Clay(
    [
      add(ball([-0.012, 0, 1.692], 0.1005, [1.04, 0.865, 0.5])),
      // The flat top leans forward over the peak.
      add(
        cone(
          [-0.052, 0, 1.722],
          [0.062, 0, 1.7095],
          0.0625,
          0.0535,
          [1, 1.36, 0.68],
        ),
        0.026,
      ),
      cut(ball([-0.012, 0, 1.6], 0.115, [1.15, 1.1, 0.72]), 0.006),
      add(ball([0.0, 0, 1.762], 0.0085, [1, 1, 0.5]), 0.002),
    ],
    0.018,
    (x, y, z) => {
      // Eight panels and their seams.
      const a = Math.atan2(y, x + 0.02);
      const seam = Math.abs(Math.sin(4 * a)) * Math.hypot(y, x + 0.02);
      return (
        -0.0014 * bell(seam / 0.004) * smooth(1.7, 1.715, z) +
        0.0016 * noise(x * 26, y * 26, z * 26)
      );
    },
    0.004,
  );
  const peak = sheet(
    (u, v) => {
      const a = lerp(-1.02, 1.02, u),
        r = lerp(0.086, 0.1395 - 0.028 * (a / 1.02) ** 2, v);
      return [
        -0.006 + Math.cos(a) * r * 1.02,
        Math.sin(a) * r * 0.86,
        1.693 - 0.017 * v - 0.016 * Math.sin(a) ** 2 * (0.4 + 0.6 * v),
      ];
    },
    36,
    8,
    0.0042,
  );
  const look = fabric(tint, 0.9, grain.check, 0.08);
  return [
    {
      shell: mesh(crown, 0.0046),
      weigh: only(joint("head")),
      look,
      shade: [crown],
      spread: 1,
    },
    {
      shell: peak,
      weigh: only(joint("head")),
      look,
      shade: [crown],
      spread: 0.8,
    },
  ];
}

// ---- Only for one of the jokes ----
const by =
  (bones: readonly Bone[], soft: number): Weigh =>
  (x, y, z) => {
    const { skinIndex, skinWeight } = attach(
      [x, y, z],
      bones,
      bones.map((_, i) => i),
      soft,
    );
    return skinIndex.map(
      (id, i) => [id, skinWeight[i] ?? 0] as [number, number],
    );
  };
export function looseSurface(p: Person): Surface {
  const clay = trouserClay(p, 0.007);
  return {
    ...trouserSurface(p, clay, []),
    shell: mesh(clay, 0.012, { lo: [-0.3, -0.3, 0.05], hi: [0.3, 0.3, 1.02] }),
    weigh: by(trouserBones, 0.09),
  };
}
export function bareSurfaces(p: Person): Surface[] {
  const skin = mix(scale(linear(p.skin), 0.86), linear(p.flush), 0.07),
    flush = linear(p.flush);
  const strokes: Stroke[] = [],
    shorts = seat(0.001),
    socks: Stroke[] = [];
  for (const s of sides) {
    strokes.push(
      add(cone(leg(s, 0.86, 0), leg(s, 0.62, 0.006), 0.077, 0.059), 0.03),
      add(
        cone(leg(s, 0.62, 0.006), leg(s, kneeHeight, 0.004), 0.058, 0.048),
        0.03,
      ),
      add(
        ball(leg(s, kneeHeight + 0.004, 0.018), 0.036, [1, 0.95, 1.15]),
        0.02,
      ),
      add(
        cone(
          leg(s, kneeHeight - 0.03, -0.004),
          leg(s, 0.33, -0.02, 0.003),
          0.046,
          0.051,
        ),
        0.03,
      ),
      add(cone(leg(s, 0.33, -0.02), leg(s, 0.09, -0.002), 0.048, 0.031), 0.03),
      add(cone(leg(s, 0.42, 0.012), leg(s, 0.12, 0.008), 0.026, 0.021), 0.03),
    );
    shorts.push(
      add(
        cone(leg(s, 0.9, 0, -0.008), leg(s, 0.73, 0.002), 0.091, 0.0885),
        0.03,
      ),
    );
    socks.push(
      add(
        cone(leg(s, 0.25, -0.012), leg(s, 0.09, -0.002), 0.045, 0.0345),
        0.02,
      ),
      add(
        cone(leg(s, 0.258, -0.013), leg(s, 0.248, -0.012), 0.0475, 0.047),
        0.004,
      ),
    );
  }
  const body = new Clay(
      strokes,
      0.026,
      (x, y, z) => 0.0008 * noise(x * 30, y * 30, z * 30),
      0.002,
    ),
    pants = new Clay(
      shorts,
      0.026,
      (x, y, z) =>
        0.0024 * noise(x * 24, y * 24, z * 15) +
        0.0018 * bell((z - 0.735) / 0.004) +
        0.0016 * Math.sin(y * 420) * smooth(1.0, 1.01, z),
      0.004,
    ),
    wool = new Clay(
      socks,
      0.026,
      (x, y, z) =>
        0.0006 *
        Math.sin(Math.atan2(Math.abs(y) - size.hip, x) * 34) *
        smooth(0.27, 0.24, z),
      0.002,
    );
  const box = {
    lo: [-0.3, -0.3, 0.722] as Point,
    hi: [0.3, 0.3, 1.02] as Point,
  };
  const hearts: Stroke[] = [];
  for (const [y, z] of [
    [0.055, 0.945],
    [-0.07, 0.915],
    [0.105, 0.845],
    [-0.11, 0.79],
    [0.0, 0.985],
    [0.06, 0.765],
    [-0.055, 0.85],
    [0.125, 0.92],
    [-0.125, 0.965],
  ] as const)
    for (const way of [1, -1]) {
      const q = facing(pants, y * way, z, way);
      if (Math.abs(q[0]) > 0.25) continue;
      const [x, h, v] = q;
      hearts.push(
        ...sides.map((s) =>
          add(
            cone(
              [x, h + s * 0.0072, v + 0.005],
              [x, h, v - 0.0125],
              0.0094,
              0.0022,
              [0.35, 1, 1],
            ),
            0.001,
          ),
        ),
      );
    }
  const red = new Clay(hearts, 0.014);
  return [
    {
      // The legs go on for a while inside the shorts.
      shell: keep(
        mesh(body, 0.0092),
        (x, y, z) => z < 0.79 || pants.at(x, y, z) > -0.01,
      ),
      weigh: legWeights,
      look: (x, y, z) => ({
        color: mix(
          scale(skin, 1 + 0.06 * noise(x * 40, y * 40, z * 40)),
          flush,
          0.2 * bell((z - kneeHeight) / 0.035) * smooth(0, 0.04, x),
        ),
        rough: 0.6,
        grain: grain.skin,
      }),
      shade: [body, pants],
    },
    {
      shell: mesh(pants, 0.0092, box),
      weigh: legWeights,
      look: fabric([0.74, 0.71, 0.63], 0.85, grain.shirt, 0.02),
      shade: [body, pants],
      spread: 1.3,
    },
    {
      shell: mesh(red, 0.0024),
      weigh: legWeights,
      look: fabric(linear(0xc21f36), 0.8, grain.shirt, 0),
    },
    {
      shell: tidy(mesh(wool, 0.007), body, 0.012),
      weigh: legWeights,
      look: fabric(scale(linear(p.trousers), 0.8), 0.92, grain.wool, 0),
      shade: [body, wool],
    },
  ];
}
// ---- The own sleeve, along X, seen from the first person ----
export function sleeveSurfaces(p: Person): Surface[] {
  const white = scale(linear(p.shirt), 0.8),
    k = lerp(1, 0.9, p.soft);
  const r = (v: number) => v * k + 0.0035;
  const end = size.forearm;
  const clay = new Clay(
    [
      add(cone([-size.upperArm, 0, 0], [-0.15, 0, 0], r(0.0505), r(0.0465))),
      add(cone([-0.15, 0, 0], [0, 0, 0], r(0.0465), r(0.0395)), 0.02),
      add(cone([0, 0, 0], [0.08, 0, 0], r(0.04), r(0.0395)), 0.02),
      add(cone([0.08, 0, 0], [end - 0.03, 0, 0], r(0.0395), r(0.0325)), 0.02),
      add(ball([end - 0.077, 0, 0], r(0.0355)), 0.012),
    ],
    0.02,
    (x, y, z) => sleeveFolds(x + size.upperArm, Math.atan2(z, y), x, y, z),
    0.005,
  );
  const band = sheet(
    (u, v) => {
      const a = 2 * Math.PI * u * 1.06 - 2.6,
        l = lerp(end - 0.073, end - 0.0195, v),
        q =
          (0.0362 + 0.0012 * u) * lerp(1, 0.92, p.soft) +
          0.0008 * Math.sin(a * 3 + l * 60);
      return [l, Math.cos(a) * q, Math.sin(a) * q];
    },
    72,
    7,
    0.0026,
  );
  const pearls: Shell = { position: [], normal: [], index: [] };
  for (const l of [end - 0.054, end - 0.036])
    append(
      pearls,
      button([l, -0.026, 0.0275], [0, -0.69, 0.73], 0.0048, 0.002),
    );
  const weigh: Weigh = (x) => {
    const w = smooth(-0.045, 0.045, x);
    return [
      [0, 1 - w],
      [1, w],
    ];
  };
  return [
    {
      shell: keep(mesh(clay, 0.0052), (x) => x < end - 0.03),
      weigh,
      look: fabric(white, 0.82, grain.shirt, 0.03),
      shade: [clay],
      spread: 0.9,
    },
    {
      shell: band,
      weigh,
      look: (x) => {
        const line = Math.max(
          bell((x - end + 0.0685) / 0.0009),
          bell((x - end + 0.0235) / 0.0009),
        );
        return {
          color: scale(white, 1 - 0.16 * line),
          rough: 0.8,
          grain: grain.shirt,
        };
      },
      shade: [clay],
      spread: 0.5,
    },
    {
      shell: pearls,
      weigh,
      look: () => ({
        color: [0.62, 0.6, 0.55],
        rough: 0.25,
        grain: grain.plain,
      }),
    },
  ];
}
