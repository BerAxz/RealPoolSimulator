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
        normalMap: source.normalMap,
        vertexColors: source.vertexColors,
        side: source.side,
        transparent: source.transparent,
        opacity: source.opacity,
        depthWrite: source.depthWrite,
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
    // Flat and brighter versions of the colours of another venue.
    learn(other: Palette) {
      const hsl = { h: 0, s: 0, l: 0 };
      for (const material of Object.values(other)) {
        if (!(material instanceof T.MeshStandardMaterial)) continue;
        material.color.getHSL(hsl, T.SRGBColorSpace);
        colors.set(
          material,
          new T.Color()
            .setHSL(
              hsl.h,
              Math.min(1, hsl.s * 1.25),
              0.14 + 0.82 * hsl.l,
              T.SRGBColorSpace,
            )
            .getHex(),
        );
      }
    },
    // The same colours as the materials that move.
    match(other: Palette) {
      for (const key of Object.keys(m) as (keyof Palette)[]) {
        const color = colors.get(m[key] as T.Material);
        if (color !== undefined) colors.set(other[key] as T.Material, color);
      }
    },
    // The realistic material of a mesh, whatever it shows now.
    source: (o: T.Mesh | T.Line) =>
      (originals.get(o as T.Mesh) ?? o.material) as T.Material,
    // Another material for one mesh, in the look that is on.
    wear(mesh: T.Mesh, source: T.Material, on: boolean) {
      originals.set(mesh, source);
      mesh.material = on ? toon(source) : source;
    },
    forget(source: T.Material) {
      swaps.get(source)?.dispose();
      swaps.delete(source);
      colors.delete(source);
    },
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
