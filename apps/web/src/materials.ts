import * as T from "three";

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
function surface(type: "cloth" | "wood" | "floor") {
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
    if (type === "floor") {
      for (let i = 0; i < 8; i++)
        for (let j = -1; j < 3; j++) {
          const x = j * 512 + (i % 3) * 180;
          c.fillStyle = `rgba(20,6,0,${rand() * 0.35})`;
          c.fillRect(x, i * 64, 512, 64);
          c.strokeStyle = "#452b1b";
          c.lineWidth = 2;
          c.strokeRect(x, i * 64, 512, 64);
        }
    }
  });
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
  const floor = surface("floor");
  floor.repeat.set(5, 10);
  return {
    grain: surface("wood"),
    weave: surface("cloth"),
    floor,
    shadow: spot(),
  };
}
let drawn: ReturnType<typeof patterns> | undefined;
export const shared = (map: T.Texture) =>
  !!drawn && Object.values<T.Texture>(drawn).includes(map);
export function palette(colors: Partial<Record<string, number>> = {}) {
  drawn ??= patterns();
  const { grain, weave, floor, shadow } = drawn;
  const oak = pbr(0x814021, 0.47, 0.05, grain);
  const felt = pbr(0x036855, 0.96, 0, weave);
  const rubber = pbr(0x075142, 0.91, 0, weave);
  rubber.polygonOffset = true;
  rubber.polygonOffsetFactor = -1;
  rubber.polygonOffsetUnits = -2;
  const made = {
    oak,
    felt,
    rubber,
    shadow,
    floor: pbr(0x804c2d, 0.54, 0, floor),
    dark: pbr(0x201d1b, 0.36),
    leather: pbr(0x100e0d, 0.76),
    brass: pbr(0xdaa965, 0.29, 0.73),
    ivory: pbr(0xf2ddb4, 0.25),
    black: pbr(0x080808, 0.92),
    wood: pbr(0x5e301d, 0.36, 0, grain),
    metal: pbr(0x40413e, 0.32, 0.7),
    wall: pbr(0x233833, 0.95),
    panel: pbr(0x32231c, 0.53, 0, grain),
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
export function ballSkin(id: number, table = 0) {
  const swatch = [
    0xfff5de, 0xffbc04, 0x1345bb, 0xd62019, 0x623491, 0xf7610a, 0x087645,
    0x821320, 0x111115,
  ];
  const ink = new T.Color(swatch[id > 8 ? id - 8 : id] ?? 0).getStyle();
  const map = table
    ? skinOf(table, id)
    : paint(512, 256, (c) => {
        c.fillStyle = id > 8 ? "#fff6df" : ink;
        c.fillRect(0, 0, 512, 256);
        if (id > 8) {
          c.fillStyle = ink;
          c.fillRect(0, 78, 512, 100);
        }
        if (!id) return;
        for (const x of [128, 384]) {
          c.beginPath();
          c.fillStyle = "#fff9e9";
          c.arc(x, 128, 37, 0, 2 * Math.PI);
          c.fill();
          c.fillStyle = "#101016";
          c.font = `bold ${id >= 10 ? 46 : 54}px Arial`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(String(id), x, 131);
          if (id === 6 || id === 9) c.fillRect(x - 11, 153, 22, 3);
        }
      });
  return new T.MeshPhysicalMaterial({
    map,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    envMapIntensity: 1.1,
  });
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
