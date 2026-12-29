import { ice as phases, heading, type Power, standard } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";
import { type Act, clock, decal, film, smooth } from "./kit.js";
import type { Tools } from "./show.js";

const most = 170;
type Spike = {
  x: number;
  z: number;
  // When the frost reaches it, and its own shape.
  t: number;
  high: number;
  wide: number;
  turn: T.Quaternion;
};
// A breath of winter runs along the line of the cue: the cloth freezes, the
// crystals grow and the balls are caught in blocks of ice.
export function ice({
  root,
  smoke,
  sparks,
  shards,
  speak,
  shake,
  glow,
}: Tools): Act {
  const time = { value: 0 };
  const glass = () => {
    const m = new T.MeshPhysicalMaterial({
      color: 0xbfe4ff,
      roughness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      flatShading: true,
      emissive: 0x1c5c9c,
      emissiveIntensity: 0.35,
    });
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
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
 // Clear in the middle, white at the edges, with cracks and trapped air.
 float edge=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),1.6);
 float veins=smoothstep(.07,0.,crack(own*2.3+4.));float milk=smoothstep(.42,.7,fbm(own*3.4));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),veins*.7+milk*.3);
 diffuseColor.a=clamp(.24+edge*.6+veins*.4+milk*.26,0.,.96);
 totalEmissiveRadiance+=vec3(.25,.6,1.)*(edge*.5+veins*.35);`,
        );
    };
    m.customProgramCacheKey = () => "ice";
    return m;
  };
  const material = glass();
  // Hexagonal, with an uneven point.
  const crystal = new T.LatheGeometry(
    [
      [0, 0],
      [0.2, 0],
      [0.23, 0.12],
      [0.17, 0.68],
      [0, 1],
    ].map(([a = 0, b = 0]) => new T.Vector2(a, b)),
    6,
  );
  const field = new T.InstancedMesh(crystal, material, most);
  field.frustumCulled = false;
  field.castShadow = true;
  const block = new T.IcosahedronGeometry(1, 1);
  {
    // Cut unevenly, the same for the three corners that share a place.
    const p = block.getAttribute("position"),
      a = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i);
      const h = Math.sin(a.x * 41 + a.y * 73 + a.z * 29) * 43758.5;
      a.multiplyScalar(0.94 + 0.26 * (h - Math.floor(h)));
      p.setXYZ(i, a.x, a.y, a.z);
    }
    block.computeVertexNormals();
  }
  const blocks = Array.from({ length: phases.most }, () => {
    const mesh = new T.Mesh(block, material);
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  });
  const front = { value: 0 },
    left = { value: 0 },
    long = 3;
  const frost = decal(
    { time, front, left },
    `uniform float time,front,left;void main(){float x=(p.x*.5+.5)*${long.toFixed(1)},y=p.y*.45;
 float wide=${phases.narrow.toFixed(3)}+${phases.widen.toFixed(3)}*x;
 float n=fbm(vec3(x*9.,y*9.,1.));float fine=fbm(vec3(x*34.,y*34.,4.));
 float edge=min((front-x)*.8,wide*1.12-abs(y))+(n-.5)*.13;if(edge<0.||x<.03)discard;
 float fern=1.-smoothstep(0.,.085,crack(vec3(x*17.+fine*.7,y*17.+n,2.)));
 float twig=1.-smoothstep(0.,.07,crack(vec3(x*47.,y*47.+fine,5.)));
 float k=smoothstep(0.,.05,edge)*left;
 float line=smoothstep(.035,0.,edge)*step(.01,3.-front);
 float glint=smoothstep(.985,1.,hash(floor(w*620.)))*(.5+.5*sin(time*5.+hash(floor(w*620.)+3.)*40.));
 float snow=smoothstep(.38,.62,n)*.35+smoothstep(.45,.7,fine)*.3;
 float a=clamp(k*(.58+fern*.28+twig*.14+snow*.4),0.,.97);
 vec3 c=mix(vec3(.2,.33,.46),vec3(.86,.93,1.),clamp(snow+fern*.55+twig*.3,0.,1.));
 gl_FragColor=vec4(c*a*.62+vec3(.8,.92,1.)*(line*.45*left+glint*1.1*k),a);}`,
    long,
    0.9,
  );
  // The breath itself: a low sheet of cold that slides ahead.
  const wind = new T.Mesh(
    new T.PlaneGeometry(0.9, 0.42, 1, 1),
    film(
      { time, left },
      `varying vec2 p;void main(){p=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 u=mat3(modelViewMatrix)*vec3(0.,1.,0.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float time,left;varying vec2 p;void main(){float f=fbm(vec3(p.x*3.-time*7.,p.y*3.,time))+.4*fbm(vec3(p.x*9.-time*13.,p.y*7.,2.));
 float a=smoothstep(.55,1.,f)*smoothstep(1.,.1,abs(p.y))*smoothstep(1.,.2,abs(p.x))*.6;gl_FragColor=vec4(vec3(.72,.88,1.)*a,a*.6);}`,
      { side: T.DoubleSide },
    ),
  );
  wind.renderOrder = 7;
  root.add(field, frost, wind);
  field.visible = frost.visible = wind.visible = false;
  const spikes: Spike[] = [],
    caught = new Map<number, number>();
  const moment = clock(),
    m4 = new T.Matrix4(),
    v = new T.Vector3(),
    o = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  let leaving = 9,
    whole = 1;
  function plant(power: Power) {
    spikes.length = 0;
    const yaw = heading(power),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const { halfLength, halfWidth } = bed.table;
    for (let i = 0; i < most * 4 && spikes.length < most; i++) {
      const x = 0.09 + 2.4 * Math.random(),
        wide = phases.narrow + phases.widen * x,
        // More of them at both sides than in the middle.
        side =
          (Math.random() < 0.5 ? -1 : 1) * wide * (0.72 + 0.42 * Math.random());
      const px = power.at[0] + x * c - side * s,
        py = power.at[1] + x * s + side * c;
      if (Math.abs(px) > halfLength - 0.012 || Math.abs(py) > halfWidth - 0.012)
        continue;
      const high = 0.02 + 0.075 * Math.random() ** 2.2;
      const lean = Math.sign(side) * (0.15 + 0.5 * Math.random());
      spikes.push({
        x: px,
        z: -py,
        t: phases.breath + x / phases.front,
        high,
        wide: high * (0.5 + 0.5 * Math.random()) + 0.012,
        turn: new T.Quaternion()
          .setFromAxisAngle(v.set(c, 0, -s), -lean)
          .multiply(
            new T.Quaternion().setFromAxisAngle(up, Math.random() * 6.283),
          ),
      });
    }
  }
  function grow(age: number) {
    for (let i = 0; i < most; i++) {
      const s = spikes[i];
      const k = s ? age - s.t : -1;
      // It overshoots a little, as something that snaps into place.
      const g =
        !s || k <= 0 ? 0 : (1 - Math.exp(-k * 13) * Math.cos(k * 17)) * whole;
      if (s && g > 0)
        m4.compose(
          v.set(s.x, -0.002, s.z),
          s.turn,
          o.set(s.wide * (0.4 + 0.6 * g), s.high * g, s.wide * (0.4 + 0.6 * g)),
        );
      else m4.makeScale(0, 0, 0);
      field.setMatrixAt(i, m4);
    }
    field.instanceMatrix.needsUpdate = true;
  }
  return {
    begin() {
      moment.reset();
      caught.clear();
      whole = 1;
      leaving = 9;
      left.value = 1;
    },
    update(power, age, white, seconds, meshOf) {
      time.value = age;
      const p = white.position,
        yaw = heading(power),
        [x, y] = power.at;
      if (moment.fresh) {
        speak("freeze", 0.1, x, y);
        plant(power);
        frost.rotation.z = yaw;
        frost.position.set(
          x + (long / 2) * Math.cos(yaw),
          0.0008,
          -(y + (long / 2) * Math.sin(yaw)),
        );
      }
      const run = Math.max(0, age - phases.breath) * phases.front;
      front.value = Math.min(run, long + 0.2);
      frost.visible = field.visible = true;
      grow(age);
      leaving = 0;
      wind.visible = age < phases.leave + 0.1;
      wind.position.set(
        x + (run - 0.2) * Math.cos(yaw),
        0.16,
        -(y + (run - 0.2) * Math.sin(yaw)),
      );
      wind.rotation.y = yaw;
      glow(
        v.set(
          x + Math.min(run, 1.4) * Math.cos(yaw),
          0,
          -(y + Math.min(run, 1.4) * Math.sin(yaw)),
        ),
        0xc4e2ff,
        1.7 * smooth(age, 0, 0.4),
        0.3,
      );
      if (age < phases.leave)
        for (let i = 0; i < 2; i++)
          if (Math.random() < seconds * 46) {
            const d = Math.max(0, run - 0.3 * Math.random());
            smoke.add({
              at: v.set(x + d * Math.cos(yaw), 0.03, -(y + d * Math.sin(yaw))),
              v: o.set(
                1.3 * Math.cos(yaw) + (Math.random() - 0.5) * 0.5,
                0.1,
                -1.3 * Math.sin(yaw) + (Math.random() - 0.5) * 0.5,
              ),
              size: 0.05,
              grow: 0.19,
              life: 1.2,
              fire: 0,
              color: 0xd2e8f7,
              drag: 2,
              rise: 0.02,
            });
          }
      for (const [i, mesh] of blocks.entries()) {
        const mark = power.marks[i],
          ball = mark && meshOf(mark.id);
        mesh.visible = !!ball?.visible;
        if (!mark || !ball?.visible) continue;
        const t = age - mark.age / standard.hz;
        if (!caught.has(mark.id)) {
          caught.set(mark.id, mark.age);
          speak("tap", 0, mark.x, mark.y);
        }
        const g = 1 - Math.exp(-Math.max(0, t) * 9) * Math.cos(t * 15);
        mesh.position.copy(ball.position);
        mesh.rotation.set(mark.id, mark.id * 2.1, mark.id * 0.7);
        mesh.scale.setScalar(bed.table.radius * (0.55 + 0.72 * g));
      }
      if (moment.passed(age, phases.leave)) {
        speak("swipe", 0, p.x, -p.z);
        shake(0.3);
      }
      if (age > phases.leave && Math.random() < seconds * 50)
        sparks.add(
          p,
          o.randomDirection().multiplyScalar(0.4).setY(0.6),
          0xcfeaff,
          0.0018,
          0.5,
        );
      moment.keep(age);
    },
    took(_, at, turn, skin) {
      speak("crack", 0, at.x, -at.z);
      shake(0.45);
      const push = o.randomDirection().setY(0).multiplyScalar(0.6);
      shards.burst(at, turn, skin, 0xd8efff, push, 0x3fa4ff);
      shards.burst(at, turn, material, 0xa9d6f7, push, 0x1f66b8, 1.3);
      for (let i = 0; i < 22; i++)
        sparks.add(
          at,
          v
            .randomDirection()
            .multiplyScalar(1.1)
            .setY(0.4 + 1.2 * Math.random()),
          0xd6efff,
          0.0026,
          0.8,
        );
      for (let i = 0; i < 4; i++)
        smoke.add({
          at,
          v: v.randomDirection().multiplyScalar(0.6).setY(0.25),
          size: 0.04,
          grow: 0.15,
          life: 0.9,
          fire: 0,
          color: 0xdcedf8,
        });
      return true;
    },
    // It melts: the crystals sink and the frost withdraws.
    rest(seconds) {
      leaving += seconds;
      if (leaving > seconds * 1.5) {
        whole = Math.max(0, 1 - leaving / 1.6);
        left.value = Math.max(0, 1 - leaving / 2.6);
        if (field.visible) grow(99);
      }
      field.visible &&= whole > 0.01;
      frost.visible &&= left.value > 0.01;
      return field.visible || frost.visible;
    },
    stop() {
      wind.visible = false;
      for (const b of blocks) b.visible = false;
    },
    warm() {
      field.visible = frost.visible = wind.visible = true;
      if (blocks[0]) blocks[0].visible = true;
      return () => {
        field.visible = frost.visible = wind.visible = false;
        if (blocks[0]) blocks[0].visible = false;
      };
    },
    dispose() {
      for (const g of [crystal, block, frost.geometry, wind.geometry])
        g.dispose();
      for (const m of [material, frost.material, wind.material]) m.dispose();
    },
  };
}
