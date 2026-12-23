import * as T from "three";
import type { Palette } from "./materials.js";

// Flat, saturated materials without reflections, grain or shadow maps. Only
// the presentation changes: geometry and physics stay untouched.
export function cartoon(m: Palette) {
  const steps = new T.DataTexture(
    new Uint8Array([120, 205, 255]),
    3,
    1,
    T.RedFormat,
  );
  steps.minFilter = steps.magFilter = T.NearestFilter;
  steps.needsUpdate = true;
  const colors = new Map<T.Material, number>([
    [m.felt, 0x19b98b],
    [m.rubber, 0x0f9a78],
    [m.oak, 0xe07b39],
    [m.wood, 0xa9502c],
    [m.panel, 0x4b3b80],
    [m.wall, 0x7566c4],
    [m.floor, 0xd99a5b],
    [m.dark, 0x2d2a4a],
    [m.leather, 0x37305e],
    [m.black, 0x1b1836],
    [m.brass, 0xffc845],
    [m.ivory, 0xfff3d1],
    [m.metal, 0x7f86b5],
  ]);
  const swaps = new Map<T.Material, T.Material>();
  const originals = new WeakMap<T.Mesh, T.Material>();
  const outline = new T.MeshBasicMaterial({
    color: 0x141027,
    side: T.BackSide,
  });
  function toon(source: T.Material) {
    if (!(source instanceof T.MeshStandardMaterial)) return source;
    let next = swaps.get(source);
    if (!next) {
      const flat = colors.get(source);
      next = new T.MeshToonMaterial({
        color: flat ?? source.color,
        map: flat === undefined ? source.map : null,
        gradientMap: steps,
        vertexColors: source.vertexColors,
        polygonOffset: source.polygonOffset,
        polygonOffsetFactor: source.polygonOffsetFactor,
        polygonOffsetUnits: source.polygonOffsetUnits,
      });
      swaps.set(source, next);
    }
    return next;
  }
  return {
    outline,
    apply(scene: T.Object3D, on: boolean) {
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
        const source = originals.get(o) ?? o.material;
        originals.set(o, source);
        o.material = on ? toon(source) : source;
      });
    },
    dispose() {
      for (const material of swaps.values()) material.dispose();
      outline.dispose();
      steps.dispose();
    },
  };
}
