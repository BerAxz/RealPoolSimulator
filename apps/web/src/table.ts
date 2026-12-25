import {
  bridgeBack,
  bridgeLength,
  bridgeSlope,
  bridgeTurn,
} from "./figure/stance.js";
import * as T from "three";
import {
  segments,
  pockets,
  radius,
  tipRadius,
  diameter,
  halfWidth,
  halfLength,
  type Strike,
  type Ball,
} from "@rps/physics";
import type { CuePose } from "./player/geometry.js";
import type { Shapes } from "./shapes.js";
import type { Design } from "./venues.js";
import { pbr, paint } from "./materials.js";
import { butt, shaft, stickAt } from "./sticks.js";

const xy = (v: readonly [number, number, number]) => new T.Vector2(v[0], v[1]);
const ordered = [...pockets].sort(
  (a, b) =>
    Math.atan2(a.center[1], a.center[0]) - Math.atan2(b.center[1], b.center[0]),
);
// Splice the measured jaws into the cloth boundary up to the end of support.
// Beyond the shelf the throat is bounded by the liner.
export function outline(slate: boolean) {
  return ordered.flatMap((h) => {
    const halves = [-1, 1].map((sign) => {
      const jaw = segments.find(
        (s) =>
          s.kind === "jaw" &&
          xy(s.a).distanceTo(
            xy(h.center).addScaledVector(xy(h.side), (sign * h.mouth) / 2),
          ) < 1e-8,
      );
      if (!jaw) throw Error("Missing jaw");
      const path = [xy(jaw.a)];
      if (slate)
        path.push(xy(jaw.a).lerp(xy(jaw.b), h.shelf / (h.shelf + radius)));
      else {
        const wall = segments.find(
          (s) => s.kind === "liner" && xy(s.a).equals(xy(jaw.b)),
        );
        if (!wall) throw Error("Missing liner");
        path.push(xy(jaw.b), xy(wall.b));
      }
      return path;
    });
    return [...(halves[0] ?? []), ...(halves[1] ?? []).reverse()];
  });
}
function surround() {
  const x = halfLength + 0.18,
    y = halfWidth + 0.18,
    r = 0.112;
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
// The piping sits outside the simulated opening. The rear liner remains planar.
function pocketTrim(s: Shapes) {
  const leather = pbr(0x332925, 0.52);
  const thread = new T.LineDashedMaterial({
    color: 0x987354,
    dashSize: 0.003,
    gapSize: 0.003,
  });
  for (const h of pockets) {
    const corner = h.out[0] !== 0;
    const path = (offset: number) => {
      const point = (side: number, d: number) =>
        new T.Vector3(
          h.center[0] + side * h.side[0] + d * h.out[0],
          h.center[1] + side * h.side[1] + d * h.out[1],
          0.042,
        );
      const width = h.mouth / 2 + offset;
      const back = h.shelf + 0.115 + offset;
      return new T.CatmullRomCurve3([
        point(-width, 0.042),
        point(-width, back - 0.018),
        point(-width + 0.015, back),
        point(0, back + 0.006),
        point(width - 0.015, back),
        point(width, back - 0.018),
        point(width, 0.042),
      ]);
    };
    s.mesh(new T.TubeGeometry(path(0.002), 40, 0.0055, 8), leather);
    const seam = new T.Line(
      new T.BufferGeometry().setFromPoints(
        path(corner ? 0.018 : 0.009).getPoints(90),
      ),
      thread,
    );
    seam.computeLineDistances();
    s.root.add(seam);
  }
}
const feet = [-1.1, 1.1].flatMap((x) =>
  [-0.51, 0.51].map((y) => [x, y] as const),
);
function legs(s: Shapes, { legs: kind, under }: Design) {
  const { m } = s;
  if (kind === "posts")
    for (const [x, y] of feet) {
      s.box(m.dark, x, y, -0.457, 0.193, 0.193, 0.49, 0.025);
      s.box(m.oak, x, y, -0.465, 0.201, 0.201, 0.34, 0.018);
      s.box(m.brass, x, y, -0.64, 0.202, 0.202, 0.016, 0.006);
      s.cylinder(m.metal, x, y, -0.717, 0.091, 0.09);
    }
  if (kind === "pedestals")
    for (const x of [-0.92, 0.92]) {
      s.box(m.dark, x, 0, -0.47, 0.42, 0.86, 0.44, 0.03);
      s.box(m.brass, x, 0, -0.3, 0.428, 0.868, 0.012, 0.004);
      s.box(m.brass, x, 0, -0.66, 0.428, 0.868, 0.012, 0.004);
      s.box(m.dark, x, 0, -0.715, 0.54, 1.1, 0.06, 0.02);
      for (const y of [-0.46, 0.46])
        s.cylinder(m.brass, x, y, -0.75, 0.05, 0.022);
      for (const y of [-0.436, 0.436])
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
    s.box(strip, 0, way * 0.762, -0.268, 2.72, 0.012, 0.012);
    s.box(strip, way * 1.392, 0, -0.268, 0.012, 1.46, 0.012);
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
    5.2,
    3.8,
  );
}
export function table(s: Shapes, design: Design) {
  pocketTrim(s);
  const { m } = s;
  const slab = new T.Shape(outline(true));
  s.mesh(
    new T.ExtrudeGeometry(slab, { depth: 0.06, bevelEnabled: false }),
    m.panel,
    0,
    0,
    -0.0602,
  );
  const bed = new T.ShapeGeometry(slab);
  s.mesh(bed, m.felt).name = "cloth";
  const top = 0.635 * diameter;
  const rim = new T.ExtrudeGeometry(surround(), {
    depth: 0.153,
    bevelEnabled: false,
  });
  const frame = s.mesh(rim, m.leather, 0, 0, top - 0.153);
  frame.name = "pocket-surround";
  frame.castShadow = true;
  s.box(m.black, 0, 0, -0.149, 2.85, 1.59, 0.058, 0.025);
  s.box(m.brass, 0, 0, -0.174, 2.837, 1.58, 0.008, 0.004);
  s.box(m.wood, 0, 0, -0.224, 2.77, 1.51, 0.095, 0.023);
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
    const pts = [xy(a), xy(b)];
    for (const point of [b, a]) {
      const face = segments.find(
        (j) => j.kind === "jaw" && xy(j.a).distanceTo(xy(point)) < 1e-8,
      );
      if (!face) throw Error("Missing facing");
      const outer = xy(face.b);
      const dist = outer.clone().sub(xy(point)).dot(new T.Vector2(nx, ny));
      const tip = xy(point).lerp(outer, Math.min(0.051 / dist, 1));
      pts.push(tip);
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
    strip(m.oak, 0.112, 0.033, length - 0.014, 0.128, 0.041, 0.009);
    strip(m.brass, 0.056, 0.053, length - 0.043, 0.003, 0.002);
    strip(m.brass, 0.166, 0.053, length - 0.04, 0.002, 0.002);
    strip(m.dark, 0.179, -0.026, length - 0.024, 0.007, 0.087, 0.003);
    strip(m.brass, 0.183, -0.066, length - 0.042, 0.002, 0.004);
    for (let i = -1; i <= 1; i++) {
      const along = (i * halfLength) / 4;
      const diamond = s.box(
        m.ivory,
        x + nx * 0.104 + axis[0] * along,
        y + ny * 0.104 + axis[1] * along,
        0.054,
        0.014,
        0.014,
        0.001,
      );
      diamond.rotation.z = Math.PI / 4;
    }
    for (const side of [-1, 1]) {
      const brass = s.box(
        m.brass,
        x + nx * 0.114 + side * axis[0] * (length / 2 - 0.014),
        y + ny * 0.114 + side * axis[1] * (length / 2 - 0.014),
        0.048,
        0.009,
        0.119,
        0.012,
        0.003,
      );
      brass.rotation.z = angle;
    }
  }
  legs(s, design);
  const shade = new T.MeshBasicMaterial({
    map: m.shadow,
    transparent: true,
    opacity: 0.97,
    depthWrite: false,
  });
  s.plane(shade, 0, 0, -0.76, 5.8, 3.65);
  for (const x of [-1.1, 1.1])
    for (const y of [-0.51, 0.51]) s.plane(shade, x, y, -0.759, 0.86, 0.86);
  const railShade = new T.MeshBasicMaterial({
    map: paint(4, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "rgba(0,0,0,.52)");
      g.addColorStop(0.25, "rgba(0,0,0,.14)");
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 128);
    }),
    transparent: true,
    depthWrite: false,
  });
  if (railShade.map) railShade.map.wrapT = T.ClampToEdgeWrapping;
  for (const { kind, a, b, length, axis } of segments) {
    if (kind !== "rail") continue;
    const x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    const sign = Math.sign(y * axis[0] - x * axis[1]);
    const strip = s.plane(
      railShade,
      x + 0.027 * axis[1] * sign,
      y - 0.027 * axis[0] * sign,
      0.00008,
      length,
      0.054,
    );
    strip.rotation.z =
      Math.atan2(axis[1], axis[0]) + (sign === 1 ? 0 : Math.PI);
  }
  // A pair of chalk cubes rests on the near rail.
  const chalk = pbr(0x317694, 0.9);
  for (const x of [-0.91, -0.88]) {
    s.box(m.dark, x, -0.747, 0.063, 0.021, 0.021, 0.018, 0.002).rotation.z =
      x * 17;
    s.box(chalk, x, -0.747, 0.073, 0.02, 0.02, 0.004, 0.001).rotation.z =
      x * 17;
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
    -0.816,
    -0.085,
    0.18,
    0.045,
  ).rotation.x = Math.PI / 2;
}

// Notched head and stick that hold the shaft when the open hand cannot reach.
export function bridge(s: Shapes) {
  const group = new T.Group();
  const brass = s.box(s.m.brass, 0, 0, 0, 0.014, 0.1, 0.012, 0.003);
  const stick = s.cylinder(s.m.oak, 0, 0, 0, 0.0075, bridgeLength);
  const prongs = [-1, 1].map((n) =>
    s.box(s.m.brass, 0, n * 0.018, 0.01, 0.01, 0.01, 0.026, 0.002),
  );
  stick.rotation.y = -Math.PI / 2 + bridgeSlope;
  stick.position.set(-bridgeLength / 2, 0, 0.026);
  group.add(brass, stick, ...prongs);
  s.root.add(group);
  // `turn` brings the stick to the side of the hand that holds it.
  return (pose?: CuePose, turn = -bridgeTurn, back = bridgeBack, lift = 0) => {
    group.visible = !!pose;
    if (!pose) return;
    const [x, y, z] = pose.center,
      [u, v, w] = pose.direction;
    group.position.set(x - u * back, y - v * back, z - w * back - 0.022 + lift);
    group.rotation.z = Math.atan2(v, u) + turn;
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
function paintOf(index: number) {
  let made = paints.get(index);
  if (!made) {
    const stick = stickAt(index);
    const map = new T.CanvasTexture(butt(stick));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = T.RepeatWrapping;
    const skin = pbr(0xffffff, 0.3, 0, map);
    if (stick.glow) {
      skin.emissive.set(0xffffff);
      skin.emissiveMap = map;
      skin.emissiveIntensity = stick.glow;
    }
    // The plain one keeps its wood. The others carry their design to the part
    // that is seen while aiming.
    let front = pbr(stick.shaft, 0.34);
    if (stick !== stickAt(0)) {
      const paint = new T.CanvasTexture(shaft(stick));
      paint.colorSpace = T.SRGBColorSpace;
      paint.anisotropy = 8;
      paint.wrapS = T.RepeatWrapping;
      front = pbr(0xffffff, 0.34, 0, paint);
      if (stick.glow) {
        front.emissive.set(0xffffff);
        front.emissiveMap = paint;
        front.emissiveIntensity = stick.glow;
      }
    }
    made = {
      butt: skin,
      shaft: front,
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
