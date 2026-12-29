import * as T from "three";
import { paint, pbr, random } from "./materials.js";
import { leafy, palm, pot, soil } from "./plants.js";
import { prints, stool } from "./props.js";
import type { Shapes } from "./shapes.js";

// Shelves with bottles in front of a mirror, lit from below.
function bar(s: Shapes) {
  const { m } = s,
    rand = random(63);
  const mirror = new T.MeshStandardMaterial({
    color: 0x8a7a66,
    roughness: 0.12,
    metalness: 0.95,
  });
  const warm = new T.MeshBasicMaterial({ color: 0xffcf8c });
  s.box(m.wood, 4.2, 0, -0.33, 0.24, 2.9, 0.87, 0.012);
  s.box(m.oak, 4.14, 0, 0.13, 0.36, 3, 0.05, 0.015);
  for (let i = -3; i <= 3; i++)
    s.box(m.oak, 4.07, i * 0.45, -0.33, 0.03, 0.05, 0.78, 0.008);
  s.box(mirror, 4.335, 0, 0.92, 0.01, 2.6, 1.3);
  for (const y of [-1.36, 1.36])
    s.box(m.oak, 4.24, y, 0.95, 0.2, 0.11, 1.6, 0.015);
  s.box(m.oak, 4.22, 0, 1.76, 0.24, 2.95, 0.13, 0.025);
  const glass = [
    0x1f5a34, 0x7a3b12, 0xc9a24a, 0xbfd6d8, 0x3a1410, 0x204a72,
  ].map((color) => {
    const g = pbr(color, 0.08, 0.1);
    g.emissive.set(color);
    g.emissiveIntensity = 0.24;
    return g;
  });
  const label = pbr(0xe8d9b4, 0.8);
  for (const z of [0.16, 0.66, 1.14]) {
    if (z > 0.2) s.box(m.wood, 4.25, 0, z - 0.02, 0.17, 2.6, 0.026);
    s.box(warm, 4.325, 0, z + 0.008, 0.012, 2.55, 0.014);
    for (let y = -1.2; y < 1.24; y += 0.1 + 0.05 * rand()) {
      const h = 0.17 + 0.08 * rand(),
        r = 0.028 + 0.012 * rand(),
        of = glass[Math.floor(rand() * glass.length)] as T.Material;
      if (rand() < 0.1) continue;
      s.cylinder(of, 4.24, y, z + h / 2, r, h);
      s.cylinder(of, 4.24, y, z + h + 0.015, r, 0.03, 0.011);
      s.cylinder(of, 4.24, y, z + h + 0.055, 0.011, 0.055);
      s.cylinder(m.brass, 4.24, y, z + h + 0.09, 0.013, 0.02);
      s.cylinder(label, 4.24, y, z + h * 0.45, r + 0.001, h * 0.4);
    }
  }
  // Glasses, a tap and the lamp of the counter.
  for (let i = 0; i < 6; i++)
    s.cylinder(
      glass[3] as T.Material,
      4.03,
      -1.1 + i * 0.09,
      0.2,
      0.026,
      0.09,
      0.032,
    );
  s.cylinder(m.brass, 4.06, 0.55, 0.28, 0.018, 0.26);
  s.box(m.brass, 4.0, 0.55, 0.41, 0.17, 0.035, 0.035, 0.012);
  for (const y of [0.42, 0.55, 0.68])
    s.cylinder(m.ivory, 4.0, y, 0.48, 0.012, 0.11, 0.016);
}

export function room(s: Shapes) {
  const { m } = s;
  const floor = -0.762;
  const occlusion = new T.MeshBasicMaterial({
    map: m.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  });
  s.plane(m.floor, 0, 0, floor, 9, 7);
  // A woven rug under the table.
  const rug = pbr(
    0xffffff,
    0.98,
    0,
    paint(1024, 640, (c) => {
      c.fillStyle = "#4a1518";
      c.fillRect(0, 0, 1024, 640);
      for (const [inset, color, line] of [
        [14, "#c79a55", 5],
        [30, "#15302c", 24],
        [50, "#c79a55", 3],
        [96, "#c79a55", 2],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = line;
        c.strokeRect(inset, inset, 1024 - 2 * inset, 640 - 2 * inset);
      }
      c.fillStyle = "#c79a55";
      const flower = (x: number, y: number, r: number) => {
        for (let i = 0; i < 8; i++) {
          c.beginPath();
          c.ellipse(
            x + r * Math.cos((i * Math.PI) / 4),
            y + r * Math.sin((i * Math.PI) / 4),
            r * 0.62,
            r * 0.24,
            (i * Math.PI) / 4,
            0,
            7,
          );
          c.fill();
        }
      };
      for (let x = 73; x < 1000; x += 58.5)
        for (const y of [73, 567]) flower(x, y, 9);
      for (let y = 122; y < 560; y += 56)
        for (const x of [73, 951]) flower(x, y, 9);
      c.globalAlpha = 0.45;
      for (let i = 0; i < 13; i++)
        for (let j = 0; j < 7; j++)
          flower(150 + i * 60, 140 + j * 60 + (i % 2 ? 30 : 0), 11);
      // The weave.
      c.globalAlpha = 0.16;
      c.fillStyle = "#000";
      for (let y = 0; y < 640; y += 3) c.fillRect(0, y, 1024, 1);
      for (let x = 0; x < 1024; x += 4) c.fillRect(x, 0, 1, 640);
    }),
  );
  s.plane(rug, 0, 0, floor + 0.004, 4.9, 3.5);
  // Damask on the walls and a coffered ceiling, seen only from below.
  const damask = paint(256, 256, (c) => {
    c.fillStyle = "#d6d6d6";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#ffffff";
    for (const [x, y] of [
      [64, 64],
      [192, 192],
      [192, -64],
      [-64, 192],
      [64, 320],
      [320, 64],
    ] as const) {
      for (const k of [-1, 1]) {
        c.beginPath();
        c.moveTo(x, y - 58);
        c.bezierCurveTo(x + k * 52, y - 26, x + k * 44, y + 22, x, y + 58);
        c.bezierCurveTo(x + k * 18, y + 14, x + k * 22, y - 18, x, y - 58);
        c.fill();
        c.beginPath();
        c.arc(x + k * 44, y + 34, 9, 0, 7);
        c.fill();
      }
      c.beginPath();
      c.ellipse(x, y, 6, 20, 0, 0, 7);
      c.fill();
    }
  });
  const paper = (wide: number) => {
    const map = damask.clone();
    map.repeat.set(wide / 0.62, 3.3 / 0.62);
    const wall = pbr(0x35604f, 0.86, 0, map);
    wall.bumpMap = map;
    wall.bumpScale = 1.4;
    return wall;
  };
  const long = paper(9),
    short = paper(7);
  const ceiling = s.plane(m.wall, 0, 0, 2.46, 9, 7);
  ceiling.rotation.x = Math.PI;
  const bulb = new T.MeshBasicMaterial({ color: 0xffecb7 });
  const lamps = new T.Group();
  s.root.add(lamps);
  for (const x of [-0.86, 0, 0.86]) {
    lamps.add(s.cylinder(m.dark, x, 0, 1.9, 0.007, 1.15));
    lamps.add(s.cylinder(m.brass, x, 0, 1.48, 0.05, 0.118));
    lamps.add(s.cylinder(m.wall, x, 0, 1.343, 0.267, 0.19, 0.073));
    lamps.add(s.cylinder(m.brass, x, 0, 1.248, 0.268, 0.012));
    lamps.add(s.cylinder(bulb, x, 0, 1.24, 0.26, 0.006));
  }
  const glow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    map: paint(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "#ffd68f");
      g.addColorStop(0.25, "#995426");
      g.addColorStop(1, "#000");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    }),
  });
  const art = prints();
  for (let i = -3; i <= 3; i++)
    lamps.add(s.box(m.wood, i * 1.3, 0, 2.38, 0.13, 6.8, 0.16));
  for (const y of [-2.2, 0, 2.2])
    lamps.add(s.box(m.wood, 0, y, 2.4, 8.8, 0.11, 0.12));
  bar(s);
  for (const sign of [-1, 1]) {
    s.box(long, 0, sign * 3.43, 0.84, 9, 0.1, 3.3);
    s.box(m.wall, sign * 4.4, 0, 0.84, 0.1, 7, 3.3);
    const end = s.plane(short, sign * 4.348, 0, 0.84, 7, 3.3);
    end.rotation.order = "ZXY";
    end.rotation.x = Math.PI / 2;
    end.rotation.z = (-sign * Math.PI) / 2;
    s.box(m.wood, 0, sign * 3.34, 2.37, 9, 0.1, 0.12, 0.02);
    s.box(m.wood, sign * 4.31, 0, 2.37, 0.1, 7, 0.12, 0.02);
    s.box(m.panel, 0, sign * 3.33, -0.24, 9, 0.1, 1.05);
    s.box(m.panel, sign * 4.3, 0, -0.24, 0.1, 7, 1.05);
    for (const z of [-0.68, 0.205, 0.28]) {
      s.box(m.wood, 0, sign * 3.26, z, 9, 0.07, 0.05, 0.008);
      s.box(m.wood, sign * 4.24, 0, z, 0.07, 7, 0.05, 0.008);
    }
    for (let i = -8; i <= 8; i++) {
      s.box(m.wood, i * 0.52, sign * 3.256, -0.24, 0.045, 0.04, 0.85);
      s.box(m.wood, sign * 4.23, i * 0.52, -0.24, 0.04, 0.045, 0.85);
      // A raised panel between each two.
      s.box(
        m.panel,
        (i + 0.5) * 0.52,
        sign * 3.272,
        -0.235,
        0.36,
        0.03,
        0.66,
        0.012,
      );
      s.box(
        m.panel,
        sign * 4.243,
        (i + 0.5) * 0.52,
        -0.235,
        0.03,
        0.36,
        0.66,
        0.012,
      );
    }
    for (const [i, x] of [-3, 0, 3].entries()) {
      s.box(m.wood, x, sign * 3.32, 0.98, 0.8, 0.07, 1.02, 0.018);
      s.box(m.brass, x, sign * 3.275, 0.98, 0.73, 0.03, 0.95);
      const picture = s.plane(
        art[(i + (sign > 0 ? 0 : 1)) % 3] ?? m.ivory,
        x,
        sign * 3.255,
        0.98,
        0.7,
        0.92,
      );
      picture.rotation.order = "ZXY";
      picture.rotation.x = Math.PI / 2;
      picture.rotation.z = sign === 1 ? 0 : Math.PI;
    }
    for (const x of [-1.65, 1.65]) {
      const light = new T.PointLight(0xffad57, 1.5, 2);
      light.position.set(x, sign * 2.95, 0.94);
      s.root.add(light);
      s.box(m.brass, x, sign * 3.23, 0.89, 0.11, 0.22, 0.052);
      s.cylinder(bulb, x, sign * 3.14, 1.04, 0.102, 0.253, 0.08);
      s.cylinder(m.brass, x, sign * 3.14, 0.915, 0.103, 0.013);
      s.cylinder(m.brass, x, sign * 3.14, 1.168, 0.081, 0.01);
      const halo = s.plane(glow, x, sign * 3.21, 1, 2, 2.7);
      halo.rotation.x = (sign * Math.PI) / 2;
    }
    // Seating and cue storage against opposite walls.
    for (const x of [-2.75, -0.87, 0.87, 2.75]) {
      const y = sign * 2.91;
      s.plane(occlusion, x, y, floor + 0.001, 1.36, 1.28);
      stool(s, x, y, true, x);
    }
    // The other end has the bottles.
    if (sign > 0) continue;
    for (const z of [-0.54, 0.57])
      s.box(m.oak, sign * 4.15, 0, z, 0.155, 1.12, 0.071, 0.013);
    for (let i = -3; i <= 3; i++) {
      s.cylinder(m.ivory, sign * 4.14, i * 0.14, 0.41, 0.012, 0.93, 0.006);
      s.cylinder(m.wood, sign * 4.14, i * 0.14, -0.28, 0.015, 0.48, 0.012);
    }
  }
  // Palms in the corners.
  const leaves = leafy(),
    clay = pbr(0x7d4a30, 0.7),
    earth = pbr(0x2a1c13, 1),
    green = new T.Group();
  s.root.add(green);
  const corners = [
      [4.02, 3.02],
      [4.02, -3.02],
      [-4.02, 3.02],
      [-4.02, -3.02],
    ] as const,
    plants = new T.InstancedMesh(palm(11, 1.45, 11), leaves, corners.length),
    p = new T.Matrix4();
  for (const [i, [x, y]] of corners.entries()) {
    s.mesh(
      s.geometry("pot", () => pot(0.17, 0.36)),
      clay,
      x,
      y,
      floor,
    );
    s.mesh(
      s.geometry("soil", () => soil(0.17)),
      earth,
      x,
      y,
      floor + 0.32,
    );
    // Narrow, so as not to go through the walls.
    plants.setMatrixAt(
      i,
      p
        .makeRotationZ(i * 1.9)
        .scale(new T.Vector3(0.62, 0.62, 0.98))
        .setPosition(x, y, floor + 0.32),
    );
  }
  plants.frustumCulled = false;
  green.add(plants);
  // A clock and a shelf with cups beside the cues.
  const face = pbr(
    0xffffff,
    0.6,
    0,
    paint(256, 256, (c) => {
      c.fillStyle = "#efe3c6";
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = "#1d1712";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 27px Georgia";
      for (let i = 1; i <= 12; i++) {
        const a = (i / 6) * Math.PI;
        c.fillText(
          [
            "I",
            "II",
            "III",
            "IV",
            "V",
            "VI",
            "VII",
            "VIII",
            "IX",
            "X",
            "XI",
            "XII",
          ][i - 1] ?? "",
          128 + 94 * Math.sin(a),
          128 - 94 * Math.cos(a),
        );
      }
      c.lineCap = "round";
      c.strokeStyle = "#1d1712";
      for (const [a, l, w] of [
        [-1.05, 48, 9],
        [0.85, 78, 6],
      ] as const) {
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(128, 128);
        c.lineTo(128 + l * Math.sin(a), 128 - l * Math.cos(a));
        c.stroke();
      }
    }),
  );
  const rim = s.mesh(
    new T.TorusGeometry(0.235, 0.026, 12, 48),
    m.brass,
    -4.3,
    -1.75,
    1.05,
  );
  rim.rotation.y = Math.PI / 2;
  const dial = s.mesh(new T.CircleGeometry(0.23, 48), face, -4.31, -1.75, 1.05);
  dial.rotation.order = "ZXY";
  dial.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  s.box(m.oak, -4.22, 1.75, 0.74, 0.2, 1.15, 0.035, 0.008);
  for (const y of [1.35, 2.15])
    s.box(m.wood, -4.27, y, 0.66, 0.1, 0.035, 0.13, 0.008);
  const cup = new T.LatheGeometry(
    [
      [0, 0],
      [0.05, 0],
      [0.05, 0.02],
      [0.015, 0.04],
      [0.012, 0.09],
      [0.045, 0.13],
      [0.062, 0.2],
      [0.066, 0.25],
      [0.058, 0.25],
    ].map(([a, b]) => new T.Vector2(a, b)),
    32,
  ).rotateX(Math.PI / 2);
  for (const [y, k] of [
    [1.4, 1.15],
    [1.68, 0.85],
    [2.1, 1],
  ] as const) {
    const c = s.mesh(cup, m.brass, -4.21, y, 0.758);
    c.scale.setScalar(k);
    for (const way of [-1, 1]) {
      const ear = s.mesh(
        s.geometry("ear", () => new T.TorusGeometry(0.032, 0.006, 8, 20)),
        m.brass,
        -4.21,
        y + way * 0.075 * k,
        0.758 + 0.19 * k,
      );
      ear.rotation.y = Math.PI / 2;
      ear.scale.setScalar(k);
    }
  }
  return lamps;
}
