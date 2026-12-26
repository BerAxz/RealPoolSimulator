// Sets of balls for the pool table. Only paint: every set has the same size,
// weight and bounce. Original drawings, without brands or their marks. All of
// them keep the number, one colour for each pair and a band on the high ones.
import type { BallsId } from "@rps/protocol";

type C = CanvasRenderingContext2D;
type Tint = readonly [r: number, g: number, b: number, alpha: number];
const wide = 512,
  tall = 256,
  // The two numbers of a ball, on opposite sides.
  sides = [128, 384],
  // The band of the high ones.
  band = [78, 100] as const;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const lattice = (() => {
  const rand = seeded(1927);
  return Float32Array.from({ length: 4096 }, rand);
})();
const ease = (t: number) => t * t * (3 - 2 * t);
// Smooth noise in space. Read over a sphere it has no seam and no poles. It is
// asked for millions of times, so it is written out in full.
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const u = ease(x - i),
    v = ease(y - j),
    w = ease(z - k);
  const a = Math.imul(i, 73856093),
    b = Math.imul(i + 1, 73856093);
  let sum = 0;
  for (let n = 0; n < 4; n++) {
    const up = n & 1,
      far = n >> 1,
      hash = Math.imul(j + up, 19349663) ^ Math.imul(k + far, 83492791);
    const from = lattice[((a ^ hash) >>> 7) & 4095] as number,
      to = lattice[((b ^ hash) >>> 7) & 4095] as number;
    sum += (from + u * (to - from)) * (up ? v : 1 - v) * (far ? w : 1 - w);
  }
  return sum;
}
function cloud(x: number, y: number, z: number, octaves: number) {
  let sum = 0,
    size = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += size * noise(x, y, z);
    x = 2.03 * x + 11.3;
    y = 2.03 * y + 4.7;
    z = 2.03 * z + 7.9;
    size /= 2;
  }
  return sum / (1 - 2 * size);
}
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return ease(t);
};
// A veil that covers a ball. It takes long to work out, so each one is made
// once and every ball shows it turned another way.
const veils = new Map<string, HTMLCanvasElement>();
function veil(
  name: string,
  scale: number,
  tint: (x: number, y: number, z: number) => Tint,
) {
  let canvas = veils.get(name);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  const w = wide * scale,
    h = tall * scale;
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  const image = c.createImageData(w, h);
  for (let j = 0, at = 0; j < h; j++) {
    const lat = (Math.PI * (j + 0.5)) / h,
      ring = Math.sin(lat),
      z = Math.cos(lat);
    for (let i = 0; i < w; i++, at += 4) {
      const turn = (2 * Math.PI * i) / w;
      image.data.set(tint(ring * Math.cos(turn), ring * Math.sin(turn), z), at);
    }
  }
  c.putImageData(image, 0, 0);
  veils.set(name, canvas);
  return canvas;
}
// Drawn once with transparent paper, to lay it over any colour.
function sheet(draw: (c: C) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = wide * 2;
  canvas.height = tall * 2;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  c.scale(2, 2);
  draw(c);
  return canvas;
}
function cover(c: C, canvas: HTMLCanvasElement, id: number) {
  const shift = (id * 197) % wide;
  c.save();
  if (id % 2) {
    c.translate(0, tall);
    c.scale(1, -1);
  }
  for (const x of [shift - wide, shift]) c.drawImage(canvas, x, 0, wide, tall);
  c.restore();
}
// Drawn once in white. Any other colour only dyes it.
const veins = () =>
  veil("veins", 1.5, (x, y, z) => {
    const bend = cloud(1.7 * x + 5, 1.7 * y, 1.7 * z, 2);
    const line = (k: number, shift: number) =>
      Math.abs(
        cloud(k * x + shift + 2.4 * bend, k * y + 2 * bend, k * z, 3) - 0.5,
      );
    const strong = 1 - smooth(0.002, 0.022, line(1.5, 3)),
      thin = 0.55 * (1 - smooth(0.001, 0.012, line(3.1, 21)));
    return [255, 255, 255, 235 * Math.max(strong * (0.35 + bend), thin * bend)];
  });
function dyed(color: string, white: HTMLCanvasElement) {
  let canvas = veils.get(color);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = white.width;
  canvas.height = white.height;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  c.drawImage(white, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  veils.set(color, canvas);
  return canvas;
}
const haze = () =>
  veil("haze", 1, (x, y, z) => {
    const k = cloud(2.2 * x + 9, 2.2 * y, 2.2 * z, 4) - 0.5;
    const light = k > 0 ? 255 : 0;
    return [light, light, light, Math.min(110, 430 * Math.abs(k))];
  });
const grit = () =>
  veil("grit", 2, (x, y, z) => {
    const big = noise(17 * x + 40, 17 * y + 40, 17 * z + 40),
      fine = noise(46 * x + 90, 46 * y + 90, 46 * z + 90);
    if (big > 0.79) return [250, 246, 236, 215];
    if (big < 0.2) return [16, 15, 18, 215];
    if (fine > 0.77) return [255, 252, 244, 150];
    if (fine < 0.23) return [10, 10, 14, 150];
    return [0, 0, 0, 0];
  });
const gas = () =>
  veil("gas", 1, (x, y, z) => {
    const bend = cloud(1.4 * x + 2, 1.4 * y, 1.4 * z, 3),
      k = cloud(2 * x + 3 * bend, 2 * y + 13, 2 * z + 2 * bend, 5);
    // From empty space to the bright heart of the cloud.
    if (k < 0.5) return [14, 8, 52, 150 * smooth(0.5, 0.34, k)];
    return [255, 238, 252, 190 * smooth(0.53, 0.74, k)];
  });
const age = () =>
  veil("age", 1.5, (x, y, z) => {
    const crack = Math.abs(cloud(5 * x + 3, 5 * y, 5 * z + 8, 3) - 0.5),
      stain = cloud(1.8 * x, 1.8 * y + 6, 1.8 * z, 3);
    return [
      74,
      42,
      12,
      Math.max(62 * (1 - smooth(0.001, 0.008, crack)), 95 * (stain - 0.42)),
    ];
  });
function stars(c: C, id: number, count: number) {
  const rand = seeded(311 + 17 * id);
  for (let i = 0; i < count; i++) {
    // As many near the poles as anywhere else.
    const lat = Math.acos(1 - 2 * rand()),
      r = 0.5 + 1.5 * rand() ** 4;
    c.globalAlpha = 0.45 + 0.55 * rand();
    c.fillStyle = i % 5 ? "#ffffff" : "#ffe6a6";
    c.beginPath();
    c.ellipse(
      rand() * wide,
      (lat / Math.PI) * tall,
      r / Math.max(0.2, Math.sin(lat)),
      r,
      0,
      0,
      2 * Math.PI,
    );
    c.fill();
  }
  c.globalAlpha = 1;
}
// Rows of overlapped scales, fewer towards the poles so that they stay even.
function scales(c: C) {
  const step = 12;
  for (let row = Math.ceil(tall / step); row >= -1; row--) {
    const y = row * step,
      around = Math.sin((Math.PI * Math.min(tall - 8, Math.max(8, y))) / tall),
      count = Math.max(6, Math.round(22 * around)),
      w = wide / count;
    for (let i = -1; i <= count; i++) {
      const x = (i + (row % 2 ? 0.5 : 0)) * w,
        middle = x + w / 2;
      c.beginPath();
      c.moveTo(x, y - step);
      c.bezierCurveTo(x, y + 10, middle - 0.2 * w, y + 15, middle, y + 22);
      c.bezierCurveTo(middle + 0.2 * w, y + 15, x + w, y + 10, x + w, y - step);
      const g = c.createRadialGradient(
        middle,
        y + 3,
        1,
        middle,
        y + 3,
        0.8 * w,
      );
      g.addColorStop(0, "#ffffff66");
      g.addColorStop(0.45, "#ffffff10");
      g.addColorStop(1, "#000000a0");
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = "#000000b0";
      c.lineWidth = 1.6;
      c.stroke();
    }
  }
}
function disc(c: C, color: string, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
function hoop(c: C, color: string, x: number, r: number, width: number) {
  c.beginPath();
  c.arc(x, tall / 2, r, 0, 2 * Math.PI);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
// The number on its disc. The 6 and the 9 carry a line underneath.
function number(
  c: C,
  id: number,
  x: number,
  { paper = "#fffdf5", ink = "#101016", r = 35, face = "Arial, sans-serif" },
) {
  disc(c, paper, x, tall / 2, r);
  const size = r * (id > 9 ? 1.24 : 1.48);
  c.fillStyle = ink;
  c.font = `bold ${size}px ${face}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  // Centred by its own height: the figures of each letter differ.
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } =
    c.measureText(String(id));
  c.fillText(String(id), x, tall / 2 + (up - down) / 2);
  if (id === 6 || id === 9)
    c.fillRect(x - 0.28 * r, tall / 2 + 0.67 * r, 0.56 * r, 0.08 * r);
}
// Marks of a cue ball, that tell how it spins.
function marks(c: C, color: string, draw: (c: C, x: number) => void) {
  c.fillStyle = c.strokeStyle = color;
  for (const x of [64, 192, 320, 448]) draw(c, x);
}
const serif = "Georgia, 'Times New Roman', serif";
const poles = (c: C, color: string, h: number) => {
  c.fillStyle = color;
  c.fillRect(0, 0, wide, h);
  c.fillRect(0, tall - h, wide, h);
};

export type BallSet = {
  id: BallsId;
  name: string;
  about: string;
  // From the cue ball to the 8. The high ones repeat them.
  colors: readonly string[];
  // What surrounds the band of the high ones.
  base: string;
  // Small icons need lighter colours on a dark panel.
  icons?: readonly string[];
  rough?: number;
  // Some paints shine by themselves.
  glow?: number;
  // Over the colour of a ball, or only over its band.
  grain?: (c: C, id: number, plain: boolean) => void;
  // What goes on top: number, rings and marks.
  finish: (c: C, id: number, color: string) => void;
};
export const ballSets: readonly BallSet[] = [
  {
    id: "clasicas",
    name: "Clásicas",
    about: "Las de siempre, con los colores del reglamento",
    colors: [
      "#fff5de",
      "#ffbc04",
      "#1345bb",
      "#d62019",
      "#623491",
      "#f7610a",
      "#087645",
      "#821320",
      "#111115",
    ],
    icons: [
      "#fff5de",
      "#ffbc04",
      "#2458dc",
      "#d62019",
      "#7a45b5",
      "#f7610a",
      "#0b9a5b",
      "#8c1f2d",
      "#15191c",
    ],
    base: "#fff6df",
    finish(c, id) {
      if (!id) return;
      for (const x of sides) {
        disc(c, "#fff9e9", x, 128, 37);
        c.fillStyle = "#101016";
        c.font = `bold ${id >= 10 ? 46 : 54}px Arial`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(id), x, 131);
        if (id === 6 || id === 9) c.fillRect(x - 11, 153, 22, 3);
      }
    },
  },
  {
    id: "television",
    name: "Final de TV",
    about: "Rayadas negras, rosa y lila, como en las finales televisadas",
    colors: [
      "#faf6ea",
      "#ffc20e",
      "#1c86ea",
      "#e4202c",
      "#ff83ad",
      "#a273e0",
      "#0fa36b",
      "#ab6a2c",
      "#101014",
    ],
    base: "#141418",
    finish(c, id) {
      if (!id) {
        marks(c, "#141418", (_, x) => disc(c, "#141418", x, 128, 13));
        poles(c, "#141418", 13);
        return;
      }
      for (const x of sides) {
        disc(c, "#141418", x, 128, 41);
        number(c, id, x, { r: 36 });
      }
    },
  },
  {
    id: "campeonato",
    name: "Campeonato",
    about: "Colores vivos y aro partido, como en los mundiales",
    colors: [
      "#fbfaf4",
      "#ffd500",
      "#0a55ff",
      "#ff2b1c",
      "#7d22d6",
      "#ff7b00",
      "#00ab4e",
      "#8f1238",
      "#0b0b10",
    ],
    base: "#fbfaf4",
    finish(c, id, color) {
      if (!id) {
        marks(c, "#0b0b10", (_, x) => {
          for (let i = 0; i < 3; i++) {
            c.save();
            c.translate(x, 128);
            c.rotate((i * 2 * Math.PI) / 3);
            c.beginPath();
            c.moveTo(0, -7);
            c.lineTo(9, -23);
            c.lineTo(-9, -23);
            c.fill();
            c.restore();
          }
        });
        return;
      }
      if (id > 8) {
        c.fillStyle = color;
        for (const y of [66, 184]) c.fillRect(0, y, wide, 6);
      }
      for (const x of sides) {
        hoop(c, "#fbfaf4", x, 42, 4);
        // The ring opens in three places.
        c.fillStyle = color;
        for (let i = 0; i < 3; i++) {
          c.save();
          c.translate(x, 128);
          c.rotate((i * 2 * Math.PI) / 3);
          c.fillRect(-7, -47, 14, 12);
          c.restore();
        }
        number(c, id, x, { r: 34, ink: "#0b0b10" });
      }
    },
  },
  {
    id: "salon",
    name: "Salón 1920",
    about: "Marfil envejecido, tonos apagados y números de imprenta",
    colors: [
      "#eedfb9",
      "#d8a13a",
      "#2f5288",
      "#b0382b",
      "#65476f",
      "#c96f33",
      "#417350",
      "#642422",
      "#211c19",
    ],
    base: "#eedfb9",
    rough: 0.32,
    finish(c, id, color) {
      if (id > 8) {
        c.fillStyle = color;
        for (const y of [68, 185]) c.fillRect(0, y, wide, 3);
      }
      if (id)
        for (const x of sides) {
          number(c, id, x, { paper: "#f3e7c6", ink: "#241a12", face: serif });
          hoop(c, "#241a12", x, 30.5, 1.6);
        }
      else {
        marks(c, "#8d2f22", (_, x) => disc(c, "#8d2f22", x, 128, 6));
      }
      cover(c, age(), id);
    },
  },
  {
    id: "marmol",
    name: "Mármol",
    about: "Piedra pulida con vetas de oro",
    colors: [
      "#f4f1ea",
      "#dc9c10",
      "#0f479f",
      "#b81f22",
      "#6d2c93",
      "#dd5f14",
      "#0c6a48",
      "#6c1526",
      "#131318",
    ],
    base: "#f1ede4",
    rough: 0.16,
    grain(c, id, plain) {
      cover(c, haze(), id);
      cover(
        c,
        dyed(plain ? "#5c5c68" : "#ffd680", veins()),
        plain ? id + 3 : id,
      );
    },
    finish(c, id) {
      if (id)
        for (const x of sides) {
          disc(c, "#d9a93f", x, 128, 40);
          hoop(c, "#7c5414", x, 40, 1.5);
          number(c, id, x, { r: 35, paper: "#fffaf0", face: serif });
        }
      else
        marks(c, "#c08f2b", (_, x) => {
          hoop(c, "#c08f2b", x, 13, 4);
        });
    },
  },
  {
    id: "granito",
    name: "Granito",
    about: "Piedra moteada, sin aro en el número",
    colors: [
      "#e9e4d8",
      "#e5ac1c",
      "#2a5cae",
      "#c6312c",
      "#71489f",
      "#e07026",
      "#24855a",
      "#7c2a35",
      "#26262b",
    ],
    base: "#d8d2c4",
    rough: 0.27,
    grain: (c, id) => cover(c, grit(), id),
    finish(c, id) {
      if (id) for (const x of sides) number(c, id, x, { r: 37 });
      else marks(c, "#26262b", (_, x) => disc(c, "#26262b", x, 128, 12));
    },
  },
  {
    id: "galaxia",
    name: "Galaxia",
    about: "Nebulosas y estrellas que brillan un poco",
    colors: [
      "#f1f0ff",
      "#f2b705",
      "#2467ff",
      "#f0303f",
      "#a13cf0",
      "#ff7a1f",
      "#0fb583",
      "#b3175c",
      "#0d0e24",
    ],
    base: "#0b0c22",
    glow: 0.16,
    grain(c, id, plain) {
      if (!plain) cover(c, gas(), id);
      if (id) stars(c, id + (plain ? 40 : 0), 260);
    },
    finish(c, id, color) {
      if (!id) {
        marks(c, "#5b55c9", (_, x) => {
          c.beginPath();
          // A star of four points.
          for (let i = 0; i < 8; i++) {
            const r = i % 2 ? 5 : 20,
              a = (i * Math.PI) / 4;
            c.lineTo(x + r * Math.sin(a), 128 - r * Math.cos(a));
          }
          c.fill();
        });
        return;
      }
      for (const x of sides) {
        disc(c, "#ffffff", x, 128, 41);
        disc(c, id === 8 ? "#6f78ff" : color, x, 128, 39);
        number(c, id, x, { r: 34, paper: "#090a1c", ink: "#ffffff" });
      }
    },
  },
  {
    id: "dragon",
    name: "Dragón",
    about: "Escamas y garras de oro alrededor del número",
    colors: [
      "#f6ecd2",
      "#f0a800",
      "#1450b8",
      "#c9161d",
      "#6a2ba3",
      "#ee6410",
      "#0a7d4b",
      "#7f1026",
      "#17161a",
    ],
    base: "#efe0ba",
    rough: 0.2,
    grain(c, id) {
      const skin = veils.get("scales") ?? sheet(scales);
      veils.set("scales", skin);
      if (id) cover(c, skin, 2 * id);
    },
    finish(c, id) {
      if (!id) {
        marks(c, "#a5141b", (_, x) => {
          c.beginPath();
          c.arc(x, 128, 15, 0, 2 * Math.PI);
          c.fillStyle = "#a5141b";
          c.fill();
          c.beginPath();
          c.ellipse(x, 128, 3.5, 12, 0, 0, 2 * Math.PI);
          c.fillStyle = "#ffd766";
          c.fill();
        });
        return;
      }
      for (const x of sides) {
        c.beginPath();
        // Claws that turn around the number.
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            at = (r: number, b: number): [number, number] => [
              x + r * Math.sin(a + b),
              128 - r * Math.cos(a + b),
            ];
          c.moveTo(...at(39, -0.22));
          c.quadraticCurveTo(...at(47, 0), ...at(54, 0.34));
          c.quadraticCurveTo(...at(44, 0.24), ...at(39, 0.22));
        }
        c.fillStyle = "#efb93a";
        c.strokeStyle = "#4b2a05";
        c.lineWidth = 1.5;
        c.stroke();
        c.fill();
        disc(c, "#efb93a", x, 128, 41);
        hoop(c, "#4b2a05", x, 36, 2);
        number(c, id, x, { paper: "#fff6dc", ink: "#5c0b10", face: serif });
      }
    },
  },
];
export const ballSetAt = (id: string) =>
  (ballSets.find((s) => s.id === id) ?? ballSets[0]) as BallSet;
// The one on the table. There is one at a time on a screen, like the table.
export const worn = { set: ballSetAt("") };

export const colorOf = (set: BallSet, id: number, icon = false) =>
  ((icon && set.icons) || set.colors)[id > 8 ? id - 8 : id] ?? "";
// One ball unrolled, with its poles above and below.
export function ballPaint(set: BallSet, id: number, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = wide * scale;
  canvas.height = tall * scale;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  c.scale(scale, scale);
  const color = colorOf(set, id),
    striped = id > 8;
  c.fillStyle = striped ? set.base : color;
  c.fillRect(0, 0, wide, tall);
  set.grain?.(c, id, striped || !id);
  if (striped) {
    c.save();
    c.beginPath();
    c.rect(0, band[0], wide, band[1]);
    c.clip();
    c.fillStyle = color;
    c.fillRect(0, 0, wide, tall);
    set.grain?.(c, id, false);
    c.restore();
  }
  set.finish(c, id, color);
  return canvas;
}

// A few balls of the set as they are seen on the table, for the menu.
const shown = [
  { id: 1, x: 0.17, y: 0.38 },
  { id: 10, x: 0.5, y: 0.38 },
  { id: 4, x: 0.83, y: 0.38 },
  { id: 8, x: 0.335, y: 0.66 },
  { id: 11, x: 0.665, y: 0.66 },
] as const;
export function portrait(set: BallSet, canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const { width: w, height: h } = canvas,
    r = Math.round(0.155 * w),
    ball = document.createElement("canvas");
  ball.width = ball.height = 2 * r;
  const small = ball.getContext("2d");
  if (!small) return;
  c.clearRect(0, 0, w, h);
  for (const { id, x, y } of shown) {
    const paint = ballPaint(set, id),
      from = paint.getContext("2d")?.getImageData(0, 0, wide, tall).data;
    if (!from) return;
    const image = small.createImageData(2 * r, 2 * r),
      // Each one lies a little turned.
      tilt = 0.25 * Math.sin(id * 2.3),
      turn = 0.3 * Math.cos(id * 1.7);
    for (let j = 0, at = 0; j < 2 * r; j++)
      for (let i = 0; i < 2 * r; i++, at += 4) {
        const nx = (i + 0.5) / r - 1,
          ny = 1 - (j + 0.5) / r,
          flat = nx * nx + ny * ny;
        if (flat > 1) continue;
        const nz = Math.sqrt(1 - flat);
        const up = ny * Math.cos(tilt) - nz * Math.sin(tilt),
          out = ny * Math.sin(tilt) + nz * Math.cos(tilt);
        const u = 0.25 + (Math.atan2(nx, out) + turn) / (2 * Math.PI),
          v = Math.acos(Math.max(-1, Math.min(1, up))) / Math.PI;
        const pixel =
          4 *
          (Math.min(tall - 1, Math.floor(v * tall)) * wide +
            (Math.floor((u + 1) * wide) % wide));
        // A lamp above on the left, and its reflection.
        const lit = Math.max(0, -0.38 * nx + 0.62 * ny + 0.69 * nz),
          shine =
            Math.max(0, -0.26 * nx + 0.42 * ny + 0.87 * nz) ** 90 * 235 +
            26 * (1 - nz) ** 3;
        for (let k = 0; k < 3; k++)
          image.data[at + k] =
            (from[pixel + k] as number) * (0.24 + 0.86 * lit) + shine;
        // The edge fades within its last pixel.
        image.data[at + 3] = 255 * Math.min(1, (1 - Math.sqrt(flat)) * r);
      }
    small.putImageData(image, 0, 0);
    c.fillStyle = "#0006";
    c.beginPath();
    c.ellipse(x * w, y * h + 0.86 * r, 0.86 * r, 0.26 * r, 0, 0, 2 * Math.PI);
    c.fill();
    c.drawImage(ball, x * w - r, y * h - r);
  }
}
