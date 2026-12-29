// Places to play, each with its own table. Only paint, furniture and light:
// the cloth, the cushions and the pockets always have the simulated shape.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint, type Palette, pbr, random } from "./materials.js";
import { room } from "./room.js";
import type { Shapes } from "./shapes.js";
import type { Theme } from "./music.js";
import { city } from "./city.js";
import { type Cast, crowd, read, type Seat } from "./crowd.js";
import { arcade, clouds, crate, prints, stool, textured } from "./props.js";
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

// Stands on three sides, with their seats, their stairs and the public.
function stands(s: Shapes) {
  const { m } = s,
    rand = random(404);
  const concrete = pbr(0x272b35, 0.85),
    step = new T.MeshBasicMaterial({ color: 0x3f7dff }),
    phone = new T.MeshBasicMaterial({ color: 0xcfe2ff }),
    spark = halo("#33466e");
  const shell = pbr(0x1c3f8f, 0.45);
  // A moulded seat: bottom, back and the leg that holds it.
  const chair = (() => {
    const outline: T.Vector2[] = [
      [0.43, 0.43],
      [0.41, 0.455],
      [0.2, 0.425],
      [0.03, 0.43],
      [-0.03, 0.47],
      [-0.075, 0.62],
      [-0.11, 0.86],
      [-0.135, 0.86],
      [-0.1, 0.6],
      [-0.055, 0.45],
      [0.02, 0.4],
      [0.2, 0.395],
    ].map(([x, y]) => new T.Vector2(x, y));
    return new T.ExtrudeGeometry(new T.Shape(outline), {
      depth: 0.42,
      bevelSize: 0.012,
      bevelThickness: 0.02,
      bevelSegments: 2,
    })
      .translate(0, 0, -0.21)
      .rotateX(Math.PI / 2);
  })();
  const sides = [
    [0, 1, 11],
    [0, -1, 11],
    [1, 1, 8],
  ] as const;
  const all: Seat[][] = [];
  for (const [across, way, wide] of sides) {
    const list: Seat[] = [];
    all.push(list);
    const put = (along: number, out: number): [number, number] =>
      across ? [way * out, along] : [along, way * out];
    for (let row = 0; row < 4; row++) {
      const out = (across ? 5.3 : 4.3) + row * 0.85,
        z = floor + 0.22 + row * 0.36;
      const [x, y] = put(0, out);
      const [lx, ly] = put(0, out - 0.432);
      if (across) {
        s.box(concrete, x, 0, z - 0.18, 0.85, wide, 0.4, 0.01);
        s.box(step, lx, 0, z + 0.004, 0.012, wide, 0.014);
      } else {
        s.box(concrete, 0, y, z - 0.18, wide, 0.85, 0.4, 0.01);
        s.box(step, 0, ly, z + 0.004, wide, 0.012, 0.014);
      }
      // Half steps in the aisle of the middle.
      const [sx, sy] = put(0, out - 0.29);
      s.box(
        m.dark,
        sx,
        sy,
        z + 0.1,
        across ? 0.28 : 0.72,
        across ? 0.72 : 0.28,
        0.18,
        0.008,
      );
      const seats = Math.floor((wide / 2 - 0.55) / 0.6);
      for (let i = 0; i < seats * 2; i++) {
        const side = i % 2 ? 1 : -1,
          along = side * (0.75 + Math.floor(i / 2) * 0.6);
        const [px, py] = put(along, out + 0.17);
        list.push({
          ...{ x: px, y: py, z, row },
          // Everybody looks at the table.
          yaw:
            Math.atan2(-py, -px) * 0.35 +
            (across ? Math.PI : -way * (Math.PI / 2)) * 0.65,
          empty: rand() < 0.1,
        });
      }
    }
  }
  const people = new T.Group();
  s.root.add(people);
  const seats = all.flat(),
    turned = new T.Matrix4();
  // One mesh, with the same shader as the rest of the furniture.
  const chairs = s.mesh(
    mergeGeometries(
      seats.map(({ x, y, z, yaw }) =>
        chair
          .clone()
          .applyMatrix4(turned.makeRotationZ(yaw).setPosition(x, y, z)),
      ),
    ),
    shell,
  );
  chair.dispose();
  chairs.receiveShadow = true;
  // Their shapes arrive apart: until then the seats are free.
  const looks = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
  });
  const rows = all.map(() => {
    const mesh = new T.Mesh(new T.BufferGeometry(), looks);
    mesh.visible = false;
    people.add(mesh);
    return mesh;
  });
  cast ??= fetch("/models/crowd.bin")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error(r.statusText))))
    .then(read);
  cast.then(
    (shapes) => {
      // The place may be another by now.
      if (!people.parent?.parent) return;
      for (const [i, mesh] of rows.entries()) {
        mesh.geometry.dispose();
        mesh.geometry = crowd(shapes, all[i] ?? [], 31 + i);
        mesh.visible = true;
      }
      document.dispatchEvent(new Event("furnished"));
    },
    () => {
      // Without them the game is the same.
      cast = undefined;
    },
  );
  // Some phones shine among the public.
  for (const { x, y, z, row } of seats.filter((_, i) => i % 23 === 7)) {
    const across = Math.abs(x) > 5.2 && Math.abs(y) < 4.1;
    const px = across ? x - 0.42 : x,
      py = across ? y : y - Math.sign(y) * 0.42;
    s.box(phone, px, py, z + 0.74 + 0.02 * row, 0.07, 0.07, 0.012);
    sign(
      s,
      spark,
      across ? "x" : "y",
      across ? 1 : Math.sign(y),
      Math.abs(across ? px : py) - 0.02,
      across ? py : px,
      z + 0.78,
      0.45,
      0.45,
    );
  }
}
let cast: Promise<Cast> | undefined;

function arena(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  s.plane(pbr(0x1b1f29, 0.55), 0, 0, floor, 24, 20);
  const carpet = pbr(0x12336f, 0.97, 0, m.felt.map),
    edge = pbr(0xd9dee6, 0.8);
  s.plane(edge, 0, 0, floor + 0.002, 8.02, 5.98);
  s.plane(carpet, 0, 0, floor + 0.004, 7.9, 5.86);
  // Boards around the playing area.
  const icon = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    text: string,
  ) => {
    const g = c.createRadialGradient(
      x - r * 0.35,
      y - r * 0.4,
      r * 0.05,
      x,
      y,
      r,
    );
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.18, color);
    g.addColorStop(1, "#05070c");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.fillStyle = "#f6f1e4";
    c.beginPath();
    c.arc(x, y, r * 0.46, 0, 7);
    c.fill();
    c.fillStyle = "#101216";
    c.font = `bold ${r * 0.6}px Arial`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y + r * 0.04);
  };
  const board = paint(2048, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#12429c");
    g.addColorStop(1, "#061c4c");
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 256);
    c.fillStyle = "#ffffff0c";
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.moveTo(i * 82, 256);
      c.lineTo(i * 82 + 90, 0);
      c.lineTo(i * 82 + 118, 0);
      c.lineTo(i * 82 + 28, 256);
      c.fill();
    }
    c.fillStyle = "#e8c15a";
    c.fillRect(0, 244, 2048, 12);
    icon(c, 122, 122, 66, "#f2b705", "1");
    icon(c, 1100, 122, 66, "#1b1d22", "8");
    c.fillStyle = "#fff";
    c.textAlign = "left";
    c.font = "bold 118px Arial";
    c.fillText("REAL POOL", 226, 128);
    c.fillStyle = "#ffd877";
    c.font = "bold 84px Arial";
    c.fillText("GRAN FINAL", 1210, 128);
  });
  const boards = lit(board);
  boards.color.setScalar(0.62);
  for (const way of [-1, 1]) {
    s.box(m.dark, 0, way * 3.42, -0.42, 8.9, 0.09, 0.68, 0.02);
    s.box(m.dark, way * 4.44, 0, -0.42, 0.09, 6.9, 0.68, 0.02);
    for (const x of [-2.2, 2.2])
      sign(s, boards, "y", way, 3.37, x, -0.42, 4.4, 0.55);
    for (const y of [-1.7, 1.7])
      sign(s, boards, "x", way, 4.39, y, -0.42, 3.4, 0.425);
  }
  stands(s);
  // Big screen over the end without public.
  const screen = paint(1536, 768, (c) => {
    const g = c.createRadialGradient(520, 330, 40, 700, 400, 1000);
    g.addColorStop(0, "#1a57c9");
    g.addColorStop(0.55, "#0a245f");
    g.addColorStop(1, "#040b20");
    c.fillStyle = g;
    c.fillRect(0, 0, 1536, 768);
    c.fillStyle = "#ffffff0a";
    for (let i = -3; i < 12; i++) {
      c.beginPath();
      c.moveTo(i * 170, 768);
      c.lineTo(i * 170 + 330, 0);
      c.lineTo(i * 170 + 390, 0);
      c.lineTo(i * 170 + 60, 768);
      c.fill();
    }
    icon(c, 330, 330, 190, "#1c1f26", "8");
    icon(c, 150, 480, 92, "#f2b705", "1");
    icon(c, 510, 500, 80, "#c4201c", "3");
    c.textAlign = "left";
    c.fillStyle = "#fff";
    c.font = "bold 168px Arial";
    c.fillText("REAL", 640, 230);
    c.fillText("POOL", 640, 396);
    c.fillStyle = "#e8c15a";
    c.fillRect(646, 486, 640, 8);
    c.font = "bold 74px Arial";
    c.fillText("GRAN FINAL", 640, 552);
    // The strip of the broadcast.
    c.fillStyle = "#020817d9";
    c.fillRect(0, 668, 1536, 100);
    c.fillStyle = "#d42a24";
    c.fillRect(40, 692, 150, 52);
    c.fillStyle = "#fff";
    c.font = "bold 34px Arial";
    c.fillText("EN VIVO", 48, 720);
    c.font = "36px Arial";
    c.fillText("Campeonato mundial  ·  Mesa 1", 224, 720);
  });
  const display = lit(screen);
  display.color.setScalar(0.8);
  s.box(m.black, -6.4, 0, 1.15, 0.16, 6.3, 3.2);
  s.box(m.metal, -6.34, 0, 1.15, 0.1, 6.16, 3.12, 0.03);
  sign(s, display, "x", -1, 6.28, 0, 1.15, 6, 3);
  // Walls of dark panels with lines of light, and banners between them.
  const wall = pbr(0x141823, 0.8),
    line = new T.MeshBasicMaterial({ color: 0x2b62d6 });
  const cloth = lit(
    paint(256, 640, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 640);
      g.addColorStop(0, "#10398a");
      g.addColorStop(1, "#071a45");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 640);
      c.fillStyle = "#e8c15a";
      c.fillRect(0, 0, 256, 10);
      c.fillRect(0, 630, 256, 10);
      icon(c, 128, 210, 84, "#1b1d22", "8");
      c.fillStyle = "#fff";
      c.font = "bold 44px Arial";
      c.fillText("REAL", 128, 380);
      c.fillText("POOL", 128, 430);
      c.fillStyle = "#e8c15a";
      c.font = "bold 24px Arial";
      c.fillText("GRAN FINAL", 128, 500);
    }),
  );
  cloth.color.setScalar(0.42);
  for (const way of [-1, 1]) {
    s.box(wall, 0, way * 8.1, 1.4, 18, 0.1, 5);
    s.box(wall, way * 9, 0, 1.4, 0.1, 17, 5);
    for (let i = -6; i <= 6; i++) {
      if (i % 2) {
        s.box(m.dark, i * 1.4, way * 8.02, 1.4, 0.07, 0.08, 5);
        s.box(line, i * 1.4, way * 7.975, 2.3, 0.02, 0.012, 1.9);
      } else sign(s, cloth, "y", way, 7.99, i * 1.4, 2.25, 0.86, 2.15);
      if (Math.abs(i) > 5) continue;
      if (i % 2) {
        s.box(m.dark, way * 8.92, i * 1.4, 1.4, 0.08, 0.07, 5);
        s.box(line, way * 8.875, i * 1.4, 2.3, 0.012, 0.02, 1.9);
      } else sign(s, cloth, "x", way, 8.89, i * 1.4, 2.25, 0.86, 2.15);
    }
  }
  s.plane(pbr(0x0b0d13, 1), 0, 0, 3.9, 18, 17).rotation.x = Math.PI;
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
  // Armchairs for the players and small tables, where the club has its stools.
  const shade = occlusion(s),
    hide = pbr(0x1b2f63, 0.5),
    water = new T.MeshStandardMaterial({
      color: 0xbfe2ee,
      roughness: 0.05,
      transparent: true,
      opacity: 0.45,
    }),
    towel = pbr(0xe9ecef, 0.98, 0, m.felt.map);
  for (const x of spots)
    for (const way of [-1, 1]) {
      const y = way * 2.94;
      s.plane(shade, x, y, floor + 0.006, 1.3, 1.1);
      if (Math.abs(x) > 2) {
        s.box(hide, x, y, floor + 0.28, 0.5, 0.42, 0.17, 0.05);
        s.box(hide, x, y - way * 0.01, floor + 0.4, 0.38, 0.4, 0.12, 0.05);
        const back = s.box(
          hide,
          x,
          y + way * 0.19,
          floor + 0.6,
          0.48,
          0.12,
          0.56,
          0.05,
        );
        back.rotation.x = way * -0.12;
        for (const a of [-1, 1]) {
          s.box(hide, x + a * 0.24, y, floor + 0.42, 0.085, 0.42, 0.2, 0.035);
          for (const b of [-0.15, 0.15])
            s.cylinder(m.metal, x + a * 0.19, y + b, floor + 0.1, 0.014, 0.2);
        }
        s.box(towel, x + 0.24, y - way * 0.02, floor + 0.53, 0.1, 0.24, 0.018);
        s.box(
          towel,
          x + 0.292,
          y - way * 0.02,
          floor + 0.44,
          0.012,
          0.24,
          0.17,
        );
      } else {
        s.cylinder(m.metal, x, y, -0.45, 0.024, 0.62);
        s.cylinder(m.dark, x, y, -0.745, 0.17, 0.03);
        s.cylinder(m.dark, x, y, -0.13, 0.2, 0.025);
        s.cylinder(m.metal, x, y, -0.13, 0.203, 0.01);
        // A bottle of water, a glass and a towel.
        s.cylinder(water, x - 0.07, y, -0.03, 0.028, 0.17);
        s.cylinder(water, x - 0.07, y, 0.07, 0.028, 0.03, 0.012);
        s.cylinder(hide, x - 0.07, y, 0.095, 0.013, 0.02);
        s.cylinder(water, x + 0.02, y + 0.08, -0.07, 0.026, 0.095, 0.031);
        s.box(towel, x + 0.08, y - 0.03, -0.1, 0.13, 0.17, 0.035, 0.012);
      }
    }
  return lamps;
}

function basement(s: Shapes) {
  const { m } = s;
  const lamps = new T.Group();
  s.root.add(lamps);
  const rand = random(88);
  const large = clouds(5, 5),
    fine = clouds(9, 24),
    rift = clouds(14, 4);
  // Worn concrete: stains, pores and some cracks.
  const cement = textured(1024, 1024, (x, y) => {
    const u = x / 1024,
      v = y / 1024,
      a = large(u, v),
      b = fine(u, v);
    const split = Math.abs(rift(u, v) - 0.47),
      broken = split < 0.0022 && a > 0.44 ? 1 : 0;
    const joint = Math.min(x % 512, y % 512) < 4 ? 1 : 0;
    const k =
      (92 + 74 * a + 30 * (b - 0.5) - 9 * rand()) *
      (1 - 0.5 * broken) *
      (1 - 0.42 * joint);
    return [
      k * 1.02,
      k * 0.985,
      k * 0.93,
      170 + 50 * (b - 0.5) - 120 * Math.max(broken, joint),
    ];
  });
  for (const t of [cement.map, cement.bump]) t.repeat.set(2, 1.6);
  const slab = pbr(0xffffff, 0.66, 0, cement.map);
  slab.bumpMap = cement.bump;
  slab.bumpScale = 0.9;
  s.plane(slab, 0, 0, floor, 9, 7);
  const tones = Array.from({ length: 128 }, () => [rand(), rand()] as const);
  const masonry = textured(1024, 1024, (x, y) => {
    const u = x / 1024,
      v = y / 1024,
      n = fine(u, v),
      row = Math.floor(y / 64),
      // Not quite straight.
      px = x + (row % 2) * 64 + 5 * (n - 0.5),
      py = y + 5 * (large(v, u) - 0.5);
    const col = Math.floor(px / 128) % 8,
      dx = Math.min(px % 128, 128 - (px % 128)),
      dy = Math.min(py - row * 64, row * 64 + 64 - py),
      d = Math.min(dx, dy) + 5 * (n - 0.5);
    if (d < 4) {
      const k = 74 + 60 * n;
      return [k, k * 0.93, k * 0.85, 60 + 40 * n];
    }
    const [t = 0, w = 0] = tones[(row * 8 + col) % 128] ?? [];
    const k =
        (0.62 + 0.42 * t + 0.4 * (n - 0.5) + 0.14 * (large(u, v) - 0.5)) *
        (d < 7 ? 0.86 : 1),
      burnt = t < 0.09 ? 0.62 : 1;
    return [
      172 * k * burnt,
      (92 + 26 * w) * k * burnt,
      (68 + 22 * w) * k * burnt,
      Math.min(1, (d - 3) / 6) * 150 + 60 + 45 * (n - 0.5),
    ];
  });
  const bricks = (wide: number) => {
    const { map, bump } = masonry;
    const wall = pbr(0xffffff, 0.9, 0, map.clone());
    wall.bumpMap = bump.clone();
    // Around 25 cm for each brick.
    for (const t of [wall.map, wall.bumpMap]) t?.repeat.set(wide / 2, 1.3);
    wall.bumpScale = 3.2;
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
  // Old leather sofa against the other wall, with a blanket over it.
  const hide = pbr(0x6b3a24, 0.48),
    wool = pbr(0x8d2f2a, 1, 0, m.felt.map),
    mustard = pbr(0xc08a2c, 1, 0, m.felt.map);
  s.plane(occlusion(s), 0, 3.12, floor + 0.003, 2.3, 1);
  s.box(hide, 0, 3.2, floor + 0.2, 1.62, 0.42, 0.22, 0.05);
  for (const x of [-0.36, 0.36]) {
    s.box(hide, x, 3.16, floor + 0.36, 0.69, 0.42, 0.15, 0.06);
    const back = s.box(hide, x, 3.33, floor + 0.6, 0.69, 0.15, 0.44, 0.065);
    back.rotation.x = -0.12;
    for (const [u, z] of [
      [-0.18, 0.68],
      [0, 0.68],
      [0.18, 0.68],
      [-0.09, 0.57],
      [0.09, 0.57],
    ] as const)
      s.mesh(
        s.geometry("stud", () => new T.SphereGeometry(0.011, 10, 8)),
        m.brass,
        x + u,
        3.245 + (z - 0.6) * 0.12,
        floor + z,
      );
  }
  for (const x of [-0.8, 0.8]) {
    s.box(hide, x, 3.2, floor + 0.36, 0.15, 0.44, 0.36, 0.06);
    const roll = s.cylinder(hide, x, 3.2, floor + 0.54, 0.085, 0.44);
    roll.rotation.x = Math.PI / 2;
    for (const y of [3.03, 3.36])
      s.cylinder(m.wood, x * 0.94, y, floor + 0.05, 0.022, 0.1, 0.03);
  }
  for (const [x, turn, of] of [
    [-0.52, 0.25, mustard],
    [0.5, -0.3, wool],
  ] as const) {
    const pillow = s.box(of, x, 3.18, floor + 0.57, 0.34, 0.12, 0.33, 0.055);
    pillow.rotation.set(-0.3, turn, 0);
  }
  s.box(wool, 0.8, 3.18, floor + 0.632, 0.3, 0.3, 0.014, 0.006);
  s.box(wool, 0.892, 3.18, floor + 0.49, 0.014, 0.3, 0.3, 0.006);
  // Crates of bottles and stools, where the club has its stools.
  const shade = occlusion(s),
    plastic = [pbr(0xb52a20, 0.45), pbr(0x1f6b45, 0.45), pbr(0xd9a11f, 0.45)],
    amber = pbr(0x4a2208, 0.12),
    cap = pbr(0xd8d2c4, 0.35, 0.6);
  for (const [i, x] of spots.entries())
    for (const way of [-1, 1]) {
      const y = way * 2.91;
      s.plane(shade, x, y, floor + 0.002, 1.1, 1);
      if ((i + (way > 0 ? 1 : 0)) % 2)
        for (const n of [0, 1])
          crate(
            s,
            x,
            y,
            floor + n * 0.262,
            (n ? 0.22 : -0.12) * way,
            plastic[(i + n + (way > 0 ? 1 : 0)) % 3] ?? card,
            amber,
            cap,
            i * 7 + n + way,
          );
      else stool(s, x, y, false, i);
    }
  arcade(s, -4.37, 0.75);
  // Two old prints on the wall of the stair.
  const art = prints();
  for (const [n, y] of [
    [2, 1.75],
    [0, -0.35],
  ] as const) {
    s.box(m.wood, -4.375, y, 0.72, 0.03, 0.66, 0.86, 0.008);
    sign(s, art[n] ?? card, "x", -1, 4.355, y, 0.72, 0.58, 0.78);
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
    const rail = s.box(m.oak, x, -2.15, floor + 0.93, 0.035, 2.95, 0.16);
    rail.rotation.x = Math.atan2(0.24, 0.27);
  }
  const copper = pbr(0xb0623f, 0.32, 0.6);
  s.cylinder(copper, -4.05, 2.95, floor + 0.72, 0.26, 1.16);
  for (const [z, flip] of [
    [1.3, 1],
    [0.14, -1],
  ] as const) {
    const dome = s.mesh(
      s.geometry("dome", () =>
        new T.SphereGeometry(0.26, 32, 10, 0, 2 * Math.PI, 0, Math.PI / 2)
          .rotateX(Math.PI / 2)
          .scale(1, 1, 0.42),
      ),
      copper,
      -4.05,
      2.95,
      floor + z,
    );
    if (flip < 0) dome.rotation.x = Math.PI;
  }
  for (const z of [0.2, 0.72, 1.24])
    s.cylinder(m.brass, -4.05, 2.95, floor + z, 0.267, 0.03);
  for (const a of [0.4, 2, 3.6, 5.2])
    s.cylinder(
      m.dark,
      -4.05 + 0.19 * Math.cos(a),
      2.95 + 0.19 * Math.sin(a),
      floor + 0.05,
      0.018,
      0.12,
    );
  s.cylinder(m.metal, -4.05, 2.95, 1.1, 0.055, 1.5);
  // Its door and its gauge look at the room.
  const door = s.box(m.dark, -3.87, 2.77, floor + 0.46, 0.02, 0.2, 0.2, 0.008);
  door.rotation.z = -Math.PI / 4;
  const ember = s.box(
    new T.MeshBasicMaterial({ color: 0xff7a2a }),
    -3.858,
    2.758,
    floor + 0.45,
    0.012,
    0.13,
    0.05,
  );
  ember.rotation.z = -Math.PI / 4;
  const gauge = s.cylinder(m.ivory, -3.862, 2.762, floor + 0.98, 0.05, 0.03);
  gauge.rotation.set(0, Math.PI / 2, 0);
  gauge.rotation.order = "ZYX";
  gauge.rotation.z = -Math.PI / 4;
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
      [0, 4.4, 2.6, 0xa9c0ff, 13, 7],
      [0, -4.4, 2.6, 0xa9c0ff, 13, 7],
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
