import * as T from "three";
import type { BotView } from "./opponent.js";

// Articulated, unnumbered practice mannequin in the table's Z-up space.
export function avatar(parent: T.Group) {
  const root = new T.Group();
  parent.add(root);
  const shirt = new T.MeshStandardMaterial({ color: 0x244c57, roughness: 0.8 });
  const dark = new T.MeshStandardMaterial({ color: 0x182128 });
  const skin = new T.MeshStandardMaterial({ color: 0xb88c73 });
  const sphere = new T.SphereGeometry(1, 20, 16);
  function part(material: T.Material) {
    const mesh = new T.Mesh(sphere, material);
    root.add(mesh);
    return mesh;
  }
  const head = part(skin),
    torso = part(shirt);
  const limbs = [
    part(dark),
    part(dark),
    part(shirt),
    part(skin),
    part(shirt),
    part(skin),
  ];
  const z = new T.Vector3(0, 0, 1);
  function link(i: number, a: T.Vector3, b: T.Vector3, r: number) {
    const mesh = limbs[i];
    if (!mesh) return;
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.scale.set(r, r, a.distanceTo(b) / 2 + r * 0.5);
    mesh.quaternion.setFromUnitVectors(z, b.clone().sub(a).normalize());
  }
  return (view?: BotView) => {
    root.visible = !!view;
    if (!view) return;
    const { body, cue, lean } = view;
    const axis = new T.Vector3(...cue.direction);
    const tip = new T.Vector3(...cue.center);
    const side = new T.Vector3(-Math.sin(body.yaw), Math.cos(body.yaw), 0);
    const hip = new T.Vector3(body.x, body.y, 0.19);
    const shoulder = hip.clone().addScaledVector(axis, 0.43 * lean);
    shoulder.z = 0.74 - 0.24 * lean;
    torso.position.lerpVectors(hip, shoulder, 0.5);
    torso.scale.set(0.21, 0.15, hip.distanceTo(shoulder) / 2 + 0.07);
    torso.quaternion.setFromUnitVectors(
      z,
      shoulder.clone().sub(hip).normalize(),
    );
    head.position.copy(shoulder).addScaledVector(axis, 0.19 * lean);
    head.position.z += 0.17 - 0.1 * lean;
    head.scale.set(0.093, 0.091, 0.12);
    for (const sign of [-1, 1]) {
      const base = hip.clone().addScaledVector(side, sign * 0.105);
      const foot = base.clone().addScaledVector(side, sign * 0.08);
      foot.z = -0.72;
      link(sign < 0 ? 0 : 1, base, foot, 0.091);
      const joint = shoulder.clone().addScaledVector(side, sign * 0.17);
      const hand = tip.clone().addScaledVector(axis, sign > 0 ? -0.32 : -1.22);
      const elbow = joint
        .clone()
        .lerp(hand, 0.5)
        .addScaledVector(side, sign * 0.12);
      elbow.z += sign > 0 ? -0.08 : 0.12;
      const n = sign > 0 ? 2 : 4;
      link(n, joint, elbow, 0.057);
      link(n + 1, elbow, hand, 0.039);
    }
  };
}
