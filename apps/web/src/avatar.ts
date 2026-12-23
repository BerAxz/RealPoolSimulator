import type { Ball } from "@rps/physics";
import * as T from "three";
import { bones, limb, references, size, sleeveBones } from "./figure/body.js";
import { frame, rig, type Rig } from "./figure/rig.js";
import type { Workshop } from "./figure/workshop.js";
import { hand, pose } from "./figure/hand.js";
import {
  bend,
  bridgeHand,
  type FigureView,
  floor,
  type Gait,
  stance,
  up,
} from "./figure/stance.js";
import type { PlayerView } from "./player/control.js";
import type { Shapes } from "./shapes.js";
import { bridge, cue } from "./table.js";

const ease = (t: number) => t * t * (3 - 2 * t);
const approach = (from: number, to: number, step: number) =>
  from + Math.max(-step, Math.min(step, to - from));
type Finish = (group: T.Object3D) => void;
function discard(mesh: Rig["mesh"]) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.skeleton.dispose();
  mesh.material.dispose();
}

// The other player or the bot: walks, looks, bends over the cue and strikes.
export function avatar(
  s: Shapes,
  shop: Workshop,
  shadow: T.Material,
  finish: Finish,
) {
  const root = new T.Group();
  root.visible = false;
  s.root.add(root);
  const shapes = Object.create(s) as Shapes;
  shapes.root = root;
  const stick = cue(shapes),
    rest = bridge(shapes);
  const spot = s.plane(shadow, 0, 0, floor + 0.004, 0.95, 0.75);
  root.add(spot);
  let built: { body: Rig; left: Rig; right: Rig } | undefined,
    worn = -1;
  // Keeps the previous figure until every piece of the new one is ready.
  function dress(outfit: number) {
    if (built && worn === outfit) return;
    const figure = shop.get("body", outfit),
      left = shop.get("far-left", outfit),
      right = shop.get("far-right", outfit);
    if (!figure || !left || !right) return;
    for (const { mesh } of Object.values(built ?? {})) discard(mesh);
    built = {
      body: rig(figure, bones, references),
      left: hand(left, false),
      right: hand(right, true),
    };
    worn = outfit;
    for (const { mesh } of Object.values(built)) root.add(mesh);
    finish(root);
  }
  const gait: Gait = { lean: 0, closed: 0, phase: 0, pace: 0, heading: 0 };
  // Steps taken beside the player's own position to reach the cue.
  const aside = new T.Vector3(),
    drift = new T.Vector3();
  let detour = 0,
    progress = 0,
    before: FigureView | undefined,
    aimed: FigureView | undefined;
  return {
    // Returns whether the figure still has to move without new data.
    update(
      view: FigureView | undefined,
      seconds: number,
      eye: readonly [number, number, number] | undefined,
      balls: readonly Ball[],
    ) {
      root.visible = !!view;
      if (!view) {
        before = aimed = undefined;
        progress = detour = 0;
        aside.set(0, 0, 0);
        drift.set(0, 0, 0);
        return false;
      }
      dress(view.outfit);
      if (!built) {
        root.visible = false;
        return !shop.failed;
      }
      const dt = Math.min(0.1, seconds);
      const dx = view.x - (before?.x ?? view.x) + drift.x,
        dy = view.y - (before?.y ?? view.y) + drift.y;
      const moved = Math.hypot(dx, dy);
      // A long jump is a reconnection, not a stride.
      if (moved > 1e-5 && moved < 0.5) {
        gait.phase = (gait.phase + (moved * 2 * Math.PI) / 1.3) % (2 * Math.PI);
        gait.heading = Math.atan2(dy, dx);
      }
      const pace = dt && moved < 0.5 ? Math.min(1, moved / dt / 1.1) : 0;
      gait.pace += (pace - gait.pace) * (1 - Math.exp(-dt * 9));
      if (view.cue) aimed = view;
      progress = approach(
        progress,
        view.cue ? 1 : 0,
        dt / (0.5 + 0.4 * Math.min(1, detour)),
      );
      gait.lean = ease(progress);
      gait.closed = approach(
        gait.closed,
        view.grip === "closed" ? 1 : 0,
        dt / 0.25,
      );
      if (!progress) aimed = undefined;
      before = view;
      const p = stance(
        aimed
          ? { ...view, cue: aimed.cue, stroke: aimed.stroke, rest: aimed.rest }
          : view,
        gait,
        balls,
      );
      detour = p.detour;
      const now = new T.Vector3(p.ground.x - view.x, p.ground.y - view.y, 0);
      drift.subVectors(now, aside);
      aside.copy(now);
      const { body: figure } = built;
      figure.set(limb.pelvis, p.pelvis, p.waist, p.left);
      figure.set(limb.chest, p.waist, p.neck, p.shoulderLine);
      figure.set(limb.head, p.neck, p.crown, p.left);
      for (const [i, { hip, knee, ankle, toe }] of p.legs.entries()) {
        figure.set(limb.thigh + i, hip, knee, p.left);
        figure.set(limb.shin + i, knee, ankle, p.left);
        figure.set(limb.foot + i, ankle, toe, p.left);
      }
      const spine = new T.Vector3(),
        across = new T.Vector3(),
        chest = new T.Vector3();
      frame(p.neck.clone().sub(p.waist), p.shoulderLine).extractBasis(
        spine,
        across,
        chest,
      );
      // The basis is spine, left and the back of the body.
      chest.negate();
      for (const [i, sign] of [1, -1].entries()) {
        const role = (sign === 1) !== view.left ? "front" : "back";
        const elbow = p.elbows[role],
          shoulder = p.shoulders[role];
        // The sleeve swings from its rest position without twisting.
        const down = across.clone().multiplyScalar(sign).sub(spine).normalize();
        const upper = elbow.clone().sub(shoulder).normalize(),
          lower = p.wrists[role].clone().sub(elbow).normalize();
        const side = chest
          .clone()
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(down, upper));
        figure.set(limb.upperArm + i, shoulder, elbow, side);
        side.applyQuaternion(
          new T.Quaternion().setFromUnitVectors(upper, lower),
        );
        figure.set(limb.forearm + i, elbow, p.wrists[role], side);
        const { grasp, place } = p.hands[role];
        pose(sign === 1 ? built.left : built.right, grasp, place, elbow);
      }
      stick(undefined, undefined, p.cue);
      rest(aimed?.rest && progress > 0.6 ? aimed.cue : undefined, p.turn);
      spot.position.set(p.pelvis.x, p.pelvis.y, floor + 0.004);
      spot.rotation.z = view.yaw + Math.PI / 2;
      // Never fill the screen from inside another body.
      if (eye)
        root.visible =
          Math.hypot(p.neck.x - eye[0], p.neck.y - eye[1]) > 0.36 &&
          Math.hypot(view.x - eye[0], view.y - eye[1]) > 0.36;
      return (
        (worn !== view.outfit && !shop.failed) ||
        progress !== (view.cue ? 1 : 0) ||
        gait.pace > 0.01 ||
        gait.closed !== (view.grip === "closed" ? 1 : 0)
      );
    },
  };
}

// The player's own front hand under the cue.
export function ownHand(parent: T.Group, shop: Workshop, finish: Finish) {
  const root = new T.Group();
  parent.add(root);
  let key = "",
    closed = 0,
    parts: { palm: Rig; sleeve: Rig } | undefined;
  return (
    view: PlayerView | undefined,
    seconds: number,
    balls: readonly Ball[],
  ) => {
    root.visible = false;
    if (!view) return false;
    const { cue: axis, stroke, outfit } = view,
      sign = view.left ? -1 : 1,
      goal = view.grip === "closed" ? 1 : 0,
      next = `${sign}/${outfit}`;
    if (key !== next) {
      // Asked for on entering the table, well before the first shot.
      const skin = shop.get(sign < 0 ? "right" : "left", outfit),
        cloth = shop.get("sleeve", outfit);
      if (skin && cloth) {
        key = next;
        if (parts)
          for (const { mesh } of [parts.palm, parts.sleeve]) discard(mesh);
        parts = {
          palm: hand(skin, sign < 0),
          sleeve: rig(cloth, sleeveBones, [
            [0, 1, 0],
            [0, 1, 0],
          ]),
        };
        root.add(parts.palm.mesh, parts.sleeve.mesh);
        finish(root);
      }
    }
    const held = axis && stroke !== undefined && !view.overhead;
    closed = held
      ? approach(closed, goal, Math.min(0.1, seconds) / 0.25)
      : goal;
    if (!held) return false;
    if (key !== next || !parts) return !shop.failed;
    root.visible = true;
    const { grasp, place, wrist } = bridgeHand(
      axis,
      stroke,
      ease(closed),
      sign,
      balls,
    );
    const [u, v] = axis.direction,
      ahead = new T.Vector3(u, v, 0).normalize(),
      side = up.clone().cross(ahead).multiplyScalar(sign);
    // The shoulder stays under the head, out of view and clear of the cloth.
    // The elbow opens to the side, so that the forearm keeps its length.
    const eye = new T.Vector3(...view.eye);
    const far = wrist.clone().sub(eye).dot(ahead);
    const shoulder = eye
      .addScaledVector(ahead, Math.max(-0.12, Math.min(0.14, far - 0.485)))
      .addScaledVector(side, 0.2);
    shoulder.z = Math.max(0.07, wrist.z + 0.03, shoulder.z - 0.12);
    const upper = Math.max(
      size.upperArm,
      wrist.distanceTo(shoulder) - size.forearm + 0.015,
    );
    const pole = side.clone().addScaledVector(up, 0.25);
    const elbow = bend(shoulder, wrist, upper, size.forearm, pole);
    pose(parts.palm, grasp, place, elbow);
    parts.sleeve.set(0, shoulder, elbow, side);
    parts.sleeve.set(1, elbow, wrist, side);
    return closed !== goal;
  };
}
