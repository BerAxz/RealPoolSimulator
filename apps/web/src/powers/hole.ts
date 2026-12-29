import { standard } from "@rps/physics";
import * as T from "three";
import { bed } from "../bed.js";
import { type Act, clock, decal, film, smooth } from "./kit.js";
import type { Tools } from "./show.js";

const rim = 0.052;
// The white falls into itself. Behind the shadow the picture is bent as a mass
// would bend the light, so the table and the balls curve round it.
export function hole({ root, sparks, speak, shake, glow }: Tools): Act {
  const time = { value: 0 },
    level = { value: 0 },
    mass = { value: 0 },
    pulse = { value: 9 };
  const size = new T.Vector2();
  let seen = new T.FramebufferTexture(1, 1);
  const picture = { value: seen as T.Texture },
    screen = { value: new T.Vector2(1, 1) };
  const lens = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { picture, screen, mass, wide: { value: 0.36 } },
      vertexShader: `uniform float wide;varying vec2 p;varying vec2 half2;void main(){p=position.xy;
 vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec4 v=c;v.xy+=position.xy*wide;gl_Position=projectionMatrix*v;
 half2=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*wide/-c.z*.5;}`,
      fragmentShader: `uniform sampler2D picture;uniform vec2 screen;uniform float mass;varying vec2 p;varying vec2 half2;void main(){
 float r=length(p);if(r>1.)discard;vec2 uv=gl_FragCoord.xy/screen;
 // Deflection falls with the distance, as for a point mass.
 float bend=mass*.034/max(r*r,.012)*smoothstep(1.,.45,r);
 float turn=mass*.5*pow(1.-r,3.);vec2 q=p*(1.-bend);q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
 vec2 d=(q-p)*half2;vec3 c;c.r=texture2D(picture,uv+d*1.03).r;c.g=texture2D(picture,uv+d).g;c.b=texture2D(picture,uv+d*.97).b;
 gl_FragColor=vec4(c*(1.-.35*mass*smoothstep(.55,.1,r)),1.);}`,
    }),
  );
  lens.renderOrder = 20;
  lens.frustumCulled = false;
  lens.onBeforeRender = (gpu) => {
    gpu.getDrawingBufferSize(size);
    if (seen.image.width !== size.x || seen.image.height !== size.y) {
      seen.dispose();
      seen = new T.FramebufferTexture(size.x, size.y);
      // The canvas has no opacity to copy.
      seen.format = T.RGBFormat;
      seen.internalFormat = "RGB8";
      picture.value = seen;
      screen.value.copy(size);
    }
    gpu.copyFramebufferToTexture(seen);
  };
  const dark = new T.Mesh(
    new T.SphereGeometry(rim, 48, 32),
    film(
      { time, level },
      `varying vec3 n,e;void main(){vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      `uniform float time,level;varying vec3 n,e;void main(){float k=1.-abs(dot(normalize(n),normalize(e)));
 float ring=smoothstep(.62,.93,k);gl_FragColor=vec4((vec3(1.,.72,.4)*ring*ring*2.4+vec3(1.)*pow(ring,8.)*1.4)*level,1.);}`,
    ),
  );
  dark.renderOrder = 22;
  // Matter on its way in: hotter inside and brighter on the side that comes
  // towards the eye.
  const plate = (wide: number, tilt: number, strength: number) => {
    const g = new T.RingGeometry(rim * 1.12, wide, 96, 12);
    const m = new T.Mesh(
      g,
      film(
        { time, level, wide: { value: wide }, strength: { value: strength } },
        `varying vec2 q;varying vec3 e,s;void main(){q=position.xy;vec4 v=modelViewMatrix*vec4(position,1.);e=normalize(-v.xyz);
 s=normalize(normalMatrix*vec3(-position.y,position.x,0.));gl_Position=projectionMatrix*v;}`,
        `uniform float time,level,wide,strength;varying vec2 q;varying vec3 e,s;void main(){
 float r=length(q),a=atan(q.y,q.x);float k=(r-${(rim * 1.12).toFixed(4)})/(wide-${(rim * 1.12).toFixed(4)});
 float spin=time*(5.+2.2/max(k+.18,.1));float lane=a*2.-spin;
 float n=fbm(vec3(cos(a-spin*.5)*3.,sin(a-spin*.5)*3.,k*9.));float fine=fbm(vec3(cos(a-spin*.4)*2.,sin(a-spin*.4)*2.,k*34.));
 float body=smoothstep(0.,.05,k)*pow(1.-k,1.5)*(.25+1.2*n)*(.45+fine*1.1);
 float near=pow(1.+.62*dot(normalize(s),e),2.6);float t=clamp((1.-k)*.95*(.5+n)+.12,0.,1.);
 vec3 c=mix(heat(t),vec3(.62,.72,1.35)*(t+.2),smoothstep(.55,.0,k)*.35);
 gl_FragColor=vec4(c*body*near*level*strength*2.3,clamp(body*level*.8,0.,.9));}`,
        { side: T.DoubleSide },
      ),
    );
    m.rotation.set(-Math.PI / 2 + tilt, tilt * 0.6, 0);
    m.renderOrder = 23;
    return m;
  };
  const disc = plate(0.25, 0.2, 1),
    halo = plate(0.13, 1.35, 0.55);
  const cloth = decal(
    { time, level, pulse },
    `uniform float time,level,pulse;void main(){float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
 float swirl=fbm(vec3(cos(a+log(r+.05)*2.6+time*1.7)*3.,sin(a+log(r+.05)*2.6+time*1.7)*3.,r*3.));
 float pull=smoothstep(1.,.1,r);float lines=smoothstep(.5,.68,swirl)*pull;
 float shade=clamp(pull*pull*1.05+lines*.3,0.,.96)*level;
 float d=r-pulse*1.7;float wave=exp(-d*d*190.)*smoothstep(.65,0.,pulse);
 gl_FragColor=vec4(vec3(.42,.2,.95)*lines*level*.32+vec3(.75,.6,1.)*wave*.9,clamp(shade+wave*.25,0.,1.));}`,
    1.5,
  );
  // Before it opens, the white already drags a skin of darkness.
  const veil = new T.Mesh(
    new T.SphereGeometry(1, 40, 24),
    film(
      { time },
      `varying vec3 o,n,e;void main(){o=position;vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
      `uniform float time;varying vec3 o,n,e;void main(){float k=1.-abs(dot(normalize(n),normalize(e)));
 float f=fbm(o*2.4+vec3(time*1.8,0.,time));float cover=smoothstep(.34,.6,f+k*.25);
 gl_FragColor=vec4(vec3(.55,.25,1.3)*(pow(k,2.5)*1.4+smoothstep(.09,0.,abs(f-.46+k*.2))*.7),cover*.94);}`,
    ),
  );
  veil.renderOrder = 4;
  const core = new T.Group();
  core.add(lens, dark, disc, halo);
  root.add(core, cloth, veil);
  core.visible = cloth.visible = veil.visible = false;
  const moment = clock(),
    v = new T.Vector3(),
    o = new T.Vector3();
  let ended = false,
    playing = false,
    asked = false,
    // What is left of it once it closes: a point that still weighs.
    kept = 0;
  return {
    linger(t) {
      if (playing) return;
      asked = true;
      core.position.set(t.x, 0.11, -t.y);
      cloth.position.set(t.x, 0.0007, -t.y);
    },
    begin() {
      playing = true;
      kept = 0;
      cloth.scale.setScalar(1);
      moment.reset();
      ended = false;
    },
    update(power, age, white, seconds, meshOf) {
      time.value = age;
      const p = white.position,
        mark = power.marks[0];
      if (moment.fresh) speak("charge", 0, p.x, -p.z);
      const opened = mark ? mark.age / standard.hz : Infinity,
        open = age - opened,
        end = power.end === null ? Infinity : power.end / standard.hz;
      const on =
        open < 0
          ? 0
          : smooth(open, 0, 0.45) * (1 - smooth(age, end, end + 0.22));
      veil.visible = open < 0.1 && white.visible;
      veil.position.copy(p);
      veil.quaternion.copy(white.quaternion);
      veil.scale.setScalar(bed.table.radius * 1.04 * smooth(age, 0, 0.3));
      core.visible = on > 0.01;
      level.value = on;
      if (!mark || open < 0) {
        glow(p, 0x7a45ff, 1.1, 0.15);
        moment.keep(age);
        return;
      }
      const breath = 1 + 0.03 * Math.sin(age * 21);
      core.position.set(mark.x, 0.075, -mark.y);
      cloth.position.set(mark.x, 0.0007, -mark.y);
      cloth.visible = true;
      core.scale.setScalar(on * breath);
      mass.value = on;
      if (age < end) white.visible = false;
      glow(core.position, 0xffa45c, 2.6 * on, 0.16);
      shake(0.24 * on, true);
      if (moment.passed(age, opened)) {
        speak("drone", 0, mark.x, mark.y);
        pulse.value = 9;
        shake(0.7);
      }
      // What falls is stretched along the way, more the closer it is.
      const from = v.set(mark.x, bed.table.radius, -mark.y).clone();
      if (age < end)
        for (let id = 1; id < 29; id++) {
          const mesh = meshOf(id);
          if (!mesh?.visible) continue;
          const d = o.subVectors(from, mesh.position),
            far = d.length();
          if (far > 0.3 || far < 1e-4) continue;
          const pull = (1 - far / 0.3) ** 2 * on;
          mesh.quaternion.premultiply(
            new T.Quaternion().setFromAxisAngle(
              new T.Vector3(0, 1, 0),
              pull * 0.3,
            ),
          );
          // Its axes are turned, so the stretch is given in its own space.
          const own = d
            .normalize()
            .applyQuaternion(mesh.quaternion.clone().invert());
          mesh.scale.set(
            1 + pull * (1.5 * own.x * own.x - 0.32),
            1 + pull * (1.5 * own.y * own.y - 0.32),
            1 + pull * (1.5 * own.z * own.z - 0.32),
          );
        }
      for (let i = 0; i < 3; i++)
        if (age < end && Math.random() < seconds * 60) {
          const a = Math.random() * 6.283,
            r = 0.3 + 0.25 * Math.random();
          sparks.add(
            v.set(
              mark.x + r * Math.cos(a),
              0.02 + 0.2 * Math.random(),
              -mark.y + r * Math.sin(a),
            ),
            o.set(
              -1.1 * Math.cos(a) - 0.9 * Math.sin(a),
              0.1,
              -1.1 * Math.sin(a) + 0.9 * Math.cos(a),
            ),
            0xd9b0ff,
            0.0018,
            0.35,
            0,
          );
        }
      if (age >= end && !ended) {
        ended = true;
        speak("implode", 0, mark.x, mark.y);
        shake(1);
        pulse.value = 0;
        for (let i = 0; i < 60; i++)
          sparks.add(
            core.position,
            v
              .randomDirection()
              .multiplyScalar(1.2 + 2 * Math.random())
              .setY(1.2 * Math.random()),
            i % 3 ? 0xffc48a : 0xbda0ff,
            0.003,
            0.7,
          );
      }
      moment.keep(age);
    },
    // It leaves nothing: what crosses the edge does not come back.
    took(_, at) {
      speak("gulp", 0, at.x, -at.z);
      shake(0.35);
      for (let i = 0; i < 12; i++)
        sparks.add(
          at,
          v.randomDirection().multiplyScalar(0.7).setY(0.5),
          0xffb36b,
          0.0025,
          0.4,
          2,
        );
      return true;
    },
    rest(seconds) {
      pulse.value += seconds;
      if (!playing) {
        kept += (Number(asked) - kept) * (1 - Math.exp(-seconds * 2.2));
        asked = false;
        core.visible = kept > 0.02;
        if (core.visible) {
          time.value += seconds;
          const breath = 1 + 0.08 * Math.sin(time.value * 3);
          core.scale.setScalar(0.42 * kept * breath);
          mass.value = 0.5 * kept;
          level.value = Math.max(
            0.62 * kept,
            level.value * Math.exp(-seconds * 5),
          );
          cloth.visible = true;
          if (pulse.value > 0.9) cloth.scale.setScalar(0.52);
          return true;
        }
      }
      if (!core.visible) level.value *= Math.exp(-seconds * 5);
      cloth.visible &&= level.value > 0.01 || pulse.value < 0.9;
      return cloth.visible;
    },
    stop() {
      // Few frames may leave none for the moment in which it closes.
      if (playing && cloth.visible && !ended)
        speak("implode", 0, cloth.position.x, -cloth.position.z);
      ended = true;
      playing = false;
      core.visible = veil.visible = false;
    },
    warm() {
      core.visible = cloth.visible = veil.visible = true;
      return () => {
        core.visible = cloth.visible = veil.visible = false;
      };
    },
    dispose() {
      seen.dispose();
      for (const m of [lens, dark, disc, halo, cloth, veil]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
