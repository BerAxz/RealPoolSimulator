import * as T from "three";

// The own lights of a place: x, y, z, colour, strength and how far they reach.
export type Lamp = readonly [number, number, number, number, number, number];
// Many small lights without the cost of those of Three.js: only the diffuse
// part and a soft highlight, worked out in the material. The corners of the
// room get darker too, as light hardly reaches them.
export function glow(
  lamps: readonly Lamp[],
  room: T.Object3D,
  // Half of its size, and the height of floor and ceiling.
  size: readonly [number, number, number, number],
  // Where drawing is slow, their average instead of each one.
  plain: () => boolean,
) {
  const most = lamps.length,
    at = lamps.map(() => new T.Vector4()),
    tint = lamps.map(() => new T.Color());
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
  // Their mean over the walls, by eye.
  const mean = new T.Color(0);
  for (const c of tint) mean.add(c);
  mean.multiplyScalar(0.04);
  return (material: T.Material) => {
    if (!(material instanceof T.MeshStandardMaterial)) return;
    // A highlight that nobody would see on something rough is not worked out.
    const polished = () =>
      !plain() && (material.roughness < 0.6 || !!material.roughnessMap);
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
 mat3 back=mat3(viewMatrix);
 vec3 spot=cameraPosition-vViewPosition*back,face=normal*back;
 vec3 lamplight=vec3(0.),shine=vec3(0.);
 ${polished() ? "vec3 eye=normalize(cameraPosition-spot);float sharp=mix(90.,4.,material.roughness);" : ""}
 ${plain() ? `lamplight=vec3(${mean.toArray().map((x) => x.toFixed(4))});` : ""}
 for(int i=0;i<${plain() ? 0 : most};i++){
  vec3 d=lampAt[i].xyz-spot;float q=dot(d,d),w=lampAt[i].w;
  if(q<w*w){
   float r=sqrt(q),k=1.-r/w;
   d/=r;k*=k/(.12+q*.9);
   lamplight+=lampTint[i]*(k*max(0.,dot(face,d)*.85+.15));
   ${polished() ? "shine+=lampTint[i]*(k*pow(max(0.,dot(face,normalize(d+eye))),sharp)*step(0.,dot(face,d)));" : ""}
  }
 }
 vec3 near=vec3(hall.x-abs(spot.x),hall.y-abs(spot.z),min(spot.y-hall.z,hall.w-spot.y));
 vec3 side=1.-abs(vec3(face.x,face.z,face.y));
 vec3 shut=1.-.5*side*exp(-max(near,0.)/.22);
 float corner=shut.x*shut.y*shut.z;
 reflectedLight.indirectDiffuse*=corner;reflectedLight.directDiffuse*=corner;
 reflectedLight.directDiffuse+=lamplight*corner*BRDF_Lambert(material.diffuseColor);
 ${polished() ? "reflectedLight.directSpecular+=shine*(1.-material.roughness)*mix(vec3(.05),material.specularColor,.8);" : ""}
}`,
        );
    };
    material.customProgramCacheKey = () =>
      `${plain() ? `lamps${mean.getHexString()}` : `lamps${most}`}${polished()}`;
    material.needsUpdate = true;
  };
}
