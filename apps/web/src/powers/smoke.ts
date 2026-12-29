import * as T from "three";
import { noise } from "./glsl.js";

export type Puff = {
  at: T.Vector3;
  v: T.Vector3;
  // Radius at the beginning and at the end, in metres.
  size: number;
  grow: number;
  life: number;
  // 0 is dust in the light of the lamps, 1 a flame.
  fire: number;
  color?: number;
  drag?: number;
  rise?: number;
};
type Live = Puff & { age: number; seed: number; spin: number };

// Dust, smoke and flames. Every puff is a small volume: the shader carves it
// with moving noise, lights it from above and lets it break as it thins.
export function smoke(most = 260) {
  const g = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  g.index = quad.index;
  g.setAttribute(
    "position",
    quad.getAttribute("position") as T.BufferAttribute,
  );
  const place = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4),
    state = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4),
    tint = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  for (const [name, a] of [
    ["place", place],
    ["state", state],
    ["tint", tint],
  ] as const) {
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, a);
  }
  g.instanceCount = 0;
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
attribute vec4 place;attribute vec4 state;attribute vec3 tint;
varying vec2 p;varying vec4 s;varying vec3 c;varying float height;
void main(){p=position.xy;s=state;c=tint;
 vec4 v=viewMatrix*vec4(place.xyz,1.);float a=state.w;
 vec2 o=state.z>.5?position.xy*vec2(.72,1.45):mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
 // Brought towards the eye without changing on screen, so that a cushion
 // does not cut it with a straight line.
 float near=max(.3,1.+place.w/v.z);v.xyz*=near;v.xy+=o*place.w*near;
 height=place.y+position.y*place.w;
 gl_Position=projectionMatrix*v;}`,
      fragmentShader: /* glsl */ `
varying vec2 p;varying vec4 s;varying vec3 c;varying float height;
${noise}
void main(){
 float r=dot(p,p);if(r>1.)discard;
 float z=sqrt(1.-r),age=s.x,seed=s.y,fire=s.z;
 vec3 q=vec3(p*1.5,z*.8)+seed*37.;q.y-=age*(fire>.5?2.2:.5);
 float w=fbm(q*(fire>.5?1.4:.8)+fbm(q*(fire>.5?2.1:1.1))*(fire>.5?1.3:.8));
 float body=(1.-r)*1.25+(w-.5)*(fire>.5?1.7:1.5)-.12;
 float d=smoothstep(age*.95,age*.95+(fire>.5?.42:1.05),body)*smoothstep(0.,.06,age);
 d*=smoothstep(-.004,.04,height);
 if(d<.004)discard;
 // Dust is thin and catches the lamps on its upper side.
 float lit=clamp(.5+(w-.5)*.55+p.y*.3+z*.12,.2,1.);
 vec3 dust=c*lit*.62;float a=d*d*.42*(1.-age);
 float t=clamp(body*1.15*(1.-age*.8)+w*.35-.05,0.,1.);
 // Tongues: thin and red at the tip, yellow only at the heart.
 t*=smoothstep(1.,-.7,p.y+(w-.5)*1.4);
 vec3 flame=heat(t*.82)*.95;d*=smoothstep(.02,.3,t);
 vec3 color=mix(dust*a,flame*d,fire);
 gl_FragColor=vec4(color,mix(a,d*.35*(1.-t),fire));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  const live: Live[] = [],
    color = new T.Color(),
    eye = new T.Vector3();
  return {
    mesh,
    add(p: Puff) {
      if (live.length >= most) live.shift();
      live.push({
        ...p,
        at: p.at.clone(),
        v: p.v.clone(),
        age: 0,
        seed: Math.random(),
        spin: (Math.random() - 0.5) * 6,
      });
    },
    update(seconds: number, camera: T.Camera) {
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i] as Live;
        b.age += seconds / b.life;
        if (b.age >= 1) {
          live.splice(i, 1);
          continue;
        }
        b.v.multiplyScalar(Math.exp(-(b.drag ?? 3) * seconds));
        b.v.y += (b.rise ?? 0.12) * seconds;
        b.at.addScaledVector(b.v, seconds);
      }
      camera.getWorldPosition(eye);
      live.sort(
        (a, b) => b.at.distanceToSquared(eye) - a.at.distanceToSquared(eye),
      );
      for (const [i, b] of live.entries()) {
        const size = b.size + (b.grow - b.size) * (1 - (1 - b.age) ** 2);
        place.setXYZW(i, b.at.x, b.at.y, b.at.z, size);
        state.setXYZW(i, b.age, b.seed, b.fire, b.spin * (0.4 + b.age * 0.3));
        color.set(b.color ?? 0xcfc3ae);
        tint.setXYZ(i, color.r, color.g, color.b);
      }
      place.needsUpdate = state.needsUpdate = tint.needsUpdate = true;
      g.instanceCount = live.length;
      mesh.visible = live.length > 0;
      return live.length > 0;
    },
    dispose() {
      g.dispose();
      mesh.material.dispose();
    },
  };
}
export type Smoke = ReturnType<typeof smoke>;
