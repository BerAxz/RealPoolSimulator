// Places to play, each with its own table. Only paint, furniture and light:
// the cloth, the cushions and the pockets always have the simulated shape.
import * as T from "three";
import { paint, type Palette, pbr, random } from "./materials.js";
import { room } from "./room.js";
import type { Shapes } from "./shapes.js";
import type { Theme } from "./music.js";

export type Legs = "posts" | "pedestals" | "turned" | "blades";
export type Design = {
  legs: Legs;
  // Background, frame and letters of the plaque on the side.
  plaque: readonly [string, string, string];
  // A lit strip under the frame.
  under?: number;
};
export type Venue = {
  id: string;
  name: string;
  table: string;
  music: Theme;
  colors: Partial<Record<Exclude<keyof Palette, "shadow">, number>>;
  background: number;
  sun: readonly [number, number];
  hemi: readonly [number, number, number];
  fill: readonly [number, number];
  design: Design;
  // Returns what hangs over the table, hidden when looking from above.
  build: (s: Shapes) => T.Group;
};
const floor = -0.762;
const spots = [-2.75, -0.87, 0.87, 2.75];
const upright = (mesh: T.Mesh, turn: number) => {
  mesh.rotation.order = "ZXY";
  mesh.rotation.x = Math.PI / 2;
  mesh.rotation.z = turn;
  return mesh;
};
// Upright picture facing the table from the wall of that side.
function sign(
  s: Shapes,
  mat: T.Material,
  side: "x" | "y",
  way: number,
  at: number,
  along: number,
  z: number,
  w: number,
  h: number,
) {
  const mesh =
    side === "y"
      ? s.plane(mat, along, way * at, z, w, h)
      : s.plane(mat, way * at, along, z, w, h);
  return upright(
    mesh,
    side === "y"
      ? way > 0
        ? 0
        : Math.PI
      : way > 0
        ? -Math.PI / 2
        : Math.PI / 2,
  );
}
const halo = (color: string) =>
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    map: paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, color);
      g.addColorStop(1, "#000");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  });
const lit = (map: T.Texture, transparent = false) =>
  new T.MeshBasicMaterial({ map, transparent, depthWrite: !transparent });
function occlusion(s: Shapes) {
  return new T.MeshBasicMaterial({
    map: s.m.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
}

function arena(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  s.plane(m.floor, 0, 0, floor, 24, 20);
  const carpet = pbr(0x12336f, 0.97),
    edge = pbr(0xd9dee6, 0.8);
  s.plane(edge, 0, 0, floor + 0.002, 8.02, 5.98);
  s.plane(carpet, 0, 0, floor + 0.004, 7.9, 5.86);
  // Boards around the playing area.
  const board = paint(1024, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 0);
    g.addColorStop(0, "#0b2a78");
    g.addColorStop(0.5, "#1c62d8");
    g.addColorStop(1, "#0b2a78");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = "#ffcf3f";
    c.fillRect(0, 118, 1024, 10);
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.font = "italic bold 64px Arial";
    c.fillText("REAL POOL", 270, 62);
    c.font = "bold 46px Arial";
    c.fillStyle = "#ffcf3f";
    c.fillText("★  GRAN FINAL  ★", 740, 62);
  });
  const boards = lit(board);
  boards.color.setScalar(0.72);
  for (const way of [-1, 1]) {
    s.box(m.dark, 0, way * 3.42, -0.42, 8.9, 0.09, 0.68);
    s.box(m.dark, way * 4.44, 0, -0.42, 0.09, 6.9, 0.68);
    for (const x of [-2.2, 2.2])
      sign(s, boards, "y", way, 3.37, x, -0.42, 4.4, 0.55);
    for (const y of [-1.7, 1.7])
      sign(s, boards, "x", way, 4.39, y, -0.42, 3.4, 0.425);
  }
  // Stands with public. Few shapes, and one draw for each colour of clothes.
  const rand = random(404);
  const clothes = [0x2c3e6b, 0x7b2632, 0x3a3f47, 0xb9b3a4, 0x2f6a58].map((c) =>
    pbr(c, 0.95),
  );
  const faces = [0xd7a07e, 0x8c5a3c, 0xf0c5a4, 0x5d3a28].map((c) =>
    pbr(c, 0.9),
  );
  const hair = [0x17110f, 0x4a2c1a, 0xa77b45].map((c) => pbr(c, 0.95));
  const head = () =>
      s.geometry("head", () => new T.SphereGeometry(0.105, 10, 8)),
    cap = () =>
      s.geometry("hair", () =>
        new T.SphereGeometry(0.115, 10, 6, 0, 2 * Math.PI, 0, 1.6).rotateX(
          Math.PI / 2,
        ),
      ),
    trunk = () =>
      s.geometry("trunk", () =>
        new T.CapsuleGeometry(0.17, 0.3, 3, 8).rotateX(Math.PI / 2),
      );
  const pick = <V>(list: readonly V[]) =>
    list[Math.floor(rand() * list.length)] as V;
  for (const [side, way] of [
    ["y", 1],
    ["y", -1],
    ["x", 1],
  ] as const) {
    const wide = side === "y" ? 11 : 8;
    for (let row = 0; row < 4; row++) {
      const out = (side === "y" ? 4.3 : 5.3) + row * 0.85,
        z = floor + 0.22 + row * 0.36;
      if (side === "y") s.box(m.panel, 0, way * out, z - 0.18, wide, 0.85, 0.4);
      else s.box(m.panel, way * out, 0, z - 0.18, 0.85, wide, 0.4);
      for (let i = 0; i < wide / 0.62; i++) {
        if (rand() < 0.16) continue;
        const along = -wide / 2 + 0.4 + i * 0.62 + (rand() - 0.5) * 0.14,
          x = side === "y" ? along : way * out,
          y = side === "y" ? way * out : along,
          up = z + 0.55 + 0.07 * rand();
        s.mesh(trunk(), pick(clothes), x, y, up - 0.22);
        s.mesh(head(), pick(faces), x, y, up + 0.2);
        s.mesh(cap(), pick(hair), x, y, up + 0.225);
      }
    }
  }
  // Big screen over the end without public.
  const screen = paint(1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, "#071a4d");
    g.addColorStop(1, "#1450c4");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 512);
    c.strokeStyle = "#ffffff14";
    c.lineWidth = 40;
    for (let i = -4; i < 14; i++) {
      c.beginPath();
      c.moveTo(i * 120, 512);
      c.lineTo(i * 120 + 300, 0);
      c.stroke();
    }
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.font = "italic bold 128px Arial";
    c.fillText("REAL POOL", 512, 220);
    c.fillStyle = "#ffcf3f";
    c.font = "bold 62px Arial";
    c.fillText("CAMPEONATO · GRAN FINAL", 512, 330);
    c.fillRect(212, 372, 600, 8);
  });
  const display = lit(screen);
  display.color.setScalar(0.85);
  s.box(m.black, -6.4, 0, 1.15, 0.16, 6.3, 3.2);
  sign(s, display, "x", -1, 6.3, 0, 1.15, 6, 3);
  for (const way of [-1, 1]) {
    s.box(m.black, 0, way * 8.1, 1.4, 16, 0.1, 5);
    s.box(m.black, way * 9, 0, 1.4, 0.1, 17, 5);
  }
  // Spotlights that shine through the smoke.
  const beam = new T.MeshBasicMaterial({
    color: 0x6f9dff,
    transparent: true,
    opacity: 0.05,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  const flare = halo("#cfe0ff");
  for (const x of [-3.6, -1.2, 1.2, 3.6])
    for (const way of [-1, 1]) {
      s.box(m.dark, x, way * 6.9, 3.1, 0.3, 0.3, 0.3);
      const cone = s.cylinder(beam, x, way * 5.4, 1.4, 1.1, 4.2, 0.1);
      cone.rotation.x = way * -0.75;
      cone.receiveShadow = false;
      sign(s, flare, "y", way, 6.7, x, 3, 1.5, 1.5);
    }
  // The lit frame that hangs over tournament tables.
  const white = new T.MeshBasicMaterial({ color: 0xf6f9ff });
  for (const way of [-1, 1]) {
    lamps.add(s.box(m.dark, 0, way * 0.5, 1.42, 2.7, 0.2, 0.09, 0.02));
    lamps.add(s.box(white, 0, way * 0.5, 1.372, 2.62, 0.15, 0.01));
    lamps.add(s.box(m.dark, way * 1.25, 0, 1.42, 0.2, 1.2, 0.09, 0.02));
    lamps.add(s.box(white, way * 1.25, 0, 1.372, 0.15, 0.9, 0.01));
    for (const x of [-1.25, 1.25])
      lamps.add(s.cylinder(m.metal, x, way * 0.5, 2.5, 0.006, 2.1));
  }
  // Chairs of the players and small tables, where the club has its stools.
  const shade = occlusion(s);
  for (const x of spots)
    for (const way of [-1, 1]) {
      const y = way * 2.91;
      s.plane(shade, x, y, floor + 0.006, 1.1, 1);
      if (Math.abs(x) > 2) {
        s.box(carpet, x, y, -0.33, 0.34, 0.34, 0.09, 0.03);
        s.box(carpet, x, y + way * 0.16, -0.05, 0.34, 0.05, 0.5, 0.02);
        for (const a of [-0.14, 0.14])
          for (const b of [-0.14, 0.14])
            s.cylinder(m.metal, x + a, y + b, -0.57, 0.013, 0.38);
      } else {
        s.cylinder(m.metal, x, y, -0.45, 0.03, 0.62);
        s.cylinder(m.dark, x, y, -0.745, 0.17, 0.03);
        s.cylinder(m.dark, x, y, -0.13, 0.185, 0.025);
        s.cylinder(edge, x - 0.06, y, -0.05, 0.03, 0.14);
        s.cylinder(carpet, x + 0.07, y, -0.06, 0.035, 0.11);
      }
    }
  return lamps;
}

function basement(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  const rand = random(88);
  const concrete = paint(1024, 1024, (c) => {
    c.fillStyle = "#8b8780";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5200; i++) {
      const k = 100 + 80 * rand();
      c.fillStyle = `rgba(${k},${k - 4},${k - 10},.22)`;
      c.fillRect(rand() * 1024, rand() * 1024, 2 + 12 * rand(), 2 + 9 * rand());
    }
    for (let i = 0; i < 9; i++) {
      const x = 90 + 840 * rand(),
        y = 90 + 840 * rand(),
        r = 30 + 60 * rand();
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(40,34,28,.35)");
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    c.strokeStyle = "rgba(45,40,36,.75)";
    for (let i = 0; i < 6; i++) {
      let x = rand() * 1024,
        y = rand() * 1024;
      c.lineWidth = 1 + 1.5 * rand();
      c.beginPath();
      c.moveTo(x, y);
      for (let n = 0; n < 14; n++) {
        x += 60 * (rand() - 0.4);
        y += 60 * (rand() - 0.5);
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  concrete.repeat.set(0.4, 0.4);
  s.plane(pbr(0xffffff, 0.86, 0, concrete), 0, 0, floor, 9, 7);
  const bricks = (wide: number) => {
    const map = paint(512, 512, (c) => {
      c.fillStyle = "#4c423b";
      c.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 16; row++)
        for (let i = -1; i < 8; i++) {
          const k = 0.72 + 0.4 * rand();
          c.fillStyle = `rgb(${132 * k},${66 * k},${48 * k})`;
          c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
          c.fillStyle = "rgba(255,220,190,.07)";
          c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 5);
        }
    });
    // Around 25 cm for each brick.
    map.repeat.set(wide / 2, 1.3);
    return pbr(0xffffff, 0.95, 0, map);
  };
  const long = bricks(9),
    short = bricks(7);
  for (const way of [-1, 1]) {
    sign(s, long, "y", way, 3.43, 0, 0.53, 9, 2.6);
    sign(s, short, "x", way, 4.4, 0, 0.53, 7, 2.6);
    s.box(m.dark, 0, way * 3.4, floor + 0.05, 9, 0.05, 0.1);
    s.box(m.dark, way * 4.37, 0, floor + 0.05, 0.05, 7, 0.1);
  }
  // Seen only from below, so that it does not cover the view from above.
  const ceiling = s.plane(pbr(0x4a3627, 0.95), 0, 0, 1.82, 9, 7);
  ceiling.rotation.x = Math.PI;
  for (let i = -3; i <= 3; i++)
    lamps.add(s.box(m.wood, i * 1.3, 0, 1.73, 0.12, 6.9, 0.17));
  // Pipes with their joints.
  for (const [y, z, r] of [
    [3.27, 1.48, 0.05],
    [3.3, 1.32, 0.03],
  ] as const) {
    const pipe = s.cylinder(m.metal, 0, y, z, r, 8.8);
    pipe.rotation.y = Math.PI / 2;
    for (const x of [-3, -1, 1, 3]) {
      const ring = s.cylinder(m.brass, x, y, z, r * 1.35, 0.06);
      ring.rotation.y = Math.PI / 2;
    }
  }
  s.cylinder(m.metal, 4.2, 3.2, 0.5, 0.06, 2.6);
  // Neon signs.
  const neon = (
    text: string,
    color: string,
    w: number,
    h: number,
    draw?: (c: CanvasRenderingContext2D) => void,
  ) =>
    lit(
      paint(w, h, (c) => {
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineJoin = "round";
        c.font = `italic bold ${h * 0.5}px Georgia`;
        for (const [blur, stroke, line] of [
          [34, color, 9],
          [16, color, 6],
          [0, "#fff", 2.5],
        ] as const) {
          c.shadowColor = color;
          c.shadowBlur = blur;
          c.strokeStyle = stroke;
          c.lineWidth = line;
          c.strokeText(text, w / 2, h / 2);
          draw?.(c);
        }
      }),
      true,
    );
  const pink = halo("#8a1c4d"),
    blue = halo("#154a73");
  sign(s, pink, "y", 1, 3.4, 0, 0.75, 4, 2.2);
  sign(s, neon("Billar", "#ff3d8b", 768, 256), "y", 1, 3.36, 0, 0.75, 2.1, 0.7);
  sign(s, blue, "x", 1, 4.37, 0, 0.75, 2.6, 2);
  sign(
    s,
    neon("8", "#36c9ff", 256, 256, (c) => {
      c.beginPath();
      c.arc(128, 128, 96, 0, 2 * Math.PI);
      c.stroke();
    }),
    "x",
    1,
    4.33,
    0,
    0.75,
    0.95,
    0.95,
  );
  // Shelves with boxes, bottles and paint cans.
  const card = pbr(0xa9804e, 0.95),
    tape = pbr(0xd9c08a, 0.7);
  const cans = [0x3e6f8e, 0xb5482f, 0x5d8a46, 0xd0a13a].map((c) =>
    pbr(c, 0.4, 0.2),
  );
  for (const z of [-0.35, 0.15, 0.65])
    s.box(m.wood, 0, -3.2, z, 3.4, 0.4, 0.035);
  for (const x of [-1.68, 0, 1.68])
    s.box(m.dark, x, -3.2, 0.05, 0.05, 0.38, 1.62);
  for (const [level, z] of [-0.33, 0.17, 0.67].entries())
    for (let x = -1.5; x < 1.55; x += 0.34) {
      const kind = rand();
      if (Math.abs(x) < 0.1 || kind < 0.12) continue;
      if (kind < 0.5) {
        const h = 0.16 + 0.12 * rand();
        s.box(card, x, -3.2, z + h / 2, 0.28, 0.26, h);
        s.box(tape, x, -3.2, z + h, 0.05, 0.262, 0.004);
      } else
        for (const dx of [-0.075, 0.075])
          s.cylinder(
            cans[(level + Math.round(x * 3 + 9)) % 4] ?? card,
            x + dx,
            -3.18,
            z + 0.08,
            0.06,
            0.16,
          );
    }
  // Old sofa against the other wall.
  const velvet = pbr(0x5a3550, 0.98);
  s.box(velvet, 0, 3.2, -0.5, 1.45, 0.4, 0.3, 0.05);
  s.box(velvet, 0, 3.36, -0.16, 1.45, 0.13, 0.52, 0.05);
  for (const x of [-0.68, 0.68])
    s.box(velvet, x, 3.2, -0.36, 0.15, 0.42, 0.44, 0.05);
  // Beer crates and stools, where the club has its stools.
  const shade = occlusion(s),
    crate = [pbr(0xa3271f, 0.7), pbr(0x25533b, 0.7)];
  for (const [i, x] of spots.entries())
    for (const way of [-1, 1]) {
      const y = way * 2.91;
      s.plane(shade, x, y, floor + 0.002, 1.1, 1);
      if ((i + (way > 0 ? 1 : 0)) % 2)
        for (const [n, z] of [-0.63, -0.35].entries()) {
          const box = s.box(
            crate[(i + n) % 2] ?? card,
            x,
            y,
            z,
            0.3,
            0.25,
            0.26,
            0.015,
          );
          box.rotation.z = 0.2 * (n ? 1 : -1);
        }
      else {
        s.cylinder(m.wood, x, y, -0.06, 0.17, 0.05);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            s.cylinder(m.wood, x + a * 0.1, y + b * 0.1, -0.42, 0.018, 0.68);
      }
    }
  // A long lamp of green glass, as in old billiard rooms.
  const glass = pbr(0x1d6b43, 0.22),
    bulb = new T.MeshBasicMaterial({ color: 0xffdf9a });
  const bar = s.cylinder(m.brass, 0, 0, 1.5, 0.018, 2.1);
  bar.rotation.y = Math.PI / 2;
  lamps.add(bar);
  for (const x of [-0.8, 0, 0.8]) {
    lamps.add(s.cylinder(m.brass, x, 0, 1.64, 0.006, 0.34));
    lamps.add(s.cylinder(m.brass, x, 0, 1.44, 0.05, 0.1));
    lamps.add(s.cylinder(glass, x, 0, 1.33, 0.25, 0.15, 0.09));
    lamps.add(s.cylinder(bulb, x, 0, 1.252, 0.235, 0.006));
  }
  return lamps;
}

function rooftop(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  const rand = random(2077);
  // Deck, and nothing beyond the railing but the city.
  s.plane(m.floor, 0, 0, floor, 9.2, 7.2);
  s.box(m.dark, 0, 0, floor - 0.2, 9.3, 7.3, 0.36);
  const city = paint(2048, 512, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#070b24");
    sky.addColorStop(0.45, "#251a52");
    sky.addColorStop(0.72, "#7a3569");
    sky.addColorStop(0.86, "#e07a52");
    sky.addColorStop(1, "#2a1630");
    c.fillStyle = sky;
    c.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = `rgba(255,255,255,${0.25 + 0.7 * rand()})`;
      const r = 0.6 + rand();
      c.fillRect(rand() * 2048, rand() * 210, r, r);
    }
    c.fillStyle = "#fff3d6";
    c.shadowColor = "#fff3d6";
    c.shadowBlur = 40;
    c.beginPath();
    c.arc(560, 90, 26, 0, 2 * Math.PI);
    c.fill();
    c.shadowBlur = 0;
    for (const [color, low, high, step, light] of [
      ["#35214f", 90, 190, 44, 0.12],
      ["#150f2b", 40, 160, 62, 0.42],
    ] as const)
      for (let x = 0; x < 2048; x += step) {
        const w = Math.min(2048 - x, step * (0.72 + 0.4 * rand())),
          h = low + (high - low) * rand() ** 1.5,
          top = 470 - h;
        c.fillStyle = color;
        c.fillRect(x, top, w, 512);
        if (rand() < 0.2) c.fillRect(x + w / 2, top - 26, 2, 26);
        for (let y = top + 6; y < 500; y += 9)
          for (let u = x + 4; u < x + w - 5; u += 8)
            if (rand() < light) {
              c.fillStyle = rand() < 0.75 ? "#ffd27a" : "#9fd8ff";
              c.globalAlpha = 0.4 + 0.6 * rand();
              c.fillRect(u, y, 4, 5);
              c.globalAlpha = 1;
            }
      }
  });
  const sky = s.mesh(
    new T.CylinderGeometry(15, 15, 13, 48, 1, true).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ map: city, side: T.BackSide }),
    0,
    0,
    3.4,
  );
  sky.receiveShadow = false;
  // Glass railing.
  const glass = new T.MeshStandardMaterial({
    color: 0xa9c4e0,
    transparent: true,
    opacity: 0.13,
    roughness: 0.05,
    metalness: 0.2,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (const way of [-1, 1]) {
    s.box(glass, 0, way * 3.42, -0.28, 8.8, 0.015, 0.86);
    s.box(glass, way * 4.4, 0, -0.28, 0.015, 6.8, 0.86);
    s.box(m.metal, 0, way * 3.42, 0.19, 8.9, 0.05, 0.035, 0.01);
    s.box(m.metal, way * 4.4, 0, 0.19, 0.05, 6.9, 0.035, 0.01);
    for (let i = -4; i <= 4; i++) {
      s.box(m.metal, i * 1.1, way * 3.42, -0.28, 0.035, 0.035, 0.94);
      if (Math.abs(i) < 4)
        s.box(m.metal, way * 4.4, i * 1.1, -0.28, 0.035, 0.035, 0.94);
    }
  }
  // Strings of bulbs between the posts.
  const bulb = new T.MeshBasicMaterial({ color: 0xffd48a }),
    glow = halo("#b0702a");
  const tiny = s.geometry("bulb", () => new T.SphereGeometry(0.032, 8, 6));
  const corners = [
    [-4.3, -3.32],
    [4.3, -3.32],
    [4.3, 3.32],
    [-4.3, 3.32],
  ] as const;
  for (const [i, [x, y]] of corners.entries()) {
    s.cylinder(m.metal, x, y, 0.62, 0.035, 2.75);
    const [u, v] = corners[(i + 1) % 4] ?? [0, 0];
    const line: T.Vector3[] = [];
    for (let n = 0; n <= 24; n++) {
      const t = n / 24;
      line.push(
        new T.Vector3(
          x + (u - x) * t,
          y + (v - y) * t,
          1.95 - 0.5 * Math.sin(Math.PI * t),
        ),
      );
    }
    s.mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(line), 40, 0.006, 5),
      m.dark,
    );
    for (const p of line.filter((_, n) => n % 2)) {
      s.mesh(tiny, bulb, p.x, p.y, p.z - 0.045);
      const side = i % 2 ? "x" : "y",
        way = i === 0 || i === 3 ? -1 : 1;
      sign(
        s,
        glow,
        side,
        way,
        Math.abs(side === "x" ? p.x : p.y),
        side === "x" ? p.y : p.x,
        p.z - 0.045,
        0.5,
        0.5,
      );
    }
  }
  // Plants, where the club has its stools.
  const pot = pbr(0xd8d2c6, 0.8),
    leaves = [pbr(0x2f6b3c, 0.9), pbr(0x3f8446, 0.9)],
    shade = occlusion(s);
  const leaf = s.geometry("leaf", () => new T.IcosahedronGeometry(1, 1));
  for (const [i, x] of spots.entries())
    for (const way of [-1, 1]) {
      const y = way * 2.91;
      s.plane(shade, x, y, floor + 0.002, 1.1, 1);
      s.cylinder(pot, x, y, -0.58, 0.12, 0.36, 0.175);
      for (let n = 0; n < 9; n++) {
        const a = n * 2.4 + i,
          r = 0.035 + 0.075 * rand();
        const tuft = s.mesh(
          leaf,
          leaves[n % 2] ?? pot,
          x + r * Math.cos(a),
          y + r * Math.sin(a),
          -0.38 + 0.055 * n,
        );
        tuft.scale.set(0.1, 0.1, 0.13).multiplyScalar(1.2 - 0.07 * n);
      }
    }
  // Two slim bars of light hung from a beam.
  const white = new T.MeshBasicMaterial({ color: 0xfff1dc });
  for (const way of [-1, 1]) {
    lamps.add(s.box(m.dark, 0, way * 0.27, 1.43, 2.3, 0.07, 0.06, 0.015));
    lamps.add(s.box(white, 0, way * 0.27, 1.397, 2.24, 0.05, 0.008));
    for (const x of [-1, 1])
      lamps.add(s.cylinder(m.metal, x, way * 0.27, 1.95, 0.004, 1));
  }
  for (const x of [-1, 1]) lamps.add(s.box(m.wood, x, 0, 2.45, 0.1, 6.7, 0.14));
  return lamps;
}

// The same places that the server knows.
export const venues: readonly Venue[] = [
  {
    id: "club",
    name: "Club",
    table: "Paño verde y caoba",
    music: "swing",
    colors: {},
    background: 0x101616,
    sun: [0xfff4df, 10],
    hemi: [0xffe6ce, 0x9592a9, 0.5],
    fill: [0xe3ffff, 3.4],
    design: { legs: "posts", plaque: ["#201915", "#dfb777", "#efd296"] },
    build: room,
  },
  {
    id: "arena",
    name: "Gran final",
    table: "Profesional azul y negra",
    music: "groove",
    colors: {
      felt: 0x0a63bd,
      rubber: 0x0a539f,
      oak: 0x2a2c31,
      wood: 0x17181c,
      panel: 0x23262e,
      leather: 0x0b0c0f,
      brass: 0xcfd6dd,
      dark: 0x15171b,
      ivory: 0xffffff,
      metal: 0x8b9299,
      floor: 0x3a3d46,
    },
    background: 0x05070d,
    sun: [0xf7faff, 11.5],
    hemi: [0xcfdcff, 0x39415c, 0.55],
    fill: [0xdce8ff, 3.6],
    design: { legs: "pedestals", plaque: ["#0b2a78", "#cfd6dd", "#ffffff"] },
    build: arena,
  },
  {
    id: "sotano",
    name: "Sótano",
    table: "Vieja, paño camel",
    music: "lofi",
    colors: {
      felt: 0xa07a43,
      rubber: 0x86622f,
      oak: 0xa9713a,
      wood: 0x6d4526,
      leather: 0x3a2417,
      brass: 0xa88654,
      dark: 0x2b221c,
      metal: 0x6d6259,
      ivory: 0xe9dcc0,
    },
    background: 0x0c0908,
    sun: [0xffe2b0, 9],
    hemi: [0xffcf9f, 0x5d4a52, 0.42],
    fill: [0xffc78f, 2.6],
    design: { legs: "turned", plaque: ["#3a2417", "#a88654", "#e9dcc0"] },
    build: basement,
  },
  {
    id: "azotea",
    name: "Azotea",
    table: "Blanca y dorada, paño gris",
    music: "night",
    colors: {
      felt: 0x59657a,
      rubber: 0x4a5569,
      oak: 0xf6f1e8,
      wood: 0xe4ddd0,
      leather: 0x24262c,
      brass: 0xe9b95c,
      dark: 0x24262c,
      metal: 0x8f949c,
      floor: 0x8d6a4c,
      ivory: 0xe9b95c,
    },
    background: 0x0b0f2a,
    sun: [0xfff1dd, 10.5],
    hemi: [0xb9b4ff, 0x6a4a5e, 0.62],
    fill: [0xffc9d8, 3.2],
    design: {
      legs: "blades",
      plaque: ["#24262c", "#e9b95c", "#ffffff"],
      under: 0xb03bff,
    },
    build: rooftop,
  },
];
export const venueAt = (id: string) =>
  (venues.find((v) => v.id === id) ?? venues[0]) as Venue;
