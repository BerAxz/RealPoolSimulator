import { fans as phases, standard } from "@rps/physics";
import * as T from "three";
import { colorOf, worn } from "../balls.js";
import { bed, twin } from "../bed.js";
import { noise } from "./glsl.js";
import { type Act, clock, decal, film, smooth } from "./kit.js";
import type { Tools } from "./show.js";

const blades = 14,
  wide = 0.158;
// Every pocket opens into the intake of a jet engine. The engine of the game
// pulls and lifts the balls. Here there are only metal, wind and noise.
export function fans({ root, smoke, sparks, speak, shake, glow }: Tools): Act {
  const time = { value: 0 },
    spin = { value: 0 },
    level = { value: 0 };
  const { pockets } = bed.table;
  const lathe = (points: [number, number][]) =>
    new T.LatheGeometry(
      points.map(([r, z]) => new T.Vector2(r * wide, z * wide)),
      56,
    ).rotateX(Math.PI / 2);
  // The intake looks to +Z.
  const lip = lathe([
    [0.86, 0.02],
    [0.87, 0.16],
    [0.92, 0.25],
    [1, 0.27],
    [1.06, 0.2],
    [1.08, 0.06],
  ]);
  const shell = lathe([
    [1.08, 0.06],
    [1.11, -0.2],
    [1.08, -0.55],
    [0.94, -0.95],
    [0.62, -1.25],
  ]);
  const duct = lathe([
    [0.62, -0.72],
    [0.84, -0.5],
    [0.86, 0.02],
  ]);
  const cone = lathe([
    [0.001, 0.12],
    [0.07, 0.07],
    [0.16, -0.06],
    [0.24, -0.24],
  ]);
  // One blade, twisted from the root to the tip.
  const blade = new T.PlaneGeometry(0.3 * wide, 0.64 * wide, 3, 8);
  {
    const p = blade.getAttribute("position"),
      v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = v.y / (0.64 * wide) + 0.5,
        a = 0.55 + 0.75 * k,
        x = v.x * (0.65 + 0.6 * k);
      p.setXYZ(
        i,
        x * Math.cos(a) + 0.03 * wide * Math.sin(k * 3),
        v.y + 0.52 * wide,
        x * Math.sin(a) - 0.06 * wide * (1 - (2 * v.x) ** 2),
      );
    }
    blade.computeVertexNormals();
  }
  const chrome = new T.MeshStandardMaterial({
      color: 0xdfe6ea,
      metalness: 1,
      roughness: 0.16,
      side: T.DoubleSide,
    }),
    paint = new T.MeshPhysicalMaterial({
      color: 0xa81f12,
      metalness: 0.35,
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      side: T.DoubleSide,
    }),
    inner = new T.MeshStandardMaterial({
      color: 0x14181b,
      metalness: 0.7,
      roughness: 0.45,
      side: T.DoubleSide,
      emissive: 0xff7a1e,
      emissiveIntensity: 0.05,
    }),
    steel = new T.MeshStandardMaterial({
      color: 0x9aa6ad,
      metalness: 0.95,
      roughness: 0.27,
      side: T.DoubleSide,
    }),
    nose = new T.MeshStandardMaterial({
      color: 0x15181a,
      metalness: 0.4,
      roughness: 0.4,
    });
  // Bands and rivets on the shell, and the white spiral of every engine.
  const worked = (m: T.MeshStandardMaterial, key: string, colour: string) => {
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 own;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nown=position;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 own;${noise}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>\n float a=atan(own.y,own.x),z=own.z/${wide.toFixed(4)};${colour}`,
        );
    };
    m.customProgramCacheKey = () => `fans-${key}`;
  };
  worked(
    paint,
    "shell",
    `float band=smoothstep(.012,.0,abs(z+.12)-.05);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.86,.72),band);
 float seam=smoothstep(.012,.0,min(abs(z+.3),abs(z+.72)));vec2 c=vec2((fract(a*7.0)-.5)*.9,(z+.36)*7.);
 float rivet=smoothstep(.16,.08,length(c));diffuseColor.rgb*=1.-.6*seam;diffuseColor.rgb+=.25*rivet;
 diffuseColor.rgb*=.78+.4*fbm(own*70.);`,
  );
  worked(
    nose,
    "nose",
    `float r=length(own.xy)/${wide.toFixed(4)};float turn=fract(a/6.2832+r*4.2);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95),smoothstep(.16,.13,abs(turn-.5))*step(.02,r));`,
  );
  const lots = (g: T.BufferGeometry, m: T.Material, per = 1) => {
    const mesh = new T.InstancedMesh(g, m, pockets.length * per);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const fixed = [lots(lip, chrome), lots(shell, paint), lots(duct, inner)];
  for (const m of fixed) m.castShadow = true;
  const turning = lots(cone, nose),
    vanes = lots(blade, steel, blades);
  const instanced = `mat4 m=modelViewMatrix*instanceMatrix;`;
  // The blades melt into rings, with the glow of the furnace behind them.
  const blur = lots(
    new T.CircleGeometry(0.84 * wide, 48).translate(0, 0, -0.1 * wide),
    film(
      { time, spin, level },
      `varying vec2 p;void main(){p=position.xy/${(0.84 * wide).toFixed(4)};${instanced}gl_Position=projectionMatrix*m*vec4(position,1.);}`,
      `uniform float time,spin,level;varying vec2 p;void main(){float r=length(p),a=atan(p.y,p.x);
 float sweep=pow(abs(sin(a*3.5+time*31.+r*2.)),6.)*.5+fbm(vec3(r*22.,a*.7+time*9.,1.))*.5;
 float hot=smoothstep(.95,.2,r)*(.5+.5*fbm(vec3(p*3.,time*3.)));
 float k=spin*smoothstep(1.,.93,r)*smoothstep(.2,.3,r);
 gl_FragColor=vec4((vec3(.7,.78,.85)*sweep*.42+heat(hot*.75)*.55)*k*level,k*.42*level);}`,
    ),
  );
  blur.renderOrder = 4;
  // Air that goes in, wound round itself.
  const long = 0.4;
  const funnel = new T.CylinderGeometry(
    wide * 0.86,
    wide * 2.1,
    long,
    40,
    10,
    true,
  )
    .rotateX(-Math.PI / 2)
    .translate(0, 0, long / 2 + 0.2 * wide);
  const wind = lots(
    funnel,
    film(
      { time, spin, level },
      `varying vec2 q;void main(){q=uv;${instanced}gl_Position=projectionMatrix*m*vec4(position,1.);}`,
      `uniform float time,spin,level;varying vec2 q;void main(){float k=q.y;float a=q.x*6.2832+k*3.4-time*3.;
 float n=fbm(vec3(cos(a)*2.4,sin(a)*2.4,k*2.6-time*3.4));float thin=fbm(vec3(cos(a)*9.,sin(a)*9.,k*3.-time*5.));
 float s=smoothstep(.56,.78,n*.7+thin*.42)*smoothstep(0.,.35,k)*smoothstep(1.02,.8,k);
 float o=s*spin*level*.55;gl_FragColor=vec4(vec3(.78,.9,1.)*o,o*.35);}`,
      { side: T.DoubleSide },
    ),
  );
  wind.renderOrder = 6;
  // The nap of the cloth combed towards every mouth.
  const cloth = pockets.map((h) => {
    const mesh = decal(
      { time, spin, level },
      `uniform float time,spin,level;void main(){float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
 float w=a+log(r+.06)*1.7+time*2.2;float n=fbm(vec3(cos(w)*5.,sin(w)*5.,r*4.+time*3.));
 float line=smoothstep(.55,.72,n)*smoothstep(1.,.55,r);float shade=smoothstep(.62,.2,r)*.6;
 float k=spin*level;gl_FragColor=vec4(vec3(.8,.95,1.)*line*k*.3,(shade+line*.12)*k);}`,
      2 * phases.reach + 0.1,
    );
    const c = h.shelf + h.round;
    mesh.position.x = h.center[0] + c * h.out[0];
    mesh.position.z = -h.center[1] - c * h.out[1];
    root.add(mesh);
    return mesh;
  });
  const mouths = pockets.map((h) => {
    const c = h.shelf + h.round + 0.035,
      inward = new T.Vector3(-h.out[0], 0, h.out[1]);
    return {
      at: new T.Vector3(
        h.center[0] + c * h.out[0],
        0.125,
        -h.center[1] - c * h.out[1],
      ),
      inward,
      // It looks at the cloth from a little above.
      turn: new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().lookAt(
          inward.clone().multiplyScalar(1).setY(0.22),
          new T.Vector3(),
          new T.Vector3(0, 1, 0),
        ),
      ),
    };
  });
  const all = [...fixed, turning, vanes, blur, wind];
  const shown = (on: boolean) => {
    for (const m of all) m.visible = on;
  };
  shown(false);
  const moment = clock(),
    m4 = new T.Matrix4(),
    local = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    o = new T.Vector3(),
    size = new T.Vector3(),
    ahead = new T.Vector3(0, 0, 1);
  const end = phases.open + phases.last;
  let out = 0,
    pace = 0,
    angle = 0,
    leaving = true;
  function place() {
    const on = out > 0.004;
    shown(on);
    for (const c of cloth) c.visible = on && spin.value > 0.02;
    if (!on) return;
    for (const [n, { at, turn }] of mouths.entries()) {
      // Each one with its own instant, and a push too many before it settles.
      const k = Math.max(0, Math.min(1, out * 1.35 - 0.07 * n)),
        full = k >= 1 ? 1 : 1 - Math.exp(-k * 6) * Math.cos(k * 9.4);
      const nerve = 0.0016 * spin.value;
      m4.compose(
        v
          .copy(at)
          .setY(at.y - 0.3 * (1 - Math.min(1, full)))
          .add(o.randomDirection().multiplyScalar(nerve)),
        turn,
        size.setScalar(Math.max(1e-4, full)),
      );
      for (const m of [...fixed, blur, wind]) m.setMatrixAt(n, m4);
      local.makeRotationZ(-angle);
      turning.setMatrixAt(n, local.premultiply(m4));
      for (let i = 0; i < blades; i++) {
        q.setFromAxisAngle(ahead, (i / blades) * 2 * Math.PI - angle);
        local.makeRotationFromQuaternion(q).premultiply(m4);
        vanes.setMatrixAt(n * blades + i, local);
      }
    }
    for (const m of all) m.instanceMatrix.needsUpdate = true;
  }
  const flying = new Map<number, number>();
  return {
    begin() {
      moment.reset();
      flying.clear();
      leaving = false;
    },
    update(power, age, _, seconds, meshOf) {
      time.value = age;
      if (moment.fresh) {
        speak("fans", 0.1, 0, 0);
        speak("creak", 0, 0, 0);
      }
      out = smooth(age, 0.05, phases.open);
      pace =
        smooth(age, 0.45, phases.leave + 0.2) * (1 - smooth(age, end, end + 1));
      spin.value = pace;
      level.value = 1;
      angle += pace * seconds * 34;
      inner.emissiveIntensity = 0.05 + 1.1 * pace;
      if (moment.passed(age, phases.open * 0.75)) shake(0.6);
      shake(0.26 * pace, true);
      glow(v.set(0, 0, 0), 0xffa262, 1.5 * pace, 0.55);
      place();
      // Dust and loose nap from the whole table, straight to the mouths.
      for (const { at, inward } of mouths) {
        if (Math.random() < seconds * 26 * pace) {
          const a = (Math.random() - 0.5) * 2.2,
            r = 0.25 + 0.3 * Math.random();
          v.copy(inward)
            .applyAxisAngle(o.set(0, 1, 0), a)
            .multiplyScalar(r)
            .add(at)
            .setY(0.01 + 0.16 * Math.random());
          const go = new T.Vector3().subVectors(at, v).setLength(1.5);
          sparks.add(v, go, 0xd8ecff, 0.0014, 0.3, 0);
        }
        if (Math.random() < seconds * 5 * pace) {
          v.copy(at).addScaledVector(inward, 0.34).setY(0.04);
          smoke.add({
            at: v,
            v: o.copy(inward).multiplyScalar(-1.5).setY(0.25),
            size: 0.09,
            grow: 0.03,
            life: 0.45,
            fire: 0,
            color: 0xcfdbe2,
            drag: 0.4,
          });
        }
      }
      for (const mark of power.marks) {
        const { at, inward } = mouths[mark.hole] ?? {};
        if (!at || !inward) continue;
        const from = mark.age / standard.hz,
          mesh = meshOf(mark.id);
        if (moment.passed(age, from)) speak("gust", 0, mark.x, mark.y);
        // It turns faster and faster as it is taken.
        if (mesh?.visible && age >= from) {
          mesh.rotateOnWorldAxis(o.copy(inward), seconds * 30 * (age - from));
          flying.set(mark.id, 1);
        }
        const gone = from + phases.lift + phases.carry;
        if (!moment.passed(age, gone)) continue;
        // Between the blades.
        speak("shatter", 0, at.x, -at.z);
        speak("gust", 0.05, at.x, -at.z);
        shake(0.7);
        const tint = new T.Color(colorOf(worn.set, twin(mark.id))).getHex();
        for (let i = 0; i < 34; i++)
          sparks.add(
            v.copy(at).addScaledVector(inward, 0.03),
            o
              .randomDirection()
              .multiplyScalar(0.9)
              .addScaledVector(inward, 0.5)
              .setY(0.5 + 1.8 * Math.random()),
            i % 3 ? 0xffb45a : tint,
            0.003,
            0.8,
          );
        for (let i = 0; i < 7; i++)
          smoke.add({
            at: v.copy(at).addScaledVector(inward, -0.12),
            v: o
              .copy(inward)
              .multiplyScalar(-0.5 - Math.random())
              .setY(0.5 + 0.7 * Math.random()),
            size: 0.04,
            grow: 0.17,
            life: 1.1,
            fire: i < 2 ? 1 : 0,
            color: tint,
          });
      }
      if (age > end + 0.7) leaving = true;
      moment.keep(age);
    },
    // They stop little by little and the pockets close over them.
    rest(seconds) {
      if (!leaving || out <= 0) return out > 0;
      time.value += seconds;
      pace *= Math.exp(-seconds * 3);
      spin.value = pace;
      angle += pace * seconds * 34;
      inner.emissiveIntensity = 0.05 + 1.1 * pace;
      out = Math.max(0, out - seconds / 0.9);
      place();
      return out > 0;
    },
    stop() {
      leaving = true;
    },
    warm() {
      const before = out;
      out = 1;
      spin.value = level.value = 1;
      place();
      return () => {
        out = before;
        spin.value = 0;
        place();
      };
    },
    dispose() {
      for (const m of [...all, ...cloth]) {
        m.geometry.dispose();
        (m.material as T.Material).dispose();
      }
    },
  };
}
