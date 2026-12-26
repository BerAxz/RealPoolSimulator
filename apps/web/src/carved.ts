// Cues carved in relief, after the ways of working of those who make them by
// hand: inlays with fine veneers, engraved rings, mother of pearl, carving and
// etched steel. The drawings are original. The relief is only light on the
// surface: it changes neither the thickness of a cue nor how it hits.
import {
  along,
  around,
  type C,
  grip,
  seeded,
  shape,
  sleeve,
  wood,
} from "./lathe.js";
import type { Skin, Stick } from "./sticks.js";

// Metres around and along the middle of the butt. One unit of the carving is
// as long in both directions, about a third of a millimetre.
const girth = 0.0817,
  length = 0.694,
  unit = girth / around,
  flat = (unit * along) / length,
  // From the bottom of the deepest cut to the highest point.
  depth = 0.0011;
// Units along the sleeve, behind the hand.
const butt = ((1 - sleeve) * along) / flat;

// What a cut leaves: its colour, its height from 0 to 1, how rough it is and
// whether it is metal. What is not said stays as it was.
type Look = {
  color?: string | CanvasGradient | CanvasPattern;
  high?: number;
  rough?: number;
  metal?: boolean;
};
type Point = readonly [x: number, y: number];

export class Block {
  private paint: C;
  private height: C;
  private polish: C;
  constructor(private scale: number) {
    const sheet = () => {
      const canvas = document.createElement("canvas");
      canvas.width = around * scale;
      canvas.height = along * scale;
      const c = canvas.getContext("2d", { willReadFrequently: true });
      if (!c) throw Error("Canvas 2D");
      c.translate(0, canvas.height);
      c.scale(scale, -scale);
      c.lineJoin = c.lineCap = "round";
      return c;
    };
    this.paint = sheet();
    this.height = sheet();
    this.polish = sheet();
    this.lay({ high: 0.5, rough: 0.35 }, (c) =>
      c.fillRect(0, 0, around, along),
    );
  }
  private get layers() {
    return [this.paint, this.height, this.polish];
  }
  lay({ color, high, rough, metal = false }: Look, draw: (c: C) => void) {
    const with_ = (c: C, style: NonNullable<Look["color"]>) => {
      c.fillStyle = c.strokeStyle = style;
      draw(c);
    };
    if (color !== undefined) with_(this.paint, color);
    if (high !== undefined) {
      const k = Math.round(255 * high);
      with_(this.height, `rgb(${k},${k},${k})`);
    }
    if (rough !== undefined)
      with_(
        this.polish,
        `rgb(0,${Math.round(255 * rough)},${metal ? 255 : 0})`,
      );
  }
  // Around a point of the butt, in units. What crosses the seam appears again
  // on the other side.
  at(x: number, y: number, draw: () => void) {
    for (const shift of [-around, 0, around]) {
      for (const c of this.layers) {
        c.save();
        c.translate(x + shift, y * along);
        c.scale(1, flat);
      }
      draw();
      for (const c of this.layers) c.restore();
    }
  }
  // Only between two heights of the butt, starting to count at the first.
  field(from: number, to: number, draw: () => void) {
    for (const c of this.layers) {
      c.save();
      c.beginPath();
      c.rect(0, from * along, around, (to - from) * along);
      c.clip();
    }
    this.at(0, from, draw);
    for (const c of this.layers) c.restore();
  }
  ground(from: number, to: number, look: Look) {
    this.lay(look, (c) =>
      c.fillRect(0, from * along, around, (to - from) * along),
    );
  }
  // Fibres of the wood, painted and barely cut.
  grain(from: number, to: number, dark: string, seed: number) {
    wood(this.paint, from, to, dark, seed);
  }
  finish(): Skin {
    const w = around * this.scale,
      h = along * this.scale;
    const pixels = (c: C) => c.getImageData(0, 0, w, h);
    const raw = pixels(this.height).data;
    let high: Float32Array<ArrayBufferLike> = new Float32Array(w * h);
    for (let i = 0; i < high.length; i++)
      high[i] = (raw[4 * i] as number) / 255;
    // The tool leaves no sharp steps.
    high = soften(soften(high, w, h, this.scale), w, h, 1);
    const wide = soften(high, w, h, 5 * this.scale);
    const paint = pixels(this.paint),
      normal = this.paint.createImageData(w, h);
    const across = depth / ((2 * girth) / w),
      down = depth / ((2 * length) / h);
    for (let y = 0, i = 0; y < h; y++) {
      const above = y ? -w : 0,
        below = y < h - 1 ? w : 0;
      for (let x = 0; x < w; x++, i++) {
        const left = high[x ? i - 1 : i + w - 1] as number,
          right = high[x < w - 1 ? i + 1 : i - w + 1] as number;
        const nx = (left - right) * across,
          ny =
            ((high[i + below] as number) - (high[i + above] as number)) * down,
          size = 127 / Math.hypot(nx, ny, 1);
        normal.data[4 * i] = 128 + nx * size;
        normal.data[4 * i + 1] = 128 + ny * size;
        normal.data[4 * i + 2] = 128 + size;
        normal.data[4 * i + 3] = 255;
        // Wax and time darken what is low and wear bright what is high.
        const rise = (high[i] as number) - (wide[i] as number),
          tone = rise < 0 ? Math.max(0.34, 1 + 3.4 * rise) : 1 + 0.55 * rise;
        for (let k = 0; k < 3; k++)
          paint.data[4 * i + k] = (paint.data[4 * i + k] as number) * tone;
      }
    }
    this.paint.putImageData(paint, 0, 0);
    this.height.putImageData(normal, 0, 0);
    return {
      map: this.paint.canvas,
      relief: { normal: this.height.canvas, finish: this.polish.canvas },
    };
  }
}
// Mean of the neighbours, first around the cue and then along it.
function soften(from: Float32Array, w: number, h: number, r: number) {
  const rows = new Float32Array(w * h),
    out = new Float32Array(w * h),
    n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += from[row + ((x + w) % w)] as number;
    for (let x = 0; x < w; x++) {
      rows[row + x] = sum / n;
      sum +=
        (from[row + ((x + r + 1) % w)] as number) -
        (from[row + ((x - r + w) % w)] as number);
    }
  }
  const clamp = (y: number) => Math.min(h - 1, Math.max(0, y)) * w;
  const sums = new Float32Array(w);
  for (let y = -r; y <= r; y++)
    for (let x = 0, row = clamp(y); x < w; x++)
      (sums[x] as number) += rows[row + x] as number;
  for (let y = 0; y < h; y++) {
    const next = clamp(y + r + 1),
      last = clamp(y - r);
    for (let x = 0; x < w; x++) {
      out[y * w + x] = (sums[x] as number) / n;
      (sums[x] as number) +=
        (rows[next + x] as number) - (rows[last + x] as number);
    }
  }
  return out;
}

const silver = { color: "#d9dde0", rough: 0.24, metal: true },
  gold = { color: "#f0c25a", rough: 0.24, metal: true };
const circle = (c: C, x: number, y: number, r: number) => {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
};
const line = (c: C, points: readonly Point[], width: number) => {
  c.lineWidth = width;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
};
const polygon = (points: readonly Point[]) => (c: C) =>
  shape(c, c.fillStyle as string, points as [number, number][]);

// A facetted stone: every step inwards is higher.
function gem(b: Block, look: Look, w: number, h: number, from = 0.5, to = 0.9) {
  b.lay(
    { color: "#0b0807", high: from - 0.12 },
    polygon(lozenge(w + 3, h + 6)),
  );
  for (let i = 0; i < 6; i++) {
    const k = 1 - i / 6;
    b.lay(
      { ...(i ? {} : look), high: from + ((to - from) * i) / 5 },
      polygon(lozenge(w * k, h * k)),
    );
  }
}
const lozenge = (w: number, h: number): Point[] => [
  [-w, 0],
  [0, -h],
  [w, 0],
  [0, h],
];
// Long spliced points from the grip towards the tip, one inside another.
function spikes(
  b: Block,
  looks: readonly Look[],
  count: number,
  tip: number,
  turn = 0,
) {
  const wide = around / count / 2;
  for (let i = 0; i < count; i++)
    b.at((2 * i + 1 + turn) * wide, grip, () => {
      const far = ((grip - tip) * along) / flat;
      for (const [n, look] of looks.entries()) {
        const k = 1 - n * 0.17;
        b.lay(
          look,
          polygon([
            [-wide * k, 0],
            [0, -far * (1 - n * 0.09)],
            [wide * k, 0],
          ]),
        );
      }
    });
}
// A ring of metal with work along its middle.
function ring(
  b: Block,
  at: number,
  look: Look,
  work: "beads" | "checks" | "rope" | "plain",
  dark = "#120d0b",
  thick = 26,
) {
  b.at(0, at, () => {
    const slab = (color: Look, half: number) =>
      b.lay(color, (c) => c.fillRect(0, -half, around, 2 * half));
    slab({ color: dark, high: 0.3, rough: 0.5 }, thick / 2 + 3);
    slab({ ...look, high: 0.78 }, thick / 2);
    if (work === "plain") return;
    slab({ color: dark, high: 0.42, rough: 0.5 }, thick / 2 - 5);
    const count = work === "checks" ? 16 : 20,
      step = around / count,
      half = thick / 2 - 6.5;
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * step;
      if (work === "beads")
        for (const [r, high] of [
          [half, 0.6],
          [0.7 * half, 0.78],
          [0.35 * half, 0.86],
        ] as const)
          b.lay({ ...look, high }, (c) => {
            circle(c, x, 0, r);
            c.fill();
          });
      else if (work === "checks")
        b.lay({ ...look, high: 0.74 }, (c) =>
          c.fillRect(x - step / 2, i % 2 ? -half : 0, step, half),
        );
      else
        for (const [width, high] of [
          [8, 0.6],
          [4, 0.8],
        ] as const)
          b.lay({ ...look, high }, (c) =>
            line(
              c,
              [
                [x - 5, half],
                [x + 5, -half],
              ],
              width,
            ),
          );
    }
  });
}
function rings(
  b: Block,
  ...how: Parameters<typeof ring> extends [Block, number, ...infer Rest]
    ? Rest
    : never
) {
  for (const y of [0.016, grip, sleeve, 0.984]) ring(b, y, ...how);
}
// The grip: grained leather sewn along one side.
function leather(b: Block, color: string, thread: string) {
  b.ground(grip, sleeve, { color, high: 0.48, rough: 0.66 });
  const rand = seeded(41),
    size = ((sleeve - grip) * along) / flat;
  b.field(grip, sleeve, () => {
    for (let i = 0; i < 1500; i++) {
      const x = rand() * around,
        y = rand() * size,
        r = 2.4 + 2.8 * rand();
      b.lay({ high: 0.5 + 0.13 * rand() }, (c) => {
        circle(c, x, y, r);
        c.fill();
      });
    }
    b.lay({ color: "#00000090", high: 0.3 }, (c) => c.fillRect(-2, 0, 4, size));
    for (let y = 6; y < size; y += 15)
      for (const side of [-1, 1])
        b.lay({ color: thread, high: 0.72, rough: 0.6 }, (c) =>
          line(
            c,
            [
              [side * 8, y],
              [side * 2.5, y + 7],
            ],
            2.6,
          ),
        );
  });
}
// The grip: wound thread.
function thread(b: Block, color: string, speck: string) {
  b.ground(grip, sleeve, { color, high: 0.42, rough: 0.8 });
  const rand = seeded(77),
    size = ((sleeve - grip) * along) / flat;
  b.field(grip, sleeve, () => {
    for (let y = 0; y < size; y += 6)
      b.lay({ high: 0.62 }, (c) => c.fillRect(0, y, around, 3));
    for (let i = 0; i < 900; i++) {
      const x = rand() * around,
        y = 6 * Math.floor((rand() * size) / 6);
      b.lay({ color: speck }, (c) => c.fillRect(x, y, 5 + 7 * rand(), 3));
    }
  });
}
// The grip: crossed cuts, like the handle of a tool.
function knurl(b: Block, look: Look) {
  b.ground(grip, sleeve, { ...look, high: 0.7 });
  const size = ((sleeve - grip) * along) / flat,
    step = around / 16;
  b.field(grip, sleeve, () => {
    for (let y = -around; y < size + around; y += step)
      for (const way of [-1, 1])
        for (const [width, high] of [
          [5, 0.5],
          [2, 0.3],
        ] as const)
          b.lay({ high }, (c) =>
            line(
              c,
              [
                [0, y],
                [around, y + way * around],
              ],
              width,
            ),
          );
  });
}
// A rounded cord of changing width along a path from 0 to 1, over its own
// shadow.
function cord(
  b: Block,
  look: Look,
  path: (t: number) => readonly [x: number, y: number, r: number],
  { steps = 50, bed = "#0a0605", top = 0.92 } = {},
) {
  const dots = Array.from({ length: steps + 1 }, (_, i) => path(i / steps));
  const pass = (kind: Look, size: number, more = 0) =>
    b.lay(kind, (c) => {
      for (const [x, y, r] of dots) {
        circle(c, x, y, Math.max(0.4, r * size + more));
        c.fill();
      }
    });
  pass({ color: bed, high: 0.34, rough: 0.6 }, 1, 2.4);
  pass({ ...look, high: 0.56 }, 1);
  pass({ high: 0.56 + 0.55 * (top - 0.56) }, 0.78);
  pass({ high: 0.56 + 0.86 * (top - 0.56) }, 0.52);
  pass({ high: top }, 0.26);
}
// A leaf from its foot to its tip, with ribs cut into it.
function leaf(
  b: Block,
  look: Look,
  [x, y]: Point,
  angle: number,
  size: number,
  { bed = "#0a0605", lobes = 0 } = {},
) {
  const along = (u: number, v: number): Point => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    return [x + u * c - v * s, y + u * s + v * c];
  };
  const outline = (k: number): Point[] =>
    [1, -1].flatMap((side) => {
      const half = Array.from({ length: 19 }, (_, i): Point => {
        const t = i / 18;
        const wave = lobes ? 0.8 + 0.2 * Math.cos(2 * Math.PI * lobes * t) : 1;
        return along(
          size * (0.5 + (t - 0.5) * k),
          side * k * wave * 0.27 * size * Math.sin(Math.PI * t ** 0.75),
        );
      });
      return side > 0 ? half : half.reverse();
    });
  b.lay({ color: bed, high: 0.34, rough: 0.6 }, polygon(outline(1.13)));
  b.lay({ ...look, high: 0.6 }, polygon(outline(1)));
  b.lay({ high: 0.7 }, polygon(outline(0.72)));
  b.lay({ high: 0.8 }, polygon(outline(0.42)));
  b.lay({ high: 0.5 }, (c) => {
    line(c, [along(0.06 * size, 0), along(0.92 * size, 0)], 0.05 * size);
    for (const side of [-1, 1])
      for (const t of [0.24, 0.44, 0.64])
        line(
          c,
          [
            along(t * size, 0),
            along((t + 0.16) * size, side * 0.17 * size * (1.15 - t)),
          ],
          0.032 * size,
        );
  });
}
function rose(b: Block, x: number, y: number, r: number, dark = false) {
  const rim = dark ? "#8e1730" : "#d23a55",
    heart = dark ? "#4c0817" : "#7c1227";
  b.lay({ color: "#1c0907", high: 0.32, rough: 0.6 }, (c) => {
    circle(c, x, y, r * 1.08);
    c.fill();
  });
  // From the open petals outside to the bud.
  for (let j = 0; j < 4; j++) {
    const far = r * (0.55 - 0.16 * j),
      size = r * (0.5 - 0.085 * j),
      count = 5 - (j > 1 ? 1 : 0) - (j > 2 ? 1 : 0),
      base = 0.52 + 0.1 * j;
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * (i + 0.45 * j)) / count + 0.4,
        px = x + far * Math.sin(a),
        py = y - far * Math.cos(a);
      const petal = (look: Look, k: number, back: number) =>
        b.lay(look, (c) => {
          circle(c, px - back * Math.sin(a), py + back * Math.cos(a), size * k);
          c.fill();
        });
      petal({ color: "#2a0710", high: base - 0.12 }, 1.09, 0);
      petal({ color: rim, high: base + 0.1, rough: 0.38 }, 1, 0);
      petal({ color: heart, high: base }, 0.8, 0.24 * size);
      petal({ high: base - 0.07 }, 0.5, 0.4 * size);
    }
  }
  b.lay({ color: rim, high: 0.95 }, (c) => {
    circle(c, x, y, 0.1 * r);
    c.fill();
  });
}
// Mother of pearl: bands of every colour that never repeat.
function pearl() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  const rand = seeded(9);
  const colors = [
    ...["#1fb8ad", "#7fe3d0", "#e9a6cf", "#5a7fe0", "#c6f0dc"],
    ...["#2f8f9f", "#f2d6e8", "#59c98a"],
  ];
  c.fillStyle = "#49bfb4";
  c.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 170; i++) {
    const y = rand() * 270 - 6,
      bend = 26 * (rand() - 0.5);
    c.globalAlpha = 0.25 + 0.5 * rand();
    c.strokeStyle = colors[Math.floor(rand() * colors.length)] ?? "";
    c.lineWidth = 1 + 7 * rand() ** 2;
    c.beginPath();
    c.moveTo(-4, y);
    c.bezierCurveTo(40, y + bend, 88, y - bend, 132, y + bend / 2);
    c.stroke();
  }
  return c.createPattern(canvas, "repeat") ?? "#49bfb4";
}
// Small drawings by squares, with one letter for each height.
function cells(
  b: Block,
  rows: readonly string[],
  looks: Record<string, Look>,
  y: number,
  size: number,
) {
  const width = (rows[0]?.length ?? 1) * size;
  for (const [j, row] of rows.entries())
    for (const [i, name] of [...row].entries()) {
      const look = looks[name];
      if (!look) continue;
      b.lay(look, (c) => {
        for (let x = i * size; x < around; x += width)
          c.fillRect(x, y + j * size, size + 0.4, size + 0.4);
      });
    }
}

const plait = (b: Block, from: number, to: number, look: Look) => {
  const size = ((to - from) * along) / flat,
    count = 4,
    wide = around / count,
    rise = 1.5;
  // Two sets of cords that cross every half step, over and under in turn.
  const cross = (wide * rise) / 2;
  const path = (i: number, way: number, y: number): Point => [
    wide * i +
      way * (y / rise - 0.1 * wide * Math.sin((2 * Math.PI * y) / cross)),
    y,
  ];
  const strand = (i: number, way: number, a: number, z: number) => {
    const points: Point[] = [];
    for (let y = a; y <= z + 0.01; y += 4) points.push(path(i, way, y));
    const pass = (what: Look, width: number) =>
      b.lay(what, (c) => {
        c.lineCap = "butt";
        line(c, points, width);
      });
    pass({ color: "#03120d", high: 0.24, rough: 0.6 }, 25);
    pass({ ...look, high: 0.6 }, 18);
    pass({ high: 0.78 }, 14);
    // Two grooves along it leave three threads.
    pass({ color: "#5d666a", high: 0.55 }, 7);
    pass({ ...look, high: 0.86 }, 3.6);
  };
  const last = Math.ceil(size / cross) * cross,
    // Those that start farther back and come in as they wind around it.
    more = Math.ceil(last / rise / wide);
  b.field(from, to, () => {
    for (const way of [-1, 1])
      for (let i = 0; i < count + more; i++)
        strand(way < 0 ? i : i - more, way, -cross, last);
    for (let k = 1; k * cross <= last; k += 2)
      for (let i = 0; i < count; i++) {
        // The same strand, counted from where it is after winding.
        const turns = Math.round((k * cross) / rise / wide / count);
        strand(i + turns * count, -1, (k - 0.42) * cross, (k + 0.42) * cross);
      }
  });
};

export const carved: readonly Stick[] = [
  {
    name: "Ébano y plata",
    shaft: 0xecd0a0,
    joint: 0xd9dde0,
    carve(b) {
      b.ground(0, 1, { color: "#1d1512", rough: 0.26 });
      b.grain(0, 1, "#4a372c", 12);
      // Maple, silver and red veneers around ebony, as thin as paper.
      spikes(
        b,
        [
          { color: "#f1e3c4", high: 0.5 },
          { ...silver, high: 0.62 },
          { color: "#7c1c1f", high: 0.5, rough: 0.3 },
          { ...silver, high: 0.62 },
          { color: "#14100e", high: 0.46, rough: 0.22 },
        ],
        4,
        0.05,
      );
      for (let i = 0; i < 4; i++) {
        b.at(32 + i * 64, 0.34, () => gem(b, silver, 11, 46));
        b.at(32 + i * 64, 0.255, () => gem(b, silver, 6, 22));
        b.at(i * 64, 0.13, () => {
          gem(b, silver, 8, 58);
          for (const y of [-82, 82])
            b.at(i * 64, 0.13 + (y * flat) / along, () =>
              gem(b, silver, 4.5, 10),
            );
        });
        b.at(32 + i * 64, 0.876, () => {
          gem(b, silver, 21, 92);
          // Engraved rays.
          b.lay({ color: "#4a4f52", high: 0.42 }, (c) => {
            for (const k of [-0.5, 0, 0.5])
              line(
                c,
                [
                  [20 * k, -64 * (1 - Math.abs(k))],
                  [-20 * k, 64 * (1 - Math.abs(k))],
                ],
                1.6,
              );
          });
          gem(b, { color: "#14100e", rough: 0.16 }, 8, 32, 0.6, 0.95);
        });
        b.at(i * 64, 0.876, () => gem(b, silver, 5, 74));
      }
      leather(b, "#17110f", "#c9ced1");
      rings(b, silver, "checks");
    },
  },
  {
    name: "Nácar",
    shaft: 0xecd0a0,
    joint: 0xf0c25a,
    carve(b) {
      b.ground(0, 1, { color: "#0d0b12", rough: 0.14 });
      const shell = { color: pearl(), rough: 0.12 };
      const window = (x: number, y: number, w: number, h: number) =>
        b.at(x, y, () => {
          b.lay({ ...gold, high: 0.8 }, polygon(lozenge(w + 4, h + 11)));
          b.lay(
            { color: "#0d0b12", high: 0.4 },
            polygon(lozenge(w + 1, h + 3)),
          );
          b.lay({ ...shell, high: 0.62 }, polygon(lozenge(w, h)));
          b.lay({ high: 0.72 }, polygon(lozenge(0.7 * w, 0.7 * h)));
        });
      for (let i = 0; i < 4; i++) {
        const x = 32 + 64 * i;
        window(x, 0.29, 22, 108);
        window(x, 0.11, 13, 64);
        window(x + 32, 0.2, 13, 84);
        window(x, 0.875, 24, 88);
        window(x + 32, 0.875, 8, 46);
        // Gold filigree between the windows.
        for (const [y, size] of [
          [0.2, 1],
          [0.365, 0.7],
          [0.055, 0.7],
          [0.806, 0.8],
          [0.944, 0.8],
        ] as const)
          b.at(x, y, () => {
            for (const way of [-1, 1])
              cord(b, gold, (t) => {
                const a = 5.4 * t,
                  r = size * 15 * (1 - 0.72 * t);
                return [
                  way * (size * 15 - r * Math.cos(a)),
                  size * (18 * t - 10) + r * Math.sin(a) * 0.8,
                  size * (2.6 - 1.5 * t),
                ];
              });
          });
      }
      thread(b, "#101018", "#5fd0c2");
      rings(b, gold, "beads");
    },
  },
  {
    name: "Arce rizado",
    shaft: 0xf0d3a1,
    joint: 0xd8b25c,
    carve(b) {
      b.ground(0, 1, { color: "#d6933f", rough: 0.24 });
      // Curls of the maple: bright and dark waves across the grain.
      const rand = seeded(63);
      b.field(0, 1, () => {
        for (let y = -10; y < along / flat; y += 7 + 9 * rand()) {
          const color = rand() < 0.5 ? "#8a4b17" : "#ffd48a",
            tilt = 16 * (rand() - 0.5),
            width = 3 + 7 * rand(),
            wave = Array.from({ length: 17 }, (_, i): Point => {
              const a = (i / 16) * 2 * Math.PI;
              return [i * 16, y + tilt * Math.sin(a) + 3 * Math.sin(3 * a + y)];
            });
          for (const [k, alpha] of [
            [1, "2e"],
            [0.5, "38"],
          ] as const)
            b.lay({ color: color + alpha }, (c) => line(c, wave, width * k));
        }
      });
      b.grain(0, 1, "#6b3510", 7);
      spikes(
        b,
        [
          { color: "#f7ead0", high: 0.52 },
          { color: "#1c6f8c", high: 0.52, rough: 0.3 },
          { color: "#f7ead0", high: 0.52 },
          { color: "#17110e", high: 0.46, rough: 0.2 },
        ],
        6,
        0.07,
      );
      for (let i = 0; i < 6; i++)
        b.at(((i + 0.5) * around) / 6, 0.345, () =>
          gem(b, { color: "#38c1c9", rough: 0.2 }, 7, 30),
        );
      // Flutes turned in the sleeve, with stones in every other one.
      b.field(sleeve, 1, () => {
        for (let i = 0; i < 12; i++) {
          const x = ((i + 0.5) * around) / 12;
          for (const [w, high] of [
            [16, 0.4],
            [11, 0.26],
            [6, 0.16],
          ] as const)
            b.lay({ high }, (c) =>
              line(
                c,
                [
                  [x, 72],
                  [x, butt - 72],
                ],
                w,
              ),
            );
        }
      });
      for (let i = 0; i < 6; i++)
        b.at((i * around) / 6 + around / 24, 0.88, () =>
          gem(b, { color: "#17110e", rough: 0.2 }, 9, 44, 0.42, 0.8),
        );
      thread(b, "#efe6d2", "#1c6f8c");
      rings(b, { ...gold, color: "#e5bf68" }, "rope");
    },
  },
  {
    name: "Celta",
    shaft: 0xe6cfa2,
    joint: 0xc3c9cc,
    carve(b) {
      b.ground(0, 1, { color: "#0b3a2b", high: 0.3, rough: 0.4 });
      const old = { ...silver, color: "#c9d0d2", rough: 0.32 };
      plait(b, 0, grip, old);
      plait(b, sleeve, 1, old);
      // Shields with three spirals that turn together.
      for (const x of [0, 128])
        b.at(x, 0.88, () => {
          for (const [r, what] of [
            [58, { color: "#03120d", high: 0.2, rough: 0.6 }],
            [55, { ...old, high: 0.86 }],
            [48, { color: "#0e4a36", high: 0.42, rough: 0.36 }],
          ] as const)
            b.lay(what, (c) => {
              circle(c, 0, 0, r);
              c.fill();
            });
          for (let i = 0; i < 3; i++) {
            const turn = (i * 2 * Math.PI) / 3;
            cord(
              b,
              old,
              (t) => {
                const a = 9.5 * t,
                  r = 19 * (1 - 0.82 * t),
                  u = 23 - r * Math.cos(a),
                  v = r * Math.sin(a);
                return [
                  u * Math.cos(turn) - v * Math.sin(turn),
                  u * Math.sin(turn) + v * Math.cos(turn),
                  4 - 1.6 * t,
                ];
              },
              { steps: 70, bed: "#062a1f" },
            );
          }
        });
      leather(b, "#3a2415", "#d8c9a4");
      rings(b, old, "rope", "#03120d");
    },
  },
  {
    name: "Barroco",
    shaft: 0xe6b779,
    joint: 0xf0c25a,
    carve(b) {
      b.ground(0, 1, { color: "#4d0a16", high: 0.36, rough: 0.3 });
      const scroll = (from: number, to: number, rows: number) => {
        const size = ((to - from) * along) / flat,
          step = size / rows;
        b.field(from, to, () => {
          for (const x0 of [0, 128]) {
            const stem = (y: number) =>
              x0 + 15 * Math.sin((Math.PI * y) / step);
            cord(b, gold, (t) => [stem(t * size), t * size, 4.2], {
              steps: Math.round(size / 2.5),
              bed: "#25040a",
            });
            for (let i = 0; i < rows; i++) {
              const y = (i + 0.5) * step,
                way = i % 2 ? -1 : 1,
                x = stem(y);
              // A leaf on the outside of each bend, a volute on the inside.
              for (const [a, k] of [
                [0.95, 0.62],
                [-0.95, 0.62],
                [0, 0.8],
              ] as const)
                leaf(
                  b,
                  gold,
                  [x + way * 5, y],
                  way > 0 ? a : Math.PI - a,
                  step * k * 0.62,
                  { bed: "#25040a", lobes: 3 },
                );
              cord(
                b,
                gold,
                (t) => {
                  const a = 8.6 * t,
                    r = 0.27 * step * (1 - 0.86 * t);
                  return [
                    x - way * (8 + 0.29 * step - r * Math.cos(a)),
                    y - r * Math.sin(a) * 1.05,
                    4.4 - 2 * t,
                  ];
                },
                { steps: 64, bed: "#25040a" },
              );
              b.lay({ ...gold, high: 0.95 }, (c) => {
                circle(c, x - way * (8 + 0.29 * step), y, 4.2);
                c.fill();
              });
            }
          }
        });
      };
      scroll(0.02, grip, 8);
      scroll(sleeve, 0.98, 4);
      leather(b, "#2a0a0e", "#e0b454");
      rings(b, gold, "beads", "#25040a", 30);
    },
  },
  {
    name: "Rosas",
    shaft: 0xf2d9ae,
    joint: 0xb87a4a,
    carve(b) {
      b.ground(0, 1, { color: "#a9693a", high: 0.36, rough: 0.42 });
      b.grain(0, 1, "#5a2c12", 23);
      const green = { color: "#5f7a3a", rough: 0.42 },
        bark = { color: "#6d4322", rough: 0.5 };
      const climb = (from: number, to: number, rows: number) => {
        const size = ((to - from) * along) / flat,
          step = size / rows;
        b.field(from, to, () => {
          for (const [n, x0] of [32, 160].entries()) {
            const stem = (y: number) =>
              x0 + 26 * Math.sin((Math.PI * (y + n * step)) / step);
            cord(b, bark, (t) => [stem(t * size), t * size, 3.6], {
              steps: Math.round(size / 2.5),
              bed: "#3a1c0b",
              top: 0.76,
            });
            for (let i = 0; i < rows; i++) {
              const y = (i + 0.5) * step,
                way = (i + n) % 2 ? -1 : 1,
                x = x0 + way * 26;
              for (const [dx, dy, a] of [
                [-10, -20, -2.5],
                [-10, 20, 2.5],
                [22, -26, -1.2],
                [22, 26, 1.2],
              ] as const)
                leaf(
                  b,
                  green,
                  [x + way * dx, y + dy],
                  way > 0 ? a : Math.PI - a,
                  40,
                  { bed: "#3a1c0b" },
                );
              rose(b, x + way * 4, y, 27, (i + n) % 3 === 0);
            }
          }
        });
      };
      climb(0.02, grip, 7);
      climb(sleeve, 0.98, 4);
      leather(b, "#4c2a18", "#e6cfa2");
      rings(
        b,
        { color: "#d58d5c", rough: 0.28, metal: true },
        "rope",
        "#3a1c0b",
      );
    },
  },
  {
    name: "Azteca",
    shaft: 0xe6b779,
    joint: 0xf0c25a,
    carve(b) {
      b.ground(0, 1, { color: "#0c1513", high: 0.34, rough: 0.2 });
      const looks = {
        g: { ...gold, high: 0.8 },
        j: { color: "#1f9c74", high: 0.62, rough: 0.24 },
        r: { color: "#b5301f", high: 0.62, rough: 0.3 },
      };
      // Steps with a hook, the oldest border of Mesoamerica.
      const fret = [
        "gggggggggggggggg",
        "................",
        "jgggggggggg.....",
        "jjg.......g.....",
        "jjjg..ggg.g....j",
        "jjjjg.g...g...jj",
        "jjjjjgg...g..jjj",
        "jjjjjjg.ggg.jjjj",
        "jjjjjjg....gjjjj",
        "jjjjjjgggggjjjjj",
        "................",
        "gggggggggggggggg",
      ];
      const stairs = [
        "r......gg......r",
        "rr....gjjg....rr",
        "rrr..gjjjjg..rrr",
        "rrr..gjjjjg..rrr",
        "rr....gjjg....rr",
        "r......gg......r",
      ];
      const beads = (y: number) => {
        for (let i = 0; i < 8; i++)
          for (const [r, what] of [
            [12, looks.g],
            [8.5, { color: "#0c1513", high: 0.4, rough: 0.2 }],
            [7, looks.j],
            [3, { color: "#0b4a36", high: 0.4 }],
          ] as const)
            b.lay(what, (c) => {
              circle(c, i * 32 + 16, y, r);
              c.fill();
            });
      };
      const tile = (from: number, to: number) =>
        b.field(from, to, () => {
          const size = ((to - from) * along) / flat;
          for (let y = 16; y < size; y += 124) {
            cells(b, fret, looks, y, 4);
            beads(y + 65);
            cells(b, stairs, looks, y + 86, 4);
          }
        });
      tile(0, grip);
      b.ground(sleeve, 1, { color: "#0c1513", high: 0.34, rough: 0.2 });
      // The sun of the sleeve, twice around it.
      for (const x of [64, 192])
        b.at(x, 0.88, () => {
          const round = (r: number, what: Look) =>
            b.lay(what, (c) => {
              circle(c, 0, 0, r);
              c.fill();
            });
          round(62, looks.g);
          round(57, { color: "#0c1513", high: 0.42, rough: 0.2 });
          for (let i = 0; i < 24; i++) {
            const a = (i * Math.PI) / 12;
            b.lay(i % 2 ? looks.r : looks.j, (c) => {
              circle(c, 51 * Math.sin(a), 51 * Math.cos(a), 4.6);
              c.fill();
            });
          }
          round(44, looks.g);
          round(40, { color: "#123a2f", high: 0.46, rough: 0.24 });
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4,
              ray = (r: number, w: number): Point => [
                r * Math.sin(a + w),
                r * Math.cos(a + w),
              ];
            b.lay(
              i % 2 ? looks.r : looks.g,
              polygon([ray(39, 0), ray(19, 0.36), ray(19, -0.36)]),
            );
          }
          round(20, looks.g);
          round(15.5, { color: "#0c1513", high: 0.4 });
          round(12, { ...looks.j, high: 0.7 });
          round(5, { ...looks.r, high: 0.9 });
        });
      b.field(sleeve, 1, () => {
        cells(b, stairs, looks, 40, 4);
        cells(b, stairs, looks, butt - 64, 4);
        beads(82);
        beads(butt - 82);
      });
      leather(b, "#1a1512", "#1f9c74");
      rings(b, gold, "checks", "#0c1513", 28);
    },
  },
  {
    name: "Damasco",
    shaft: 0xd9c39a,
    joint: 0xaab2b8,
    carve(b) {
      b.ground(0, 1, { color: "#8d969c", rough: 0.34, metal: true });
      const rand = seeded(88);
      // Folded layers of two steels, brought out by the acid.
      b.field(0, 1, () => {
        const size = along / flat;
        for (let n = 0, y = -30; y < size + 30; n++, y += 6.2) {
          const points = Array.from({ length: 65 }, (_, i): Point => {
            const a = (i / 64) * 2 * Math.PI;
            return [
              i * 4,
              y +
                11 * Math.sin(a + n * 0.17) +
                6 * Math.sin(2 * a - n * 0.29) +
                3.5 * Math.sin(5 * a + n * 0.41),
            ];
          });
          b.lay(
            n % 2
              ? { color: "#3c4348", high: 0.38, rough: 0.5, metal: true }
              : { color: "#dfe5e8", high: 0.6, rough: 0.2, metal: true },
            (c) => line(c, points, 1.6 + 1.8 * rand()),
          );
        }
        // Drops, where the hammer went in deeper.
        for (let i = 0; i < 46; i++) {
          const x = rand() * around,
            y = rand() * size,
            wide = 0.75 + 0.5 * rand();
          for (let r = 17; r > 1; r -= 3.2)
            b.lay(
              Math.round(r / 3.2) % 2
                ? { color: "#3c4348", high: 0.4, rough: 0.5, metal: true }
                : { color: "#dfe5e8", high: 0.62, rough: 0.2, metal: true },
              (c) => {
                c.beginPath();
                c.ellipse(x, y, r * wide, r / wide, 0, 0, 2 * Math.PI);
                c.fill();
              },
            );
        }
      });
      knurl(b, { color: "#15181b", rough: 0.55 });
      const blue = { color: "#3f6fd6", rough: 0.2, metal: true };
      rings(b, blue, "plain", "#0c0f12", 30);
      for (const y of [0.016, grip, sleeve, 0.984])
        ring(b, y, gold, "plain", "#0c0f12", 8);
    },
  },
];
