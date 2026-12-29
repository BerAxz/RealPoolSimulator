// Places to play, each with its own table. Only paint, furniture and light:
// the cloth, the cushions and the pockets always have the simulated shape.
import * as T from "three";
import { paint, type Palette, pbr, random } from "./materials.js";
import { room } from "./room.js";
import type { Shapes } from "./shapes.js";
import type { Theme } from "./music.js";
import { city } from "./city.js";
import { banana, grass, leafy, palm, pot, soil } from "./plants.js";
import type { Lamp } from "./glow.js";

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
  // The small lights of the place, and half of its size with floor and ceiling.
  lamps: readonly Lamp[];
  size: readonly [number, number, number, number];
  // Cars that go by under it.
  streets?: true;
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
  // The truss that carries them, all round the hall.
  for (const way of [-1, 1]) {
    for (const [dy, z] of [
      [0, 3.24],
      [0.26, 3.24],
      [0.13, 3.46],
    ] as const) {
      const tube = s.cylinder(m.metal, 0, way * (6.9 + dy), z, 0.022, 13);
      tube.rotation.y = Math.PI / 2;
    }
    for (let i = -14; i < 14; i++) {
      const brace = s.cylinder(
        m.metal,
        i * 0.45 + 0.22,
        way * 7.03,
        3.35,
        0.011,
        0.5,
      );
      brace.rotation.y = i % 2 ? 1.05 : -1.05;
    }
  }
  // Rows of lamps over the steps, and the phones of the public.
  const step = new T.MeshBasicMaterial({ color: 0x3f7dff }),
    phone = new T.MeshBasicMaterial({ color: 0xcfe2ff }),
    spark = halo("#5f7fc4");
  for (let row = 0; row < 4; row++)
    for (const way of [-1, 1]) {
      const y = way * (4.3 + row * 0.85 - 0.43);
      s.box(step, 0, y, floor + 0.23 + row * 0.36, 11, 0.012, 0.02);
      for (let i = 0; i < 3; i++) {
        const x = -5 + 10 * rand(),
          z = floor + 0.72 + row * 0.36 + 0.1 * rand();
        s.box(phone, x, y + way * 0.18, z, 0.07, 0.01, 0.12);
        sign(s, spark, "y", way, Math.abs(y) + 0.16, x, z, 0.5, 0.5);
      }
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
  const slab = pbr(0xffffff, 0.62, 0, concrete);
  slab.bumpMap = concrete;
  slab.bumpScale = 1.2;
  s.plane(slab, 0, 0, floor, 9, 7);
  const bricks = (wide: number) => {
    const map = paint(512, 512, (c) => {
      c.fillStyle = "#4c423b";
      c.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 16; row++)
        for (let i = -1; i < 8; i++) {
          const k = (0.62 + 0.5 * rand()) * (rand() < 0.08 ? 0.6 : 1);
          c.fillStyle = `rgb(${138 * k},${88 * k},${70 * k})`;
          c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
          c.fillStyle = "rgba(255,220,190,.07)";
          c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 5);
        }
    });
    // Around 25 cm for each brick.
    map.repeat.set(wide / 2, 1.3);
    const wall = pbr(0xffffff, 0.88, 0, map);
    wall.bumpMap = map;
    wall.bumpScale = 5;
    return wall;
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
  // Street light through two windows at the level of the pavement.
  const moon = lit(
    paint(256, 96, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, "#5f7fae");
      g.addColorStop(1, "#24344f");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 96);
      c.fillStyle = "#0d1420";
      for (const x of [0, 82, 168, 248]) c.fillRect(x, 0, 8, 96);
      c.fillRect(0, 0, 256, 7);
      c.fillRect(0, 88, 256, 8);
      // Somebody left a bicycle out there.
      c.strokeStyle = "#0d1420";
      c.lineWidth = 3;
      for (const x of [112, 160]) {
        c.beginPath();
        c.arc(x, 74, 19, 0, 7);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(112, 74);
      c.lineTo(128, 44);
      c.lineTo(150, 46);
      c.lineTo(134, 74);
      c.lineTo(112, 74);
      c.moveTo(150, 40);
      c.lineTo(160, 74);
      c.stroke();
    }),
  );
  for (const x of [-2.7, 2.7]) {
    s.box(m.dark, x, 3.41, 1.02, 1.16, 0.06, 0.5, 0.01);
    sign(s, moon, "y", 1, 3.375, x, 1.02, 1.06, 0.4);
  }
  // An old wooden stair to the street, and the boiler beside it.
  for (let i = 0; i < 8; i++)
    s.box(
      m.wood,
      -4.18,
      -3.1 + i * 0.27,
      floor + 0.12 + i * 0.24,
      0.42,
      0.29,
      0.05,
      0.008,
    );
  for (const x of [-4.38, -3.99]) {
    const rail = s.box(m.dark, x, -2.15, floor + 0.93, 0.035, 2.95, 0.16);
    rail.rotation.x = Math.atan2(0.24, 0.27);
  }
  s.cylinder(pbr(0x8f4a34, 0.45, 0.35), -4.05, 2.95, -0.1, 0.26, 1.25);
  for (const z of [-0.6, 0.1, 0.45])
    s.cylinder(m.brass, -4.05, 2.95, z, 0.268, 0.035);
  s.cylinder(m.metal, -4.05, 2.95, 1.1, 0.055, 1.4);
  // A dartboard with its lamp.
  const darts = pbr(
    0xffffff,
    0.9,
    0,
    paint(256, 256, (c) => {
      c.fillStyle = "#15110e";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 20; i++)
        for (const [r, even, odd] of [
          [104, "#b3271e", "#1d6b3c"],
          [96, "#e6d3a8", "#17130f"],
          [62, "#b3271e", "#1d6b3c"],
          [55, "#e6d3a8", "#17130f"],
        ] as const) {
          c.fillStyle = i % 2 ? odd : even;
          c.beginPath();
          c.moveTo(128, 128);
          c.arc(
            128,
            128,
            r,
            ((i - 0.5) * Math.PI) / 10,
            ((i + 0.5) * Math.PI) / 10,
          );
          c.fill();
        }
      c.fillStyle = "#1d6b3c";
      c.beginPath();
      c.arc(128, 128, 12, 0, 7);
      c.fill();
      c.fillStyle = "#b3271e";
      c.beginPath();
      c.arc(128, 128, 5, 0, 7);
      c.fill();
    }),
  );
  s.box(m.wood, 4.34, -2.1, 0.75, 0.05, 0.74, 0.74, 0.02);
  sign(s, darts, "x", 1, 4.31, -2.1, 0.75, 0.62, 0.62);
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

// Plants where the club has its stools, and grasses along the railing.
function garden(s: Shapes) {
  const { m } = s;
  const clay = pbr(0xc9c3b8, 0.85),
    earth = pbr(0x2a1c13, 1),
    slats = pbr(0x9a6a42, 0.7, 0, m.wood.map),
    leaves = leafy(),
    shade = occlusion(s),
    warm = new T.MeshBasicMaterial({ color: 0xffa45c });
  const green = new T.Group();
  s.root.add(green);
  const grow = (
    g: T.BufferGeometry,
    at: readonly (readonly [number, number, number, number, number])[],
  ) => {
    const plants = new T.InstancedMesh(g, leaves, at.length),
      p = new T.Matrix4();
    for (const [i, [x, y, z, turn, k]] of at.entries())
      plants.setMatrixAt(
        i,
        p
          .makeRotationZ(turn)
          .scale(new T.Vector3(k, k, k))
          .setPosition(x, y, z),
      );
    plants.castShadow = plants.receiveShadow = true;
    plants.frustumCulled = false;
    green.add(plants);
  };
  const jar = s.geometry("pot", () => pot(0.185, 0.42)),
    dirt = s.geometry("soil", () => soil(0.185));
  const places = spots.flatMap((x) => [-1, 1].map((way) => [x, way] as const));
  for (const [x, way] of places) {
    const y = way * 2.91;
    s.plane(shade, x, y, floor + 0.002, 1.2, 1.1);
    s.mesh(jar, clay, x, y, floor).castShadow = true;
    s.mesh(dirt, earth, x, y, floor + 0.38);
  }
  const spread = (big: boolean) =>
    places
      .filter(([x, way]) => (Math.abs(x) > 2 === big) !== (way > 0 && x > 0))
      .map(
        ([x, way], i) =>
          [x, way * 2.91, floor + 0.37, i * 1.7, 0.9 + 0.07 * i] as const,
      );
  grow(palm(), spread(true));
  grow(banana(), spread(false));
  // Boxes of wood with grasses, and light under them.
  const boxes: [number, number, number][] = [
    [0, 3.2, 1.25],
    [0, -3.2, 1.25],
    [-3.75, 3.2, 1.25],
    [3.75, -3.2, 1.25],
  ];
  for (const [x, y, w] of boxes) {
    s.box(m.dark, x, y, floor + 0.22, w - 0.03, 0.23, 0.36);
    for (let i = 0; i < 5; i++)
      s.box(slats, x, y, floor + 0.09 + i * 0.075, w, 0.26, 0.062, 0.006);
    s.box(warm, x, y, floor + 0.035, w - 0.1, 0.2, 0.012);
    s.plane(earth, x, y, floor + 0.405, w - 0.05, 0.2);
  }
  grow(
    grass(1.15),
    boxes.map(([x, y], i) => [x, y, floor + 0.4, i % 2 ? Math.PI : 0, 1]),
  );
}
// A sofa with its cushions and lanterns, at one end of the terrace.
function lounge(s: Shapes) {
  const { m } = s;
  const linen = pbr(0xb9ae9c, 0.95, 0, m.felt.map),
    frame = pbr(0x8a5c38, 0.65, 0, m.wood.map),
    rust = pbr(0xa8492c, 0.95, 0, m.felt.map),
    teal = pbr(0x1f5a5c, 0.95, 0, m.felt.map),
    flame = new T.MeshBasicMaterial({ color: 0xffc46a }),
    shade = occlusion(s),
    rug = pbr(0x8d8272, 1, 0, m.felt.map);
  s.plane(rug, 4.75, 0, floor + 0.004, 1.5, 4.2);
  s.plane(shade, 4.95, 0, floor + 0.007, 1.9, 4.6);
  s.box(frame, 4.98, 0, floor + 0.13, 0.86, 3.1, 0.1, 0.015);
  s.box(frame, 5.37, 0, floor + 0.42, 0.07, 3.1, 0.62, 0.02);
  for (const y of [-1.52, 1.52])
    s.box(frame, 5.0, y, floor + 0.36, 0.82, 0.07, 0.5, 0.02);
  for (const y of [-1, 0, 1]) {
    s.box(linen, 4.95, y, floor + 0.27, 0.76, 0.96, 0.19, 0.06);
    const back = s.box(linen, 5.25, y, floor + 0.56, 0.19, 0.94, 0.45, 0.07);
    back.rotation.y = 0.16;
  }
  for (const [y, turn, of] of [
    [-1.22, 0.3, rust],
    [-0.88, -0.2, teal],
    [0.95, 0.15, linen],
    [1.24, -0.32, rust],
  ] as const) {
    const pillow = s.box(of, 5.05, y, floor + 0.53, 0.14, 0.38, 0.36, 0.065);
    pillow.rotation.set(0, 0.35, turn);
  }
  // Low tables at its sides, with a lantern on each.
  for (const y of [-2.05, 2.05]) {
    s.cylinder(frame, 4.85, y, floor + 0.36, 0.27, 0.035);
    s.cylinder(m.dark, 4.85, y, floor + 0.18, 0.025, 0.34);
    s.cylinder(m.dark, 4.85, y, floor + 0.015, 0.16, 0.02);
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ] as const)
      s.box(
        m.dark,
        4.85 + a * 0.065,
        y + b * 0.065,
        floor + 0.51,
        0.012,
        0.012,
        0.26,
      );
    for (const z of [0.385, 0.645])
      s.box(m.dark, 4.85, y, floor + z, 0.16, 0.16, 0.018, 0.004);
    s.cylinder(m.ivory, 4.85, y, floor + 0.43, 0.035, 0.09);
    s.mesh(
      s.geometry("flame", () =>
        new T.SphereGeometry(0.013, 10, 8).scale(1, 1, 2.4),
      ),
      flame,
      4.85,
      y,
      floor + 0.51,
    );
  }
}
// The bar under its pergola, at the other end.
function terraceBar(s: Shapes, lamps: T.Group) {
  const { m } = s,
    rand = random(12);
  const teak = pbr(0x8a5c38, 0.6, 0, m.wood.map),
    stone = pbr(0xd9d3c8, 0.3),
    warm = new T.MeshBasicMaterial({ color: 0xffb46a }),
    straw = pbr(0xc79a5e, 0.9, 0, m.wood.map);
  s.plane(occlusion(s), -4.7, 0, floor + 0.005, 1.6, 4);
  s.box(m.dark, -4.62, 0, floor + 0.5, 0.42, 2.86, 0.96);
  for (let i = 0; i < 24; i++)
    s.box(teak, -4.4, -1.38 + i * 0.12, floor + 0.52, 0.03, 0.098, 0.9, 0.006);
  s.box(stone, -4.56, 0, floor + 1.03, 0.66, 3.06, 0.05, 0.012);
  s.box(warm, -4.27, 0, floor + 0.995, 0.012, 2.95, 0.012);
  // Shelves with the bottles, lit from behind.
  const back = s.box(teak, -5.5, 0, floor + 0.95, 0.08, 2.7, 1.9, 0.01);
  back.castShadow = true;
  const colors = [0x2f6b3c, 0xa3571b, 0xd9b45a, 0xbfd6d8, 0x6a1f18].map((c) => {
    const g = pbr(c, 0.08, 0.1);
    g.emissive.set(c);
    g.emissiveIntensity = 0.3;
    return g;
  });
  for (const z of [0.95, 1.32, 1.69]) {
    s.box(stone, -5.36, 0, floor + z, 0.24, 2.5, 0.025);
    s.box(warm, -5.45, 0, floor + z + 0.02, 0.012, 2.46, 0.014);
    for (let y = -1.16; y < 1.2; y += 0.1 + 0.07 * rand()) {
      const h = 0.15 + 0.08 * rand(),
        r = 0.026 + 0.012 * rand(),
        of = colors[Math.floor(rand() * colors.length)] as T.Material;
      s.cylinder(of, -5.36, y, floor + z + 0.013 + h / 2, r, h);
      s.cylinder(of, -5.36, y, floor + z + 0.03 + h, r, 0.035, 0.011);
      s.cylinder(of, -5.36, y, floor + z + 0.075 + h, 0.011, 0.06);
    }
  }
  // Glasses and a bowl of limes on the counter.
  for (let i = 0; i < 5; i++)
    s.cylinder(
      colors[3] as T.Material,
      -4.5,
      0.75 + i * 0.1,
      floor + 1.11,
      0.026,
      0.11,
      0.036,
    );
  s.cylinder(m.metal, -4.5, -0.8, floor + 1.09, 0.06, 0.07, 0.12);
  const lime = pbr(0x7fae3a, 0.5),
    round = s.geometry("lime", () => new T.SphereGeometry(0.03, 14, 10));
  for (const [x, y, z] of [
    [-4.53, -0.83, 1.135],
    [-4.47, -0.77, 1.135],
    [-4.54, -0.75, 1.14],
    [-4.46, -0.84, 1.14],
    [-4.5, -0.8, 1.17],
  ] as const)
    s.mesh(round, lime, x, y, floor + z);
  // Pergola of slats, with lamps of straw.
  for (const y of [-1.75, 1.75])
    for (const x of [-5.5, -4.2])
      s.box(teak, x, y, floor + 1.35, 0.09, 0.09, 2.7, 0.01);
  for (const x of [-5.5, -4.2])
    s.box(teak, x, 0, floor + 2.68, 0.08, 3.9, 0.12, 0.01);
  for (let i = 0; i < 19; i++)
    lamps.add(
      s.box(teak, -4.85, -1.85 + i * 0.2055, floor + 2.78, 1.75, 0.04, 0.09),
    );
  const bowl = s.geometry("bowl", () =>
    new T.SphereGeometry(0.17, 28, 12, 0, 2 * Math.PI, 0, 1.45)
      .rotateX(Math.PI / 2)
      .scale(1, 1, 0.85),
  );
  straw.side = T.DoubleSide;
  for (const y of [-0.85, 0, 0.85]) {
    s.cylinder(m.dark, -4.55, y, floor + 2.3, 0.004, 0.75);
    s.mesh(bowl, straw, -4.55, y, floor + 1.8);
    s.mesh(
      s.geometry("globe", () => new T.SphereGeometry(0.05, 16, 12)),
      warm,
      -4.55,
      y,
      floor + 1.84,
    );
  }
}
function rooftop(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  const rand = random(2077);
  // Longer than wide: at both ends there is room to sit and to drink, and on
  // the sides the railing is at hand to look at the street.
  s.plane(m.floor, 0, 0, floor, 11.8, 7.2);
  s.box(m.dark, 0, 0, floor - 0.2, 11.9, 7.3, 0.36);
  // A line of light at the foot of the railing.
  const strip = new T.MeshBasicMaterial({ color: 0xff9a5c });
  for (const way of [-1, 1]) {
    s.box(strip, 0, way * 3.36, floor + 0.035, 11.3, 0.012, 0.016);
    s.box(strip, way * 5.64, 0, floor + 0.035, 0.012, 6.7, 0.016);
    s.box(m.dark, 0, way * 3.5, floor + 0.03, 11.9, 0.3, 0.06);
    s.box(m.dark, way * 5.8, 0, floor + 0.03, 0.3, 7.3, 0.06);
  }
  // Everything under and beyond the railing is there for real.
  s.root.add(city());
  // Glass railing.
  const glass = new T.MeshStandardMaterial({
    color: 0xa9c4e0,
    transparent: true,
    opacity: 0.1,
    roughness: 0.05,
    metalness: 0.2,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (const way of [-1, 1]) {
    s.box(glass, 0, way * 3.42, -0.28, 11.4, 0.015, 0.86);
    s.box(glass, way * 5.7, 0, -0.28, 0.015, 6.8, 0.86);
    s.box(m.metal, 0, way * 3.42, 0.19, 11.5, 0.05, 0.035, 0.01);
    s.box(m.metal, way * 5.7, 0, 0.19, 0.05, 6.9, 0.035, 0.01);
    for (let i = -4; i <= 4; i++) {
      s.box(m.metal, i * 1.42, way * 3.42, -0.28, 0.035, 0.035, 0.94);
      if (Math.abs(i) < 4)
        s.box(m.metal, way * 5.7, i * 1.1, -0.28, 0.035, 0.035, 0.94);
    }
  }
  lounge(s);
  terraceBar(s, lamps);
  // Strings of bulbs between the posts.
  const bulb = new T.MeshBasicMaterial({ color: 0xffd48a }),
    glow = halo("#b0702a");
  const tiny = s.geometry("bulb", () => new T.SphereGeometry(0.032, 8, 6));
  const corners = [
    [-5.55, -3.32],
    [5.55, -3.32],
    [5.55, 3.32],
    [-5.55, 3.32],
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
  garden(s);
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
    lamps: [
      [-1.65, 2.95, 1.05, 0xffa85a, 3.4, 3.8],
      [1.65, 2.95, 1.05, 0xffa85a, 3.4, 3.8],
      [-1.65, -2.95, 1.05, 0xffa85a, 3.4, 3.8],
      [1.65, -2.95, 1.05, 0xffa85a, 3.4, 3.8],
      [3.8, 0, 1.3, 0xffc27a, 2.6, 3.2],
      [-3.5, 0, 1.7, 0xffc080, 3.6, 3.8],
    ],
    size: [4.35, 3.38, -0.762, 2.49],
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
    lamps: [
      [0, 5.2, 2.6, 0x4f7dff, 11, 7],
      [0, -5.2, 2.6, 0x4f7dff, 11, 7],
      [-5.4, 0, 1.2, 0x3f86ff, 9, 5],
      [4.6, 3, 2.4, 0xffc46a, 6, 5],
      [4.6, -3, 2.4, 0xffc46a, 6, 5],
      [-3.6, 5, 2.4, 0xb45cff, 6, 5],
      [3.6, -5, 2.4, 0xb45cff, 6, 5],
      [0, 0, 1.9, 0xf4f8ff, 6, 5],
    ],
    size: [8.95, 8.05, -0.762, 3.9],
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
    lamps: [
      [-0.6, 3.1, 0.75, 0xff3f9c, 2.3, 3.8],
      [0.6, 3.1, 0.75, 0xff3f9c, 2.3, 3.8],
      [4.05, 0, 0.75, 0x2fc0ff, 3.6, 3.8],
      [-2.7, 3.1, 0.95, 0x7ea6e8, 1.1, 2.2],
      [2.7, 3.1, 0.95, 0x7ea6e8, 1.1, 2.2],
      [3.9, -2.1, 1.3, 0xffb45c, 1.3, 1.9],
      [0, -2.7, 1.5, 0xffb45c, 1.7, 2.8],
      [-3.4, 0, 1.4, 0xffc07a, 3, 3.8],
    ],
    size: [4.4, 3.43, -0.762, 1.82],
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
    hemi: [0xb4c0ff, 0x5e4a48, 0.6],
    fill: [0xffdcc4, 3.2],
    design: {
      legs: "blades",
      plaque: ["#24262c", "#e9b95c", "#ffffff"],
      under: 0xb03bff,
    },
    lamps: [
      [-2.2, 3.1, 1.5, 0xffb866, 1.8, 3],
      [2.2, 3.1, 1.5, 0xffb866, 1.8, 3],
      [-2.2, -3.1, 1.5, 0xffb866, 1.8, 3],
      [2.2, -3.1, 1.5, 0xffb866, 1.8, 3],
      [4.7, 0, 1.4, 0xffb866, 3, 3.4],
      [-4.5, 0, 0.95, 0xffb060, 3, 3],
      [0, 3.3, -0.7, 0xff8a4a, 0.8, 1.8],
      [0, -3.3, -0.7, 0xff8a4a, 0.8, 1.8],
      [0, 0, -0.5, 0xb03bff, 1.1, 1.8],
    ],
    size: [40, 40, -0.762, 40],
    streets: true,
    build: rooftop,
  },
];
export const venueAt = (id: string) =>
  (venues.find((v) => v.id === id) ?? venues[0]) as Venue;
