import * as T from "three";
import { ball, type Cone, cone, type Point, sculpt } from "./sculpt.js";

// The people who watch from their seats, sculpted like the players. It takes
// seconds, so tools/crowd.mjs does it once and the game loads the result. In
// metres, with Z up, looking towards +X and with the feet at zero.
export type Part =
  "skin" | "top" | "legs" | "shoes" | "hair" | "white" | "dark" | "cap";
export type Piece = {
  part: Part;
  position: number[];
  normal: number[];
  index: number[];
};
type Pose = {
  // Shoulders and head move forward with it.
  lean: number;
  elbows: readonly [Point, Point];
  hands: readonly [Point, Point];
  phone?: true;
  // Legs crossed, one over the other.
  crossed?: true;
};
const both = (x: number, y: number, z: number): [Point, Point] => [
  [x, -y, z],
  [x, y, z],
];
export const poses: readonly Pose[] = [
  // Hands on the thighs.
  { lean: 0.02, elbows: both(0.05, 0.265, 0.7), hands: both(0.31, 0.12, 0.6) },
  // Arms folded.
  {
    lean: -0.02,
    elbows: both(0.12, 0.235, 0.73),
    hands: [
      [0.2, 0.13, 0.84],
      [0.23, -0.12, 0.8],
    ],
  },
  // Elbows on the knees, following every shot.
  {
    lean: 0.27,
    elbows: both(0.42, 0.17, 0.63),
    hands: both(0.59, 0.035, 0.76),
  },
  // Clapping.
  {
    lean: 0.05,
    elbows: both(0.16, 0.225, 0.76),
    hands: both(0.37, 0.03, 0.97),
  },
  // Filming with the phone.
  {
    lean: 0.02,
    elbows: both(0.17, 0.2, 0.83),
    hands: both(0.34, 0.045, 1.1),
    phone: true,
  },
  // Arms up.
  { lean: 0, elbows: both(0.05, 0.33, 1.16), hands: both(0.1, 0.27, 1.43) },
  // Chin on the hand, legs crossed.
  {
    lean: 0.1,
    elbows: [
      [0.27, -0.12, 0.72],
      [0.14, 0.24, 0.74],
    ],
    hands: [
      [0.2, -0.035, 1.01],
      [0.29, -0.05, 0.68],
    ],
    crossed: true,
  },
];
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
function shape(
  part: Part,
  cones: Cone[],
  cell: number,
  blend: number,
  cuts?: Cone[],
  relief?: (x: number, y: number, z: number) => number,
): Piece {
  return {
    part,
    ...sculpt({
      cones,
      cell,
      blend,
      ...(cuts ? { cuts } : {}),
      ...(relief ? { relief } : {}),
    }),
  };
}
// From the neck down.
export function body(pose: Pose, k: number, sleeves: boolean): Piece[] {
  const { lean, elbows, hands } = pose;
  const chest: Point = [lean * 0.72 - 0.02, 0, 0.9 - 0.1 * lean],
    neck: Point = [lean + 0.0, 0, 1.06 - 0.22 * lean];
  const top: Cone[] = [
    cone([-0.02, -0.05, 0.56], [-0.02, 0.05, 0.56], 0.125),
    cone([-0.01, 0, 0.62], chest, 0.135, 0.14, [0.86, 1.1, 1]),
    cone([chest[0], -0.075, chest[2]], [chest[0], 0.075, chest[2]], 0.115),
    cone(mix(chest, neck, 0.55), neck, 0.085, 0.058),
    // Collar.
    cone(
      [neck[0] - 0.012, 0, neck[2] + 0.004],
      [neck[0] + 0.012, 0, neck[2] - 0.004],
      0.06,
    ),
  ];
  const skin: Cone[] = [
    cone(
      [neck[0] - 0.005, 0, neck[2] - 0.02],
      [neck[0] + 0.012, 0, neck[2] + 0.1],
      0.05,
      0.046,
    ),
  ];
  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1,
      shoulder: Point = [chest[0] - 0.005, s * 0.172, chest[2] + 0.052],
      elbow = elbows[i],
      hand = hands[i],
      wrist = mix(hand, elbow, 0.22);
    top.push(
      cone([chest[0], s * 0.07, chest[2] + 0.055], shoulder, 0.07, 0.056),
      cone(mix(chest, neck, 0.8), shoulder, 0.045, 0.046),
      cone(
        shoulder,
        sleeves ? elbow : mix(shoulder, elbow, 0.62),
        0.058,
        sleeves ? 0.045 : 0.053,
      ),
    );
    if (sleeves) top.push(cone(elbow, wrist, 0.044, 0.034));
    else
      skin.push(
        cone(mix(shoulder, elbow, 0.55), elbow, 0.04, 0.036),
        cone(elbow, wrist, 0.037, 0.026),
      );
    // A palm, with its fingers together and the thumb apart.
    const d: Point = [
        hand[0] - elbow[0],
        hand[1] - elbow[1],
        hand[2] - elbow[2],
      ],
      l = Math.hypot(...d) || 1,
      tip: Point = [
        hand[0] + (d[0] / l) * 0.075,
        hand[1] + (d[1] / l) * 0.075,
        hand[2] + (d[2] / l) * 0.075,
      ];
    skin.push(
      cone(wrist, hand, 0.024, 0.03),
      cone(hand, tip, 0.031, 0.017),
      cone(
        hand,
        [hand[0] + 0.03, hand[1] - s * 0.032, hand[2] + 0.028],
        0.017,
        0.011,
      ),
    );
  }
  const legs: Cone[] = [
      cone(
        [-0.02, -0.07, 0.53],
        [-0.02, 0.07, 0.53],
        0.125,
        0.125,
        [1, 1, 0.8],
      ),
    ],
    shoes: Cone[] = [];
  for (const s of [-1, 1]) {
    const over = pose.crossed && s > 0;
    const knee: Point = over ? [0.45, -0.02, 0.6] : [0.45, s * 0.115, 0.5],
      ankle: Point = over
        ? [0.58, -0.15, 0.27]
        : [0.42 + 0.02 * s, s * 0.115, 0.1];
    legs.push(
      cone([0, s * 0.085, 0.53], knee, 0.092, 0.066),
      cone(knee, ankle, 0.064, 0.047),
    );
    const toe: Point = over
      ? [ankle[0] + 0.17, ankle[1] - 0.03, ankle[2] - 0.02]
      : [ankle[0] + 0.18, ankle[1] + 0.02 * s, 0.035];
    shoes.push(
      cone(
        [ankle[0] - 0.02, ankle[1], ankle[2] - 0.055],
        toe,
        0.045,
        0.036,
        [1, 0.95, 1],
      ),
    );
  }
  // Folds of the cloth.
  const folds = (x: number, y: number, z: number) =>
    0.0035 *
    Math.sin(38 * z + 22 * x + 9 * Math.sin(17 * y)) *
    Math.sin(31 * y + 6);
  const out = [
    shape("top", top, 0.024 * k, 0.05, undefined, folds),
    shape("skin", skin, 0.0135 * k, 0.018),
    shape("legs", legs, 0.027 * k, 0.045, undefined, folds),
    shape("shoes", shoes, 0.021 * k, 0.03),
  ];
  if (pose.phone) {
    const g = new T.BoxGeometry(0.009, 0.15, 0.075).rotateY(-0.12);
    g.translate(hands[0][0] + 0.05, 0, hands[0][2] + 0.04);
    out.push({
      part: "dark",
      position: [...g.getAttribute("position").array],
      normal: [...g.getAttribute("normal").array],
      index: [...(g.getIndex()?.array ?? [])],
    });
    g.dispose();
  }
  return out;
}
type Hair =
  "short" | "bald" | "long" | "bun" | "curly" | "cap" | "beard" | "fringe";
export const styles: readonly Hair[] = [
  "short",
  "long",
  "beard",
  "bun",
  "curly",
  "fringe",
  "cap",
  "bald",
];
// The head, around its centre.
export function head(style: Hair, k: number): Piece[] {
  const face: Cone[] = [
    ball([-0.008, 0, 0.022], 0.094, [1.04, 0.83, 1.06]),
    cone([0.028, 0, -0.035], [0.05, 0, -0.082], 0.061, 0.034),
    cone([0.03, -0.034, -0.05], [0.03, 0.034, -0.05], 0.036),
    cone([0.088, 0, 0.012], [0.108, 0, -0.022], 0.0085, 0.0135),
    cone([0.079, -0.032, 0.03], [0.079, 0.032, 0.03], 0.0125),
    cone([0.084, -0.016, -0.05], [0.084, 0.016, -0.05], 0.0085),
    ball([-0.004, -0.08, -0.006], 0.021, [0.7, 0.42, 1.15]),
    ball([-0.004, 0.08, -0.006], 0.021, [0.7, 0.42, 1.15]),
  ];
  const out = [
    shape("skin", face, 0.0092 * k, 0.017, [
      ball([0.103, -0.031, 0.008], 0.0155),
      ball([0.103, 0.031, 0.008], 0.0155),
    ]),
  ];
  const round = (part: Part, at: Point, r: number, scale: Point) => {
    const g = new T.SphereGeometry(r, k > 1.5 ? 6 : 10, k > 1.5 ? 4 : 7).scale(
      ...scale,
    );
    g.translate(...at);
    out.push({
      part,
      position: [...g.getAttribute("position").array],
      normal: [...g.getAttribute("normal").array],
      index: [...(g.getIndex()?.array ?? [])],
    });
    g.dispose();
  };
  for (const s of [-1, 1]) {
    if (k < 1.5)
      round("white", [0.0765, s * 0.031, 0.008], 0.0125, [1, 1.15, 0.85]);
    round("dark", [0.0845, s * 0.03, 0.0075], 0.0068, [0.75, 1, 1]);
    round("hair", [0.0915, s * 0.032, 0.0295], 0.0135, [0.35, 1.15, 0.24]);
  }
  round("dark", [0.0905, 0, -0.0495], 0.0145, [0.25, 1.1, 0.13]);
  const over: Cone[] = [ball([-0.016, 0, 0.036], 0.101, [1.03, 0.89, 1.04])],
    // The face, and the ears, come out of it.
    open: Cone[] = [
      cone([0.115, 0, -0.03], [0.115, 0, 0.012], 0.078),
      cone([0.05, -0.12, -0.05], [0.05, 0.12, -0.05], 0.058),
      ball([-0.02, 0, -0.13], 0.085),
    ];
  const cell = 0.0115 * k;
  const lock = (x: number, y: number, z: number) =>
    0.0022 * Math.sin(150 * y + 40 * Math.sin(20 * x)) +
    0.0012 * Math.sin(90 * z);
  if (style === "short" || style === "beard")
    out.push(shape("hair", over, cell, 0.01, open, lock));
  if (style === "beard")
    out.push(
      shape(
        "hair",
        [
          cone([0.03, 0, -0.05], [0.052, 0, -0.09], 0.064, 0.038),
          cone([0.03, -0.04, -0.045], [0.03, 0.04, -0.045], 0.038),
        ],
        cell,
        0.012,
        [
          cone([0.1, -0.02, -0.047], [0.1, 0.02, -0.047], 0.024),
          cone([0.07, 0, 0.03], [0.09, 0, 0.0], 0.075, 0.045),
        ],
      ),
    );
  if (style === "long" || style === "fringe")
    out.push(
      shape(
        "hair",
        [
          ...over,
          cone([-0.045, -0.062, 0.02], [-0.03, -0.075, -0.17], 0.046, 0.03),
          cone([-0.045, 0.062, 0.02], [-0.03, 0.075, -0.17], 0.046, 0.03),
          cone(
            [-0.07, 0, 0.02],
            [-0.075, 0, -0.18],
            0.06,
            0.045,
            [0.8, 1.3, 1],
          ),
          ...(style === "fringe"
            ? [cone([0.066, -0.04, 0.068], [0.066, 0.04, 0.068], 0.027)]
            : []),
        ],
        cell,
        0.02,
        [
          cone(
            [0.115, 0, -0.06],
            [0.115, 0, style === "fringe" ? -0.006 : 0.014],
            0.076,
          ),
          cone([0.03, 0, -0.12], [0.03, 0, -0.22], 0.062),
        ],
        lock,
      ),
    );
  if (style === "bun")
    out.push(
      shape(
        "hair",
        [...over, ball([-0.075, 0, 0.115], 0.042)],
        cell,
        0.012,
        open,
        lock,
      ),
    );
  if (style === "curly")
    out.push(
      shape(
        "hair",
        [ball([-0.02, 0, 0.05], 0.125, [1, 0.98, 0.95])],
        cell,
        0.01,
        [
          cone([0.128, 0, -0.05], [0.128, 0, 0.01], 0.083),
          ball([0.0, 0, -0.15], 0.115),
        ],
        (x, y, z) =>
          0.008 * Math.sin(75 * x) * Math.sin(75 * y) * Math.sin(75 * z),
      ),
    );
  if (style === "cap")
    out.push(
      shape(
        "cap",
        [
          ball([-0.012, 0, 0.045], 0.103, [1.05, 0.9, 0.95]),
          cone(
            [0.09, -0.03, 0.05],
            [0.09, 0.03, 0.05],
            0.05,
            0.05,
            [1.35, 1, 0.12],
          ),
        ],
        cell * 0.85,
        0.006,
        [cone([-0.05, 0, -0.09], [0.05, 0, -0.09], 0.13, 0.13, [2, 2, 1])],
      ),
      shape("hair", [ball([-0.022, 0, 0.0], 0.094, [1, 0.9, 1])], cell, 0.01, [
        cone([0.085, 0, -0.05], [0.085, 0, 0.05], 0.09),
        ball([-0.01, 0, -0.13], 0.09),
      ]),
    );
  return out;
}
