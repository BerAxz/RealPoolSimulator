// One material for the whole figure. Each vertex says how rough it is and
// which fine pattern it has: pores, weave, wool, silk, hair or leather.
import * as T from "three";

export function flesh() {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 finish;\nvarying vec3 vFinish;\nvarying vec3 vRest;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFinish = finish;\nvRest = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vFinish;
varying vec3 vRest;
float grainHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float grainNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(grainHash(i), grainHash(i + vec3(1,0,0)), f.x),
        mix(grainHash(i + vec3(0,1,0)), grainHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(grainHash(i + vec3(0,0,1)), grainHash(i + vec3(1,0,1)), f.x),
        mix(grainHash(i + vec3(0,1,1)), grainHash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
// Height of the fine pattern, in metres, fading before it can shimmer.
float grainHeight(vec3 p, float kind, float wide) {
  if (kind < 0.5) return 0.0;
  if (kind < 1.5) {
    float k = 1.0 - smoothstep(0.0003, 0.0012, wide);
    return k * (0.0001 * grainNoise(p * 1700.0) + 0.0001 * grainNoise(p * 700.0));
  }
  if (kind < 2.5) {
    float k = 1.0 - smoothstep(0.0003, 0.0009, wide);
    float u = p.y * 1.0 + p.x, v = p.z;
    return k * 0.00005 * (sin(u * 5200.0) + sin(v * 5200.0)) + 0.0004 * grainNoise(p * 130.0);
  }
  if (kind < 3.5 || kind > 6.5) {
    float k = 1.0 - smoothstep(0.0004, 0.0013, wide);
    return k * 0.00011 * sin((p.y + p.x + p.z) * 3300.0) + k * 0.00022 * grainNoise(p * 1300.0) + 0.0003 * grainNoise(p * 160.0);
  }
  if (kind < 4.5) return 0.00006 * grainNoise(vec3(p.xy * 260.0, p.z * 1500.0));
  if (kind < 5.5) return 0.0;
  float k = 1.0 - smoothstep(0.0004, 0.0014, wide);
  return k * 0.0003 * grainNoise(p * 700.0) + 0.0002 * grainNoise(p * 220.0);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  float kind = floor(vFinish.y + 0.5);
  if (kind > 6.5) {
    float wide = max(length(dFdx(vRest)), length(dFdy(vRest)));
    if (kind < 7.5) {
      // Chalk stripes, one every thirteen millimetres.
      float d = abs(fract(vRest.y / 0.013) - 0.5) * 0.013;
      float line = 1.0 - smoothstep(0.0003, 0.0007 + wide, abs(d));
      diffuseColor.rgb += vec3(0.055) * line * (0.6 + 0.4 * sin(vRest.z * 2600.0)) * (0.0009 / (0.0009 + wide));
    } else {
      // Tweed: broken twill with a faint window.
      float k = 1.0 - smoothstep(0.0006, 0.0022, wide);
      float bone = sin((abs(fract(vRest.y / 0.024) - 0.5) * 0.048 + vRest.z + vRest.x * 0.5) * 1900.0);
      vec2 cell = abs(fract(vec2(vRest.y, vRest.z) / 0.046) - 0.5) * 0.046;
      float window = 1.0 - smoothstep(0.0004, 0.001 + wide, min(cell.x, cell.y));
      diffuseColor.rgb *= 1.0 + 0.28 * k * bone;
      diffuseColor.rgb += diffuseColor.rgb * 0.55 * window * (0.001 / (0.001 + wide));
    }
  }
}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = vFinish.x;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  float kind = floor(vFinish.y + 0.5);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 rx = dFdx(vRest), ry = dFdy(vRest);
  float wide = max(length(rx), length(ry));
  // Across the room a pixel covers more than the pattern: nothing to compute.
  float near = 1.0 - smoothstep(0.0012, 0.0022, wide);
  if (near > 0.0 && kind > 0.5) {
    float h = grainHeight(vRest, kind, wide);
    float hx = grainHeight(vRest + rx, kind, wide) - h;
    float hy = grainHeight(vRest + ry, kind, wide) - h;
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * near * (hx * r1 + hy * r2);
    normal = normalize(max(abs(det), 1e-12) * normal - grad);
  }
}`,
      )
      .replace(
        "#include <lights_physical_pars_fragment>",
        T.ShaderChunk.lights_physical_pars_fragment.replace(
          "reflectedLight.directDiffuse += irradiance *",
          `if (vFinish.y > 0.5 && vFinish.y < 1.5) {
		// Under the skin the light goes a little further than the surface.
		float raw = dot(geometryNormal, directLight.direction);
		vec3 wrap = vec3(0.24, 0.09, 0.05);
		irradiance = saturate((raw + wrap) / ((1.0 + wrap) * (1.0 + wrap))) * directLight.color;
	}
	reflectedLight.directDiffuse += irradiance *`,
        ),
      )
      .replace(
        "#include <aomap_fragment>",
        `{
  float kind = floor(vFinish.y + 0.5);
  float o = vFinish.z;
  float facing = saturate(dot(normal, normalize(vViewPosition)));
  reflectedLight.indirectDiffuse *= o;
  reflectedLight.indirectSpecular *= o * o;
  reflectedLight.directDiffuse *= mix(1.0, o, 0.55);
  reflectedLight.directSpecular *= mix(1.0, o, 0.75);
  if (kind > 0.5 && kind < 1.5) {
    // Light that enters the skin comes out red, more so in creases.
    vec3 warm = vec3(1.0, 0.36, 0.22);
    reflectedLight.indirectDiffuse *= mix(vec3(1.0) , vec3(1.16, 0.95, 0.9), 1.0 - o);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * warm * 0.07 * pow(1.0 - facing, 2.0) * o;
  } else if ((kind > 1.5 && kind < 4.5) || kind > 6.5) {
    // Loose fibres catch the light at the edge of the cloth.
    float rim = pow(1.0 - facing, 3.0);
    float amount = kind < 2.5 ? 0.16 : kind > 3.5 && kind < 4.5 ? 0.12 : 0.3;
    reflectedLight.indirectDiffuse += (diffuseColor.rgb * 0.8 + 0.03) * amount * rim * o * 1.4;
  }
}`,
      );
  };
  material.customProgramCacheKey = () => "figure-flesh";
  return material;
}
