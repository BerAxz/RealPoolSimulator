import { type Mark, ninjas as phases, standard } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { assemble, type Part } from "../figure/model.js";
import { rig } from "../figure/rig.js";
import { ball, type Bone, cone, type Point } from "../figure/sculpt.js";
import { butt, stickAt } from "../sticks.js";
import { noise } from "./glsl.js";
import { type Act, clock, smooth } from "./kit.js";
import type { Tools } from "./show.js";

// Half a metre tall and sculpted like the players: suit, hood, belt and the
// sword on the back in a single skin over twelve bones.
const spine: Point = [0, 0, 0.25],
  chest: Point = [0, 0, 0.39],
  neck: Point = [0, 0, 0.42],
  crown: Point = [0, 0, 0.51];
const leg = (s: number): Point[] => [
  [0, 0.03 * s, 0.25],
  [0.004, 0.034 * s, 0.135],
  [0, 0.034 * s, 0.022],
  [0.05, 0.036 * s, 0.012],
];
const arm = (s: number): Point[] => [
  [0, 0.058 * s, 0.392],
  [0, 0.146 * s, 0.392],
  [0, 0.232 * s, 0.392],
];
const chain = (p: Point[]): Bone[] =>
  p.slice(1).map((b, i) => ({ a: p[i] as Point, b }));
const bones: Bone[] = [
  { a: spine, b: chest },
  { a: neck, b: crown },
  ...chain(leg(1)),
  ...chain(leg(-1)),
  ...chain(arm(1)),
  ...chain(arm(-1)),
];
const folds = (x: number, y: number, z: number) =>
  0.0011 * Math.sin(z * 210 + 34 * x + 9 * Math.sin(y * 70)) +
  0.0007 * Math.sin(x * 260 - z * 120);
const suit = 0x1b1c26,
  sash = 0xa31621;
function parts(): Part[] {
  const cell = 0.0052;
  const limb = (
    p: Point[],
    r: number[],
    own: number[],
    blend: number,
  ): Part => ({
    mold: {
      cones: p
        .slice(1)
        .map((b, i) => cone(p[i] as Point, b, r[i] ?? 0.01, r[i + 1] ?? 0.01)),
      blend,
      cell,
      relief: folds,
    },
    color: suit,
    bones: own,
    soft: 0.02,
  });
  const list: Part[] = [
    {
      mold: {
        cones: [
          cone([0, 0, 0.255], [0, 0, 0.31], 0.041, 0.037, [0.85, 1.15, 1]),
          cone([0, 0, 0.31], [0, 0, 0.375], 0.037, 0.048, [0.8, 1.22, 1]),
          cone([0, -0.05, 0.392], [0, 0.05, 0.392], 0.025),
          cone([0, 0, 0.39], [0, 0, 0.43], 0.024, 0.019),
        ],
        blend: 0.03,
        cell,
        relief: folds,
      },
      color: suit,
      bones: [0],
      soft: 0.02,
    },
    // Hood, with the opening for the eyes.
    {
      mold: {
        cones: [
          ball([0.002, 0, 0.462], 0.039, [1.02, 0.92, 1.08]),
          cone([-0.02, 0, 0.47], [-0.05, 0, 0.475], 0.02, 0.006),
        ],
        cuts: [cone([0.043, -0.03, 0.468], [0.043, 0.03, 0.468], 0.0085)],
        blend: 0.02,
        cell: 0.004,
        relief: (x, y, z) => 0.0008 * Math.sin(z * 300 + y * 90 - x * 60),
      },
      color: suit,
      bones: [1],
      soft: 0.01,
    },
    {
      mold: {
        cones: [ball([0.004, 0, 0.466], 0.0345, [1, 0.92, 1])],
        blend: 0.01,
        cell: 0.005,
      },
      color: 0xb98260,
      bones: [1],
      soft: 0.01,
    },
    // Belt with its knot, and bands of the same cloth.
    {
      mold: {
        cones: [
          cone([0, 0, 0.292], [0, 0, 0.306], 0.041, 0.04, [0.88, 1.16, 1]),
          ball([-0.034, 0.012, 0.298], 0.011),
          cone([-0.036, 0.014, 0.296], [-0.052, 0.03, 0.232], 0.008, 0.005),
          cone([-0.036, 0.01, 0.296], [-0.056, -0.004, 0.222], 0.008, 0.005),
        ],
        blend: 0.006,
        cell: 0.0045,
      },
      color: sash,
      bones: [0],
      soft: 0.01,
    },
    // The sword crosses the back.
    {
      mold: {
        cones: [
          cone([-0.05, 0.06, 0.29], [-0.052, -0.05, 0.425], 0.0062),
          cone([-0.052, -0.054, 0.43], [-0.053, -0.09, 0.474], 0.0068),
          ball([-0.052, -0.052, 0.428], 0.0125, [1, 1, 0.5]),
        ],
        blend: 0.003,
        cell: 0.0036,
      },
      color: 0x6d5a34,
      bones: [0],
      soft: 0.01,
    },
  ];
  for (const s of [1, -1]) {
    const first = s > 0 ? 2 : 5,
      hand = s > 0 ? 8 : 10;
    list.push(
      limb(
        leg(s),
        [0.031, 0.024, 0.016, 0.012],
        [first, first + 1, first + 2],
        0.016,
      ),
      limb(arm(s), [0.0215, 0.0175, 0.013], [hand, hand + 1], 0.014),
      {
        mold: {
          cones: [
            cone([0, 0.196 * s, 0.392], [0, 0.222 * s, 0.392], 0.0165, 0.0145),
          ],
          blend: 0.004,
          cell: 0.0045,
        },
        color: sash,
        bones: [hand + 1],
        soft: 0.01,
      },
      {
        mold: {
          cones: [
            ball([0.003, 0.24 * s, 0.392], 0.0145, [1.15, 1, 0.9]),
            ball([0.012, 0.244 * s, 0.383], 0.009),
          ],
          blend: 0.008,
          cell: 0.004,
        },
        color: 0x111218,
        bones: [hand + 1],
        soft: 0.01,
      },
    );
  }
  return list;
}
const reach = 0.58;
type One = ReturnType<ReturnType<typeof crew>>;
function crew(uniforms: { time: { value: number } }) {
  const data = assemble(parts(), bones);
  const eye = new T.SphereGeometry(1, 12, 8),
    light = new T.MeshBasicMaterial({ color: 0xffd9a0 });
  const stick = new T.CylinderGeometry(0.0095, 0.0045, reach, 20);
  stick.rotateZ(Math.PI / 2);
  const map = new T.CanvasTexture(butt(stickAt(12), 1).map);
  map.colorSpace = T.SRGBColorSpace;
  const lacquer = new T.MeshPhysicalMaterial({
    map,
    roughness: 0.3,
    clearcoat: 1,
  });
  return () => {
    const shown = { value: 0 };
    const body = rig(
      data,
      bones,
      bones.map(() => [0, 1, 0] as Point),
    );
    const cloth = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
    });
    cloth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { shown, time: uniforms.time });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 own;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nown=position;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nuniform float shown,time;varying vec3 own;${noise}`,
        )
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
 float ink=fbm(own*16.+vec3(0,0,-time*.8));float left=shown*1.5-.25-ink;if(left<0.)discard;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
 float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
 totalEmissiveRadiance+=vec3(.42,.2,1.)*(rim*.5+smoothstep(.12,0.,left)*2.2*step(shown,.99));`,
        );
    };
    cloth.customProgramCacheKey = () => "ninja";
    (body.mesh.material as T.Material).dispose();
    body.mesh.material = cloth;
    const group = new T.Group();
    // The skeleton speaks in the space of the table, with the height in Z.
    group.rotation.x = -Math.PI / 2;
    group.add(body.mesh);
    const eyes = [-1, 1].map(() => {
      const m = new T.Mesh(eye, light);
      m.scale.set(0.0035, 0.0068, 0.0032);
      group.add(m);
      return m;
    });
    const cue = new T.Mesh(stick, lacquer);
    cue.castShadow = true;
    group.add(cue);
    // Two tails of cloth that follow the neck.
    const strip = 14;
    const scarf = [0, 1].map(() => {
      const g = new T.PlaneGeometry(1, 1, strip, 1);
      const m = new T.Mesh(
        g,
        new T.MeshStandardMaterial({
          color: sash,
          side: T.DoubleSide,
          roughness: 0.85,
          emissive: 0x3a0308,
        }),
      );
      m.frustumCulled = false;
      m.castShadow = true;
      group.add(m);
      return {
        g,
        m,
        points: Array.from({ length: strip + 1 }, () => new T.Vector3()),
      };
    });
    group.visible = false;
    return { group, body, shown, eyes, cue, scarf, strip, cloth, fresh: true };
  };
}
// The joint between two ends, bent towards one side.
function bend(
  a: T.Vector3,
  c: T.Vector3,
  la: number,
  lb: number,
  to: T.Vector3,
) {
  const span = c.clone().sub(a),
    d = Math.min(span.length(), (la + lb) * 0.999);
  span.normalize();
  const x = (la * la - lb * lb + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, la * la - x * x));
  const side = to.clone().addScaledVector(span, -to.dot(span)).normalize();
  return a.clone().addScaledVector(span, x).addScaledVector(side, h);
}
const mix = T.MathUtils.lerp;
export function ninjas(tools: Tools): Act {
  const { root, smoke, sparks, speak, shake, glow } = tools;
  const time = { value: 0 };
  const make = crew({ time });
  const team = Array.from({ length: phases.count }, () => {
    const one = make();
    root.add(one.group);
    return one;
  });
  const moment = clock();
  const v = new T.Vector3(),
    o = new T.Vector3();
  function poof(x: number, y: number, z: number, big: number, many: number) {
    for (let i = 0; i < many; i++)
      smoke.add({
        at: v.set(
          x + (Math.random() - 0.5) * 0.12 * big,
          z + Math.random() * 0.3 * big,
          -y + (Math.random() - 0.5) * 0.12 * big,
        ),
        v: o.set(
          (Math.random() - 0.5) * 1.1,
          0.15 + 0.4 * Math.random(),
          (Math.random() - 0.5) * 1.1,
        ),
        size: 0.05 * big,
        grow: 0.17 * big,
        life: 0.7 + 0.5 * Math.random(),
        fire: 0,
        color: 0x5a4c78,
        drag: 4,
      });
  }
  // `t` seconds since it came.
  function pose(one: One, m: Mark, t: number, seconds: number) {
    const { radius, halfLength, halfWidth, railTop } = bed.table;
    const { aim } = phases;
    const c = Math.cos(m.yaw),
      s = Math.sin(m.yaw);
    // On the line of the shot: back from the ball, to its left and up.
    const spot = (back: number, left: number, up: number) =>
      new T.Vector3(m.x - back * c - left * s, m.y - back * s + left * c, up);
    const ground = (p: T.Vector3) =>
      Math.abs(p.x) > halfLength - 0.02 || Math.abs(p.y) > halfWidth - 0.02
        ? railTop
        : 0;
    const base = ground(spot(0.42, 0, 0));
    // It drops from above, settles, draws back and strikes.
    const fall = 1 - smooth(t, 0, 0.24),
      draw = smooth(t, 0.26, aim - 0.09) * (1 - smooth(t, aim - 0.085, aim)),
      after = smooth(t, aim, aim + 0.14),
      rise = smooth(t, aim + 0.22, aim + 0.5);
    const lift = base + 0.45 * fall ** 2 + 0.14 * rise,
      squash = 0.04 * Math.sin(Math.min(1, Math.max(0, t - 0.2) / 0.2) * 3.14);
    const back = radius + 0.012 + 0.13 * draw - 0.07 * after;
    const tip = spot(back, 0, radius + 0.004 + (lift - base));
    const heel = spot(back + reach, 0.004, 0.13 + lift);
    const axis = heel.clone().sub(tip).normalize();
    one.cue.position.copy(tip).addScaledVector(axis, reach / 2);
    one.cue.quaternion.setFromUnitVectors(o.set(1, 0, 0), axis);
    const along = (d: number) => tip.clone().addScaledVector(axis, d);
    // The bridge does not move with the cue.
    const bridge = along(0.13 + 0.13 * draw - 0.07 * after + 0.06),
      grasp = along(reach - 0.1);
    const lean = 0.03 * draw - 0.05 * after;
    const pelvis = spot(0.47 + lean, 0.075, 0.2 + lift - squash + 0.05 * rise),
      top = spot(0.335 + lean, 0.066, 0.275 + lift - squash + 0.08 * rise);
    const up = top.clone().sub(pelvis).normalize();
    const nape = top.clone().addScaledVector(up, 0.03),
      look = spot(-0.2, 0, radius + lift * 0.4)
        .sub(nape)
        .normalize();
    const skull = nape
      .clone()
      .addScaledVector(up, 0.045)
      .addScaledVector(o.set(0, 0, 1), 0.075)
      .addScaledVector(look, 0.012);
    const left = new T.Vector3(-s, c, 0),
      front = new T.Vector3(c, s, 0),
      down = new T.Vector3(0, 0, -1);
    const twist = left.clone().addScaledVector(front, 0.45).normalize();
    const { body } = one;
    body.set(0, pelvis, top, twist);
    body.set(1, nape, skull, left);
    for (const [k, first] of [
      [1, 2],
      [-1, 5],
    ] as const) {
      const hip = pelvis.clone().addScaledVector(left, 0.03 * k),
        foot = spot(k > 0 ? 0.36 : 0.63, k > 0 ? 0.13 : 0.05, 0);
      foot.z = 0.02 + (lift > base + 0.01 ? lift : ground(foot)) + 0.1 * fall;
      const knee = bend(
        hip,
        foot,
        0.118,
        0.116,
        front.clone().addScaledVector(left, 0.35 * k),
      );
      body.set(first, hip, knee, left);
      body.set(first + 1, knee, foot, left);
      body.set(
        first + 2,
        foot,
        foot.clone().addScaledVector(front, 0.048).addScaledVector(down, 0.008),
        left,
      );
    }
    for (const [k, first, hand] of [
      [1, 8, bridge],
      [-1, 10, grasp],
    ] as const) {
      const shoulder = top.clone().addScaledVector(twist, 0.056 * k);
      const elbow = bend(
        shoulder,
        hand,
        0.09,
        0.088,
        k > 0
          ? left.clone().addScaledVector(down, 0.8)
          : left.clone().multiplyScalar(-1).addScaledVector(down, -0.9),
      );
      body.set(first, shoulder, elbow, down);
      body.set(first + 1, elbow, hand, down);
    }
    // The eyes look at the ball through the opening of the hood.
    const face = o.copy(front);
    const mid = nape.clone().lerp(skull, 0.55).addScaledVector(face, 0.0375);
    for (const [k, e] of one.eyes.entries())
      e.position.copy(mid).addScaledVector(left, (k - 0.5) * 0.026);
    for (const e of one.eyes) e.rotation.z = m.yaw;
    // The scarf: each piece is pulled by the one before it.
    for (const [k, { g, points }] of one.scarf.entries()) {
      const root = nape
        .clone()
        .addScaledVector(front, -0.028)
        .addScaledVector(left, (k - 0.5) * 0.02);
      const link = 0.021;
      for (const [i, p] of points.entries()) {
        if (one.fresh)
          p.copy(root)
            .addScaledVector(front, -i * link * 0.75)
            .addScaledVector(o.set(0, 0, 1), i * link * 0.45);
        if (!i) {
          p.copy(root);
          continue;
        }
        const w = Math.sin(time.value * 9 - i * 0.7 + k * 2) * 0.35;
        p.addScaledVector(front, -seconds * 0.55)
          .addScaledVector(left, seconds * w)
          .addScaledVector(down, seconds * 0.28);
        const prev = points[i - 1] as T.Vector3;
        p.sub(prev).setLength(link).add(prev);
        p.z = Math.max(p.z, base + 0.008);
      }
      const place = g.getAttribute("position") as T.BufferAttribute;
      for (const [i, p] of points.entries()) {
        const wide = 0.011 + 0.005 * Math.sin((i / one.strip) * 3);
        for (const [n, sign] of [1, -1].entries())
          place.setXYZ(
            n * (one.strip + 1) + i,
            p.x + left.x * wide * sign,
            p.y + left.y * wide * sign,
            p.z + sign * wide * 0.7,
          );
      }
      place.needsUpdate = true;
      g.computeVertexNormals();
    }
    one.fresh = false;
    one.shown.value =
      mix(0, 1, smooth(t, 0, 0.16)) * (1 - smooth(t, aim + 0.3, aim + 0.55));
    one.group.visible = one.shown.value > 0.02;
    const whole = one.shown.value > 0.6;
    one.cue.visible = whole;
    for (const e of one.eyes) e.visible = whole;
    for (const { m: cloth } of one.scarf) cloth.visible = whole;
  }
  return {
    begin() {
      moment.reset();
      for (const one of team) one.group.visible = false;
    },
    update(power, age, white, seconds) {
      time.value = age;
      const p = white.position;
      if (moment.fresh) {
        speak("vanish", 0, p.x, -p.z);
        poof(p.x, -p.z, 0, 0.8, 9);
      }
      glow(p, 0x7b4dff, 1.6 * (1 - smooth(age, 2.6, 3.2)), 0.35);
      for (const [i, one] of team.entries()) {
        const mark = power.marks[i];
        if (!mark) {
          one.group.visible = false;
          continue;
        }
        const t = age - mark.age / standard.hz;
        const begins = mark.age / standard.hz;
        if (moment.passed(age, begins)) {
          one.fresh = true;
          speak("vanish", 0, mark.x, mark.y);
          poof(
            mark.x - 0.42 * Math.cos(mark.yaw),
            mark.y - 0.42 * Math.sin(mark.yaw),
            0.05,
            1,
            11,
          );
        }
        pose(one, mark, t, seconds);
        if (moment.passed(age, begins + phases.aim - 0.08))
          speak("swipe", 0, mark.x, mark.y);
        if (moment.passed(age, begins + phases.aim)) {
          speak("tap", 0, mark.x, mark.y);
          shake(0.28);
          for (let k = 0; k < 14; k++)
            sparks.add(
              v.set(mark.x, 0.03, -mark.y),
              o
                .randomDirection()
                .multiplyScalar(0.9)
                .add(
                  new T.Vector3(
                    1.4 * Math.cos(mark.yaw),
                    0.5,
                    -1.4 * Math.sin(mark.yaw),
                  ),
                ),
              0xb79cff,
              0.0022,
              0.5,
            );
        }
        if (moment.passed(age, begins + phases.aim + 0.36))
          poof(
            mark.x - 0.42 * Math.cos(mark.yaw),
            mark.y - 0.42 * Math.sin(mark.yaw),
            0.05,
            1.1,
            12,
          );
      }
      moment.keep(age);
    },
    rest: () => false,
    stop() {
      for (const one of team) one.group.visible = false;
    },
    warm() {
      for (const one of team) one.group.visible = true;
      return () => {
        for (const one of team) one.group.visible = false;
      };
    },
    dispose() {
      for (const one of team) {
        one.body.mesh.geometry.dispose();
        one.cloth.dispose();
      }
    },
  };
}
