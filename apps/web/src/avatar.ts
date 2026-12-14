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
  const cap = part(dark),
    visor = part(dark);
  const shoes = [part(dark), part(dark)],
    hands = [part(skin), part(skin)];
  const limbs = [
    part(dark),
    part(dark),
    part(shirt),
    part(skin),
    part(shirt),
    part(skin),
    part(skin),
    part(dark),
    part(dark),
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
    link(6, shoulder, head.position, 0.07);
    cap.position.copy(head.position);
    cap.position.z += 0.065;
    cap.scale.set(0.105, 0.103, 0.076);
    visor.position.copy(cap.position).addScaledVector(axis, 0.094);
    visor.rotation.z = body.yaw;
    visor.scale.set(0.082, 0.096, 0.013);
    for (const sign of [-1, 1]) {
      const base = hip.clone().addScaledVector(side, sign * 0.105);
      const foot = base.clone().addScaledVector(side, sign * 0.08);
      foot.z = -0.72;
      const index = sign < 0 ? 0 : 1;
      const knee = base
        .clone()
        .lerp(foot, 0.5)
        .addScaledVector(axis, 0.09 * lean);
      link(index, base, knee, 0.097);
      link(7 + index, knee, foot, 0.074);
      const shoe = shoes[index];
      if (shoe) {
        shoe.position.copy(foot).addScaledVector(axis, 0.042);
        shoe.scale.set(0.136, 0.06, 0.045);
        shoe.rotation.z = body.yaw;
      }
      const joint = shoulder.clone().addScaledVector(side, sign * 0.17);
      // The bridge stays fixed as the grip travels along the shaft.
      const grip = Math.min(
        1.26,
        hip.distanceTo(tip) + Math.max(view.stroke, -0.16),
      );
      const hand = tip
        .clone()
        .addScaledVector(axis, sign > 0 ? -0.34 - view.stroke : -grip);
      const palm = hands[index];
      if (palm) {
        palm.position.copy(hand);
        palm.position.z += sign > 0 ? -0.018 : 0;
        palm.scale.set(0.067, 0.041, 0.038);
        palm.rotation.z = body.yaw;
      }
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
