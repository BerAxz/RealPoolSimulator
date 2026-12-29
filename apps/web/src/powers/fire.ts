import { fire as phases } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { type Act, clock, film, goers, smooth } from "./kit.js";
import type { Tools } from "./show.js";

// The white burns from inside, leaves like a comet and brands its way on the
// cloth. What it touches is consumed where it was.
const most = 700;
export function fire({ root, smoke, sparks, speak, shake, glow }: Tools): Act {
  const time = { value: 0 },
    level = { value: 0 },
    rush = { value: 0 };
  const core = new T.Mesh(
    new T.IcosahedronGeometry(1, 20),
    film(
      { time, level },
      `uniform float time,level;varying vec3 o,n,e;void main(){o=position;
 float lick=fbm(position*2.6+vec3(0,-time*2.4,0));vec4 v=modelViewMatrix*vec4(position*(1.02+.32*lick*level),1.);
 e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      `uniform float time,level;varying vec3 o,n,e;void main(){
 float f=fbm(o*3.1+vec3(0,-time*2.6,0)+fbm(o*5.)*1.2);float rim=1.-abs(dot(normalize(n),normalize(e)));
 float t=clamp(f*1.25+.12-rim*.35,0.,1.)*level;float a=level*smoothstep(1.02,.5,rim+(.5-f)*.7);
 gl_FragColor=vec4(heat(t)*1.25*a,a*.8);}`,
    ),
  );
  core.renderOrder = 5;
  // Three sleeves of flame, one inside the other, thinner and hotter inwards.
  const profile = Array.from({ length: 26 }, (_, i) => {
    const k = i / 25;
    return new T.Vector2(
      Math.sin(Math.min(1, k * 5) * 1.57) * (1 - k) ** 0.8,
      k,
    );
  });
  const sleeve = new T.LatheGeometry(profile, 30);
  sleeve.rotateZ(Math.PI / 2);
  const tail = new T.Group();
  const flames = [
    [1.55, 1, 0],
    [1.15, 0.72, 7],
    [0.7, 0.45, 13],
  ].map(([wide = 1, long = 1, seed = 0], i) => {
    const mesh = new T.Mesh(
      sleeve,
      film(
        { time, level: rush, seed: { value: seed }, hot: { value: i * 0.2 } },
        `uniform float time,seed;varying vec3 o,n,e;varying float k;void main(){o=position;k=-position.x;
 vec3 p=position;float w=fbm(vec3(p.x*3.+time*7.,p.yz*1.4+seed));p.yz*=.75+.65*w*(.4+k);p.y+=k*k*.55+(w-.5)*k*.7;
 vec4 v=modelViewMatrix*vec4(p,1.);e=-v.xyz;n=normalMatrix*vec3(0.,normal.yz);gl_Position=projectionMatrix*v;}`,
        `uniform float time,level,seed,hot;varying vec3 o,n,e;varying float k;void main(){
 float f=fbm(vec3(o.x*4.5+time*9.,o.yz*2.6+seed)+fbm(vec3(o.x*9.+time*12.,o.yz*5.))*.9);
 float face=abs(dot(normalize(n),normalize(e)));
 float body=smoothstep(k*1.05,k*1.05+.42,f*1.25+.12)*smoothstep(0.,.65,face)*level;
 float t=clamp(f*.9+hot-k*.75,0.,1.);gl_FragColor=vec4(heat(t)*body*.95,body*.32*(1.-t));}`,
        { side: T.DoubleSide },
      ),
    );
    mesh.scale.set(long, wide, wide);
    mesh.renderOrder = 6;
    tail.add(mesh);
    return mesh;
  });
  // The brand: a strip that grows with the way of the ball.
  const strip = new T.BufferGeometry(),
    place = new T.BufferAttribute(new Float32Array(most * 6), 3),
    data = new T.BufferAttribute(new Float32Array(most * 6), 3);
  const index: number[] = [];
  for (let i = 0; i < most - 1; i++) {
    const a = 2 * i;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  strip.setIndex(index);
  strip.setAttribute("position", place);
  strip.setAttribute("data", data);
  const now = { value: 0 };
  const brand = new T.Mesh(
    strip,
    film(
      { now },
      `attribute vec3 data;varying vec3 d;varying vec3 w;void main(){d=data;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float now;varying vec3 d;varying vec3 w;void main(){
 if(abs(w.x)>${bed.table.halfLength.toFixed(4)}||abs(w.z)>${bed.table.halfWidth.toFixed(4)})discard;
 float age=now-d.y;float n=fbm(vec3(w.xz*46.,1.));float side=abs(d.x)+(n-.5)*.75;
 float body=smoothstep(.95,.5,side);float fade=1.-smoothstep(4.,6.,age);
 float seam=smoothstep(.16,0.,crack(vec3(w.xz*58.,2.)));float rim=smoothstep(.3,0.,abs(side-.72));
 float cool=exp(-age*.85);float t=clamp(cool*(.35+seam*.75+rim*.55+(1.-abs(d.x))*exp(-age*3.)*.8)*(.6+.6*fbm(vec3(w.xz*30.,now*1.4))),0.,1.);
 gl_FragColor=vec4(heat(t)*body*fade*cool*1.35,body*.86*fade);}`,
      {
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -12,
      },
    ),
  );
  brand.frustumCulled = false;
  brand.renderOrder = 1;
  const ashes = goers(root, "heat(hot)*2.6*hot");
  root.add(core, tail, brand);
  core.visible = tail.visible = brand.visible = false;
  let count = 0,
    long = 0,
    roll = 0;
  const past: { x: number; z: number; t: number }[] = [];
  const at = new T.Vector3(),
    v = new T.Vector3(),
    way = new T.Vector3(1, 0, 0),
    x = new T.Vector3(1, 0, 0),
    before = new T.Vector3();
  const moment = clock();
  const wide = 0.026;
  function edge(x: number, z: number, nx: number, nz: number) {
    for (const [k, s] of [-1, 1].entries()) {
      place.setXYZ(2 * count + k, x - s * wide * nz, 0.0009, z + s * wide * nx);
      data.setXYZ(2 * count + k, s, now.value, long);
    }
    count++;
  }
  function mark(p: T.Vector3) {
    const last = past.at(-1);
    if (!last) {
      past.push({ x: p.x, z: p.z, t: now.value });
      return;
    }
    const dx = p.x - last.x,
      dz = p.z - last.z,
      d = Math.hypot(dx, dz);
    if (d < 0.009) return;
    // The way between two frames is filled in, however long.
    const parts = Math.ceil(d / 0.025);
    if (count + parts + 1 > most) return;
    if (!count) edge(last.x, last.z, dx / d, dz / d);
    for (let i = 1; i <= parts; i++) {
      const x = last.x + (dx * i) / parts,
        z = last.z + (dz * i) / parts;
      long += d / parts;
      edge(x, z, dx / d, dz / d);
      past.push({ x, z, t: now.value });
    }
    strip.setDrawRange(0, (count - 1) * 6);
    place.needsUpdate = data.needsUpdate = true;
  }
  return {
    begin() {
      moment.reset();
      count = long = roll = 0;
      past.length = 0;
      strip.setDrawRange(0, 0);
    },
    update(_, age, white, seconds) {
      time.value = age;
      const p = white.position;
      if (moment.fresh) {
        speak("ignite", 0, p.x, -p.z);
        speak("charge", 0, p.x, -p.z);
        before.copy(p);
      }
      const { charge } = phases,
        on = smooth(age, 0, charge * 0.8);
      const speed = before.distanceTo(p) / Math.max(seconds, 1e-3);
      if (speed > 0.2) way.subVectors(p, before).normalize();
      before.copy(p);
      const run = age < charge ? 0 : smooth(speed, 0.6, 4);
      core.visible = tail.visible = white.visible;
      brand.visible = true;
      level.value = age < charge ? on : 0.45 + 0.55 * run;
      rush.value += (run - rush.value) * (1 - Math.exp(-seconds * 14));
      core.position.copy(p);
      core.scale.setScalar(bed.table.radius * 1.05);
      tail.position.copy(p).addScaledVector(way, bed.table.radius * 0.9);
      tail.quaternion.setFromUnitVectors(x, way);
      tail.scale
        .set(0.12 + 0.5 * rush.value, 1, 1)
        .multiply(v.set(1, bed.table.radius * 1.25, bed.table.radius * 1.25));
      tail.visible &&= rush.value > 0.02;
      glow(p, 0xff7420, 3.2 * level.value, 0.14);
      if (age < charge) {
        shake(0.12 * on, true);
        if (Math.random() < seconds * 46) {
          const a = Math.random() * 6.283;
          smoke.add({
            at: v.set(p.x + 0.03 * Math.cos(a), 0.02, p.z + 0.03 * Math.sin(a)),
            v: at.set(-0.2 * Math.sin(a), 0.35, 0.2 * Math.cos(a)),
            size: 0.02 + 0.03 * on,
            grow: 0.02,
            life: 0.5,
            fire: 1,
            rise: 1,
          });
        }
      }
      if (moment.passed(age, charge)) {
        speak("blaze", 0, p.x, -p.z);
        shake(0.7);
      }
      if (age > charge && white.visible) {
        mark(p);
        roll -= seconds;
        if (roll < 0 && speed > 1.5) {
          speak("blaze", 0, p.x, -p.z);
          roll = 1.1;
        }
        for (let i = 0; i < 3; i++)
          if (run > 0.1 && Math.random() < seconds * 60)
            sparks.add(
              p,
              v
                .copy(way)
                .multiplyScalar(-0.6 - Math.random())
                .add(
                  at.set(
                    Math.random() - 0.5,
                    0.6 + Math.random(),
                    Math.random() - 0.5,
                  ),
                ),
              0xff9a3c,
            );
      }
      moment.keep(age);
    },
    took(_, spot, turn, skin) {
      ashes.add(spot, turn, skin, 0.75);
      speak("burn", 0, spot.x, -spot.z);
      shake(0.3);
      for (let i = 0; i < 16; i++)
        sparks.add(
          spot,
          v
            .randomDirection()
            .multiplyScalar(0.9)
            .add(at.set(way.x, 0.9, way.z)),
          0xffa544,
        );
      for (let i = 0; i < 2; i++)
        smoke.add({
          at: spot,
          v: v.randomDirection().multiplyScalar(0.15).setY(0.35),
          size: 0.036,
          grow: 0.04,
          life: 0.6 + 0.3 * Math.random(),
          fire: 1,
          rise: 0.8,
        });
      return true;
    },
    rest(seconds) {
      now.value += seconds;
      // The way keeps burning for a moment.
      const hot = past.findIndex((o) => now.value - o.t < 1.5);
      if (hot >= 0)
        for (let i = 0; i < 2; i++) {
          if (Math.random() > seconds * 30) continue;
          const o = past[hot + Math.floor(Math.random() * (past.length - hot))];
          if (!o) continue;
          const old = 1 - (now.value - o.t) / 1.5;
          smoke.add({
            at: v.set(o.x, 0.012, o.z),
            v: at.set(0, 0.12, 0),
            size: 0.014 + 0.022 * old,
            grow: 0.02,
            life: 0.45,
            fire: 1,
            rise: 0.9,
          });
        }
      const burning = ashes.update(seconds, (p, k) => {
        if (Math.random() < seconds * 8)
          smoke.add({
            at: p,
            v: v.set(0, 0.2, 0),
            size: 0.024,
            grow: k < 0.6 ? 0.03 : 0.1,
            life: k < 0.6 ? 0.6 : 1.1,
            fire: k < 0.6 ? 1 : 0,
            color: 0x3a3532,
          });
      });
      const last = past.at(-1);
      brand.visible = !!last && now.value - last.t < 6.2;
      return brand.visible || burning;
    },
    stop() {
      // With very few frames all of it may happen between two of them.
      if (!moment.fresh && moment.passed(Infinity, phases.charge))
        speak("blaze", 0, before.x, -before.z);
      core.visible = tail.visible = false;
      rush.value = 0;
    },
    warm() {
      core.visible = tail.visible = brand.visible = true;
      strip.setDrawRange(0, 6);
      ashes.add(
        at.set(0, 0, 0),
        new T.Quaternion(),
        new T.MeshStandardMaterial(),
        0.01,
      );
      return () => {
        core.visible = tail.visible = brand.visible = false;
        ashes.update(1);
      };
    },
    dispose() {
      for (const m of [core, brand, ...flames]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
