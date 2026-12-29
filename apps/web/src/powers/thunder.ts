import { standard, thunder as phases } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { type Act, clock, decal, film, smooth, tube } from "./kit.js";
import type { Tools } from "./show.js";

const steps = 40,
  high = 0.95;
// A storm that only covers the table. Every bolt is a tree of real branches,
// drawn again several times while it lasts, and it brands the cloth.
export function thunder({
  root,
  smoke,
  sparks,
  shards,
  speak,
  shake,
  glow,
  flash,
}: Tools): Act {
  const time = { value: 0 };
  const hot = film(
      { power: { value: 1 } },
      `varying vec3 n,e;void main(){vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      `uniform float power;varying vec3 n,e;void main(){gl_FragColor=vec4(vec3(1.5,1.75,2.4)*power,power*.5);}`,
    ),
    haze = film(
      { power: { value: 1 } },
      `varying vec3 n,e;void main(){vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      `uniform float power;varying vec3 n,e;void main(){float k=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(vec3(.22,.42,1.5)*pow(k,2.6)*power*.62,0.);}`,
    );
  type Limb = {
    core: ReturnType<typeof tube>;
    glow: ReturnType<typeof tube>;
    group: T.Group;
    points: T.Vector3[];
  };
  const limb = (): Limb => {
    const core = tube(steps, 5),
      outer = tube(steps, 10),
      group = new T.Group();
    for (const [g, m, order] of [
      [outer.geometry, haze, 10],
      [core.geometry, hot, 11],
    ] as const) {
      const mesh = new T.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      group.add(mesh);
    }
    root.add(group);
    group.visible = false;
    return {
      core,
      glow: outer,
      group,
      points: Array.from({ length: steps + 1 }, () => new T.Vector3()),
    };
  };
  // The trunk, five branches and the arc over the cloth from the last ball.
  const tree = Array.from({ length: 7 }, limb);
  const inner = (_: number, __: T.Vector3, n: T.Vector3) => n.set(0.3, 0.1, 1);
  function jag(
    l: Limb,
    a: T.Vector3,
    b: T.Vector3,
    rough: number,
    wide: number,
  ) {
    const far = a.distanceTo(b);
    const bend = Array.from({ length: 3 }, () =>
      [3, 7, 17].map((f) => ({ f, s: Math.random() * 6.28 })),
    );
    for (const [i, p] of l.points.entries()) {
      const k = i / steps,
        free = Math.sin(Math.PI * k) ** 0.6;
      p.lerpVectors(a, b, k);
      const shift = (n: number) =>
        (bend[n] ?? []).reduce(
          (sum, { f, s }) => sum + Math.sin(k * f * 2.4 + s) / f ** 0.75,
          (Math.random() - 0.5) * 0.45,
        ) *
        rough *
        far *
        free;
      p.x += shift(0);
      p.y += shift(1) * 0.4;
      p.z += shift(2);
    }
    l.core.lay(l.points, (k) => wide * (1.15 - 0.7 * k), inner);
    l.glow.lay(l.points, (k) => wide * 8 * (1.1 - 0.6 * k), inner);
    l.group.visible = true;
  }
  const brands = Array.from({ length: phases.most }, () => {
    const age = { value: 9 };
    const mesh = decal(
      { age, seed: { value: 0 } },
      `uniform float age,seed;void main(){float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
 vec2 q=p+(vec2(fbm(vec3(p*3.,seed)),fbm(vec3(p*3.,seed+9.)))-.5)*.75;
 float b=atan(q.y,q.x);float n=fbm(vec3(cos(b)*4.,sin(b)*4.,seed)),n2=fbm(vec3(cos(b)*11.,sin(b)*11.,seed+r*.8));
 float tree=smoothstep(.055,.0,abs(n-.5)*(.35+r))+.8*smoothstep(.05,0.,abs(n2-.5)*(.3+r*1.2))*smoothstep(.12,.4,r);
 float reach=smoothstep(.98,.5,r+(n-.5)*.9);float pit=smoothstep(.2,.03,r);
 float k=clamp(tree*reach+pit,0.,1.);float fade=1.-smoothstep(3.2,4.6,age);float cool=exp(-age*2.6);
 gl_FragColor=vec4((vec3(.35,.6,1.7)*k*cool*1.7+vec3(1.4)*pow(k,3.)*exp(-age*9.))*fade,k*.82*fade);}`,
      0.42,
    );
    root.add(mesh);
    return { mesh, age };
  });
  // Small arcs that crawl over the white while it is charged.
  const shell = new T.Mesh(
    new T.SphereGeometry(1, 40, 24),
    film(
      { time },
      `varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float time;varying vec3 o;void main(){float t=floor(time*18.);float f=fbm(o*2.3+t*3.7),g=fbm(o*4.6-t*2.1);
 float arc=smoothstep(.022,0.,abs(f-.48))+.6*smoothstep(.02,0.,abs(g-.5));
 gl_FragColor=vec4(vec3(.55,.8,2.)*arc*1.3,arc*.3);}`,
    ),
  );
  shell.renderOrder = 4;
  shell.visible = false;
  root.add(shell);
  const moment = clock(),
    v = new T.Vector3(),
    o = new T.Vector3(),
    over = new T.Vector3();
  let strike = 9,
    ended = true,
    jagged = 0,
    from: T.Vector3 | undefined;
  const to = new T.Vector3();
  function draw() {
    const [trunk, ...rest] = tree;
    if (!trunk) return;
    const sky = v.copy(over).lerp(to, 0.4).setY(high).clone();
    jag(trunk, sky, to, 0.055, 0.0042);
    const arc = rest.pop();
    for (const l of rest) {
      const at =
        trunk.points[4 + Math.floor(Math.random() * (steps - 14))] ?? to;
      const end = at
        .clone()
        .add(
          o.set(
            (Math.random() - 0.5) * 0.55,
            -0.12 - 0.25 * Math.random(),
            (Math.random() - 0.5) * 0.55,
          ),
        );
      end.y = Math.max(0.004, end.y);
      jag(l, at, end, 0.09, 0.0018);
    }
    if (arc && from) jag(arc, from, to, 0.08, 0.0026);
  }
  const dark = () => {
    for (const l of tree) l.group.visible = false;
  };
  return {
    begin() {
      moment.reset();
      strike = 9;
      ended = false;
      from = undefined;
    },
    update(power, age, white, seconds) {
      time.value = age;
      const p = white.position;
      if (moment.fresh) {
        speak("rumble", 0, p.x, -p.z);
        over.copy(p);
      }
      const last = power.marks.at(-1),
        end = power.end === null ? Infinity : power.end / standard.hz;
      if (last)
        over.lerp(v.set(last.x, 0, -last.y), 1 - Math.exp(-seconds * 3));
      shell.visible = white.visible && age < end + 0.4;
      shell.position.copy(p);
      shell.scale.setScalar(bed.table.radius * 1.06);
      // The cloud, thick and low over the lamps' light.
      for (let i = 0; i < 2; i++)
        if (age < end && Math.random() < seconds * 34) {
          const a = Math.random() * 6.283,
            r = 0.42 * Math.sqrt(Math.random()) * smooth(age, 0, 0.7);
          smoke.add({
            at: v.set(
              over.x + r * Math.cos(a) * 1.35,
              high + 0.02 + 0.1 * Math.random(),
              over.z + r * Math.sin(a),
            ),
            v: o.set(-0.25 * Math.sin(a), 0, 0.25 * Math.cos(a)),
            size: 0.12,
            grow: 0.27,
            life: 1.5,
            fire: 0,
            color: strike < 0.12 ? 0x9fb4ea : 0x3c4358,
            drag: 0.6,
            rise: 0,
          });
        }
      const lit = Math.exp(-strike * 9);
      glow(strike < 0.5 ? to : p, 0x8fb2ff, 0.8 + 7 * lit, 0.25);
      for (const [i, m] of power.marks.entries()) {
        const t = m.age / standard.hz;
        if (!moment.passed(age, t)) continue;
        from = i ? to.clone() : p.clone();
        to.set(m.x, bed.table.radius, -m.y);
        strike = 0;
        jagged = 0;
        speak("thunder", 0, m.x, m.y);
        shake(0.95);
        flash(1);
        const brand = brands[i];
        if (brand) {
          brand.age.value = 0;
          brand.mesh.position.set(m.x, 0.0008 + i * 0.00004, -m.y);
          const { seed } = brand.mesh.material.uniforms;
          if (seed) seed.value = m.id * 3.7;
        }
        for (let k = 0; k < 30; k++)
          sparks.add(
            to,
            o
              .randomDirection()
              .multiplyScalar(1.5)
              .setY(0.5 + 1.6 * Math.random()),
            k % 3 ? 0xa9c6ff : 0xffffff,
            0.0024,
            0.7,
          );
      }
      strike += seconds;
      jagged -= seconds;
      if (strike < 0.27) {
        if (jagged <= 0) {
          draw();
          jagged = 0.055;
        }
        const k = (1 - strike / 0.27) ** 0.7;
        for (const m of [hot, haze]) {
          const { power: level } = m.uniforms;
          if (level) level.value = k;
        }
      } else dark();
      if (moment.passed(age, end)) {
        speak("zap", 0, p.x, -p.z);
        ended = true;
      }
      moment.keep(age);
    },
    took(_, at, turn, skin) {
      shards.burst(
        at,
        turn,
        skin,
        0x2a2c35,
        o.randomDirection().setY(0.4).multiplyScalar(1.1),
        0x5a95ff,
      );
      for (let i = 0; i < 5; i++)
        smoke.add({
          at,
          v: v.randomDirection().multiplyScalar(0.35).setY(0.35),
          size: 0.03,
          grow: 0.13,
          life: 1.3,
          fire: 0,
          color: 0x4a4b55,
        });
      return true;
    },
    rest(seconds) {
      let any = false;
      for (const { mesh, age } of brands) {
        age.value += seconds;
        mesh.visible = age.value < 4.6;
        any ||= mesh.visible;
      }
      return any;
    },
    stop() {
      // Few frames may leave none for the moment in which the white leaves.
      if (!moment.fresh && !ended) speak("zap", 0, over.x, -over.z);
      ended = true;
      dark();
      shell.visible = false;
    },
    warm() {
      for (const l of tree) l.group.visible = true;
      for (const { mesh } of brands) mesh.visible = true;
      shell.visible = true;
      return () => {
        dark();
        for (const { mesh } of brands) mesh.visible = false;
        shell.visible = false;
      };
    },
    dispose() {
      for (const l of tree) {
        l.core.geometry.dispose();
        l.glow.geometry.dispose();
      }
      for (const { mesh } of brands) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      hot.dispose();
      haze.dispose();
      shell.geometry.dispose();
      shell.material.dispose();
    },
  };
}
