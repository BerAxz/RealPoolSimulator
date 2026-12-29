import {
  heading,
  type Leg,
  type Power,
  tiger as phases,
  trail,
} from "@rps/physics";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";
import type { Tools } from "./show.js";

const size = 0.4;
// Something between two edges, once.
const span = T.MathUtils.smoothstep;

// It climbs out of the white in flames, roars and runs along the line of the
// cue. The engine already knows which balls it meets and when.
export function tiger({ root, smoke, speak, shake, glow }: Tools) {
  const uniforms = {
    time: { value: 0 },
    shown: { value: 0 },
    fire: { value: 1 },
    floor: { value: 0 },
  };
  const body = new T.Group();
  body.visible = false;
  root.add(body);
  let mixer: T.AnimationMixer | undefined,
    roar: T.AnimationAction | undefined,
    run: T.AnimationAction | undefined;
  const made: { dispose: () => void }[] = [];
  const loader = new GLTFLoader();
  // Pictures through an element: the policy of the page allows no other way
  // to read what comes inside a file.
  loader.register((parser) => {
    (parser as unknown as { textureLoader: T.TextureLoader }).textureLoader =
      new T.TextureLoader();
    return { name: "pictures" };
  });
  const ready = loader
    .loadAsync("/models/tiger.glb")
    .then(({ scene, animations }) => {
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.frustumCulled = false;
        o.castShadow = true;
        const mat = o.material as T.MeshStandardMaterial;
        const eye = /eye/i.test(mat.name);
        if (eye) {
          mat.emissive.set(0xffa21a);
          mat.emissiveMap = mat.map;
          mat.emissiveIntensity = 4;
        }
        mat.envMapIntensity = 0.8;
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, uniforms);
          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              "#include <common>\nvarying vec3 rest;varying vec3 world;",
            )
            .replace(
              "#include <project_vertex>",
              "#include <project_vertex>\nrest=position;world=(modelMatrix*vec4(transformed,1.)).xyz;",
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              "#include <common>",
              `#include <common>
uniform float time,shown,fire;varying vec3 rest;varying vec3 world;
${noise.replace("vec3 heat(float t)", "vec3 heatOf(float t)")}`,
            )
            .replace(
              "#include <clipping_planes_fragment>",
              `#include <clipping_planes_fragment>
 float burn=fbm(rest*7.)*.75+fbm(rest*23.)*.25;
 // It appears from the head to the tail.
 float edge=shown*1.75-.2-(1.2-rest.z)*.32-burn;
 if(edge<0.)discard;`,
            )
            .replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
 float rimmed=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.6);
 float lick=fbm(vec3(rest.x*9.,rest.y*7.-time*3.4,rest.z*9.+time*1.6));
 float dark=1.-smoothstep(.02,.2,dot(diffuseColor.rgb,vec3(.33)));
 totalEmissiveRadiance+=heatOf(smoothstep(.16,0.,edge))*1.5*step(.001,1.-shown);
 totalEmissiveRadiance+=fire*(heatOf(rimmed*(.35+lick))*1.5+heatOf(lick*.95)*dark*smoothstep(.42,.75,lick)*1.1);`,
            );
        };
        mat.customProgramCacheKey = () => "tiger";
        made.push(mat, o.geometry);
        for (const map of [mat.map, mat.normalMap]) if (map) made.push(map);
      });
      scene.scale.setScalar(size);
      body.add(scene);
      mixer = new T.AnimationMixer(scene);
      const clip = (name: string) => {
        const found = animations.find((a) => a.name === name);
        if (!found || !mixer) throw Error(name);
        return mixer.clipAction(found);
      };
      roar = clip("Roar");
      roar.setLoop(T.LoopOnce, 1);
      roar.clampWhenFinished = true;
      run = clip("Run");
    });
  // The circle from which it comes out, with stripes that burn into the cloth.
  const circle = { time: { value: 0 }, power: { value: 0 } };
  const gate = new T.Mesh(
    new T.PlaneGeometry(0.95, 0.95),
    new T.ShaderMaterial({
      uniforms: circle,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -10,
      vertexShader: `varying vec2 p;varying vec3 w;void main(){p=uv*2.-1.;vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
      fragmentShader: /* glsl */ `
uniform float time,power;varying vec2 p;varying vec3 w;
${noise}
void main(){
 if(abs(w.x)>${bed.table.halfLength.toFixed(3)}||abs(w.z)>${bed.table.halfWidth.toFixed(3)})discard;
 float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
 float swirl=a*3.+log(r+.08)*5.-time*2.4;
 float n=fbm(vec3(cos(a)*2.2,sin(a)*2.2,r*3.-time*.8));
 float stripe=smoothstep(.12,.62,sin(swirl+n*5.)-.2);
 float body=smoothstep(1.,.55,r+n*.35-.1)*power;
 float hot=stripe*body*(.55+.6*n)*smoothstep(1.,.2,r);
 float edge=exp(-pow((r-.72+n*.16)*13.,2.))*power;
 vec3 c=heat(hot*.8)*.95+heat(edge*.68)*.9;
 gl_FragColor=vec4(c,clamp(body*.82,0.,.85));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    }),
  );
  gate.rotation.x = -Math.PI / 2;
  gate.visible = false;
  gate.renderOrder = 1;
  root.add(gate);

  // Marks of its claws: gouges in the cloth that glow and cool, and the slash
  // in the air when it takes a ball.
  const slash = (air: boolean) =>
    new T.ShaderMaterial({
      uniforms: { age: { value: 0 }, seed: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      polygonOffset: !air,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -12,
      vertexShader: air
        ? `varying vec2 p;void main(){p=uv;vec3 v=position;v.z+=.05*sin(uv.x*3.1416);gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`
        : `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: /* glsl */ `
uniform float age,seed;varying vec2 p;
${noise}
void main(){
 float n=fbm(vec3(p*vec2(7.,3.),seed));
 float y=p.y*4.+(n-.5)*.22+.28*sin(p.x*3.1416);float id=floor(y);
 float x=p.x+.06*sin(id*4.);float body=sin(3.1416*clamp(x,0.,1.));
 float d=abs(fract(y)-.5)/max(.02,.34*body*(.75+.5*n));
 if(id<0.||id>3.||d>1.)discard;
 float inside=1.-d;
 ${
   air
     ? `float head=smoothstep(age*5.,age*5.-.35,x)*smoothstep(age*3.4-1.05,age*3.4-.45,x);
 float t=inside*head;vec3 c=heat(t*.8)*.8*head;gl_FragColor=vec4(c,t*.75);`
     : `float fade=1.-smoothstep(.72,1.,age);float cool=exp(-age*7.);
 vec3 c=heat(inside*cool*1.1)*1.7*cool;gl_FragColor=vec4(c*fade,smoothstep(0.,.35,inside)*.72*fade);`
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    });
  const mark = new T.PlaneGeometry(0.2, 0.1),
    arc = new T.PlaneGeometry(0.34, 0.2, 14, 1);
  made.push(mark, arc);
  const scars: {
    mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
    age: number;
    life: number;
  }[] = [];
  function scar(air: boolean, x: number, y: number, z: number, yaw: number) {
    const mesh = new T.Mesh(air ? arc : mark, slash(air));
    mesh.position.set(x, y, z);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = yaw;
    mesh.rotation.x = air ? -0.55 : -Math.PI / 2;
    if (air) mesh.rotation.z = Math.random() < 0.5 ? 0.6 : 2.5;
    mesh.renderOrder = air ? 9 : 1;
    const { seed } = mesh.material.uniforms;
    if (seed) seed.value = Math.random() * 50;
    root.add(mesh);
    scars.push({ mesh, age: 0, life: air ? 0.42 : 4.5 });
  }
  let last = -1,
    stride = 0,
    side = 1,
    turned = 0;
  const v = new T.Vector3();
  function flame(x: number, y: number, z: number, big: number, out = 0.25) {
    smoke.add({
      at: v.set(x, y, z),
      v: new T.Vector3(
        (Math.random() - 0.5) * out,
        0.15 + 0.4 * Math.random(),
        (Math.random() - 0.5) * out,
      ),
      size: big,
      grow: big * 0.55,
      life: 0.35 + 0.35 * Math.random(),
      fire: 1,
      drag: 2,
      rise: 1.4,
    });
  }
  return {
    ready,
    // Everything it may draw, to be prepared before it is needed.
    warm: () => {
      body.visible = gate.visible = true;
      scar(true, 0, 0, 0, 0);
      scar(false, 0, 0, 0, 0);
      return () => {
        body.visible = gate.visible = false;
        for (const s of scars) s.age = s.life;
      };
    },
    begin() {
      last = -1;
      stride = 0;
      mixer?.stopAllAction();
    },
    update(power: Power, age: number, white: T.Object3D, seconds: number) {
      const passed = (t: number) => last < t && age >= t;
      const yaw = heading(power),
        [x, y] = power.at;
      const legs = trail(power.at, yaw, bed.table),
        long = legs.reduce((n, l) => n + l.long, 0);
      const going = age - phases.roar,
        front = Math.max(0, going) * phases.speed;
      uniforms.time.value = circle.time.value = age;
      if (last < 0) {
        speak("ignite", 0, x, y);
        speak("charge", 0, x, y);
        gate.position.set(x, 0.0007, -y);
        turned = yaw;
      }
      gate.visible = age < phases.roar + 0.9;
      circle.power.value =
        span(age, 0, 0.45) * (1 - span(age, phases.roar, phases.roar + 0.9));
      if (age < phases.roar) {
        glow(white.position, 0xff7a1e, 2.6 * span(age, 0, 0.5), 0.22);
        if (Math.random() < seconds * 55) {
          const a = Math.random() * 6.283,
            r = 0.1 + 0.26 * Math.random();
          flame(
            x + Math.cos(a) * r,
            0.01,
            -y + Math.sin(a) * r,
            0.05 + 0.05 * Math.random(),
          );
        }
      }
      // The clip opens the jaw about a third of a second after it begins.
      if (passed(0.42)) roar?.reset().setEffectiveWeight(1).play();
      if (passed(0.62)) speak("roar", 0, x, y);
      if (age > 0.7 && age < 1.75)
        shake(0.34 * Math.sin(((age - 0.7) / 1.05) * Math.PI), true);
      if (passed(phases.roar - 0.12)) {
        run?.reset().setEffectiveWeight(1).play();
        if (run && roar) roar.crossFadeTo(run, 0.16, false);
      }
      const gone = front - long;
      uniforms.shown.value =
        gone > 0
          ? 1 - span(gone, 0.05, phases.leave * phases.speed)
          : span(age, 0.12, 0.85);
      uniforms.fire.value =
        age < phases.roar ? 1 - 0.45 * span(age, 0.7, 1.3) : 1;
      body.visible = !!mixer && age > 0.12 && uniforms.shown.value > 0.01;
      // Its paws are ahead of its middle.
      const lead = 0.34;
      const leg = legs.findLast((l) => front >= l.from) ?? (legs[0] as Leg);
      const into = front - leg.from,
        ahead = Math.min(into, leg.long);
      const spot = (d: number) =>
        [leg.x + Math.cos(leg.yaw) * d, leg.y + Math.sin(leg.yaw) * d] as const;
      if (going <= 0) {
        // Up from below the cloth, in front of whoever plays.
        const rise = span(age, 0.12, 0.7);
        body.position.set(x, -0.3 * (1 - rise), -y);
        body.scale.setScalar(0.6 + 0.4 * rise);
      } else {
        const final = gone > 0;
        const [px, py] = final
          ? spot(leg.long + gone - lead)
          : spot(ahead - lead * Math.min(1, into / lead));
        // Over the cushion it jumps.
        const up = final
          ? 0.32 * Math.sin(Math.min(1, gone / 1.5) * Math.PI * 0.62)
          : 0;
        body.position.set(px, up, -py);
        body.scale.setScalar(1);
        const turn = Math.atan2(
          Math.sin(leg.yaw - turned),
          Math.cos(leg.yaw - turned),
        );
        turned += turn * (1 - Math.exp(-seconds * 17));
        glow(v.set(px, 0.32, -py), 0xff7a1e, 3 * uniforms.shown.value, 0.3);
        for (let i = 0; i < 2; i++)
          if (Math.random() < seconds * 60)
            flame(
              px - Math.cos(turned) * 0.3 * Math.random(),
              0.1 + 0.3 * Math.random() + up,
              -py + Math.sin(turned) * 0.3 * Math.random(),
              0.06 + 0.06 * Math.random(),
            );
        if (!final) {
          stride += seconds * phases.speed;
          if (stride > 0.24) {
            stride = 0;
            side = -side;
            const [sx, sy] = spot(ahead);
            scar(
              false,
              sx - Math.sin(leg.yaw) * 0.05 * side,
              0.0008,
              -(sy + Math.cos(leg.yaw) * 0.05 * side),
              leg.yaw,
            );
            shake(0.22);
            for (let i = 0; i < 3; i++)
              smoke.add({
                at: v.set(sx, 0.02, -sy),
                v: new T.Vector3(
                  -Math.cos(leg.yaw) * 0.6 + Math.random() - 0.5,
                  0.35,
                  Math.sin(leg.yaw) * 0.6 + Math.random() - 0.5,
                ),
                size: 0.03,
                grow: 0.12,
                life: 0.8,
                fire: 0,
                color: 0xb8ab93,
              });
          }
        }
      }
      body.rotation.y = turned + Math.PI / 2;
      mixer?.update(seconds);
      // The drawn time may step back a little between two deliveries.
      last = Math.max(last, age);
    },
    took(_: number, at: T.Vector3) {
      speak("swipe", 0, at.x, -at.z);
      scar(true, at.x, 0.08, at.z, turned + (Math.random() - 0.5));
      return false;
    },
    rest(seconds: number) {
      for (let i = scars.length - 1; i >= 0; i--) {
        const s = scars[i];
        if (!s) continue;
        s.age += seconds;
        const { age } = s.mesh.material.uniforms;
        if (age) age.value = s.age / s.life;
        if (s.age < s.life) continue;
        root.remove(s.mesh);
        s.mesh.material.dispose();
        scars.splice(i, 1);
      }
      return scars.length > 0;
    },
    stop() {
      body.visible = gate.visible = false;
    },
    dispose() {
      for (const item of made) item.dispose();
    },
  };
}
