import { kraken as phases, standard } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";
import { type Act, clock, decal, smooth, tube } from "./kit.js";
import type { Tools } from "./show.js";

const rings = 72,
  sides = 16,
  cups = 24;
// An arm out of every pocket. Each one closes round its ball, lifts it over the
// others and takes it down. The engine carries the ball; the arm goes with it.
export function kraken({
  root,
  smoke,
  sparks,
  speak,
  shake,
  glow,
}: Tools): Act {
  const time = { value: 0 };
  const flesh = new T.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
  });
  flesh.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 skin;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nskin=uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float time;varying vec2 skin;${noise}
vec3 round3(vec2 s){return vec3(s.x*16.,cos(s.y*6.2832)*1.3,sin(s.y*6.2832)*1.3);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 q=round3(skin);float under=smoothstep(.35,.95,cos(skin.y*6.2832));
 float spots=smoothstep(.5,.62,fbm(q*1.5));float fine=fbm(q*5.);
 vec3 back=mix(vec3(.16,.018,.05),vec3(.42,.055,.07),fine);back=mix(back,vec3(.03,.05,.09),spots*.8);
 diffuseColor.rgb=mix(back,vec3(.78,.42,.36)*(.75+.4*fine),under);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
 vec3 gq=round3(skin)*4.;float h0=fbm(gq);normal=normalize(normal+.42*vec3(fbm(gq+vec3(.35,0,0))-h0,fbm(gq+vec3(0,.35,0))-h0,0.)*2.);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 vec2 g=vec2(skin.x*30.,0.);float lane=smoothstep(.07,.0,abs(abs(skin.y-.5)-.17));
 float dotted=smoothstep(.34,.08,abs(fract(g.x)-.5))*lane;
 totalEmissiveRadiance+=vec3(.05,.95,.8)*dotted*(.55+.45*sin(skin.x*22.-time*7.))*1.2;`,
      );
  };
  flesh.customProgramCacheKey = () => "kraken";
  const cupShape = new T.LatheGeometry(
    [
      [0.1, 0.05],
      [0.45, 0.12],
      [0.72, 0.42],
      [0.92, 0.5],
      [1, 0.3],
      [0.8, 0],
    ].map(([a = 0, b = 0]) => new T.Vector2(a, b)),
    14,
  );
  const cupSkin = new T.MeshPhysicalMaterial({
    color: 0xf0a08c,
    roughness: 0.3,
    clearcoat: 1,
    side: T.DoubleSide,
  });
  const pond = (seed: number, wide: number) =>
    decal(
      { time, power: { value: 0 }, seed: { value: seed } },
      `uniform float time,power,seed;void main(){float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
 float n=fbm(vec3(cos(a)*2.+seed,sin(a)*2.,r*5.-time*.7));float edge=power*.95-r-(n-.5)*.4;if(edge<0.)discard;
 float curl=fbm(vec3(p*6.+vec2(cos(r*9.-time*2.),sin(r*9.-time*2.))*.6,seed+time*.25));
 float foam=smoothstep(.1,.0,abs(edge-.03))*.8+smoothstep(.62,.75,curl)*.5;
 float glint=pow(smoothstep(.45,.75,fbm(vec3(p*15.,time*.9+seed))),2.);
 vec3 c=vec3(.004,.03,.045)+vec3(.0,.22,.24)*curl*curl+vec3(.5,.8,.78)*foam*.5+vec3(.6,1.,.95)*glint*.35;
 float k=smoothstep(0.,.1,edge)*.9;gl_FragColor=vec4(c*k,k);}`,
      wide,
    );
  const { pockets } = bed.table;
  const arms = pockets.map((h, n) => {
    const t = tube(rings, sides),
      mesh = new T.Mesh(t.geometry, flesh),
      cup = new T.InstancedMesh(cupShape, cupSkin, cups * 2);
    mesh.frustumCulled = cup.frustumCulled = false;
    mesh.castShadow = true;
    const water = pond(n * 7, 0.62);
    const deep = h.shelf + 0.045;
    const mouth = new T.Vector3(
      h.center[0] + deep * h.out[0],
      0,
      -(h.center[1] + deep * h.out[1]),
    );
    water.position.x = h.center[0];
    water.position.z = -h.center[1];
    root.add(mesh, cup, water);
    mesh.visible = cup.visible = false;
    return {
      t,
      mesh,
      cup,
      water,
      mouth,
      inward: new T.Vector3(-h.out[0], 0, h.out[1]),
      points: Array.from({ length: rings + 1 }, () => new T.Vector3()),
      hold: new T.Vector3(),
      wet: 0,
      seed: n * 1.7,
    };
  });
  // What it leaves: one arm on guard and the water in front of it.
  const puddle = pond(31, 0.6);
  root.add(puddle);
  const guard = { hole: -1, asked: false, out: 0, lash: 0 },
    prey = new T.Vector3();
  let playing = false,
    beat = 0;
  const moment = clock(),
    m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3(),
    inside = new T.Vector3(),
    o = new T.Vector3(),
    size = new T.Vector3(),
    side = new T.Vector3();
  function splash(at: T.Vector3, many: number, high: number) {
    for (let i = 0; i < many; i++) {
      const a = Math.random() * 6.283,
        r = 0.3 + 0.7 * Math.random();
      sparks.add(
        v.set(at.x, 0.01, at.z),
        o.set(
          Math.cos(a) * r,
          high * (0.6 + 0.8 * Math.random()),
          Math.sin(a) * r,
        ),
        0x8fe8e0,
        0.0035,
        0.9,
      );
    }
    for (let i = 0; i < many / 4; i++)
      smoke.add({
        at: v.set(at.x, 0.03, at.z),
        v: o.randomDirection().multiplyScalar(0.5).setY(0.5),
        size: 0.04,
        grow: 0.14,
        life: 0.8,
        fire: 0,
        color: 0x9fd0cc,
        rise: -0.5,
      });
  }
  // Bézier from the pocket to the ball, and the last part wound round it.
  const wound = 0.7,
    ends = [0, 1, 2, 3].map(() => new T.Vector3());
  function lay(
    a: (typeof arms)[number],
    age: number,
    out: number,
    close: number,
    target: T.Vector3 | undefined,
  ) {
    const R = bed.table.radius;
    const [p0, p1, p2, p3] = ends as [
      T.Vector3,
      T.Vector3,
      T.Vector3,
      T.Vector3,
    ];
    const sway = (k: number, w: number) =>
      Math.sin(age * w + a.seed * 3 + k * 4) * (1 - 0.75 * close);
    p0.copy(a.mouth).setY(-0.16);
    p1.copy(a.mouth).setY(0.2 + 0.1 * out);
    const rest = v.copy(a.mouth).addScaledVector(a.inward, 0.24).setY(0.36);
    if (target) a.hold.copy(target);
    const goal = target ? rest.lerp(a.hold, smooth(close, 0, 0.85)) : rest;
    inside.copy(goal);
    const start = Math.atan2(a.mouth.z - goal.z, a.mouth.x - goal.x),
      loose = R * (1.32 + 1.6 * (1 - close));
    p3.set(
      goal.x + Math.cos(start) * loose,
      goal.y + 0.022,
      goal.z + Math.sin(start) * loose,
    );
    p2.copy(p3).lerp(a.mouth, 0.25);
    p2.y = Math.max(p3.y, 0.05) + 0.24;
    p1.x += 0.05 * sway(0, 2.1);
    p2.x += 0.07 * sway(1, 2.6);
    p2.z += 0.07 * sway(2, 2.3);
    for (const [i, at] of a.points.entries()) {
      const k = (i / rings) * out;
      if (k <= wound) {
        const t = k / wound,
          s = 1 - t;
        at.set(0, 0, 0)
          .addScaledVector(p0, s * s * s)
          .addScaledVector(p1, 3 * s * s * t)
          .addScaledVector(p2, 3 * s * t * t)
          .addScaledVector(p3, t * t * t);
        continue;
      }
      const t = (k - wound) / (1 - wound),
        angle = start + t * Math.PI * (1.1 + 1.7 * close);
      const wide = loose * (1 - 0.14 * t);
      at.set(
        goal.x + Math.cos(angle) * wide,
        goal.y +
          0.022 -
          0.04 * t +
          0.03 * (1 - close) * Math.sin(age * 5 + t * 4),
        goal.z + Math.sin(angle) * wide,
      );
    }
    const thick = (k: number) => 0.0265 * (1 - k) ** 0.85 + 0.0042;
    let next = 0;
    a.t.lay(
      a.points,
      (k) => thick(k) * (k > 0.985 ? 0.3 : 1),
      (_, at, n) => n.subVectors(inside, at),
      (i, at, n, t, r) => {
        const every = rings / cups;
        if (i < 6 || i / every < next || next >= cups) return;
        side.crossVectors(t, n);
        for (const s of [-1, 1]) {
          o.copy(n)
            .multiplyScalar(0.9)
            .addScaledVector(side, 0.42 * s)
            .normalize();
          q.setFromUnitVectors(up, o);
          m4.compose(
            v.copy(at).addScaledVector(o, r * 0.93),
            q,
            size.setScalar(r * 0.36),
          );
          a.cup.setMatrixAt(next * 2 + (s > 0 ? 1 : 0), m4);
        }
        next++;
      },
    );
    for (let i = next; i < cups; i++)
      for (const s of [0, 1])
        a.cup.setMatrixAt(2 * i + s, m4.makeScale(0, 0, 0));
    a.cup.instanceMatrix.needsUpdate = true;
  }
  return {
    begin() {
      moment.reset();
      playing = true;
      guard.out = 0;
    },
    update(power, age, white, _, meshOf) {
      time.value = age;
      const p = white.position;
      if (moment.fresh) {
        speak("deep", 0, 0, 0);
        speak("slosh", 0.15, 0, 0);
      }
      const { choose, grab, lift, carry, every } = phases;
      const ending = grab + lift + carry + 5 * every;
      shake(0.2 * smooth(age, 0, 0.6) * (1 - smooth(age, 1, 1.6)), true);
      glow(
        v.set(p.x * 0.4, 0, p.z * 0.4),
        0x25d8c4,
        2.6 * smooth(age, 0, 0.6) * (1 - smooth(age, ending, ending + 0.4)),
        0.5,
      );
      if (moment.passed(age, 0.35))
        for (const a of arms) splash(a.mouth, 18, 1.5);
      for (const [n, a] of arms.entries()) {
        const mark = power.marks.find((m) => m.hole === n);
        const from = mark ? mark.age / standard.hz : grab,
          drop = mark ? from + lift + carry : ending - 0.5;
        const out =
          smooth(age, 0.3 + 0.05 * n, choose + 0.55) *
          (1 - smooth(age, drop + 0.1, drop + 0.7));
        const ball = mark && meshOf(mark.id);
        // It takes the ball down and opens little by little.
        const held = !!ball && ball.visible && age < drop + 0.5;
        const close = mark
          ? smooth(age, choose + 0.1, from) *
            (1 - smooth(age, drop + 0.12, drop + 0.55))
          : 0;
        a.mesh.visible = a.cup.visible = out > 0.03;
        a.wet = smooth(age, 0.1, 0.8);
        if (a.mesh.visible)
          lay(a, age, out, close, held ? ball.position : mark && a.hold);
        if (!mark) continue;
        if (moment.passed(age, from)) {
          speak("grip", 0, mark.x, mark.y);
          shake(0.22);
        }
        if (moment.passed(age, drop)) {
          speak("slosh", 0.05, a.mouth.x, -a.mouth.z);
          splash(a.mouth, 26, 1.9);
        }
      }
      moment.keep(age);
    },
    linger(t) {
      // Another pocket: the old arm goes down before the new one comes.
      if (guard.hole !== t.hole && guard.out > 0.02) return;
      guard.hole = t.hole;
      guard.asked = true;
      puddle.position.x = t.x;
      puddle.position.z = -t.y;
    },
    struck(at) {
      prey.copy(at);
      guard.lash = 1;
      const a = arms[guard.hole];
      if (a) splash(a.mouth, 16, 1.4);
      speak("grip", 0, at.x, -at.z);
      shake(0.5);
    },
    rest(seconds) {
      let any = false;
      beat += seconds;
      const watch = guard.asked && !playing,
        own = arms[guard.hole];
      guard.asked = false;
      guard.out +=
        (Number(watch) - guard.out) *
        (1 - Math.exp(-seconds * (watch ? 2 : 4)));
      guard.lash = Math.max(0, guard.lash - seconds / 0.7);
      if (own && !playing) {
        const on = guard.out > 0.03;
        own.mesh.visible = own.cup.visible = on;
        if (on) {
          // It sways over its pocket and falls on whoever comes near.
          const k = Math.sin(Math.PI * Math.sqrt(guard.lash));
          lay(own, beat * 0.62, 0.86 * guard.out, k, k > 0 ? prey : undefined);
        }
        own.wet = watch ? 0.75 : 0;
        any = on;
      }
      const { power: depth } = puddle.material.uniforms;
      if (depth) {
        const now = depth.value as number;
        depth.value =
          now + (0.92 * Number(watch) - now) * (1 - Math.exp(-seconds * 2.4));
        puddle.visible = (depth.value as number) > 0.03;
        any ||= puddle.visible;
      }
      for (const a of arms) {
        const { power } = a.water.material.uniforms;
        if (!power) continue;
        // It dries once the arms have gone.
        const level = power.value as number;
        power.value = level + (a.wet - level) * (1 - Math.exp(-seconds * 3));
        a.water.visible = (power.value as number) > 0.03;
        any ||= a.water.visible;
      }
      time.value += seconds * 0.5;
      return any;
    },
    stop() {
      playing = false;
      for (const a of arms) {
        a.mesh.visible = a.cup.visible = false;
        a.wet = 0;
      }
    },
    warm() {
      puddle.visible = true;
      for (const a of arms)
        a.mesh.visible = a.cup.visible = a.water.visible = true;
      return () => {
        puddle.visible = false;
        for (const a of arms)
          a.mesh.visible = a.cup.visible = a.water.visible = false;
      };
    },
    dispose() {
      for (const a of arms) {
        a.t.geometry.dispose();
        a.water.geometry.dispose();
        a.water.material.dispose();
      }
      puddle.geometry.dispose();
      puddle.material.dispose();
      flesh.dispose();
      cupSkin.dispose();
      cupShape.dispose();
    },
  };
}
