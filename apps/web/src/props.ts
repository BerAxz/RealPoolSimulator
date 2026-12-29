import * as T from "three";
import { paint, pbr, random } from "./materials.js";
import type { Shapes } from "./shapes.js";

const floor = -0.762;
// Smooth noise that repeats, from 0 to 1, for the pictures of walls and floors.
// It is worked out once in a grid and then only looked up.
export function clouds(seed: number, size: number) {
  const rand = random(seed),
    cells = Float32Array.from({ length: size * size }, rand),
    n = 512,
    sum = new Float32Array(n * n);
  for (let o = 1, gain = 0.5; o < 17; o *= 2, gain /= 2) {
    const step = new Float32Array(n),
      from = new Uint16Array(n),
      to = new Uint16Array(n);
    for (let x = 0; x < n; x++) {
      const at = (x / n) * size * o,
        i = Math.floor(at),
        f = at - i;
      from[x] = i % size;
      to[x] = (i + 1) % size;
      step[x] = f * f * (3 - 2 * f);
    }
    for (let y = 0; y < n; y++) {
      const up = (from[y] ?? 0) * size,
        low = (to[y] ?? 0) * size,
        b = step[y] ?? 0;
      for (let x = 0; x < n; x++) {
        const i = from[x] ?? 0,
          j = to[x] ?? 0,
          a = step[x] ?? 0,
          p = cells[up + i] ?? 0,
          q = cells[low + i] ?? 0,
          t = p + ((cells[up + j] ?? 0) - p) * a,
          w = q + ((cells[low + j] ?? 0) - q) * a;
        sum[y * n + x] = (sum[y * n + x] ?? 0) + gain * (t + (w - t) * b);
      }
    }
  }
  return (u: number, v: number) => {
    const x = u * n,
      y = v * n,
      i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      up = (j & 511) * n,
      low = ((j + 1) & 511) * n,
      p = sum[up + (i & 511)] ?? 0,
      q = sum[low + (i & 511)] ?? 0,
      t = p + ((sum[up + ((i + 1) & 511)] ?? 0) - p) * a,
      w = q + ((sum[low + ((i + 1) & 511)] ?? 0) - q) * a;
    return t + (w - t) * (y - j);
  };
}
// Colour and height of each point, from 0 to 255.
type Dot = readonly [number, number, number, number];
export function textured(
  w: number,
  h: number,
  dot: (x: number, y: number) => Dot,
) {
  const color = new ImageData(w, h),
    relief = new ImageData(w, h);
  const ink = color.data,
    high = relief.data;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const d = dot(x, y);
      ink[i] = d[0];
      ink[i + 1] = d[1];
      ink[i + 2] = d[2];
      high[i] = high[i + 1] = high[i + 2] = d[3];
      ink[i + 3] = high[i + 3] = 255;
    }
  const map = paint(w, h, (c) => c.putImageData(color, 0, 0)),
    bump = paint(w, h, (c) => c.putImageData(relief, 0, 0));
  bump.colorSpace = T.NoColorSpace;
  map.anisotropy = 8;
  return { map, bump };
}

// A bar stool with splayed legs. Its seat is padded, or just wood.
export function stool(
  s: Shapes,
  x: number,
  y: number,
  padded: boolean,
  turn = 0,
) {
  const { m } = s;
  const legs = s.geometry("stool-leg", () =>
    new T.CylinderGeometry(0.019, 0.013, 0.7, 12).rotateX(Math.PI / 2),
  );
  const top = floor + 0.7;
  for (let i = 0; i < 4; i++) {
    const a = turn + (i + 0.5) * (Math.PI / 2);
    const leg = s.mesh(
      legs,
      m.wood,
      x + 0.128 * Math.cos(a),
      y + 0.128 * Math.sin(a),
      floor + 0.35,
    );
    leg.rotation.set(0.1 * Math.sin(a), -0.1 * Math.cos(a), 0);
    leg.castShadow = true;
  }
  for (const [z, r, tube, of] of [
    [0.24, 0.148, 0.0085, padded ? m.brass : m.wood],
    [0.46, 0.122, 0.0065, m.wood],
  ] as const)
    s.mesh(
      s.geometry(`ring${r}`, () => new T.TorusGeometry(r, tube, 8, 36)),
      of,
      x,
      y,
      floor + z,
    );
  if (!padded) {
    const seat = s.geometry("stool-seat", () =>
      new T.LatheGeometry(
        [
          [0, 0.022],
          [0.09, 0.024],
          [0.15, 0.034],
          [0.172, 0.03],
          [0.176, 0.016],
          [0.165, 0],
          [0, 0],
        ]
          .reverse()
          .map(([a, b]) => new T.Vector2(a, b)),
        40,
      ).rotateX(Math.PI / 2),
    );
    s.mesh(seat, m.oak, x, y, top);
    return;
  }
  const cushion = s.geometry("stool-cushion", () =>
    new T.LatheGeometry(
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * 0.62;
        return new T.Vector2(
          0.184 * Math.sin(Math.min(Math.PI / 2, a * 1.25)) ** 0.75,
          0.03 + 0.062 * Math.cos(a) ** (i < 8 ? 0.6 : 1),
        );
      })
        .concat(new T.Vector2(0.178, 0.005))
        .reverse(),
      44,
    ).rotateX(Math.PI / 2),
  );
  s.cylinder(m.wood, x, y, top - 0.004, 0.172, 0.028);
  s.cylinder(m.brass, x, y, top + 0.014, 0.186, 0.014);
  const pad = s.mesh(cushion, m.leather, x, y, top + 0.005);
  pad.castShadow = true;
  s.cylinder(m.brass, x, y, top + 0.096, 0.012, 0.006);
}

// A plastic crate for bottles, open on its sides, with some of them inside.
export function crate(
  s: Shapes,
  x: number,
  y: number,
  z: number,
  turn: number,
  of: T.Material,
  glass: T.Material,
  cap: T.Material,
  seed: number,
) {
  const rand = random(seed),
    c = Math.cos(turn),
    d = Math.sin(turn);
  const put = (
    mat: T.Material,
    u: number,
    v: number,
    up: number,
    a: number,
    b: number,
    h: number,
    r = 0.006,
  ) => {
    const o = s.box(
      mat,
      x + u * c - v * d,
      y + u * d + v * c,
      z + up,
      a,
      b,
      h,
      r,
    );
    o.rotation.z = turn;
    return o;
  };
  put(of, 0, 0, 0.012, 0.36, 0.27, 0.024);
  for (const k of [-1, 1]) {
    for (const up of [0.07, 0.235])
      for (const [u, v, a, b] of [
        [0, k * 0.13, 0.36, 0.012],
        [k * 0.174, 0, 0.012, 0.27],
      ] as const)
        put(of, u, v, up, a, b, up > 0.1 ? 0.05 : 0.06, 0.005);
    for (const [u, v] of [
      [k * 0.166, 0.122],
      [k * 0.166, -0.122],
      [k * 0.058, 0.129],
      [k * 0.058, -0.129],
    ] as const)
      put(of, u, v, 0.13, 0.03, 0.016, 0.25, 0.005);
  }
  for (let i = -1.5; i < 2; i++)
    for (const j of [-1, 0, 1]) {
      if (rand() < 0.22) continue;
      const u = i * 0.082,
        v = j * 0.08,
        px = x + u * c - v * d,
        py = y + u * d + v * c;
      s.cylinder(glass, px, py, z + 0.115, 0.03, 0.17);
      s.cylinder(glass, px, py, z + 0.22, 0.03, 0.045, 0.012);
      s.cylinder(glass, px, py, z + 0.265, 0.012, 0.05);
      s.cylinder(cap, px, py, z + 0.294, 0.015, 0.012);
    }
}

// Pictures of a billiard room: the poster, the plan of a table and a notice.
export function prints() {
  const frame = (c: CanvasRenderingContext2D, back: string, line: string) => {
    c.fillStyle = back;
    c.fillRect(0, 0, 384, 512);
    c.strokeStyle = line;
    c.lineWidth = 3;
    c.strokeRect(16, 16, 352, 480);
    c.lineWidth = 1;
    c.strokeRect(23, 23, 338, 466);
    c.textAlign = "center";
  };
  const orb = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    n: string,
  ) => {
    const g = c.createRadialGradient(
      x - r * 0.35,
      y - r * 0.4,
      r * 0.05,
      x,
      y,
      r,
    );
    g.addColorStop(0, "#fff");
    g.addColorStop(0.2, color);
    g.addColorStop(1, "#140d08");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.fillStyle = "#f1e6cb";
    c.beginPath();
    c.arc(x, y, r * 0.42, 0, 7);
    c.fill();
    c.fillStyle = "#17130f";
    c.font = `bold ${r * 0.55}px Georgia`;
    c.fillText(n, x, y + r * 0.19);
  };
  const plan = (c: CanvasRenderingContext2D) => {
    frame(c, "#e6d8b6", "#3a2a1a");
    c.fillStyle = "#3a2a1a";
    c.font = "bold 27px Georgia";
    c.fillText("LA MESA", 192, 66);
    c.fillStyle = "#6b3f20";
    c.fillRect(104, 92, 176, 330);
    c.fillStyle = "#2f6b54";
    c.fillRect(118, 106, 148, 302);
    c.fillStyle = "#120d09";
    for (const x of [116, 268])
      for (const y of [104, 257, 410]) {
        c.beginPath();
        c.arc(x, y, 9, 0, 7);
        c.fill();
      }
    c.strokeStyle = "#f1e6cb";
    c.lineWidth = 2;
    c.setLineDash([7, 5]);
    c.beginPath();
    c.moveTo(192, 350);
    c.lineTo(262, 250);
    c.lineTo(150, 112);
    c.stroke();
    c.setLineDash([]);
    orb(c, 192, 350, 9, "#fff8e6", "");
    orb(c, 168, 134, 9, "#c4281e", "");
    c.fillStyle = "#3a2a1a";
    c.font = "italic 19px Georgia";
    c.fillText("ángulo de entrada, ángulo de salida", 192, 462);
  };
  const shot = (c: CanvasRenderingContext2D) => {
    frame(c, "#5e1a17", "#d8b36a");
    c.fillStyle = "#e9cf97";
    c.font = "bold 44px Georgia";
    c.fillText("CAMPEÓN", 192, 86);
    c.save();
    c.translate(192, 262);
    for (const k of [-1, 1]) {
      c.save();
      c.rotate(k * 0.62);
      const g = c.createLinearGradient(0, -170, 0, 170);
      g.addColorStop(0, "#f0dcae");
      g.addColorStop(0.55, "#c88d4c");
      g.addColorStop(0.56, "#2a140c");
      g.addColorStop(1, "#5a2a16");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-4, -172);
      c.lineTo(4, -172);
      c.lineTo(8, 172);
      c.lineTo(-8, 172);
      c.fill();
      c.restore();
    }
    c.restore();
    orb(c, 192, 252, 68, "#22252b", "8");
    c.fillStyle = "#e9cf97";
    c.font = "22px Georgia";
    c.fillText("T O R N E O   D E L   C L U B", 192, 448);
  };
  const club = (c: CanvasRenderingContext2D) => {
    frame(c, "#1f423c", "#d9b771");
    c.fillStyle = "#e2c795";
    c.font = "bold 43px Georgia";
    c.fillText("BILLIARDS", 192, 88);
    c.font = "21px Georgia";
    c.fillText("S O C I A L    C L U B", 192, 451);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j <= i; j++)
        orb(
          c,
          192 + 88 * (j - i / 2),
          172 + 78 * i,
          42,
          ["#d89a35", "#b8442e", "#23302c"][i] ?? "#fff",
          String(i * 3 + j + 1),
        );
  };
  return [plan, club, shot].map((draw) =>
    pbr(0xffffff, 0.75, 0, paint(384, 512, draw)),
  );
}

// An arcade cabinet against the wall at x, looking towards +X.
export function arcade(s: Shapes, x: number, y: number) {
  const { m } = s;
  const side = new T.Shape(
    (
      [
        [0, 0],
        [0.34, 0],
        [0.34, 0.86],
        [0.4, 0.95],
        [0.39, 1.0],
        [0.24, 1.06],
        [0.17, 1.46],
        [0.33, 1.56],
        [0.33, 1.74],
        [0, 1.74],
      ] as const
    ).map(([a, b]) => new T.Vector2(a, b)),
  );
  const cheek = new T.ExtrudeGeometry(side, {
    depth: 0.022,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 1,
  }).rotateX(Math.PI / 2);
  const paintOf = pbr(0x16245c, 0.35),
    lit = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) =>
      new T.MeshBasicMaterial({ map: paint(w, h, draw) });
  for (const k of [-1, 1])
    s.mesh(cheek, k > 0 ? paintOf : paintOf, x, y + k * 0.3 + 0.011, floor);
  s.box(m.dark, x + 0.16, y, floor + 0.43, 0.32, 0.58, 0.84);
  s.box(m.dark, x + 0.09, y, floor + 1.3, 0.16, 0.58, 0.86);
  const panel = s.box(
    m.black,
    x + 0.3,
    y,
    floor + 1.0,
    0.19,
    0.58,
    0.03,
    0.006,
  );
  panel.rotation.y = 0.35;
  for (const [i, color] of [0xe02a2a, 0xf2c21a, 0x2ac45a, 0x2a7de0].entries()) {
    const b = s.cylinder(
      pbr(color, 0.3),
      x + 0.3 + 0.03 * (i % 2),
      y - 0.02 + 0.055 * i,
      floor + 1.022,
      0.015,
      0.016,
    );
    b.rotation.y = 0.35;
  }
  s.cylinder(m.metal, x + 0.31, y - 0.17, floor + 1.05, 0.006, 0.07);
  s.mesh(
    s.geometry("stickball", () => new T.SphereGeometry(0.019, 16, 12)),
    pbr(0xc81e1e, 0.2),
    x + 0.31,
    y - 0.17,
    floor + 1.092,
  );
  const front = (
    mat: T.Material,
    dx: number,
    z: number,
    w: number,
    h: number,
    lean: number,
  ) => {
    const g = new T.PlaneGeometry(w, h)
      .rotateX(Math.PI / 2)
      .rotateZ(Math.PI / 2)
      .rotateY(lean);
    return s.mesh(g, mat, x + dx, y, floor + z);
  };
  front(
    lit(256, 192, (c) => {
      c.fillStyle = "#04120d";
      c.fillRect(0, 0, 256, 192);
      c.fillStyle = "#0b7a4c";
      c.fillRect(34, 46, 188, 108);
      c.strokeStyle = "#c97b35";
      c.lineWidth = 7;
      c.strokeRect(34, 46, 188, 108);
      c.font = "bold 15px monospace";
      c.fillStyle = "#ffe25a";
      c.fillText("1UP 04820", 14, 24);
      c.fillStyle = "#6fe3ff";
      c.fillText("MAX 99150", 154, 24);
      for (const [i, color] of [
        "#f2c21a",
        "#2f6be0",
        "#e23a2a",
        "#9b4fd0",
        "#ff8a2a",
        "#1fb45a",
      ].entries()) {
        c.fillStyle = color;
        c.fillRect(
          148 + 13 * Math.floor((i + 1) / 2) - 6,
          92 + 14 * (i % 3) - 6,
          11,
          11,
        );
      }
      c.fillStyle = "#fff";
      c.fillRect(82, 96, 10, 10);
      c.fillText("PULSA START", 78, 178);
      c.fillStyle = "#0004";
      for (let i = 0; i < 192; i += 3) c.fillRect(0, i, 256, 1);
    }),
    0.212,
    1.27,
    0.5,
    0.38,
    -0.17,
  );
  front(
    lit(384, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 384, 0);
      g.addColorStop(0, "#ff3a6e");
      g.addColorStop(0.5, "#ffb23a");
      g.addColorStop(1, "#ff3a6e");
      c.fillStyle = g;
      c.fillRect(0, 0, 384, 128);
      c.font = "italic bold 76px Arial";
      c.textAlign = "center";
      c.lineWidth = 12;
      c.strokeStyle = "#1a1040";
      c.strokeText("POOL '88", 192, 91);
      c.fillStyle = "#fff";
      c.fillText("POOL '88", 192, 91);
    }),
    0.333,
    1.65,
    0.57,
    0.165,
    0,
  );
  front(
    pbr(
      0xffffff,
      0.6,
      0,
      paint(256, 384, (c) => {
        c.fillStyle = "#16245c";
        c.fillRect(0, 0, 256, 384);
        for (const [i, color] of ["#ff3a6e", "#ffb23a", "#38d0c0"].entries()) {
          c.strokeStyle = color;
          c.lineWidth = 16;
          c.beginPath();
          c.moveTo(-10, 90 + i * 34);
          c.lineTo(110, 90 + i * 34);
          c.lineTo(270, 250 + i * 34);
          c.stroke();
        }
      }),
    ),
    0.3245,
    0.5,
    0.56,
    0.66,
    0,
  );
  s.box(m.metal, x + 0.335, y, floor + 0.36, 0.012, 0.2, 0.24, 0.004);
  for (const k of [-0.045, 0.045])
    s.box(m.black, x + 0.343, y + k, floor + 0.42, 0.006, 0.012, 0.045);
}
