// The head: bone, flesh and skin of the face, ears, neck, lids and eyes.
import { ball, cone, type Point } from "../sculpt.js";
import {
  detailed,
  grain,
  type Look,
  linear,
  mix,
  type Surface,
  scale,
} from "./build.js";
import type { Shell } from "./clay.js";
import {
  add,
  type Box,
  bell,
  Clay,
  cut,
  noise,
  type Stroke,
  smooth,
} from "./clay.js";
import { hairline } from "./hair.js";
import type { Person } from "./people.js";
import { sheet } from "./sheet.js";
import { eye, joint, sided, sides, type Weigh } from "./skeleton.js";

const V = (a: Point, s: number): Point => [a[0], a[1] * s, a[2]];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mouth = { x: 0.0905, z: 1.5735, half: 0.0245 };

export function headStrokes(p: Person): Stroke[] {
  const f = p.soft,
    j = p.jaw,
    n = p.nose,
    l = p.lips;
  const out: Stroke[] = [
    // Skull.
    add(ball([-0.012, 0, 1.672], 0.1, [0.915, 0.765, 0.815])),
    add(ball([0.03, 0, 1.684], 0.062, [0.965, 1.07, 0.93]), 0.04),
    add(ball([-0.045, 0, 1.64], 0.066, [0.86, 0.98, 0.9]), 0.03),
    // Neck, with its two long muscles and the throat.
    add(
      cone(
        [-0.022, 0, 1.43],
        [-0.02, 0, 1.6],
        lerp(0.055, 0.047, f),
        lerp(0.051, 0.044, f),
        [1.02, 1, 1],
      ),
      0.02,
    ),
    add(cone([0.012, 0, 1.45], [0.02, 0, 1.545], 0.03, 0.026), 0.035),
    // Middle of the face.
    add(ball([0.026, 0, 1.612], 0.06, [0.95, 0.9, 1.02]), 0.03),
    add(ball([0.034, 0, 1.578], 0.05, [0.97, 0.88, 0.84]), 0.03),
  ];
  for (const s of sides)
    out.push(
      add(
        cone(
          V([-0.034, 0.047, 1.62], s),
          V([0.018, 0.017, 1.455], s),
          0.0125,
          0.0105,
        ),
        0.028,
      ),
      // Jaw: branch, angle and body.
      add(
        cone(
          V([-0.006, 0.056, 1.628], s),
          V([0.002, lerp(0.0465, 0.0425, f) + 0.004 * j, 1.571], s),
          0.0125,
          0.0125 + 0.0015 * j,
        ),
        0.028,
      ),
      add(
        cone(
          V([0.004, lerp(0.045, 0.041, f) + 0.004 * j, 1.567], s),
          V([0.071, lerp(0.0135, 0.009, f) + 0.003 * j, 1.539], s),
          0.0125 + 0.001 * j,
          0.012,
        ),
        0.024,
      ),
      // Cheekbone and the flesh under it.
      add(
        cone(
          V([0.066, 0.036, 1.6165], s),
          V([0.018, 0.062, 1.627], s),
          0.0155,
          0.0085,
        ),
        0.022,
      ),
      add(ball(V([0.05, 0.032, 1.592], s), 0.026, [0.95, 0.84, 1.05]), 0.03),
      // Temple.
      cut(ball(V([0.045, 0.092, 1.668], s), 0.022, [1.3, 0.6, 1]), 0.03),
    );
  out.push(
    // Chin.
    add(
      ball([0.0775 + 0.0015 * j, 0, 1.5405], 0.0155, [
        0.92,
        1.15 + 0.2 * j - 0.15 * f,
        0.94,
      ]),
      0.018,
    ),
    // Mound of the teeth.
    add(ball([0.066, 0, 1.578], 0.0275, [0.98, 1.1, 0.92]), 0.02),
  );
  // Brow: heavier in the men.
  const b = lerp(0.0112, 0.0085, f) + 0.0012 * p.brow;
  for (const s of sides)
    out.push(
      add(
        cone(
          V([0.083, 0.012, 1.6555], s),
          V([0.067, 0.049, 1.657], s),
          b,
          b * 0.82,
        ),
        0.016,
      ),
      // Sockets.
      cut(
        ball(V([0.1005, 0.0335, 1.6395], s), 0.0175, [0.98, 1.28, 0.78]),
        0.016,
      ),
    );
  // Nose.
  const w = 1 + 0.16 * n;
  out.push(
    add(cone([0.0845, 0, 1.6475], [0.1035, 0, 1.612], 0.0062, 0.0074), 0.013),
    add(
      cone([0.1, 0, 1.6165], [0.1115, 0, 1.6035], 0.0072 * w, 0.0082 * w),
      0.007,
    ),
    add(ball([0.0985, 0, 1.6005], 0.011 * w, [1, 1.08, 0.72]), 0.008),
  );
  for (const s of sides)
    out.push(
      add(ball(V([0.1115, 0.003 * w, 1.6035], s), 0.0058 * w), 0.006),
      add(
        ball(V([0.0985, 0.0122 * w, 1.6003], s), 0.0075, [
          1.08,
          0.64 * w,
          0.86,
        ]),
        0.005,
      ),
      // Crease around the wing.
      cut(
        ball(V([0.0895, 0.0192 * w, 1.6015], s), 0.0035, [1, 0.8, 1.4]),
        0.006,
      ),
      cut(
        cone(
          V([0.1045, 0.0062 * w, 1.5925], s),
          V([0.1005, 0.0068 * w, 1.601], s),
          0.0032,
          0.0022,
          [1.35, 0.85, 1],
        ),
        0.0025,
      ),
      // Fold from the nose to the mouth.
      cut(
        cone(
          V([0.094, 0.0225, 1.603], s),
          V([0.0865, 0.0325, 1.58], s),
          0.0008,
          0.0004,
        ),
        0.01 + 0.002 * p.age,
      ),
    );
  // Lips.
  const { x, z, half } = mouth,
    thick = 1 + 0.32 * l;
  for (const s of sides)
    out.push(
      add(
        cone(
          V([x + 0.0035, 0.0045, z + 0.0044 * thick], s),
          V([x - 0.0085, half - 0.002, z + 0.0012], s),
          0.0046 * thick,
          0.0022,
        ),
        0.0045,
      ),
      add(
        cone(
          V([x + 0.0022, 0.003, z - 0.0052 * thick], s),
          V([x - 0.0082, half - 0.003, z - 0.0012], s),
          0.0055 * thick,
          0.0022,
        ),
        0.0045,
      ),
      // Groove under the nose.
      add(
        cone(
          V([0.1, 0.0042, 1.592], s),
          V([x + 0.0042, 0.0052, z + 0.0092], s),
          0.0016,
          0.0012,
        ),
        0.006,
      ),
      // Corner of the mouth.
      cut(ball(V([x - 0.0095, half + 0.001, z], s), 0.0022), 0.005),
    );
  out.push(
    cut(
      cone([0.1012, 0, 1.5895], [x + 0.0082, 0, z + 0.0105], 0.0012, 0.0014),
      0.004,
    ),
    // Under the lower lip.
    cut(cone([0.0975, -0.008, 1.5575], [0.0975, 0.008, 1.5575], 0.0065), 0.012),
  );
  // Slit between the lips, slightly bowed.
  for (const s of sides)
    out.push(
      cut(
        cone(
          V([x + 0.0035, 0, z - 0.0002], s),
          V([x + 0.0015, 0.012, z + 0.0005], s),
          0.00055,
          0.00055,
          [16, 1, 1],
        ),
        0.0012,
      ),
      cut(
        cone(
          V([x + 0.0015, 0.012, z + 0.0005], s),
          V([x - 0.0065, half, z - 0.0003], s),
          0.00055,
          0.00055,
          [16, 1, 1],
        ),
        0.0012,
      ),
    );
  // Ears.
  for (const s of sides) {
    const at = (a: number, o: number, h: number): Point =>
      // Leans back and opens away from the head.
      V([-0.0145 - 0.18 * (h - 1.62) - a, 0.0745 + 0.42 * a + o, h], s);
    const rim: [number, number, number][] = [
      [-0.0075, 0.001, 1.633],
      [-0.0035, 0.0045, 1.6495],
      [0.0065, 0.0055, 1.6565],
      [0.016, 0.0045, 1.652],
      [0.0205, 0.0035, 1.638],
      [0.0185, 0.003, 1.6215],
      [0.0115, 0.0025, 1.6075],
      [0.004, 0.0015, 1.5995],
    ];
    out.push(
      add(ball(at(0.001, -0.002, 1.628), 0.0175, [0.85, 0.5, 1.5]), 0.006),
      add(ball(at(0.0095, 0.001, 1.633), 0.0162, [0.8, 0.38, 1.45]), 0.007),
    );
    for (let i = 0; i + 1 < rim.length; i++) {
      const a = rim[i],
        b = rim[i + 1];
      if (a && b)
        out.push(add(cone(at(...a), at(...b), 0.0029, 0.0029), 0.0022));
    }
    out.push(
      add(ball(at(0.0035, 0.0005, 1.5995), 0.0072, [0.85, 0.5, 1.05]), 0.005),
      add(
        cone(
          at(0.0095, 0.0035, 1.646),
          at(0.0125, 0.0035, 1.632),
          0.0026,
          0.0026,
        ),
        0.0035,
      ),
      add(
        cone(
          at(0.0125, 0.0035, 1.632),
          at(0.0085, 0.0025, 1.6135),
          0.0026,
          0.0024,
        ),
        0.0035,
      ),
      cut(ball(at(0.0025, 0.0105, 1.6235), 0.0088, [0.78, 0.75, 1.3]), 0.0035),
      cut(ball(at(0.0045, 0.0098, 1.6465), 0.0045, [1, 0.8, 0.8]), 0.004),
      add(ball(at(-0.0068, 0.0035, 1.619), 0.0042, [0.8, 0.75, 1.25]), 0.004),
    );
  }
  // Lids: a shell over the eyeball, opened afterwards.
  for (const s of sides) {
    const e: Point = [eye.x, eye.y * s, eye.z];
    out.push(add(ball(e, eye.r + 0.0031, [1, 1.08, 1]), 0.0055));
    out.push(
      // Fold of the upper lid.
      cut(
        cone(
          V([0.0915, 0.0215, 1.6485], s),
          V([0.0925, 0.032, 1.6503], s),
          0.0005,
          0.0007,
        ),
        0.0022,
      ),
      cut(
        cone(
          V([0.0925, 0.032, 1.6503], s),
          V([0.0855, 0.0445, 1.6472], s),
          0.0007,
          0.0004,
        ),
        0.0022,
      ),
    );
    out.push(...opening(s, f));
    out.push(cut(ball(e, eye.r + 0.001), 0.0006));
    // Inner corner.
    out.push(add(ball(V([0.0835, 0.0166, 1.6388], s), 0.0022), 0.002));
  }
  return out;
}
// The gap between the lids is the space shared by two stretched balls, made
// here with a row of small cuts that follow its axis.
function opening(s: number, soft: number): Stroke[] {
  const out: Stroke[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      y = lerp(0.0172, 0.0463, t),
      k = Math.sin(Math.PI * t ** 0.86);
    const high = (0.0039 + 0.0009 * soft) * k ** 0.75 + 0.0003,
      low = 0.0042 * Math.sin(Math.PI * t ** 1.12) ** 0.8 + 0.0002,
      base = eye.z - 0.0017 + 0.0026 * t;
    const r = (high + low) / 2;
    const c = base + (high - low) / 2;
    out.push(
      cut(
        cone([0.08, y * s, c], [0.115, y * s, c], r, r, [1, 0.95, 1]),
        0.0008,
      ),
    );
  }
  return out;
}

const eyes: Box[] = sides.map((s) => ({
  lo: [0.06, s > 0 ? 0.012 : -0.052, 1.6255] as Point,
  hi: [0.108, s > 0 ? 0.052 : -0.012, 1.6565] as Point,
}));
const lips: Box = { lo: [0.06, -0.031, 1.5575], hi: [0.13, 0.031, 1.613] };
const slit: Box = { lo: [0.066, -0.0285, 1.5665], hi: [0.105, 0.0285, 1.5805] };
const face: Box = { lo: [0.014, -0.075, 1.518], hi: [0.13, 0.075, 1.69] };
const ears: Box[] = sides.map((s) => ({
  lo: [-0.05, s > 0 ? 0.064 : -0.1, 1.582] as Point,
  hi: [0.006, s > 0 ? 0.1 : -0.064, 1.665] as Point,
}));

// Movement of the face in the space of the head.
export const faceWeights: Weigh = (x, y, z) => {
  const s = y >= 0 ? 1 : -1,
    a = Math.abs(y);
  const out: [number, number][] = [];
  const push = (name: string, w: number) => {
    if (w > 0.002) out.push([joint(name), w]);
  };
  const side = (name: string, w: number) => {
    if (w > 0.002) out.push([sided(name, s), w]);
  };
  // The neck hands over to the head around its first vertebra.
  const head = smooth(1.5, 1.585, z + 0.35 * Math.max(0, x));
  const front = smooth(0.0, 0.05, x);
  // Lids turn around the eyeball: the edge moves with it, the brow does not.
  const far = Math.hypot(x - eye.x, a - eye.y, z - eye.z);
  const lid = (1 - smooth(eye.r + 0.0016, eye.r + 0.0078, far)) * front;
  const above = z - (eye.z - 0.0017 + 0.09 * (a - 0.0172));
  if (lid > 0.002 && a < 0.052 && a > 0.012) {
    const corner = smooth(0.0145, 0.02, a) * (1 - smooth(0.0435, 0.0492, a));
    const w = lid * corner;
    side(
      above > 0 ? "lidUp" : "lidDown",
      w * smooth(0.0002, 0.0014, Math.abs(above)),
    );
  }
  const brow = bell((z - 1.662) / 0.0115) * smooth(0.03, 0.06, x) * (1 - lid);
  side("browIn", 0.95 * brow * bell((a - 0.014) / 0.016));
  side("browOut", 0.95 * brow * bell((a - 0.044) / 0.016));
  // Lower half of the face.
  const m = mouth;
  const across = 1 - smooth(m.half - 0.006, m.half + 0.016, a);
  const lower = smooth(m.z + 0.0002, m.z - 0.0012, z);
  const open = lerp(
    smooth(m.z + 0.012, m.z - 0.02, z),
    lower,
    across * smooth(0.055, 0.075, x),
  );
  const jaw =
    open * smooth(-0.03, 0.03, x) * smooth(1.49, 1.528, z + 0.12 * x) * head;
  const lipZone = bell((z - m.z) / 0.0105) * smooth(0.06, 0.078, x);
  const cornerW = 0.85 * lipZone * bell((a - m.half) / 0.0105);
  side("corner", cornerW);
  const middle = lipZone * (1 - smooth(0.004, m.half - 0.002, a));
  push(lower > 0.5 ? "lipDown" : "lipUp", 0.75 * middle);
  side(
    "cheek",
    0.75 *
      bell((a - 0.041) / 0.017) *
      bell((z - 1.606) / 0.017) *
      smooth(0.03, 0.06, x),
  );
  const used = out.reduce((sum, [, w]) => sum + w, 0),
    left = Math.max(0, 1 - used);
  push("jaw", jaw * left);
  push("head", (head - jaw) * left + 1e-4);
  push("neck", (1 - head) * left);
  return neckBase(out, z);
};
// The base of the neck belongs to the chest.
function neckBase(list: [number, number][], z: number) {
  const chest = 1 - smooth(1.425, 1.49, z);
  if (chest <= 0) return list;
  return [
    ...list.map(([id, w]) => [id, w * (1 - chest)] as [number, number]),
    [joint("chest"), chest] as [number, number],
  ];
}

export const headClay = (p: Person) =>
  new Clay(headStrokes(p), 0.012, (x, y, z) => {
    // Soft irregularities keep the flesh from looking like plastic.
    let r = 0.00035 * noise(x * 90, y * 90, z * 90);
    if (p.age && x > 0.06 && z > 1.67)
      r -=
        0.0005 *
        p.age *
        Math.max(0, Math.sin((z - 1.672) * 620 + 6 * Math.cos(y * 60))) ** 4 *
        (1 - smooth(0.02, 0.045, Math.abs(y)));
    return r;
  });

export function headSurface(p: Person, clay: Clay): Surface {
  const shell = detailed(
    clay,
    0.0056,
    [
      { box: face, cell: 0.0031 },
      ...ears.map((box) => ({ box, cell: 0.0022 })),
      ...eyes.map((box) => ({ box, cell: 0.0013 })),
      { box: lips, cell: 0.0016 },
      { box: slit, cell: 0.00075 },
    ],
    { lo: [-0.2, -0.2, 1.44], hi: [0.2, 0.2, 1.8] },
  );
  const skin = mix(scale(linear(p.skin), 0.86), linear(p.flush), 0.07),
    flush = linear(p.flush),
    hair = linear(p.hair);
  const lip = mix(scale(flush, 1.05), skin, lerp(0.42, 0.22, p.soft));
  const { x: mx, z: mz, half } = mouth,
    thick = 1 + 0.32 * p.lips;
  const look = (x: number, y: number, z: number, nx: number): Look => {
    const a = Math.abs(y);
    let color = skin;
    // Uneven tone.
    color = scale(color, 1 + 0.045 * noise(x * 55, y * 55, z * 55));
    const cheek =
      bell((a - 0.042) / 0.02) *
      bell((z - 1.607) / 0.018) *
      smooth(0.03, 0.06, x);
    const nose =
      bell(y / 0.014) * bell((z - 1.602) / 0.013) * smooth(0.09, 0.106, x);
    const ear = smooth(0.077, 0.086, a) * smooth(0.012, -0.004, x);
    color = mix(
      color,
      flush,
      Math.min(0.5, 0.26 * cheek + 0.24 * nose + 0.26 * ear),
    );
    // Thinner and darker skin around the eyes.
    const far = Math.hypot(x - eye.x, a - eye.y, (z - eye.z) * 1.25);
    const around = (1 - smooth(0.012, 0.026, far)) * smooth(0.04, 0.07, x);
    color = mix(color, scale(mix(skin, flush, 0.45), 0.62), 0.38 * around);
    // Wet red line where the lids meet the eye.
    const rim = smooth(
      eye.r + 0.0016,
      eye.r + 0.0006,
      Math.hypot(x - eye.x, a - eye.y, z - eye.z),
    );
    color = mix(color, scale(flush, 1.15), 0.55 * rim * smooth(0.07, 0.08, x));
    // Shadow of the shaved beard.
    if (p.stubble) {
      const low =
        smooth(1.607, 1.588, z + 0.35 * Math.max(0, 0.045 - x)) *
        smooth(1.505, 1.53, z) *
        smooth(-0.005, 0.02, x);
      const lipFree = 1 - bell(y / 0.02) * bell((z - mz) / 0.007);
      const grit = 0.72 + 0.28 * noise(x * 900, y * 900, z * 900);
      color = mix(
        color,
        scale(hair, 0.8),
        0.42 * p.stubble * low * lipFree * grit,
      );
    }
    // Roots under the hair, thinner towards its edge.
    if (p.style !== "cap" || z < 1.7) {
      const turn = Math.atan2(y, x + 0.012);
      const above =
        z - hairline(p, turn) + 0.004 * noise(x * 260, y * 260, z * 260);
      const nearEar = x < 0.012 && x > -0.042 && z < 1.662 && a > 0.064;
      if (!nearEar && a < 0.083)
        color = mix(
          color,
          scale(hair, 0.55),
          0.9 * smooth(-0.003, 0.008, above),
        );
    }
    if (p.style === "beard" && x > -0.004) {
      const zone =
        smooth(1.592, 1.58, z - 0.55 * Math.max(0, 0.05 - x)) *
        smooth(1.508, 1.52, z - 0.42 * Math.max(0, 0.05 - x));
      const free = smooth(
        0.8,
        1.1,
        (a / 0.0265) ** 2 + ((z - mz) / 0.0105) ** 2,
      );
      color = mix(color, scale(hair, 0.6), 0.75 * zone * free);
    }
    if (p.freckles) {
      const spot = noise(x * 420 + 7, y * 420, z * 420);
      const zone = bell((z - 1.615) / 0.026) * smooth(0.05, 0.08, x);
      color = mix(
        color,
        scale(flush, 0.62),
        p.freckles * 0.55 * zone * smooth(0.3, 0.75, spot),
      );
    }
    // Lips by their outline.
    const t = Math.min(1, a / half);
    const up =
        lerp(0.0088, 0.0012, t ** 1.6) * thick - 0.0014 * bell(y / 0.0035),
      down = lerp(0.0105, 0.0012, t ** 2) * thick;
    const dz = z - mz;
    const inside =
      dz > 0
        ? smooth(up + 0.0009, up - 0.0009, dz)
        : smooth(down + 0.0011, down - 0.0011, -dz);
    const red =
      inside *
      smooth(half + 0.002, half - 0.002, a) *
      smooth(mx - 0.02, mx - 0.012, x);
    color = mix(color, scale(lip, dz > 0 ? 0.86 : 1), red);
    // Dark inside of the mouth and the nostrils.
    if (red > 0.5 && Math.abs(dz) < 0.0012 && nx < 0.3)
      color = scale(color, 0.35);
    const oily = bell(y / 0.02) * smooth(0.06, 0.09, x) * smooth(1.59, 1.61, z);
    return {
      color,
      rough: 0.56 - 0.13 * oily - 0.17 * red - 0.25 * rim,
      grain: grain.skin,
    };
  };
  return { shell, weigh: faceWeights, look, shade: [clay] };
}

// One eyeball: white, iris with fibres, pupil and the bulge of the cornea.
export function eyeSurface(p: Person, s: number, clay: Clay): Surface {
  const shell: Shell = { position: [], normal: [], index: [] };
  const rings: number[] = [];
  // Angles from the pupil, closer together on the iris.
  for (let i = 0; i <= 14; i++) rings.push((0.52 * i) / 14);
  for (let i = 1; i <= 12; i++) rings.push(0.52 + (1.35 * i) / 12);
  const around = 48;
  for (const angle of rings)
    for (let j = 0; j < around; j++) {
      const turn = (2 * Math.PI * j) / around;
      const dir: Point = [
        Math.cos(angle),
        Math.sin(angle) * Math.cos(turn),
        Math.sin(angle) * Math.sin(turn),
      ];
      const r = eye.r + 0.00075 * smooth(0.56, 0.2, angle);
      shell.position.push(
        eye.x + dir[0] * r,
        eye.y * s + dir[1] * r,
        eye.z + dir[2] * r,
      );
      shell.normal.push(...dir);
    }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around,
        a = i * around + j,
        b = i * around + k,
        c = a + around,
        d = b + around;
      shell.index.push(a, c, b, b, c, d);
    }
  const white: [number, number, number] = [0.72, 0.69, 0.66],
    iris = linear(p.iris),
    red = linear(0xc05a4c);
  return {
    shell,
    weigh: () => [[sided("eye", s), 1]],
    look: (_x, _y, _z, nx, ny, nz) => {
      const angle = Math.acos(Math.min(1, nx)),
        turn = Math.atan2(nz, ny);
      let color = mix(white, red, 0.3 * smooth(0.75, 1.3, angle));
      const fibre =
        0.75 +
        0.5 * noise(turn * 9, angle * 9, s * 3) +
        0.25 * noise(turn * 24, angle * 4, 5);
      const depth = 0.75 + 0.7 * smooth(0.2, 0.42, angle);
      const colored = scale(
        mix(iris, [0.55, 0.4, 0.2], 0.22 * smooth(0.3, 0.2, angle)),
        fibre * depth * 1.5,
      );
      color = mix(color, colored, smooth(0.505, 0.465, angle));
      // Dark ring and pupil.
      color = scale(color, 1 - 0.68 * bell((angle - 0.48) / 0.045));
      color = mix(color, [0.004, 0.004, 0.004], smooth(0.205, 0.175, angle));
      return { color, rough: 0.06, grain: grain.plain };
    },
    shade: [clay],
    spread: 0.5,
  };
}
// Upper teeth, out of sight until the mouth opens.
export function teethSurface(): Surface {
  const shell = sheet(
    (u, v) => {
      const y = lerp(0.0195, -0.0195, u);
      return [0.0872 - 9.5 * y * y, y, lerp(1.5822, 1.5706, v)];
    },
    40,
    4,
    0.002,
  );
  return {
    shell,
    weigh: () => [[joint("head"), 1]],
    look: (_x, y, z) => {
      const a = Math.abs(y) - 0.0002;
      const gap = Math.min(...[0, 0.0084, 0.0152].map((g) => Math.abs(a - g)));
      const k = 0.62 + 0.38 * smooth(0, 0.0009, gap);
      return {
        color: [0.62 * k, 0.58 * k, 0.49 * k],
        rough: 0.22 + 4 * Math.max(0, z - 1.58),
        grain: grain.plain,
      };
    },
  };
}
