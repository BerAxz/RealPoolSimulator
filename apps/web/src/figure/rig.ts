import * as T from "three";
import type { Mesh } from "./model.js";
import type { Bone, Point } from "./sculpt.js";

const vector = (p: Point) => new T.Vector3(...p);

// Rotation whose X axis follows the direction and whose Y axis leans to side.
export function frame(direction: T.Vector3, side: T.Vector3) {
  const x = direction.clone().normalize();
  const z = x.clone().cross(side);
  if (z.lengthSq() < 1e-8)
    z.crossVectors(x, new T.Vector3(0.3, 0.5, 0.8).normalize());
  z.normalize();
  return new T.Matrix4().makeBasis(x, z.clone().cross(x), z);
}

// One draw call for a whole skinned body. The bones are placed directly from
// joint positions in the table's Z-up space.
export function rig(
  data: Mesh,
  bones: readonly Bone[],
  sides: readonly Point[],
  mirrored = false,
) {
  const geometry = new T.BufferGeometry();
  geometry.setIndex(new T.BufferAttribute(data.index, 1));
  for (const name of ["position", "normal", "color"] as const)
    geometry.setAttribute(name, new T.BufferAttribute(data[name], 3));
  for (const name of ["skinIndex", "skinWeight"] as const)
    geometry.setAttribute(name, new T.BufferAttribute(data[name], 4));
  const mesh = new T.SkinnedMesh(
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
  );
  const flip = ([x, y, z]: Point) => new T.Vector3(x, mirrored ? -y : y, z);
  const rest = bones.map(({ a, b }, i) => {
    const start = flip(a),
      span = flip(b).sub(start);
    return {
      length: span.length(),
      inverse: frame(span, flip(sides[i] ?? [0, 1, 0]))
        .setPosition(start)
        .invert(),
    };
  });
  const joints = bones.map(() => new T.Bone());
  mesh.bindMode = "detached";
  mesh.bind(
    new T.Skeleton(
      joints,
      joints.map(() => new T.Matrix4()),
    ),
    new T.Matrix4(),
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  return {
    mesh,
    // Lengths may stretch slightly instead of leaving a gap at a joint.
    set(i: number, a: T.Vector3, b: T.Vector3, side: T.Vector3, wide = 1) {
      const joint = joints[i],
        from = rest[i];
      if (!joint || !from) return;
      const span = b.clone().sub(a);
      joint.matrixWorld
        .copy(frame(span, side))
        .scale(new T.Vector3(span.length() / from.length, wide, wide))
        .setPosition(a)
        .multiply(from.inverse);
    },
  };
}
export type Rig = ReturnType<typeof rig>;
export { vector };
