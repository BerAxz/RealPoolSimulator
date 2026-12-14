import * as T from "three";
import { pbr, paint } from "./materials.js";
import type { Shapes } from "./shapes.js";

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
  const poster = paint(384, 512, (c) => {
    c.fillStyle = "#d9b771";
    c.fillRect(0, 0, 384, 512);
    c.fillStyle = "#1f423c";
    c.fillRect(14, 14, 356, 484);
    c.fillStyle = "#e2c795";
    c.font = "bold 43px Georgia";
    c.textAlign = "center";
    c.fillText("BILLIARDS", 192, 86);
    c.font = "21px Georgia";
    c.fillText("S O C I A L    C L U B", 192, 451);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j <= i; j++) {
        const x = 192 + 88 * (j - i / 2),
          y = 178 + 78 * i;
        c.fillStyle = ["#c58c34", "#ab4932", "#17221f"][i] ?? "white";
        c.beginPath();
        c.arc(x, y, 42, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#efe1c4";
        c.beginPath();
        c.arc(x, y, 17, 0, Math.PI * 2);
        c.fill();
        c.font = "bold 24px serif";
        c.fillStyle = "#161a18";
        c.fillText(String(i * 3 + j + 1), x, y + 9);
      }
  });
  const print = pbr(0xffffff, 0.75, 0, poster);
  for (const sign of [-1, 1]) {
    s.box(m.wall, 0, sign * 3.43, 0.84, 9, 0.1, 3.3);
    s.box(m.wall, sign * 4.4, 0, 0.84, 0.1, 7, 3.3);
    s.box(m.panel, 0, sign * 3.33, -0.24, 9, 0.1, 1.05);
    s.box(m.panel, sign * 4.3, 0, -0.24, 0.1, 7, 1.05);
    for (const z of [-0.68, 0.205, 0.28]) {
      s.box(m.wood, 0, sign * 3.26, z, 9, 0.07, 0.05, 0.008);
      s.box(m.wood, sign * 4.24, 0, z, 0.07, 7, 0.05, 0.008);
    }
    for (let i = -8; i <= 8; i++) {
      s.box(m.wood, i * 0.52, sign * 3.256, -0.24, 0.045, 0.04, 0.85);
      s.box(m.wood, sign * 4.23, i * 0.52, -0.24, 0.04, 0.045, 0.85);
    }
    for (const x of [-3, 0, 3]) {
      s.box(m.wood, x, sign * 3.32, 0.98, 0.8, 0.07, 1.02, 0.018);
      s.box(m.brass, x, sign * 3.275, 0.98, 0.73, 0.03, 0.95);
      const art = s.plane(print, x, sign * 3.255, 0.98, 0.7, 0.92);
      art.rotation.order = "ZXY";
      art.rotation.x = Math.PI / 2;
      art.rotation.z = sign === 1 ? 0 : Math.PI;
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
      s.cylinder(m.leather, x, y, -0.028, 0.185, 0.09);
      s.cylinder(m.brass, x, y, -0.08, 0.182, 0.015);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          s.cylinder(m.wood, x + a * 0.093, y + b * 0.093, -0.42, 0.022, 0.68);
      s.mesh(
        s.geometry("foot", () => new T.TorusGeometry(0.14, 0.012, 8, 32)),
        m.brass,
        x,
        y,
        -0.5,
      );
    }
    for (const z of [-0.54, 0.57])
      s.box(m.oak, sign * 4.15, 0, z, 0.155, 1.12, 0.071, 0.013);
    for (let i = -3; i <= 3; i++) {
      s.cylinder(m.ivory, sign * 4.14, i * 0.14, 0.41, 0.012, 0.93, 0.006);
      s.cylinder(m.wood, sign * 4.14, i * 0.14, -0.28, 0.015, 0.48, 0.012);
    }
  }
  return lamps;
}
