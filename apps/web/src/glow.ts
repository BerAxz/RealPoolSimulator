import * as T from "three";

// The own lights of a place: x, y, z, colour, strength and how far they reach.
export type Lamp = readonly [number, number, number, number, number, number];
const most = 10;
// Many small lights without the cost of those of Three.js: only the diffuse
// part and a soft highlight, worked out in the material. The corners of the
// room get darker too, as light hardly reaches them.
export function glow(
  lamps: readonly Lamp[],
  room: T.Object3D,
  // Half of its size, and the height of floor and ceiling.
  size: readonly [number, number, number, number],
) {
  const at = Array.from({ length: most }, () => new T.Vector4(0, 0, 0, 1)),
    tint = Array.from({ length: most }, () => new T.Color(0));
  room.updateWorldMatrix(true, false);
  const v = new T.Vector3();
  for (const [i, [x, y, z, color, power, reach]] of lamps.entries()) {
    room.localToWorld(v.set(x, y, z));
    at[i]?.set(v.x, v.y, v.z, reach);
    tint[i]?.set(color).multiplyScalar(power);
  }
  const lift = room.localToWorld(v.set(0, 0, 0)).y;
  const uniforms = {
    lampAt: { value: at },
    lampTint: { value: tint },
    hall: {
      value: new T.Vector4(size[0], size[1], size[2] + lift, size[3] + lift),
    },
  };
  return (material: T.Material) => {
    if (!(material instanceof T.MeshStandardMaterial)) return;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec4 lampAt[${most}];uniform vec3 lampTint[${most}];uniform vec4 hall;`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
{
 mat3 back=transpose(mat3(viewMatrix));
 vec3 spot=cameraPosition-back*vViewPosition,face=back*normal,eye=normalize(cameraPosition-spot);
 vec3 lamplight=vec3(0.),shine=vec3(0.);
 float sharp=mix(90.,4.,material.roughness);
 for(int i=0;i<${most};i++){
  vec3 d=lampAt[i].xyz-spot;float r=length(d),k=clamp(1.-r/lampAt[i].w,0.,1.);
  if(k<=0.)continue;
  d/=r;k*=k/(.12+r*r*.9);
  lamplight+=lampTint[i]*k*max(0.,dot(face,d)*.85+.15);
  shine+=lampTint[i]*k*pow(max(0.,dot(face,normalize(d+eye))),sharp)*(1.-material.roughness)*step(0.,dot(face,d));
 }
 vec3 near=vec3(hall.x-abs(spot.x),hall.y-abs(spot.z),min(spot.y-hall.z,hall.w-spot.y));
 vec3 side=1.-abs(vec3(face.x,face.z,face.y));
 vec3 shut=1.-.5*side*exp(-max(near,0.)/.22);
 float corner=shut.x*shut.y*shut.z;
 reflectedLight.indirectDiffuse*=corner;reflectedLight.directDiffuse*=corner;
 reflectedLight.directDiffuse+=lamplight*corner*BRDF_Lambert(material.diffuseColor);
 reflectedLight.directSpecular+=shine*mix(vec3(.05),material.specularColor,.8);
}`,
        );
    };
    material.customProgramCacheKey = () => "lamps";
    material.needsUpdate = true;
  };
}
