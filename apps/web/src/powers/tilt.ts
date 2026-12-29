import { tilt as phases, leaning, tiltEnd } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { blend, type Grasp, hand, pose } from "../figure/hand.js";
import type { Rig } from "../figure/rig.js";
import type { Point } from "../figure/sculpt.js";
import { workshop } from "../figure/workshop.js";
import { noise } from "./glsl.js";
import { type Act, clock, decal, film, smooth } from "./kit.js";
import type { Tools } from "./show.js";

// How the table is drawn while it leans, in the space of the engine.
export function slant(yaw: number, k: number) {
  // Four degrees are hard to see over a whole table, so it is drawn steeper than
  // the engine has it. Nothing is measured on it meanwhile.
  const angle = 1.9 * phases.angle * k,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    axis: new T.Vector3(-s, c, 0),
    angle,
    // It rests on the legs of the low end, which do not leave the floor.
    lift:
      Math.sin(angle) *
      (Math.abs(c) * bed.table.halfLength + Math.abs(s) * bed.table.halfWidth),
  };
}
// Times the size of a person.
const scale = 4.6;
const over = (y: number, i: number): Point[] => {
  const far = [0.001, 0.004, 0, -0.008][i] ?? 0;
  return [
    [0.07 + far, y, 0.087],
    [0.096 + far, y, 0.08],
    [0.108 + far, y, 0.062],
  ];
};
// Round the rail from outside: the palm against the wood and the fingers over
// the cushion.
const grip: Grasp = {
  wrist: [0, 0, 0],
  palm: [0.35, 0, 0.94],
  side: [0, 1, 0],
  digits: [
    [0.012, -0.05, 0.04],
    [0.03, -0.069, 0.066],
    [0.052, -0.076, 0.083],
    ...[-0.026, -0.004, 0.017, 0.036].flatMap(over),
  ],
};
// The same hand on its way, wide open.
const open: Grasp = {
  ...grip,
  palm: [-0.1, 0, 1],
  digits: [
    [-0.01, -0.058, 0.036],
    [-0.005, -0.085, 0.055],
    [0.004, -0.108, 0.07],
    ...[-0.034, -0.005, 0.022, 0.046].flatMap((y, i): Point[] => {
      const l = [0, 0.004, 0, -0.012][i] ?? 0;
      return [
        [0.004, y * 1.25, 0.128 + l],
        [0.018, y * 1.45, 0.15 + l],
        [0.036, y * 1.6, 0.164 + l],
      ];
    }),
  ],
};
// Two hands of stone come out of the floor and lift the table by one end. The
// engine lets the balls run down the slope; everything here only looks it.
// When its feet are on the floor again.
const landed = phases.grab + phases.up + phases.hold + phases.down * 0.72;
export function tilt({ root, smoke, sparks, speak, shake, glow }: Tools): Act {
  // A sculptor of its own, so as not to wait behind the figures.
  const shop = workshop();
  const time = { value: 0 },
    level = { value: 1 };
  const stone = new T.MeshStandardMaterial({
    color: 0x6e675e,
    roughness: 0.92,
    metalness: 0.02,
  });
  stone.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.uniforms.level = level;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 own;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nown=position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float time,level;varying vec3 own;${noise}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 q=own*46.;float rough=fbm(q*1.3),fine=fbm(q*6.);float split=crack(q*.75+rough*.9);
 float line=smoothstep(.06,.0,split);float moss=smoothstep(.55,.75,fbm(q*.55+7.));
 diffuseColor.rgb*=.5+.7*rough+.35*fine;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.13,.05),moss*.65);
 diffuseColor.rgb*=1.-.75*smoothstep(.13,.02,split);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
 {vec3 g=q*2.;float h0=fbm(g)+.4*fine;normal=normalize(normal+1.1*vec3(fbm(g+vec3(.3,0,0))+.4*fbm(q*6.+vec3(.4,0,0))-h0,fbm(g+vec3(0,.3,0))+.4*fbm(q*6.+vec3(0,.4,0))-h0,0.));}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=vec3(1.,.56,.13)*line*level*(1.1+.9*sin(time*4.+rough*14.));`,
      );
  };
  stone.customProgramCacheKey = () => "titan";
  // Z up and in sizes of a hand, as the figures are.
  const body = new T.Group();
  body.rotation.x = -Math.PI / 2;
  body.scale.setScalar(scale);
  root.add(body);
  const tall = 0.2,
    limb = new T.CylinderGeometry(0.0285, 0.052, tall, 26, 14, true);
  {
    const p = limb.getAttribute("position"),
      v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = Math.atan2(v.z, v.x),
        k =
          1 +
          0.09 * Math.sin(a * 3 + (v.y / tall) * 9) +
          0.05 * Math.sin(a * 7);
      // The muscle of the forearm.
      const wide = k * (1 + 0.16 * Math.sin(Math.PI * (0.5 - v.y / tall)));
      p.setXYZ(i, v.x * wide, v.y, v.z * wide);
    }
    limb.computeVertexNormals();
  }
  const pair = [1, -1].map((sign) => {
    const arm = new T.Mesh(limb, stone);
    arm.castShadow = true;
    arm.frustumCulled = false;
    const crackle = new T.Mesh(
      new T.PlaneGeometry(1.1, 1.1),
      film(
        { time, level },
        `varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        `uniform float time,level;varying vec2 p;void main(){float r=length(p);if(r>1.)discard;float n=fbm(vec3(p*3.,2.));
 float c=smoothstep(.07,.0,crack(vec3(p*2.3+n*.5,5.)))*smoothstep(1.,.25,r+n*.3);float pit=smoothstep(.36,.24,r+(n-.5)*.18);
 gl_FragColor=vec4(vec3(1.,.5,.1)*c*level*(.8+.3*sin(time*6.)),clamp(pit+c*.7,0.,1.)*level);}`,
        { polygonOffset: true, polygonOffsetFactor: -3 },
      ),
    );
    crackle.rotation.x = -Math.PI / 2;
    root.add(crackle);
    body.add(arm);
    return { sign, arm, crackle, palm: undefined as Rig | undefined };
  });
  const arrows = decal(
    { time, level: { value: 0 } },
    `uniform float time,level;void main(){float x=p.x*2.2,y=abs(p.y)*2.2;float lane=fract((x-y*.55)*2.1-time*.42);
 float a=smoothstep(.5,.62,lane)*smoothstep(1.,.9,lane)*smoothstep(1.,.35,abs(p.y))*smoothstep(1.,.5,abs(p.x));
 float n=.55+.6*fbm(w*14.);gl_FragColor=vec4(vec3(1.,.72,.3)*a*level*.03*n,a*level*.04);}`,
    2.7,
  );
  root.add(arrows);
  body.visible = false;
  for (const h of pair) h.crackle.visible = false;
  // The hands arrive from the sculptor a while later.
  function dress() {
    let whole = true;
    for (const h of pair) {
      if (h.palm) continue;
      const data = shop.get(h.sign > 0 ? "left" : "right", 0);
      if (!data) {
        whole = false;
        continue;
      }
      h.palm = hand(data, h.sign < 0);
      (h.palm.mesh.material as T.Material).dispose();
      h.palm.mesh.material = stone;
      body.add(h.palm.mesh);
    }
    return whole;
  }
  const ready = (async () => {
    for (let i = 0; i < 400 && !dress() && !shop.failed; i++)
      await new Promise((go) => setTimeout(go, 25));
    if (pair.every((h) => h.palm)) shop.dispose();
  })();
  const moment = clock(),
    v = new T.Vector3(),
    o = new T.Vector3(),
    up = new T.Vector3(0, 0, 1),
    y = new T.Vector3(0, 1, 0);
  let yaw = 0,
    // How far out of the floor they are, how closed and how high the table.
    out = 0,
    close = 0,
    high = 0,
    leaving = true,
    asked = false;
  // Where each hand takes the table: by the end that rises.
  function spot(sign: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      { borderX, borderY } = bed,
      end = Math.abs(c) > 0.3;
    const into = end
      ? new T.Vector3(Math.sign(c), 0, 0)
      : new T.Vector3(0, Math.sign(s), 0);
    const along = up.clone().cross(into);
    const at = into
      .clone()
      .multiplyScalar(end ? -borderX : -borderY)
      .addScaledVector(along, -sign * (end ? 0.34 : 0.46));
    return { into, along, at };
  }
  function place() {
    const on = out > 0.003;
    body.visible = on;
    level.value = Math.min(1, out * 1.6);
    const { axis, angle, lift } = slant(yaw, high);
    for (const { sign, arm, palm, crackle } of pair) {
      crackle.visible = on;
      if (!on) continue;
      const { into, along, at } = spot(sign);
      crackle.position.set(
        at.x - 0.36 * into.x,
        bed.floor + 0.004,
        -(at.y - 0.36 * into.y),
      );
      const wrist = at.clone().addScaledVector(into, -0.17).setZ(-0.28);
      wrist.applyAxisAngle(axis, angle).addScaledVector(up, lift);
      // From under the floor, a little apart, and then against the wood.
      const back = 1 - close;
      wrist
        .addScaledVector(into, -0.16 * back)
        .addScaledVector(up, 0.1 * back * out - 1.35 * (1 - out));
      const elbow = wrist
        .clone()
        .addScaledVector(into, -0.2)
        .addScaledVector(up, -0.9);
      wrist.divideScalar(scale);
      elbow.divideScalar(scale);
      const span = v.subVectors(wrist, elbow),
        size = span.length();
      arm.position.copy(elbow).addScaledVector(span, 0.5);
      arm.quaternion.setFromUnitVectors(y, span.normalize());
      arm.scale.set(1, (size * 1.06) / tall, 1);
      if (!palm) continue;
      const nervous = 0.0012 * Math.sin(time.value * 37 + sign) * high;
      const g = blend(open, grip, close);
      pose(
        palm,
        {
          ...g,
          digits: g.digits.map(([a, b, c]) => [a, b, c + nervous]),
        },
        {
          origin: wrist,
          axes: new T.Matrix4().makeBasis(into, along, up),
          sign,
        },
        elbow,
      );
    }
  }
  function rubble(sign: number, many: number, strength: number) {
    const { into, at } = spot(sign);
    const x = at.x - 0.36 * into.x,
      z = -(at.y - 0.36 * into.y);
    for (let i = 0; i < many; i++) {
      const a = Math.random() * 6.283;
      smoke.add({
        at: v.set(
          x + 0.16 * Math.cos(a),
          bed.floor + 0.05,
          z + 0.16 * Math.sin(a),
        ),
        v: o.set(
          strength * Math.cos(a),
          strength * (0.6 + Math.random()),
          strength * Math.sin(a),
        ),
        size: 0.08,
        grow: 0.34,
        life: 1.5,
        fire: 0,
        color: 0xa79a86,
        drag: 2.4,
      });
      sparks.add(
        v,
        o.multiplyScalar(1.6).setY(1.6 + 1.7 * Math.random()),
        i % 3 ? 0xffa03c : 0x8d8373,
        0.004,
        1,
      );
    }
  }
  return {
    ready,
    begin() {
      moment.reset();
      leaving = false;
      dress();
    },
    update(power, age, _, seconds) {
      time.value = age;
      yaw = power.marks[0]?.yaw ?? yaw;
      const { grab, up: rise } = phases;
      if (moment.fresh) {
        speak("rumble", 0, 0, 0);
        speak("deep", 0.1, 0, 0);
      }
      out = smooth(age, 0.12, 0.62);
      close = smooth(age, 0.58, grab);
      high = leaning(age);
      place();
      if (moment.passed(age, 0.16))
        for (const { sign } of pair) rubble(sign, 26, 0.9);
      if (moment.passed(age, grab)) {
        const { at } = spot(1);
        speak("slam", 0, at.x, at.y);
        speak("creak", 0.05, at.x, at.y);
        shake(0.7);
      }
      if (moment.passed(age, grab + rise)) speak("creak", 0, 0, 0);
      if (moment.passed(age, landed)) {
        speak("heave", 0, 0, 0);
        shake(1);
        for (let i = 0; i < 46; i++) {
          const a = Math.random() * 6.283;
          smoke.add({
            at: v.set(1.25 * Math.cos(a), bed.floor + 0.04, 0.68 * Math.sin(a)),
            v: o.set(1.1 * Math.cos(a), 0.25, 1.1 * Math.sin(a)),
            size: 0.08,
            grow: 0.3,
            life: 1.2,
            fire: 0,
            color: 0xa79a86,
          });
        }
      }
      shake(0.16 * smooth(age, 0.1, 0.5) * (1 - smooth(age, 0.9, 1.6)), true);
      shake(0.12 * high, true);
      const { at } = spot(1);
      glow(v.set(at.x, 0, 0), 0xffa040, 1.6 * out, 0.35);
      if (Math.random() < seconds * 30 * high)
        sparks.add(
          v.set(at.x, 0.05, (Math.random() - 0.5) * 1.1),
          o.set(-0.2 * Math.sign(at.x), 0.3, 0),
          0xffb45a,
          0.002,
          0.8,
        );
      if (age > tiltEnd - 0.05) leaving = true;
      moment.keep(age);
    },
    // Nobody levels the table again.
    linger(t) {
      asked = true;
      arrows.rotation.z = t.yaw;
    },
    rest(seconds) {
      time.value += seconds;
      const { level: on } = arrows.material.uniforms;
      if (on) {
        const now = on.value as number;
        on.value = now + (Number(asked) - now) * (1 - Math.exp(-seconds * 2));
        arrows.visible = (on.value as number) > 0.02;
      }
      asked = false;
      if (leaving && out > 0) {
        high = 0;
        close = Math.max(0, close - seconds / 0.35);
        if (close < 0.4) out = Math.max(0, out - seconds / 0.6);
        place();
      }
      return out > 0 || arrows.visible;
    },
    stop() {
      // With very few frames it may come down between two of them.
      if (!moment.fresh && moment.passed(Infinity, landed))
        speak("heave", 0, 0, 0);
      leaving = true;
    },
    warm() {
      const before = out;
      out = 1;
      place();
      arrows.visible = true;
      return () => {
        out = before;
        arrows.visible = false;
        place();
      };
    },
    dispose() {
      shop.dispose();
      limb.dispose();
      stone.dispose();
      for (const { palm, crackle } of pair) {
        palm?.mesh.geometry.dispose();
        crackle.geometry.dispose();
        crackle.material.dispose();
      }
      arrows.geometry.dispose();
      arrows.material.dispose();
    },
  };
}
