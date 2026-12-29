import * as T from "three";
import { type BallSet, ballPaint } from "./balls.js";

export function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas 2D");
  draw(ctx);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}
export function random(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function surface(type: "cloth" | "wood") {
  const rand = random(1991);
  const width = 1024,
    height = 512;
  return paint(width, height, (c) => {
    const pixels = c.createImageData(width, height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const grain =
          y +
          6 * Math.sin(x * 0.013 + y * 0.03) +
          3 * Math.sin(x * 0.035 + y * 0.09);
        const k =
          type === "cloth"
            ? 220 + 55 * rand() - 10 * ((x + y) % 2)
            : 180 +
              23 * Math.cos(grain * 0.36) +
              17 * Math.sin(grain * 1.8) +
              25 * rand();
        pixels.data[index] =
          pixels.data[index + 1] =
          pixels.data[index + 2] =
            k;
        pixels.data[index + 3] = 255;
      }
    c.putImageData(pixels, 0, 0);
  });
}
// Oak boards: each with its own tone, veins and joints, and none repeated in
// the same row. The other picture is how high and how polished each point is.
function boards() {
  const rand = random(77),
    w = 1024,
    h = 1024,
    rows = 8,
    tall = h / rows;
  // A million points with several waves each: they are looked up.
  const turn = 4096 / (2 * Math.PI),
    waves = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / turn));
  const sin = (x: number) => waves[(x * turn) & 4095] ?? 0;
  const wave = (x: number, seed: number) =>
    sin(x + seed) + 0.5 * sin(2.3 * x + 1.7 * seed);
  const plan = Array.from({ length: rows }, (_, i) => {
    const cut = ((i * 0.37) % 1) * w,
      other = (cut + w * (0.42 + 0.16 * rand())) % w;
    return [cut, other].map((from) => ({
      from,
      tone: 0.8 + 0.3 * rand(),
      warm: 0.94 + 0.1 * rand(),
      seed: 90 * rand(),
      // Where the rings of the tree are cut, above or below the board.
      heart: (rand() - 0.5) * 2.4,
      knot: rand() < 0.3 ? [rand() * 300 + 90, rand() * 0.6 + 0.2] : undefined,
    }));
  });
  const color = new ImageData(w, h),
    relief = new ImageData(w, h);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / tall),
      v = (y % tall) / tall,
      [a, b] = plan[row] ?? [];
    if (!a || !b) continue;
    for (let x = 0; x < w; x++) {
      const da = (x - a.from + w) % w,
        db = (x - b.from + w) % w,
        plank = da < db ? a : b,
        along = Math.min(da, db);
      let c = v - 0.5 - plank.heart;
      if (plank.knot) {
        const [kx = 0, ky = 0] = plank.knot,
          q = Math.hypot((along - kx) / 60, (v - ky) * 3);
        c += 0.32 * Math.exp(-q * q);
      }
      const bend = 0.035 * wave(along * 0.011, plank.seed);
      const rings = sin((c + bend) * 46 + 1.4 * wave(c * 9, plank.seed));
      const pore = rand();
      const vein =
        0.5 + 0.5 * sin(y * 2.9 + 2 * wave(along * 0.02, plank.seed));
      const edge = Math.min(along, (v < 0.5 ? v : 1 - v) * tall);
      const joint = edge < 1.6 ? 0.3 : edge < 4 ? 0.82 : 1;
      const k =
        (208 +
          9 * rings +
          9 * (vein - 0.5) -
          14 * pore * pore * pore * pore * pore * pore +
          5 * pore) *
        plank.tone *
        joint;
      const i = (y * w + x) * 4;
      color.data[i] = Math.min(255, k * plank.warm);
      color.data[i + 1] = Math.min(255, k);
      color.data[i + 2] = Math.min(255, k * (1.96 - plank.warm));
      const up = joint < 0.5 ? 40 : joint < 1 ? 150 : 190 + 5 * rings;
      relief.data[i] = relief.data[i + 2] = up;
      relief.data[i + 1] = 150 - 12 * rings - 30 * (plank.tone - 0.95);
      color.data[i + 3] = relief.data[i + 3] = 255;
    }
  }
  const map = paint(w, h, (c) => c.putImageData(color, 0, 0)),
    bump = paint(w, h, (c) => c.putImageData(relief, 0, 0));
  bump.colorSpace = T.NoColorSpace;
  // Boards of 14 cm by almost two metres, on a floor of nine by seven.
  for (const t of [map, bump]) {
    t.repeat.set(3.6, 6.2);
    t.anisotropy = 8;
  }
  return { map, bump };
}
export const pbr = (
  color: number,
  roughness = 0.55,
  metalness = 0,
  map: T.Texture | null = null,
) => new T.MeshStandardMaterial({ color, roughness, metalness, map });
const spot = () =>
  paint(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, a] of [
      [0, 1],
      [0.26, 0.74],
      [0.53, 0.25],
      [1, 0],
    ] as const)
      grad.addColorStop(stop, `rgba(0,0,0,${a})`);
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
// The grain takes long to draw, so every venue shares the same one.
function patterns() {
  const { map: floor, bump: boarding } = boards();
  return {
    grain: surface("wood"),
    weave: surface("cloth"),
    floor,
    boarding,
    shadow: spot(),
  };
}
let drawn: ReturnType<typeof patterns> | undefined;
export const shared = (map: T.Texture) =>
  !!drawn && Object.values<T.Texture>(drawn).includes(map);
export function palette(colors: Partial<Record<string, number>> = {}) {
  drawn ??= patterns();
  const { grain, weave, floor, boarding, shadow } = drawn;
  const oak = pbr(0x814021, 0.47, 0.05, grain);
  const felt = pbr(0x036855, 0.96, 0, weave);
  const rubber = pbr(0x075142, 0.91, 0, weave);
  rubber.polygonOffset = true;
  rubber.polygonOffsetFactor = -1;
  rubber.polygonOffsetUnits = -2;
  const planks = pbr(0x8a5530, 0.78, 0, floor);
  planks.bumpMap = planks.roughnessMap = boarding;
  planks.bumpScale = 0.8;
  const made = {
    oak,
    felt,
    rubber,
    shadow,
    floor: planks,
    dark: pbr(0x201d1b, 0.36),
    leather: pbr(0x100e0d, 0.76),
    brass: pbr(0xdaa965, 0.29, 0.73),
    ivory: pbr(0xf2ddb4, 0.25),
    black: pbr(0x080808, 0.92),
    wood: pbr(0x5e301d, 0.36, 0, grain),
    metal: pbr(0x40413e, 0.32, 0.7),
    wall: pbr(0x233833, 0.95),
    panel: pbr(0x5b3220, 0.5, 0, grain),
  };
  for (const [name, material] of Object.entries(made)) {
    const color = colors[name];
    if (color !== undefined && material instanceof T.MeshStandardMaterial)
      material.color.set(color);
  }
  return made;
}
export type Palette = ReturnType<typeof palette>;

// Snooker balls are plain. The carom ones carry spots so that the spin shows.
const plain = [
  0xfff5de, 0xf2c200, 0x0b7a43, 0x6b3a1e, 0x1d5fd0, 0xf08cb0, 0x111115,
];
const ringed = [0xfff5de, 0xffc21a, 0xc81a1a];
function skinOf(table: number, id: number) {
  if (table === 1)
    return paint(16, 16, (c) => {
      const color = id > 0 && id < 16 ? 0xb3121b : plain[id && id - 15];
      c.fillStyle = new T.Color(color ?? 0).getStyle();
      c.fillRect(0, 0, 16, 16);
    });
  return paint(512, 256, (c) => {
    c.fillStyle = new T.Color(ringed[id] ?? 0).getStyle();
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = id === 2 ? "#fff6df" : "#c81a1a";
    for (const [x, y] of [
      [64, 128],
      [192, 128],
      [320, 128],
      [448, 128],
    ] as const) {
      c.beginPath();
      c.arc(x, y, 15, 0, 2 * Math.PI);
      c.fill();
    }
    // The poles stretch to a round spot.
    c.fillRect(0, 0, 512, 15);
    c.fillRect(0, 241, 512, 15);
  });
}
export function ballSkin(id: number, table: number, set: BallSet) {
  let map: T.Texture;
  if (table) map = skinOf(table, id);
  else {
    // The regulation set is plain enough for half the detail.
    map = new T.CanvasTexture(ballPaint(set, id, set.grain ? 2 : 1.5));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    map.wrapS = T.RepeatWrapping;
  }
  const { rough = 0.22, glow = 0 } = table ? {} : set;
  const skin = new T.MeshPhysicalMaterial({
    map,
    roughness: rough,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    envMapIntensity: 1.1,
  });
  if (glow) {
    skin.emissive.set(0xffffff);
    skin.emissiveMap = map;
    skin.emissiveIntensity = glow;
  }
  return skin;
}

// Compact linear HDR studio panorama. Bright panels model the lamp diffusers.
export function reflections() {
  const w = 256,
    h = 128,
    data = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const t = j / h,
        u = i / w;
      const panel =
        ((t > 0.682 && t < 0.736) || (t > 0.75 && t < 0.778)) &&
        Math.abs(((u * 2) % 1) - 0.5) < 0.144;
      const window = t > 0.52 && t < 0.65 && i % 64 < 3;
      const v = panel ? 11 : window ? 3 : t > 0.5 ? 0.15 : 0.05;
      data.set([v, v * 0.94, v * 0.84, 1], 4 * (j * w + i));
    }
  const texture = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}
