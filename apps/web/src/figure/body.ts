import type { Part } from "./model.js";
import { type Bone, ball, cone, type Point } from "./sculpt.js";

// Standing figure of 1.75 m with the feet at zero, facing X with Y to its left.
export const outfits = [
  {
    name: "Clásico",
    skin: 0xd9a383,
    hair: 0x2b1c15,
    shirt: 0xe9e4da,
    vest: 0x1d2329,
    trousers: 0x23272e,
    tie: 0xa3242c,
    style: "short",
  },
  {
    name: "Burdeos",
    skin: 0x8a5a3e,
    hair: 0x17110f,
    shirt: 0xf0e2c8,
    vest: 0x6d1f2f,
    trousers: 0x2b2422,
    tie: 0xd3a24a,
    style: "tail",
  },
  {
    name: "Azul",
    skin: 0xecc2a4,
    hair: 0x9a5a2c,
    shirt: 0x5d8fc2,
    vest: 0x26344f,
    trousers: 0x3a3f4a,
    tie: 0xe8e3d6,
    style: "beard",
  },
  {
    name: "Verde",
    skin: 0xb77f5c,
    hair: 0x241a17,
    shirt: 0x25282b,
    vest: 0x1f6b51,
    trousers: 0x4a4238,
    tie: 0xe2b04a,
    style: "cap",
  },
] as const;

export const size = {
  hip: 0.09,
  pelvis: 0.93,
  waist: 1.08,
  neck: 1.46,
  shoulder: 0.175,
  shoulderHeight: 1.415,
  upperArm: 0.29,
  forearm: 0.265,
  thigh: 0.43,
  shin: 0.42,
  ankle: 0.08,
};
const sides = [1, -1] as const;
const diagonal = Math.SQRT1_2;
const arm = (s: number, l: number): Point => [
  0,
  s * (size.shoulder + l * diagonal),
  size.shoulderHeight - l * diagonal,
];
const leg = (s: number, z: number): Point => [0, s * size.hip, z];
const knee = size.pelvis - size.thigh;
// 0 pelvis, 1 chest, 2 head, then left and right of each limb.
export const bones: Bone[] = [
  { a: [0, 0, size.pelvis], b: [0, 0, size.waist] },
  { a: [0, 0, size.waist], b: [0, 0, size.neck] },
  { a: [0, 0, size.neck], b: [0, 0, size.neck + 0.25] },
  ...sides.map((s) => ({ a: arm(s, 0), b: arm(s, size.upperArm) })),
  ...sides.map((s) => ({
    a: arm(s, size.upperArm),
    b: arm(s, size.upperArm + size.forearm),
  })),
  ...sides.map((s) => ({ a: leg(s, size.pelvis), b: leg(s, knee) })),
  ...sides.map((s) => ({ a: leg(s, knee), b: leg(s, size.ankle) })),
  ...sides.map((s) => ({
    a: leg(s, size.ankle),
    b: [0.15, s * size.hip, size.ankle - 0.045] as Point,
  })),
];
export const limb = {
  pelvis: 0,
  chest: 1,
  head: 2,
  upperArm: 3,
  forearm: 5,
  thigh: 7,
  shin: 9,
  foot: 11,
};
// Every bone except the feet keeps the left side as its reference. The arms
// use the forward direction, which stays clear of their own axis.
export const references: Point[] = bones.map((_, i) =>
  i >= limb.upperArm && i < limb.thigh ? [1, 0, 0] : [0, 1, 0],
);
const sleeve = (s: number) => [
  cone(arm(s, 0), arm(s, size.upperArm), 0.056, 0.045),
  cone(
    arm(s, size.upperArm),
    arm(s, size.upperArm + size.forearm - 0.02),
    0.045,
    0.033,
  ),
];
const eyeHeight = 1.638;
const trunk = (s: number) => [
  cone(leg(s, 0.9), leg(s, knee), 0.092, 0.066),
  cone(leg(s, knee), leg(s, 0.07), 0.066, 0.056),
];
const seat = [
  cone([0, 0, 0.96], [0, 0, 1.02], 0.118, 0.116, [0.92, 1.2, 1]),
  cone([-0.012, -0.055, 0.93], [-0.012, 0.055, 0.93], 0.112),
];
const cloth = { blend: 0.03, cell: 0.022 };
// The trousers on their own, for whoever lowers them: two legs and the waist.
export const trouserBones: Bone[] = [
  ...sides.map((s) => ({ a: leg(s, size.pelvis), b: leg(s, size.ankle) })),
  { a: leg(1, 0.95), b: leg(-1, 0.95) },
];
export const trouserParts = (index: number): Part[] => [
  {
    color: (outfits[index] ?? outfits[0]).trousers,
    bones: [0, 1, 2],
    soft: 0.09,
    mold: { cones: [...seat, ...sides.flatMap(trunk)], ...cloth },
  },
];
// Boxers with hearts and bare legs.
function underwear(
  skin: number,
  part: (c: number, use: number[], soft: number, mold: Part["mold"]) => Part,
): Part[] {
  const hearts: [number, number, number, number][] = [];
  for (const [y, z] of [
    [0.06, 0.93],
    [-0.07, 0.9],
    [0.1, 0.8],
    [-0.105, 0.76],
    [0.0, 0.99],
    [0.055, 0.73],
    [-0.05, 0.81],
  ] as const)
    hearts.push([1, y, z, 0], [-1, -y, z, 0]);
  const at = (front: number, y: number, z: number): Point => {
    // Surface of the boxers at that height, seen from the front or the back.
    const thigh = z < 0.86,
      r = thigh ? 0.087 : 0.109,
      center = thigh
        ? Math.sign(y || 1) * size.hip
        : Math.max(-0.06, Math.min(0.06, y));
    const depth = Math.sqrt(Math.max(0.0009, r * r - (y - center) ** 2));
    return [front * depth - 0.004, y, z];
  };
  return [
    part(skin, [7, 8, 9, 10], 0.07, {
      cones: sides.flatMap((s) => [
        cone(leg(s, 0.77), leg(s, knee + 0.03), 0.071, 0.052),
        cone(leg(s, knee + 0.03), leg(s, knee - 0.12), 0.05, 0.053),
        cone(leg(s, knee - 0.12), leg(s, 0.09), 0.053, 0.036),
      ]),
      blend: 0.03,
      cell: 0.024,
    }),
    part(0xf6f1e4, [0, 7, 8], 0.09, {
      cones: [
        cone([0, 0, 0.96], [0, 0, 1.02], 0.112, 0.11, [0.92, 1.2, 1]),
        cone([-0.01, -0.055, 0.93], [-0.01, 0.055, 0.93], 0.107),
        ...sides.map((s) => cone(leg(s, 0.9), leg(s, 0.7), 0.09, 0.087)),
      ],
      blend: 0.03,
      cell: 0.024,
    }),
    ...hearts.map(([front, y, z]) => {
      const p = at(front, y, z);
      const lobe = (s: number): Point => [
        p[0],
        p[1] + s * 0.0085,
        p[2] + 0.006,
      ];
      return part(0xd8263f, [0, 7, 8], 0.09, {
        cones: [
          ...sides.map((s) =>
            cone(lobe(s), [p[0], p[1], p[2] - 0.014], 0.0105, 0.004),
          ),
        ],
        blend: 0.002,
        cell: 0.0062,
      });
    }),
  ];
}
// The sculptor samples these folds and locks only while building the mesh.
const bell = (x: number) => Math.exp(-x * x);
const locks = (x: number, y: number, z: number) =>
  Math.sin(280 * (y + 0.32 * x + 0.026 * Math.sin(32 * z + 13 * x)));
const pleats = (x: number, y: number, z: number) => {
  const arm = Math.abs(y) > 0.17;
  const at = arm ? Math.abs(y) - 0.38 : z - 0.46;
  return 0.0028 * Math.sin(125 * at + 30 * x + 12 * z) * bell(at / 0.105);
};
export function bodyParts(index: number, bare = false): Part[] {
  const o = outfits[index] ?? outfits[0];
  const part = (
    color: number,
    use: number[],
    soft: number,
    mold: Part["mold"],
  ): Part => {
    const piece: Part = { color, bones: use, soft, mold };
    if (color === o.skin)
      piece.shade = (x, y, z, nz) => {
        const eye =
          bell((Math.abs(y) - 0.031) / 0.019) * bell((z - eyeHeight) / 0.013);
        const beard = o.style === "tail" ? 0 : 0.24 * bell((z - 1.553) / 0.034);
        return (
          0.87 +
          0.14 * nz -
          (x > 0.04 ? 0.4 * eye + beard : 0) -
          0.31 * bell((z - 1.514) / 0.026)
        );
      };
    if (color === o.hair) {
      piece.shade = (x, y, z, nz) => 0.98 + 0.44 * locks(x, y, z) + 0.25 * nz;
      if (mold.cell >= 0.006)
        mold.relief = (x, y, z) => 0.0016 * locks(x, y, z);
    }
    if (color === o.shirt || color === o.trousers) {
      piece.shade = (x, y, z, nz) =>
        0.89 + 0.12 * nz + 24 * pleats(x, y, z) - 0.2 * bell((z - 1.43) / 0.05);
      if (use.length > 2) mold.relief = pleats;
    }
    if (color === o.vest)
      piece.shade = (x, y, z, nz) =>
        0.96 +
        0.15 * nz +
        0.12 * Math.cos(155 * y + 3 * x) -
        0.35 * bell((Math.abs(y) - 0.14) / 0.035) * bell((z - 1.32) / 0.1);
    return piece;
  };
  const head = [limb.head];
  const skull = (grow: number) =>
    ball([-0.006, 0, 1.655], 0.09 + grow, [1.08, 0.86, 1.1]);
  const dark = 0x1a1512;
  const parts = [
    part(o.shirt, [0, 1, 3, 4, 5, 6], 0.075, {
      cones: [
        cone([0, 0, 1.0], [0, 0, 1.3], 0.106, 0.13, [0.86, 1.14, 1]),
        cone([-0.01, -0.12, 1.395], [-0.01, 0.12, 1.395], 0.074),
        cone([-0.006, 0, 1.43], [0.004, 0, 1.485], 0.066, 0.055),
        ...sides.flatMap(sleeve),
      ],
      blend: 0.05,
      cell: 0.02,
    }),
    part(o.vest, [0, 1, 3, 4, 5, 6], 0.075, {
      cones: [
        cone([0, 0, 0.985], [0, 0, 1.3], 0.124, 0.143, [0.87, 1.19, 1]),
        cone([-0.008, -0.09, 1.395], [-0.008, 0.09, 1.395], 0.084),
        ...sides.map((s) =>
          cone(
            [0, s * 0.085, 1.32],
            [0, s * 0.089, 1.43],
            0.081,
            0.058,
            [1.12, 0.8, 1],
          ),
        ),
      ],
      cuts: [
        cone([0.17, 0, 1.18], [0.115, 0, 1.5], 0.012, 0.085),
        ball([0, 0, 1.55], 0.115),
      ],
      blend: 0.045,
      cell: 0.0145,
    }),
    // Preserve sleeve volume where the bent elbow compresses the skin.
    ...sides.map((s, i) =>
      part(o.shirt, [limb.upperArm + i], 0.01, {
        cones: [ball(arm(s, size.upperArm), 0.044)],
        blend: 0.002,
        cell: 0.0095,
      }),
    ),
    // Waistcoat buttons follow the taper of the chest.
    part(0xc6aa73, [0, 1], 0.075, {
      cones: [1.06, 1.115, 1.17, 1.225].map((z) =>
        ball([0.108 + 0.055 * (z - 0.985), 0, z], 0.0075, [0.65, 1, 1]),
      ),
      blend: 0.001,
      cell: 0.004,
    }),
    // Folded shirt collar and turned cuffs.
    part(o.shirt, [limb.chest], 0.01, {
      cones: sides.map((s) =>
        cone(
          [0.038, s * 0.049, 1.483],
          [0.079, s * 0.046, 1.415],
          0.022,
          0.006,
          [0.7, 1.15, 1],
        ),
      ),
      blend: 0.002,
      cell: 0.006,
    }),
    ...sides.map((s, i) =>
      part(o.shirt, [limb.forearm + i], 0.01, {
        cones: [cone(arm(s, 0.501), arm(s, 0.528), 0.039, 0.037)],
        blend: 0.002,
        cell: 0.008,
      }),
    ),
    ...(bare
      ? underwear(o.skin, part)
      : [
          part(o.trousers, [0, 7, 8, 9, 10], 0.09, {
            cones: [...seat, ...sides.flatMap(trunk)],
            ...cloth,
          }),
        ]),
    ...sides.map((s, i) =>
      part(dark, [limb.foot + i], 0.05, {
        cones: [
          cone(
            [-0.045, s * size.hip, 0.04],
            [0.15, s * (size.hip + 0.012), 0.032],
            0.047,
            0.042,
            [1, 0.95, 0.8],
          ),
          ball([0.0, s * size.hip, 0.07], 0.045),
        ],
        blend: 0.04,
        cell: 0.012,
      }),
    ),
    part(o.skin, [limb.chest, limb.head], 0.05, {
      cones: [
        cone([-0.008, 0, 1.44], [-0.004, 0, 1.56], 0.05, 0.048),
        skull(0),
        // Jaw, chin, cheekbones, nose bridge and nostrils.
        cone(
          [0.01, 0, 1.604],
          [0.028, 0, 1.569],
          0.066,
          0.052,
          [1.02, 1.07, 0.72],
        ),
        ball([0.056, 0, 1.553], 0.028, [1, 1.25, 0.84]),
        ball([0.055, 0, 1.58], 0.03, [1.02, 1.46, 1.07]),
        cone([0.083, 0, 1.653], [0.101, 0, 1.605], 0.0075, 0.011),
        ...sides.flatMap((s) => [
          ball([0.09, s * 0.01, 1.602], 0.008),
          ball([0.042, s * 0.033, 1.611], 0.038, [1, 0.91, 1.08]),
          cone(
            [0.074, 0.014 * s, 1.654],
            [0.061, s * 0.05, 1.655],
            0.014,
            0.012,
          ),
          ball([-0.003, s * 0.078, 1.62], 0.021, [0.76, 0.49, 1.38]),
        ]),
      ],
      cuts: sides.flatMap((s) => [
        ball([0.091, 0.032 * s, eyeHeight], 0.012, [1, 1.32, 0.72]),
        ball([0.002, s * 0.09, 1.621], 0.012, [0.77, 0.75, 1.3]),
      ]),
      blend: 0.016,
      cell: 0.0076,
    }),
    part(0xe6ded1, head, 0.01, {
      cones: sides.map((s) =>
        ball([0.077, s * 0.031, eyeHeight], 0.012, [1, 1.19, 0.48]),
      ),
      blend: 0.001,
      cell: 0.0038,
    }),
    // Curved lids meet at the corners of each eye.
    part(o.skin, head, 0.01, {
      cones: sides.flatMap((s) => [
        cone(
          [0.081, s * 0.017, 1.638],
          [0.085, s * 0.031, 1.644],
          0.002,
          0.003,
        ),
        cone(
          [0.085, s * 0.031, 1.644],
          [0.077, s * 0.046, 1.639],
          0.003,
          0.002,
        ),
        cone(
          [0.08, s * 0.018, 1.637],
          [0.084, s * 0.031, 1.633],
          0.002,
          0.0026,
        ),
        cone(
          [0.084, s * 0.031, 1.633],
          [0.077, s * 0.046, 1.639],
          0.0026,
          0.002,
        ),
      ]),
      blend: 0.001,
      cell: 0.0021,
    }),
    part(index === 2 ? 0x385656 : 0x4a3227, head, 0.01, {
      cones: sides.map((s) =>
        ball([0.086, s * 0.0317, eyeHeight + 0.0006], 0.0056, [0.75, 1, 0.89]),
      ),
      blend: 0.001,
      cell: 0.0024,
    }),
    part(dark, head, 0.01, {
      cones: sides.map((s) =>
        ball([0.089, s * 0.0317, eyeHeight + 0.0006], 0.0032, [0.63, 1, 1]),
      ),
      blend: 0.001,
      cell: 0.0017,
    }),
    part(0xfff6e6, head, 0.01, {
      cones: sides.map((s) =>
        ball([0.0904, s * 0.03 - 0.0015, eyeHeight + 0.0015], 0.0011),
      ),
      blend: 0.0001,
      cell: 0.0009,
    }),
    part(o.hair, head, 0.01, {
      cones: sides.flatMap((s) => [
        cone(
          [0.088, s * 0.014, 1.653],
          [0.085, s * 0.036, 1.655],
          0.0034,
          0.0039,
        ),
        cone(
          [0.085, s * 0.036, 1.655],
          [0.074, s * 0.053, 1.651],
          0.0039,
          0.0018,
        ),
      ]),
      blend: 0.002,
      cell: 0.003,
    }),
    part(0x8c5548, head, 0.01, {
      cones: sides.flatMap((s) => [
        cone(
          [0.088, s * 0.005, 1.578],
          [0.084, s * 0.022, 1.575],
          0.003,
          0.002,
        ),
        cone([0.088, 0, 1.573], [0.084, s * 0.02, 1.575], 0.003, 0.0017),
      ]),
      blend: 0.002,
      cell: 0.0024,
    }),
    part(0x522e27, head, 0.01, {
      cones: sides.map((s) =>
        cone([0.091, 0, 1.575], [0.085, s * 0.021, 1.575], 0.0014, 0.001),
      ),
      blend: 0.001,
      cell: 0.0016,
    }),
    // Pocket piping and a folded silk handkerchief.
    part(o.tie, [1, 3], 0.075, {
      cones: [
        cone([0.119, 0.045, 1.337], [0.102, 0.099, 1.346], 0.006, 0.006),
        cone([0.111, 0.072, 1.34], [0.111, 0.077, 1.36], 0.012, 0.003),
      ],
      blend: 0.002,
      cell: 0.004,
    }),
    part(o.tie, [limb.chest], 0.01, {
      cones: [
        cone([0.077, 0, 1.448], [0.071, 0.042, 1.45], 0.006, 0.017),
        cone([0.077, 0, 1.448], [0.071, -0.042, 1.45], 0.006, 0.017),
        ball([0.085, 0, 1.448], 0.012),
      ],
      blend: 0.003,
      cell: 0.006,
    }),
  ];
  const face = [
    cone([0.1, 0, 1.565], [0.108, 0, 1.655], 0.055, 0.06, [1, 1.1, 1]),
  ];
  if (o.style === "cap")
    parts.push(
      part(o.vest, head, 0.01, {
        cones: [
          ball([-0.008, 0, 1.683], 0.095, [1.1, 0.92, 0.9]),
          cone([0.07, 0, 1.692], [0.135, 0, 1.68], 0.07, 0.052, [1, 1, 0.12]),
        ],
        cuts: [
          cone([0.02, 0, 1.575], [0.03, 0, 1.6], 0.085, 0.085, [1.3, 1.3, 1]),
        ],
        blend: 0.012,
        cell: 0.0095,
      }),
      part(o.hair, head, 0.01, {
        cones: [skull(0.0045)],
        cuts: [...face, ball([0.05, 0, 1.58], 0.09, [1, 1.3, 1])],
        blend: 0.01,
        cell: 0.0095,
      }),
    );
  else
    parts.push(
      part(o.hair, head, 0.01, {
        cones: [
          ball([-0.016, 0, 1.668], 0.096, [1.08, 0.9, 1.08]),
          ...sides.map((s) =>
            cone(
              [0.029, 0.065 * s, 1.68],
              [0.026, 0.069 * s, 1.62],
              0.021,
              0.007,
            ),
          ),
          cone([0.062, -0.037, 1.704], [0.057, 0.02, 1.73], 0.025, 0.031),
          cone([0.045, -0.03, 1.735], [0.06, 0.035, 1.728], 0.024, 0.02),
          ...(o.style === "tail"
            ? [
                ball([-0.118, 0, 1.69], 0.03),
                cone([-0.13, 0, 1.68], [-0.145, 0, 1.52], 0.03, 0.012),
              ]
            : []),
        ],
        cuts: [
          ...face,
          ball([0.045, 0, 1.575], 0.088, [1, 1.35, 1]),
          ball([0, 0, 1.5], 0.09),
        ],
        blend: 0.025,
        cell: 0.0088,
      }),
    );
  if (o.style === "beard")
    parts.push(
      part(o.hair, head, 0.01, {
        cones: [ball([0.028, 0, 1.57], 0.0605, [1.03, 0.97, 0.95])],
        cuts: [
          ball([0.1, 0, 1.6], 0.034, [1, 1.1, 1]),
          ball([-0.02, 0, 1.5], 0.062),
        ],
        blend: 0.01,
        cell: 0.006,
      }),
    );
  return parts;
}
// Sleeve of the player's own front arm, seen from the first person.
export const sleeveBones: Bone[] = [
  { a: [-size.upperArm, 0, 0], b: [0, 0, 0] },
  { a: [0, 0, 0], b: [size.forearm, 0, 0] },
];
export function sleeveParts(index: number): Part[] {
  const o = outfits[index] ?? outfits[0];
  return [
    {
      color: o.shirt,
      bones: [0, 1],
      soft: 0.05,
      mold: {
        cones: [
          cone([-size.upperArm, 0, 0], [0, 0, 0], 0.054, 0.043),
          cone([0, 0, 0], [size.forearm - 0.03, 0, 0], 0.043, 0.034),
          cone(
            [size.forearm - 0.045, 0, 0],
            [size.forearm - 0.022, 0, 0],
            0.036,
            0.036,
          ),
        ],
        blend: 0.006,
        cell: 0.0095,
      },
    },
  ];
}
