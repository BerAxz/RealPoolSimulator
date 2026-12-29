import type { Power, Trace } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";

// What every power has to offer to the one that directs them.
export type Act = {
  begin: () => void;
  // `age` in seconds, already between two states of the engine.
  update: (
    power: Power,
    age: number,
    white: T.Object3D,
    seconds: number,
    meshOf: (id: number) => T.Object3D | undefined,
  ) => void;
  // A ball that it destroys. Returns true if it draws the end of the ball.
  took?: (
    id: number,
    at: T.Vector3,
    turn: T.Quaternion,
    skin: T.Material,
  ) => boolean;
  // What it left for the next player. Asked for in every frame that it lasts.
  linger?: (
    trace: Trace,
    meshOf: (id: number) => T.Object3D | undefined,
  ) => void;
  // Something met what was left: the ice broke, or the arm hit a ball.
  struck?: (at: T.Vector3, turn: T.Quaternion) => void;
  // Until what it needs has arrived.
  ready?: Promise<void>;
  // What stays after it, for a while.
  rest: (seconds: number) => boolean;
  stop: () => void;
  // Shows everything it may draw and returns how to put it away.
  warm: () => () => void;
  dispose?: () => void;
};
type Uniforms = Record<string, { value: unknown }>;
export const smooth = T.MathUtils.smoothstep;
// Colour already multiplied by its opacity: the same surface can give light,
// cover what is behind it or both.
const layer = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
} as const;
const finish = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function film(
  uniforms: Uniforms,
  vertex: string,
  fragment: string,
  more: T.ShaderMaterialParameters = {},
) {
  return new T.ShaderMaterial({
    ...layer,
    uniforms,
    vertexShader: noise + vertex,
    fragmentShader: `${noise}${fragment.trimEnd().replace(/\}$/, "")}${finish}`,
    ...more,
  });
}
// Something painted on the cloth. `p` goes from -1 to 1 and `w` is the place in
// the room. Never over the cushions.
export function decal(
  uniforms: Uniforms,
  fragment: string,
  width: number,
  height = width,
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    film(
      uniforms,
      `varying vec2 p;varying vec3 w;void main(){p=uv*2.-1.;vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
      fragment.replace(
        "void main(){",
        `varying vec2 p;varying vec3 w;void main(){if(abs(w.x)>${bed.table.halfLength.toFixed(4)}||abs(w.z)>${bed.table.halfWidth.toFixed(4)})discard;`,
      ),
      {
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -10,
      },
    ),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.0007;
  mesh.renderOrder = 1;
  mesh.visible = false;
  return mesh;
}
// One moment of the power, passed once whatever the rhythm of the frames.
export function clock() {
  let last = -1;
  return {
    reset() {
      last = -1;
    },
    get fresh() {
      return last < 0;
    },
    passed: (age: number, t: number) => last < t && age >= t,
    // The drawn time may step back a little between two deliveries.
    keep(age: number) {
      last = Math.max(last, age);
    },
  };
}

type Spark = {
  at: T.Vector3;
  v: T.Vector3;
  age: number;
  life: number;
  size: number;
  color: T.Color;
  fall: number;
};
// Hot chips and drops: thin streaks as long as their speed, that bounce.
export function sparks(most = 260) {
  const g = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(2, 2);
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  const make = (name: string, n: number) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(most * n), n);
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  };
  const place = make("place", 4),
    way = make("way", 3),
    tint = make("tint", 4);
  g.instanceCount = 0;
  const mesh = new T.Mesh(
    g,
    film(
      {},
      `attribute vec4 place;attribute vec3 way;attribute vec4 tint;varying vec2 p;varying vec4 c;
void main(){p=position.xy;c=tint;vec4 a=viewMatrix*vec4(place.xyz,1.);vec3 d=mat3(viewMatrix)*way;
 float far=length(d.xy);vec2 x=far>1e-5?d.xy/far:vec2(1,0);vec2 y=vec2(-x.y,x.x);
 a.xy+=x*position.x*(place.w+far*.014)+y*position.y*place.w;gl_Position=projectionMatrix*a;}`,
      `varying vec2 p;varying vec4 c;void main(){float d=max(0.,1.-length(p));gl_FragColor=vec4(c.rgb*(d*d*1.5+pow(d,6.)*2.)*c.a,d*c.a*.25);}`,
    ),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  const live: Spark[] = [];
  return {
    mesh,
    add(
      at: T.Vector3,
      v: T.Vector3,
      color: number,
      size = 0.0025,
      life = 0.8,
      fall = 9.8,
    ) {
      if (live.length >= most) live.shift();
      live.push({
        at: at.clone(),
        v: v.clone(),
        age: 0,
        life: life * (0.6 + 0.8 * Math.random()),
        size,
        color: new T.Color(color),
        fall,
      });
    },
    update(seconds: number) {
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i] as Spark;
        s.age += seconds;
        if (s.age > s.life) {
          live.splice(i, 1);
          continue;
        }
        s.v.y -= s.fall * seconds;
        s.at.addScaledVector(s.v, seconds);
        if (s.at.y < 0.003 && s.v.y < 0 && s.at.y > -0.05) {
          s.at.y = 0.003;
          s.v.multiplyScalar(0.55).setY(-0.4 * s.v.y);
        }
      }
      for (const [i, s] of live.entries()) {
        const k = 1 - s.age / s.life;
        place.setXYZW(i, s.at.x, s.at.y, s.at.z, s.size);
        way.setXYZ(i, s.v.x, s.v.y, s.v.z);
        tint.setXYZW(i, s.color.r, s.color.g, s.color.b, Math.min(1, 2 * k));
      }
      place.needsUpdate = way.needsUpdate = tint.needsUpdate = true;
      g.instanceCount = live.length;
      mesh.visible = live.length > 0;
      return mesh.visible;
    },
    dispose() {
      g.dispose();
      mesh.material.dispose();
    },
  };
}
export type Sparks = ReturnType<typeof sparks>;

// A ball that goes away in its place: its own drawing is eaten by a glowing
// edge until nothing is left.
type Going = {
  mesh: T.Mesh<T.SphereGeometry, T.MeshStandardMaterial>;
  shown: { value: number };
  age: number;
  life: number;
};
const sphere = new T.SphereGeometry(1, 48, 28);
export function goers(root: T.Group, edge: string) {
  const live: Going[] = [];
  return {
    add(at: T.Vector3, turn: T.Quaternion, skin: T.Material, life: number) {
      const { map } = skin as T.MeshStandardMaterial;
      const shown = { value: 1 };
      const material = new T.MeshStandardMaterial({ map, roughness: 0.6 });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.shown = shown;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 own;")
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nown=position;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>\nuniform float shown;varying vec3 own;${noise}`,
          )
          .replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
 float eaten=fbm(own*3.2)*.8+fbm(own*11.)*.25+own.y*.18;float left=shown*1.35-.1-eaten;if(left<0.)discard;`,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
 diffuseColor.rgb*=smoothstep(.0,.34,left);float hot=smoothstep(.13,0.,left);totalEmissiveRadiance+=${edge};`,
          );
      };
      material.customProgramCacheKey = () => `going ${edge}`;
      const mesh = new T.Mesh(sphere, material);
      mesh.position.copy(at);
      mesh.quaternion.copy(turn);
      mesh.scale.setScalar(bed.table.radius);
      root.add(mesh);
      live.push({ mesh, shown, age: 0, life });
    },
    update(seconds: number, each?: (at: T.Vector3, k: number) => void) {
      for (let i = live.length - 1; i >= 0; i--) {
        const g = live[i] as Going;
        g.age += seconds;
        const k = g.age / g.life;
        g.shown.value = 1 - k;
        each?.(g.mesh.position, k);
        if (k < 1) continue;
        root.remove(g.mesh);
        g.mesh.material.dispose();
        live.splice(i, 1);
      }
      return live.length > 0;
    },
  };
}
// Runs along a curve and gives a tube round it, with its own thickness.
export function tube(rings: number, sides: number) {
  const geometry = new T.BufferGeometry(),
    count = (rings + 1) * (sides + 1);
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3),
    normal = new T.BufferAttribute(new Float32Array(count * 3), 3),
    uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
  const index: number[] = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= sides; j++) {
      uv.setXY(i * (sides + 1) + j, i / rings, j / sides);
      if (i === rings || j === sides) continue;
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  geometry.setIndex(index);
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("uv", uv);
  const t = new T.Vector3(),
    n = new T.Vector3(),
    b = new T.Vector3(),
    out = new T.Vector3();
  return {
    geometry,
    // `inner` says where the inner side of each point looks.
    lay(
      points: readonly T.Vector3[],
      wide: (k: number) => number,
      inner: (i: number, at: T.Vector3, out: T.Vector3) => void,
      ring?: (
        i: number,
        at: T.Vector3,
        n: T.Vector3,
        t: T.Vector3,
        r: number,
      ) => void,
    ) {
      for (let i = 0; i <= rings; i++) {
        const at = points[i] as T.Vector3,
          before = points[Math.max(0, i - 1)] as T.Vector3,
          after = points[Math.min(rings, i + 1)] as T.Vector3;
        t.subVectors(after, before);
        if (t.lengthSq() < 1e-12) t.set(0, 1, 0);
        t.normalize();
        inner(i, at, n);
        n.addScaledVector(t, -n.dot(t));
        if (n.lengthSq() < 1e-10) n.set(t.y, t.z, t.x).cross(t);
        n.normalize();
        b.crossVectors(t, n);
        const r = wide(i / rings);
        for (let j = 0; j <= sides; j++) {
          const a = (j / sides) * 2 * Math.PI;
          out
            .copy(n)
            .multiplyScalar(Math.cos(a))
            .addScaledVector(b, Math.sin(a));
          const m = i * (sides + 1) + j;
          position.setXYZ(
            m,
            at.x + r * out.x,
            at.y + r * out.y,
            at.z + r * out.z,
          );
          normal.setXYZ(m, out.x, out.y, out.z);
        }
        ring?.(i, at, n, t, r);
      }
      position.needsUpdate = normal.needsUpdate = true;
    },
  };
}
