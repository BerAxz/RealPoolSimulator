import { attach, sculpt, type Bone, type Mold } from "./sculpt.js";

export interface Part {
  mold: Mold;
  color: number;
  bones: number[];
  soft: number;
  // Baked once in bind space. No extra material, texture or shader pass.
  shade?: (x: number, y: number, z: number, nz: number) => number;
}
export interface Mesh {
  position: Float32Array<ArrayBuffer>;
  normal: Float32Array<ArrayBuffer>;
  color: Float32Array<ArrayBuffer>;
  skinWeight: Float32Array<ArrayBuffer>;
  skinIndex: Uint16Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}
const linear = (color: number, shift: number) => {
  const c = ((color >> shift) & 255) / 255;
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
// All the parts of a body in one mesh. No Three.js here: it runs in a worker.
export function assemble(parts: Part[], bones: Bone[], mirrored = false): Mesh {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    index: number[] = [],
    skinIndex: number[] = [],
    skinWeight: number[] = [];
  for (const part of parts) {
    const mesh = sculpt(part.mold),
      skin = attach(mesh.position, bones, part.bones, part.soft);
    const base = position.length / 3,
      tint = [16, 8, 0].map((shift) => linear(part.color, shift));
    for (const n of mesh.position) position.push(n);
    for (const n of mesh.normal) normal.push(n);
    for (const n of mesh.index) index.push(base + n);
    for (const n of skin.skinIndex) skinIndex.push(n);
    for (const n of skin.skinWeight) skinWeight.push(n);
    for (let i = 0; i < mesh.position.length; i += 3) {
      const light =
        part.shade?.(
          mesh.position[i] ?? 0,
          mesh.position[i + 1] ?? 0,
          mesh.position[i + 2] ?? 0,
          mesh.normal[i + 2] ?? 0,
        ) ?? 1;
      for (const c of tint) color.push(c * light);
    }
  }
  if (mirrored) {
    for (let i = 1; i < position.length; i += 3) {
      position[i] = -(position[i] ?? 0);
      normal[i] = -(normal[i] ?? 0);
    }
    index.reverse();
  }
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    color: new Float32Array(color),
    skinWeight: new Float32Array(skinWeight),
    skinIndex: new Uint16Array(skinIndex),
    index: new Uint32Array(index),
  };
}
