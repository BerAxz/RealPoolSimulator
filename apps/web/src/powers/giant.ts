import * as T from "three";
import { giant as phases, heading, type Power, standard } from "@rps/physics";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";
import type { Tools } from "./show.js";

// The white holds its breath, cracks with the pressure, swells and lands on the
// cloth. Its size and place come from the engine. Here it only gets a skin.
export function giant({ root, smoke, speak, shake, glow }: Tools) {
  const uniforms = {
    time: { value: 0 },
    heat: { value: 0 },
    face: { value: new T.Vector3(1, 0, 0) },
    grin: { value: 0 },
  };
  const shell = new T.Mesh(
    new T.IcosahedronGeometry(1, 24),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
uniform float time,heat;varying vec3 o,n,e;
${noise}
void main(){o=position;float throb=.012*heat*sin(time*26.+fbm(position*3.)*9.);
 vec4 v=modelViewMatrix*vec4(position*(1.012+throb),1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      fragmentShader: /* glsl */ `
uniform float time,heat,grin;uniform vec3 face;varying vec3 o,n,e;
${noise}
// Two slanted eyes and a mouth with teeth, cut into the ball like a lantern.
float mask(vec3 p){
 vec3 f=normalize(face),s=normalize(cross(f,vec3(0,1,0))),u=cross(s,f);
 float w=dot(p,f);if(w<.15)return 0.;
 vec2 q=vec2(dot(p,s),dot(p,u));q+=.02*(fbm(p*9.)-.5);
 vec2 a=vec2(abs(q.x)-.33,q.y-.2);a=mat2(.9,-.43,.43,.9)*a;
 float eye=smoothstep(.03,-.01,max(length(a*vec2(1.,1.75))-.2,a.y-.045));
 float line=q.y+.3-.55*q.x*q.x;float teeth=.055*abs(fract(q.x*6.)*2.-1.);
 float mouth=smoothstep(.02,-.01,max(abs(line)-.115+teeth,abs(q.x)-.5));
 return max(eye,mouth)*smoothstep(.15,.4,w);}
void main(){
 vec3 p=normalize(o);float wide=.018+.07*heat;
 float bend=fbm(p*5.)*.5;
 float c=crack(p*1.7+bend);float open=smoothstep(wide,0.,c);
 float fine=smoothstep(wide*.6,0.,crack(p*4.2+bend+3.))*.5*smoothstep(.3,1.,heat);
 float flow=.55+.45*fbm(p*4.+vec3(0,-time*.9,0));
 float m=mask(p)*grin;
 float cut=clamp(max(max(open,fine),m)*smoothstep(0.,.25,heat+m),0.,1.);
 float rim=pow(1.-clamp(dot(normalize(n),normalize(e)),0.,1.),3.);
 vec3 lava=heat3(cut*flow*(.62+.3*heat)+m*.2);
 float soot=smoothstep(wide*4.5,0.,c)*.5*heat*(1.-cut)+smoothstep(.0,.9,m)*(1.-cut)*.5;
 vec3 color=lava*cut*1.15+vec3(1.,.32,.06)*rim*heat*.9;
 gl_FragColor=vec4(color,clamp(cut+soot,0.,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`.replace(/heat3\(/g, "heatOf("),
    }),
  );
  // `heat` names both the ramp and the level here.
  shell.material.vertexShader = shell.material.vertexShader.replace(
    "vec3 heat(float t)",
    "vec3 heatOf(float t)",
  );
  shell.material.fragmentShader = shell.material.fragmentShader.replace(
    "vec3 heat(float t)",
    "vec3 heatOf(float t)",
  );
  shell.renderOrder = 3;
  // The cloth where it lands: folds that run away from it and a pressed bowl.
  const ring = {
    time: { value: 0 },
    strength: { value: 0 },
  };
  const ground = new T.Mesh(
    new T.PlaneGeometry(3.4, 3.4),
    new T.ShaderMaterial({
      uniforms: ring,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -10,
      vertexShader: `varying vec2 p;varying vec3 w;void main(){p=position.xy;vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
      fragmentShader: /* glsl */ `
uniform float time,strength;varying vec2 p;varying vec3 w;
${noise}
void main(){
 if(abs(w.x)>${bed.table.halfLength.toFixed(3)}||abs(w.z)>${bed.table.halfWidth.toFixed(3)})discard;
 float r=length(p),a=atan(p.y,p.x);
 float front=time*2.4,far=r-front;
 float wave=exp(-far*far*300.)*exp(-time*2.6)*smoothstep(1.65,1.1,r);
 float slope=-far*22.*wave;
 float fold=fbm(vec3(cos(a)*4.,sin(a)*4.,r*2.5));
 float ray=pow(abs(sin(a*9.+fold*7.)),7.)*smoothstep(.62,.08,r)*smoothstep(.05,.11,r)*(.4+fold);
 float bowl=smoothstep(.2,.02,r);
 float dark=clamp(bowl*.55+ray*.32+max(0.,-slope)*.55,0.,.85)*strength;
 float light=clamp(max(0.,slope)*.42+ray*.04,0.,1.)*strength;
 gl_FragColor=vec4(vec3(1.,.93,.8)*light,dark);
 #include <colorspace_fragment>
}`,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = 1;
  root.add(shell, ground);
  shell.visible = ground.visible = false;
  let last = -1,
    rolled = 0,
    // Seconds since it landed. The mark fades in four.
    tick = 9;
  const v = new T.Vector3();
  const dust = (at: T.Vector3, speed: number, size: number, life: number) => {
    const a = Math.random() * 2 * Math.PI;
    smoke.add({
      at: v.set(at.x + Math.cos(a) * 0.05, 0.015, at.z + Math.sin(a) * 0.05),
      v: new T.Vector3(
        Math.cos(a) * speed,
        0.1 + 0.3 * Math.random(),
        Math.sin(a) * speed,
      ),
      size: size * 0.35,
      grow: size,
      life,
      fire: 0,
      drag: 4.2,
      color: 0xb8ab93,
    });
  };
  return {
    // `age` in seconds, already interpolated.
    update(power: Power, age: number, white: T.Object3D, seconds: number) {
      const { hold, grow, shrink } = phases,
        ready = hold + grow;
      const passed = (t: number) => last < t && age >= t;
      if (last < 0) speak("charge", 0, white.position.x, -white.position.z);
      const { radius } = bed.table;
      const end = power.end === null ? Infinity : power.end / standard.hz;
      const leaving = age > end ? Math.max(0, 1 - (age - end) / shrink) : 1;
      uniforms.time.value = age;
      const swollen = Math.min(1, age / hold);
      uniforms.heat.value =
        (age < hold ? 0.15 + 0.6 * swollen ** 2 : age < ready ? 1 : 0.62) *
        leaving;
      uniforms.grin.value =
        T.MathUtils.smoothstep(age, hold * 0.55, hold + 0.2) * leaving;
      if (last < 0) {
        const yaw = heading(power);
        // It looks back at whoever hit it, then where it is going.
        uniforms.face.value
          .set(-Math.cos(yaw), 0.35, Math.sin(yaw))
          .normalize();
        uniforms.face.value.applyQuaternion(white.quaternion.clone().invert());
      }
      shell.visible = true;
      shell.position.copy(white.position);
      shell.quaternion.copy(white.quaternion);
      const size = white.scale.x;
      if (age < ready) {
        // It cannot contain itself. The engine still has it in the same place.
        const nerve = 0.0004 + 0.0022 * swollen ** 3;
        white.position.x += nerve * (Math.random() - 0.5) * 2;
        white.position.z += nerve * (Math.random() - 0.5) * 2;
        const puff =
          age < hold
            ? 0
            : 0.05 * Math.sin((age - hold) * 38) * (1 - (age - hold) / grow);
        white.scale.setScalar(size * (1 + puff));
        shell.position.copy(white.position);
        if (Math.random() < seconds * 30 * swollen)
          dust(white.position, 0.35, 0.05, 0.5);
      }
      shell.scale.setScalar(radius * white.scale.x);
      glow(white.position, 0xff6a24, 1.5 * uniforms.heat.value, 0.12);
      if (passed(hold)) speak("swell", 0, white.position.x, -white.position.z);
      if (passed(ready)) {
        speak("slam", 0, white.position.x, -white.position.z);
        shake(1);
        ground.position.set(white.position.x, 0.0006, white.position.z);
        tick = 0;
        for (let i = 0; i < 90; i++)
          dust(
            white.position,
            1.2 + 2.6 * Math.random(),
            0.13 + 0.16 * Math.random(),
            1 + 0.9 * Math.random(),
          );
      }
      if (age > ready) {
        const speed = Math.hypot(power.v[0], power.v[1]);
        rolled -= seconds;
        if (rolled <= 0 && leaving === 1) {
          speak("grind", 0, white.position.x, -white.position.z);
          rolled = 0.62;
        }
        shake(0.1 * Math.min(1, speed / 5) * leaving, true);
        if (Math.random() < seconds * 34 * leaving)
          dust(white.position, 0.45, 0.07, 0.9);
      }
      // The drawn time may step back a little between two deliveries.
      last = Math.max(last, age);
    },
    // The cloth takes a while to recover, also after the ball is small again.
    rest(seconds: number) {
      tick += seconds;
      ring.time.value = tick;
      ring.strength.value = Math.max(0, 1 - tick / 4) ** 1.3;
      ground.visible = ring.strength.value > 0.01;
      return ground.visible;
    },
    warm: () => {
      shell.visible = ground.visible = true;
      return () => {
        shell.visible = ground.visible = false;
      };
    },
    stop() {
      shell.visible = false;
      rolled = 0;
    },
    begin() {
      last = -1;
      tick = 9;
      ring.strength.value = 0;
    },
  };
}
