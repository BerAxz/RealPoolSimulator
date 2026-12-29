import {
  type Ball,
  type Pocket,
  type Strike,
  type Table,
  tipRadius,
} from "@rps/physics";
import { baulk, semicircle, spots } from "@rps/rules";
import * as T from "three";
import { bed } from "./bed.js";
import { type RestPose, bridgeLength } from "./figure/stance.js";
import { paint, pbr } from "./materials.js";
import { mergeStatic } from "./merge.js";
import type { CuePose } from "./player/geometry.js";
import { Shapes } from "./shapes.js";
import { butt, type Skin, shaft, stickAt } from "./sticks.js";
import { touch } from "./touch.js";
import type { Design } from "./venues.js";

const xy = (v: readonly [number, number, number]) => new T.Vector2(v[0], v[1]);
// One side of a pocket, from the cushion to the back or to the end of the cloth.
function jaw(h: Pocket, sign: number, slate: boolean) {
  const at = (depth: number, half: number) =>
    xy(h.center)
      .addScaledVector(xy(h.out), depth)
      .addScaledVector(xy(h.side), sign * half);
  // Both sides meet on the axis: only one of them brings that point.
  const last = sign < 0 ? 0 : 1;
  if (!slate)
    return h.walls.slice(0, h.walls.length - last).map((w) => at(...w));
  // The slate ends on the near half of the same circle as the liner.
  const path = h.walls.slice(0, h.jaws + 1).map((w) => at(...w));
  const [depth, half] = h.walls[h.jaws] ?? [0, 0],
    centre = h.shelf + h.round,
    from = Math.atan2(depth - centre, half),
    steps = 14;
  for (let i = 1; i <= steps - last; i++) {
    const a = from + ((-Math.PI / 2 - from) * i) / steps;
    path.push(
      at(
        centre + h.round * Math.sin(a),
        i === steps ? 0 : h.round * Math.cos(a),
      ),
    );
  }
  return path;
}
// Splice the measured jaws into the cloth boundary up to the end of support.
// Beyond the shelf the throat is bounded by the liner.
export function outline(slate: boolean, table: Table = bed.table) {
  const { halfLength: x, halfWidth: y, pockets } = table;
  if (!pockets.length)
    return [
      new T.Vector2(-x, -y),
      new T.Vector2(x, -y),
      new T.Vector2(x, y),
      new T.Vector2(-x, y),
    ];
  return [...pockets]
    .sort(
      (a, b) =>
        Math.atan2(a.center[1], a.center[0]) -
        Math.atan2(b.center[1], b.center[0]),
    )
    .flatMap((h) => [...jaw(h, -1, slate), ...jaw(h, 1, slate).reverse()]);
}
function surround() {
  const { borderX: x, borderY: y } = bed,
    r = bed.table.pockets.length ? 0.112 : 0.02;
  const ring = new T.Shape();
  ring.moveTo(-x + r, -y);
  ring.lineTo(x - r, -y);
  ring.quadraticCurveTo(x, -y, x, -y + r);
  ring.lineTo(x, y - r);
  ring.quadraticCurveTo(x, y, x - r, y);
  ring.lineTo(-x + r, y);
  ring.quadraticCurveTo(-x, y, -x, y - r);
  ring.lineTo(-x, -y + r);
  ring.quadraticCurveTo(-x, -y, -x + r, -y);
  ring.holes.push(new T.Path(outline(false)));
  return ring;
}
// A round collar of leather over the wood, with a brass ring around the hole and
// a seam. It stays outside the simulated opening.
function pocketTrim(s: Shapes) {
  const leather = pbr(0x2a211d, 0.58);
  const thread = new T.LineDashedMaterial({
    color: 0xb08a63,
    dashSize: 0.004,
    gapSize: 0.003,
  });
  const top = bed.table.railTop;
  for (const h of bed.table.pockets) {
    const corner = h.out[0] !== 0,
      far = h.shelf + h.round,
      // Where the collar begins at each side: past the end of the cushions.
      open = corner ? -0.42 : -0.12;
    const at = (r: number, a: number, z: number) => {
      const d = far + r * Math.sin(a),
        w = r * Math.cos(a);
      return new T.Vector3(
        h.center[0] + d * h.out[0] + w * h.side[0],
        h.center[1] + d * h.out[1] + w * h.side[1],
        z,
      );
    };
    const arc = (r: number, z: number, steps: number, from = open) =>
      Array.from({ length: steps + 1 }, (_, i) =>
        at(r, from + ((Math.PI - 2 * from) * i) / steps, z),
      );
    // Section of the collar, from the hole outwards: a soft hump.
    const inner = h.round + 0.0008,
      wide = corner ? 0.034 : 0.026;
    const section = [
      [0, -0.03],
      [0.0004, -0.004],
      [0.004, 0.0035],
      [0.011, 0.0062],
      [wide - 0.008, 0.0052],
      [wide - 0.002, 0.0022],
      [wide, -0.004],
    ] as const;
    const steps = 48,
      places: number[] = [],
      faces: number[] = [];
    for (const [out, up] of section)
      for (const p of arc(inner + out, top + up, steps))
        places.push(p.x, p.y, p.z);
    for (let i = 0; i + 1 < section.length; i++)
      for (let k = 0; k < steps; k++) {
        const q = i * (steps + 1) + k,
          r = q + steps + 1;
        faces.push(q, q + 1, r, r, q + 1, r + 1);
      }
    const collar = new T.BufferGeometry();
    collar.setAttribute("position", new T.Float32BufferAttribute(places, 3));
    collar.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        new Float32Array((places.length / 3) * 2),
        2,
      ),
    );
    collar.setIndex(faces);
    collar.computeVertexNormals();
    // The two halves of the table wind the other way.
    const flip = (collar.getAttribute("normal").getZ(3 * (steps + 1)) ?? 1) < 0;
    if (flip) {
      collar.setIndex(
        faces.map((_, i) => faces[i - (i % 3) + (2 - (i % 3))] as number),
      );
      collar.computeVertexNormals();
    }
    s.mesh(collar, leather).castShadow = true;
    s.mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(arc(h.round + 0.0035, top + 0.0032, 40)),
        64,
        0.0022,
        8,
      ),
      s.m.brass,
    );
    const seam = new T.Line(
      new T.BufferGeometry().setFromPoints(
        arc(inner + wide - 0.009, top + 0.0066, 90, open + 0.05),
      ),
      thread,
    );
    seam.computeLineDistances();
    s.root.add(seam);
  }
}
// A snooker table needs eight of them.
const footing = () => {
  const x = bed.table.halfLength - 0.17,
    y = bed.table.halfWidth - 0.125;
  const along = bed.table.id === 1 ? [-1, -1 / 3, 1 / 3, 1] : [-1, 1];
  return along.flatMap((i) => [-y, y].map((y) => [i * x, y] as const));
};
function legs(s: Shapes, { legs: kind, under }: Design) {
  const { m } = s,
    { halfLength, halfWidth } = bed.table,
    feet = footing();
  if (kind === "posts")
    for (const [x, y] of feet) {
      s.box(m.dark, x, y, -0.457, 0.193, 0.193, 0.49, 0.025);
      s.box(m.oak, x, y, -0.465, 0.201, 0.201, 0.34, 0.018);
      s.box(m.brass, x, y, -0.64, 0.202, 0.202, 0.016, 0.006);
      s.cylinder(m.metal, x, y, -0.717, 0.091, 0.09);
    }
  if (kind === "pedestals")
    for (const x of [0.35 - halfLength, halfLength - 0.35]) {
      const wide = halfWidth - 0.635;
      s.box(m.dark, x, 0, -0.47, 0.42, 0.86 + 2 * wide, 0.44, 0.03);
      s.box(m.brass, x, 0, -0.3, 0.428, 0.868 + 2 * wide, 0.012, 0.004);
      s.box(m.brass, x, 0, -0.66, 0.428, 0.868 + 2 * wide, 0.012, 0.004);
      s.box(m.dark, x, 0, -0.715, 0.54, 1.1 + 2 * wide, 0.06, 0.02);
      for (const y of [-0.46 - wide, 0.46 + wide])
        s.cylinder(m.brass, x, y, -0.75, 0.05, 0.022);
      for (const y of [-0.436 - wide, 0.436 + wide])
        s.box(m.metal, x, y, -0.48, 0.2, 0.012, 0.26, 0.004);
    }
  if (kind === "turned")
    for (const [x, y] of feet) {
      s.box(m.oak, x, y, -0.29, 0.17, 0.17, 0.11, 0.01);
      for (const [z, r, h, top] of [
        [-0.355, 0.075, 0.03, 0.075],
        [-0.42, 0.062, 0.1, 0.04],
        [-0.55, 0.045, 0.17, 0.082],
        [-0.65, 0.066, 0.03, 0.066],
        [-0.7, 0.036, 0.08, 0.052],
        [-0.75, 0.058, 0.024, 0.058],
      ] as const)
        s.cylinder(m.oak, x, y, z, r, h, top);
    }
  if (kind === "blades")
    for (const [x, y] of feet) {
      const way = Math.sign(x);
      for (const lean of [-0.38, 0.38]) {
        const leg = s.box(m.brass, x, y, -0.51, 0.06, 0.1, 0.56, 0.012);
        leg.rotation.y = lean * way;
      }
      s.box(m.dark, x, y, -0.75, 0.4, 0.12, 0.022, 0.006);
    }
  if (under === undefined) return;
  const strip = new T.MeshBasicMaterial({ color: under });
  for (const way of [-1, 1]) {
    s.box(
      strip,
      0,
      way * (halfWidth + 0.127),
      -0.268,
      2 * halfLength + 0.18,
      0.012,
      0.012,
    );
    s.box(
      strip,
      way * (halfLength + 0.122),
      0,
      -0.268,
      0.012,
      2 * halfWidth + 0.19,
      0.012,
    );
  }
  const color = new T.Color(under).getStyle();
  s.plane(
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      map: paint(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 14, 64, 64, 64);
        g.addColorStop(0, color);
        g.addColorStop(1, "#000");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    }),
    0,
    0,
    -0.757,
    5.2 * bed.scale,
    3.8 * bed.scale,
  );
}
// What is painted on the cloth: the baulk line and the D, and the spots.
function marks(s: Shapes) {
  const { id, halfLength, halfWidth } = bed.table;
  if (!id) return;
  const chalk = new T.MeshBasicMaterial({
    color: id === 1 ? 0xe9e6cf : 0x10131a,
    transparent: true,
    opacity: id === 1 ? 0.75 : 0.6,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  const z = 0.00006;
  if (id === 1) {
    s.plane(chalk, baulk, 0, z, 0.003, 2 * halfWidth);
    s.mesh(
      new T.RingGeometry(
        semicircle - 0.0015,
        semicircle + 0.0015,
        96,
        1,
        Math.PI / 2,
        Math.PI,
      ),
      chalk,
      baulk,
      0,
      z,
    );
  }
  const places =
    id === 1
      ? spots
      : ([
          [-halfLength / 2, 0],
          [-halfLength / 2, 0.1825],
          [-halfLength / 2, -0.1825],
          [0, 0],
          [halfLength / 2, 0],
        ] as const);
  for (const [x, y] of places)
    s.mesh(new T.CircleGeometry(id === 1 ? 0.005 : 0.004, 20), chalk, x, y, z);
}
// How dark the cloth is at a distance from the rubber, in metres.
const reach = 0.054;
export function shadeAt(d: number) {
  if (d >= reach) return 0;
  const near = 0.0135;
  return d < near
    ? 0.52 - (0.38 * d) / near
    : 0.14 * (1 - (d - near) / (reach - near)) ** 1.5;
}
// One soft shadow under every cushion. It follows the noses and the jaws, so it
// turns into each pocket instead of ending in a straight cut at its mouth.
function cushionShade(s: Shapes, cloth: T.Shape) {
  const { halfLength, halfWidth, segments } = bed.table;
  const rubber = segments.filter((seg) => seg.kind !== "liner");
  const margin = 0.16,
    x = halfLength + margin,
    y = halfWidth + margin,
    w = 1536,
    h = 768;
  const map = paint(w, h, (c) => {
    const pixels = c.createImageData(w, h);
    // Only the pixels within reach of each piece of rubber: the table is built
    // inside a click, and browsers soon forget that click gave them the mouse.
    const near = new Float32Array(w * h).fill(reach * reach);
    const column = (at: number) => ((at + x) / (2 * x)) * w - 0.5,
      row = (at: number) => ((y - at) / (2 * y)) * h - 0.5;
    for (const { a, axis, length } of rubber) {
      const ends = [0, length].map(
        (t) => [a[0] + t * axis[0], a[1] + t * axis[1]] as const,
      );
      const xs = ends.map((e) => e[0]),
        ys = ends.map((e) => e[1]);
      const left = Math.max(0, Math.floor(column(Math.min(...xs) - reach))),
        right = Math.min(w - 1, Math.ceil(column(Math.max(...xs) + reach))),
        top = Math.max(0, Math.floor(row(Math.max(...ys) + reach))),
        bottom = Math.min(h - 1, Math.ceil(row(Math.min(...ys) - reach)));
      for (let j = top; j <= bottom; j++)
        for (let i = left; i <= right; i++) {
          const u = ((i + 0.5) / w) * 2 * x - x - a[0],
            v = y - ((j + 0.5) / h) * 2 * y - a[1];
          const t = Math.max(0, Math.min(length, u * axis[0] + v * axis[1]));
          const du = u - t * axis[0],
            dv = v - t * axis[1],
            d = du * du + dv * dv;
          if (d < (near[j * w + i] ?? 0)) near[j * w + i] = d;
        }
    }
    near.forEach((d, i) => {
      pixels.data[i * 4 + 3] = 255 * shadeAt(Math.sqrt(d));
    });
    c.putImageData(pixels, 0, 0);
  });
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  const geometry = new T.ShapeGeometry(cloth);
  const at = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  for (let i = 0; i < at.count; i++)
    uv.setXY(i, (at.getX(i) + x) / (2 * x), (at.getY(i) + y) / (2 * y));
  s.mesh(
    geometry,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    0,
    0,
    0.00008,
  ).name = "cushion-shade";
}
export function table(s: Shapes, design: Design) {
  const { segments, pockets, halfLength, halfWidth, railTop } = bed.table;
  const closed = !pockets.length;
  // The wood follows the height of the cushion.
  const rise = railTop - 0.055;
  pocketTrim(s);
  marks(s);
  const { m } = s;
  const slab = new T.Shape(outline(true));
  s.mesh(
    new T.ExtrudeGeometry(slab, { depth: 0.06, bevelEnabled: false }),
    m.panel,
    0,
    0,
    -0.0602,
  );
  s.mesh(new T.ShapeGeometry(slab), m.felt).name = "cloth";
  const top = bed.table.cushion;
  const rim = new T.ExtrudeGeometry(surround(), {
    depth: 0.153,
    bevelEnabled: false,
  });
  const frame = s.mesh(rim, m.leather, 0, 0, top - 0.153);
  frame.name = "pocket-surround";
  frame.castShadow = true;
  const long = 2 * halfLength,
    wide = 2 * halfWidth;
  s.box(m.black, 0, 0, -0.149, long + 0.31, wide + 0.32, 0.058, 0.025);
  s.box(m.brass, 0, 0, -0.174, long + 0.297, wide + 0.31, 0.008, 0.004);
  s.box(m.wood, 0, 0, -0.224, long + 0.23, wide + 0.24, 0.095, 0.023);
  for (const seg of segments) {
    const { a, b, length, axis } = seg;
    const x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    const angle = Math.atan2(axis[1], axis[0]);
    const sign = Math.sign(y * axis[0] - x * axis[1]);
    const nx = -axis[1] * sign,
      ny = axis[0] * sign;
    if (seg.kind !== "rail") {
      // Thin covering flush with the physical face.
      const jaw = seg.kind === "jaw";
      const panel = s.plane(
        jaw ? m.rubber : m.black,
        x - nx * 0.0001,
        y - ny * 0.0001,
        jaw ? top / 2 : top - 0.0765,
        length,
        jaw ? top : 0.153,
      );
      panel.rotation.order = "ZXY";
      panel.rotation.z = angle;
      panel.rotation.x = (sign * Math.PI) / 2;
      panel.name = `face-${seg.id}`;
      continue;
    }
    function strip(
      mat: T.Material,
      offset: number,
      z: number,
      l: number,
      d: number,
      h: number,
      r = 0,
    ) {
      const mesh = s.box(mat, x + nx * offset, y + ny * offset, z, l, d, h, r);
      mesh.rotation.z = angle;
      return mesh;
    }
    // Nose at the segment, sloped up to the wood. Trim ends away from the opening.
    const deep = 0.051,
      normal = new T.Vector2(nx, ny);
    const pts = [xy(a), xy(b)];
    let cornerAt = pts.length;
    for (const [point, way] of [
      [b, 1],
      [a, -1],
    ] as const) {
      const nose = xy(point);
      if (closed) {
        // Mitred against the next cushion.
        pts.push(
          nose
            .addScaledVector(normal, deep)
            .addScaledVector(xy(axis), way * deep),
        );
        continue;
      }
      const side = pockets
        .flatMap((h) => [jaw(h, -1, false), jaw(h, 1, false)])
        .find((path) => path[0] && path[0].distanceTo(nose) < 1e-8);
      if (!side) throw Error("Missing facing");
      let from = nose;
      // The last stretch is the back of the pocket.
      for (const to of side.slice(1, -1)) {
        const done = from.clone().sub(nose).dot(normal),
          next = to.clone().sub(nose).dot(normal);
        const t = next > deep ? (deep - done) / (next - done) : 1;
        from = from.clone().lerp(to, t);
        pts.push(from);
        if (t < 1) break;
      }
      if (way < 0) pts.push(...pts.splice(cornerAt).reverse());
      cornerAt = pts.length;
    }
    const cushion = s.mesh(
      new T.ExtrudeGeometry(new T.Shape(pts), {
        depth: top + 0.002,
        bevelEnabled: false,
      }),
      m.rubber,
      0,
      0,
      0.0003,
    );
    cushion.name = `face-${seg.id}`;
    cushion.castShadow = true;
    // Without pockets the long pieces of wood reach the corners.
    const whole = Math.abs(axis[0]) > 0.5;
    const span = closed ? length + (whole ? 0.352 : 0.096) : length - 0.014;
    strip(
      m.oak,
      0.112,
      0.033 + rise,
      span,
      0.128,
      0.041,
      closed ? 0.002 : 0.009,
    );
    strip(
      m.brass,
      0.056,
      0.053 + rise,
      closed ? length + 0.11 : length - 0.043,
      0.003,
      0.002,
    );
    strip(
      m.brass,
      0.166,
      0.053 + rise,
      closed ? length + 0.33 : length - 0.04,
      0.002,
      0.002,
    );
    strip(
      m.dark,
      0.179,
      -0.026 + rise,
      closed ? length + 0.35 : length - 0.024,
      0.007,
      0.087,
      0.003,
    );
    strip(
      m.brass,
      0.183,
      -0.066 + rise,
      closed ? length + 0.34 : length - 0.042,
      0.002,
      0.004,
    );
    // Snooker tables have none.
    const eighth = halfLength / 4,
      most =
        bed.table.id === 1 ? -1 : closed ? Math.floor(length / 2 / eighth) : 1;
    for (let i = -most; i <= most; i++) {
      const along = i * eighth;
      const diamond = s.box(
        m.ivory,
        x + nx * 0.104 + axis[0] * along,
        y + ny * 0.104 + axis[1] * along,
        0.054 + rise,
        0.014,
        0.014,
        0.001,
      );
      diamond.rotation.z = Math.PI / 4;
    }
    if (closed) continue;
    for (const side of [-1, 1]) {
      const brass = s.box(
        m.brass,
        x + nx * 0.114 + side * axis[0] * (length / 2 - 0.014),
        y + ny * 0.114 + side * axis[1] * (length / 2 - 0.014),
        0.048 + rise,
        0.009,
        0.119,
        0.012,
        0.003,
      );
      brass.rotation.z = angle;
    }
  }
  // The legs stretch or shrink to the height of the cloth.
  const under = new T.Group(),
    low = new Shapes(under, m);
  const k = (-bed.floor - 0.2) / 0.562;
  under.scale.z = k;
  under.position.z = 0.2 * (k - 1);
  s.root.add(under);
  legs(low, design);
  const shade = new T.MeshBasicMaterial({
    map: m.shadow,
    transparent: true,
    opacity: 0.97,
    depthWrite: false,
  });
  low.plane(shade, 0, 0, -0.76, 5.8 * bed.scale, 3.65 * bed.scale);
  for (const [x, y] of footing()) low.plane(shade, x, y, -0.759, 0.86, 0.86);
  mergeStatic(under);
  cushionShade(s, slab);
  // A pair of chalk cubes rests on the near rail.
  const chalk = pbr(0x317694, 0.9);
  for (const x of [-0.91, -0.88]) {
    s.box(
      m.dark,
      x,
      -halfWidth - 0.112,
      0.063 + rise,
      0.021,
      0.021,
      0.018,
      0.002,
    ).rotation.z = x * 17;
    s.box(
      chalk,
      x,
      -halfWidth - 0.112,
      0.073 + rise,
      0.02,
      0.02,
      0.004,
      0.001,
    ).rotation.z = x * 17;
  }
  const [ground, edging, letters] = design.plaque;
  const plaque = paint(512, 128, (c) => {
    c.fillStyle = ground;
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = edging;
    c.lineWidth = 7;
    c.strokeRect(6, 6, 500, 116);
    c.fillStyle = letters;
    c.font = "bold 56px serif";
    c.textAlign = "center";
    c.fillText("R E A L   P O O L", 256, 84);
  });
  s.plane(
    pbr(0xffffff, 0.36, 0, plaque),
    0,
    -halfWidth - 0.181,
    -0.085,
    0.18,
    0.045,
  ).rotation.x = Math.PI / 2;
}

// Notched head and stick that hold the shaft when the open hand cannot reach.
export function bridge(s: Shapes) {
  const group = new T.Group();
  const bar = s.box(s.m.brass, 0, 0, -0.017, 0.014, 0.1, 0.009, 0.003);
  const stick = s.cylinder(s.m.oak, 0, 0, 0, 0.0075, bridgeLength);
  const socket = s.cylinder(s.m.brass, 0, 0, -0.006, 0.009, 0.026);
  const prongs = [-1, 1].map((n) =>
    s.box(s.m.brass, 0, n * 0.015, -0.005, 0.012, 0.009, 0.027, 0.003),
  );
  const feet = [-1, 1].map((n) =>
    s.cylinder(s.m.brass, 0, n * 0.044, 0, 0.004, 1),
  );
  group.add(bar, stick, socket, ...prongs, ...feet);
  s.root.add(group);
  const z = new T.Vector3(0, 0, 1);
  return (pose?: RestPose) => {
    group.visible = !!pose;
    if (!pose) return;
    const { head, handle, end, direction, side } = pose;
    group.position.copy(head);
    group.rotation.z = Math.atan2(-side.x, side.y);
    const inverse = group.quaternion.clone().invert();
    stick.position
      .lerpVectors(handle, end, 0.5)
      .sub(head)
      .applyQuaternion(inverse);
    stick.quaternion.setFromUnitVectors(z, direction).premultiply(inverse);
    socket.position.y = handle.clone().sub(head).dot(side);
    for (const [i, foot] of feet.entries()) {
      foot.scale.z = head.z - 0.017 - (pose.feet[i]?.z ?? 0);
      foot.position.z = -0.017 - foot.scale.z / 2;
    }
  };
}
// The cube in the hand of whoever chalks the cue.
export function chalk(s: Shapes) {
  const group = new T.Group();
  group.add(
    s.box(s.m.dark, 0, 0, 0.003, 0.023, 0.023, 0.019, 0.002),
    s.box(pbr(0x317694, 0.9), 0, 0, -0.008, 0.022, 0.022, 0.005, 0.001),
  );
  group.visible = false;
  s.root.add(group);
  return (at: T.Vector3 | undefined, axes: T.Matrix4) => {
    group.visible = !!at;
    if (!at) return;
    group.position.copy(at);
    group.setRotationFromMatrix(axes);
  };
}
// Painted once for each design and shared by every cue that has it.
const paints = new Map<
  number,
  { butt: T.Material; shaft: T.Material; joint: T.Material }
>();
function coat({ map: canvas, relief }: Skin, rough: number, glow = 0) {
  const paint = (from: HTMLCanvasElement, color = false) => {
    const map = new T.CanvasTexture(from);
    if (color) map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = T.RepeatWrapping;
    return map;
  };
  const map = paint(canvas, true);
  const skin = pbr(0xffffff, rough, 0, map);
  if (relief) {
    // One picture says how rough and how metallic each point is.
    skin.normalMap = paint(relief.normal);
    skin.roughnessMap = skin.metalnessMap = paint(relief.finish);
    skin.roughness = skin.metalness = 1;
  }
  if (glow) {
    skin.emissive.set(0xffffff);
    skin.emissiveMap = map;
    skin.emissiveIntensity = glow;
  }
  return skin;
}
function paintOf(index: number) {
  let made = paints.get(index);
  if (!made) {
    const stick = stickAt(index),
      // A small screen does not show the finest cuts.
      skin = butt(stick, touch ? 1 : 2);
    made = {
      butt: coat(skin, 0.3, stick.glow),
      // The plain one keeps its wood. The others carry their design to the
      // part that is seen while aiming.
      shaft:
        stick === stickAt(0)
          ? pbr(stick.shaft, 0.34)
          : coat(shaft(stick, skin), 0.34, stick.glow),
      joint: pbr(stick.joint, 0.28, 0.7),
    };
    paints.set(index, made);
  }
  return made;
}
export function cue(s: Shapes, finish?: (group: T.Object3D) => void) {
  const group = new T.Group();
  const tip = pbr(0x39799b, 0.85);
  let worn = -1;
  function dress(index: number) {
    if (index === worn) return;
    const first = worn < 0;
    worn = index;
    group.clear();
    const { butt: skin, shaft, joint } = paintOf(index);
    let offset = 0;
    const part = (
      material: T.Material,
      length: number,
      start: number,
      end = start,
    ) => {
      const mesh = s.cylinder(
        material,
        0,
        0,
        offset + length / 2,
        start,
        length,
        end,
      );
      mesh.castShadow = true;
      group.add(mesh);
      offset += length;
    };
    group.add(
      s.mesh(
        s.geometry("tip", () => new T.SphereGeometry(tipRadius, 24, 16)),
        tip,
      ),
    );
    part(tip, 0.004, tipRadius);
    part(s.m.ivory, 0.024, 0.006, 0.0064);
    part(shaft, 0.73, 0.0064, 0.0105);
    part(joint, 0.009, 0.0106);
    part(skin, 0.694, 0.0106, 0.0154);
    part(s.m.dark, 0.009, 0.0155);
    if (!first) finish?.(group);
  }
  dress(0);
  s.root.add(group);
  return (b?: Ball, strike?: Strike, pose?: CuePose, stick = 0) => {
    dress(stick);
    if (pose) {
      group.visible = true;
      group.position.fromArray(pose.center);
      group.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        new T.Vector3(...pose.direction).negate(),
      );
      return;
    }
    group.visible = !!(b && strike);
    if (!b || !strike) return;
    const dx = Math.cos(strike.azimuthRad),
      dy = Math.sin(strike.azimuthRad);
    const side = strike.tipOffsetXMeter ?? 0;
    group.position.set(
      b.p[0] - 0.064 * dx + dy * side,
      b.p[1] - 0.064 * dy - dx * side,
      b.p[2] + (strike.tipOffsetZMeter ?? 0),
    );
    // Parked display pose clears the rail. It never produces a strike.
    group.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      new T.Vector3(-dx, -dy, 0.078).normalize(),
    );
  };
}
