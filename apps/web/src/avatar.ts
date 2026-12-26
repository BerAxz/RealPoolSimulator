import type { Ball } from "@rps/physics";
import * as T from "three";
import { bed } from "./bed.js";
import {
  bones,
  limb,
  references,
  size,
  sleeveBones,
  trouserBones,
} from "./figure/body.js";
import { type Emote, gestures } from "./figure/emotes.js";
import { frame, rig, type Rig } from "./figure/rig.js";
import type { Workshop } from "./figure/workshop.js";
import { hand, pose } from "./figure/hand.js";
import {
  bridgeHand,
  dodger,
  type FigureView,
  type Gait,
  ownArm,
  restGrip,
  type RestPose,
  stance,
  stride,
} from "./figure/stance.js";
import type { PlayerView } from "./player/control.js";
import type { Shapes } from "./shapes.js";
import { bridge, chalk, cue } from "./table.js";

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

// Green balls of air that grow, rise and fade behind a figure.
function cloud(parent: T.Object3D) {
  const shape = new T.SphereGeometry(1, 14, 10);
  const puffs = Array.from({ length: 9 }, (_, i) => {
    const mesh = new T.Mesh(
      shape,
      new T.MeshBasicMaterial({
        color: i % 2 ? 0x9cbf4b : 0xb9d46a,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  });
  return (age: number | undefined, from: T.Vector3, ahead: T.Vector3) => {
    for (const [i, mesh] of puffs.entries()) {
      const t = (age ?? -1) - i * 0.09,
        life = 1.5 + 0.12 * (i % 4);
      mesh.visible = t > 0 && t < life;
      if (!mesh.visible) continue;
      const k = t / life,
        side = Math.sin(i * 2.4) * 0.16 * k;
      mesh.position
        .copy(from)
        .addScaledVector(ahead, -0.14 - (0.4 + 0.05 * (i % 3)) * Math.sqrt(k));
      mesh.position.x -= ahead.y * side;
      mesh.position.y += ahead.x * side;
      mesh.position.z += -0.06 + 0.3 * k * k + 0.05 * Math.cos(i * 1.7);
      mesh.scale.setScalar(0.025 + 0.11 * Math.sqrt(k));
      mesh.material.opacity = 0.5 * (1 - k);
    }
  };
}

// The other player or the bot: walks, looks, bends over the cue and strikes.
export function avatar(
  s: Shapes,
  shop: Workshop,
  shadow: T.Material,
  finish: Finish,
  noise?: (name: Emote, x: number, y: number) => void,
) {
  const root = new T.Group();
  root.visible = false;
  s.root.add(root);
  const shapes = Object.create(s) as Shapes;
  shapes.root = root;
  const stick = cue(shapes, finish),
    rest = bridge(shapes);
  const cube = chalk(shapes);
  const spot = s.plane(shadow, 0, 0, bed.floor + 0.004, 0.95, 0.75);
  root.add(spot);
  const puff = cloud(root);
  let built: { body: Rig; left: Rig; right: Rig } | undefined,
    undressed: { bare: Rig; trousers: Rig } | undefined,
    worn = -1;
  // Only needed for one of the jokes, so it is made after everything else.
  function undress() {
    if (undressed || !built) return;
    const bare = shop.get("bare", worn),
      cloth = shop.get("trousers", worn);
    if (!bare || !cloth) return;
    undressed = {
      bare: rig(bare, bones, references),
      trousers: rig(
        cloth,
        trouserBones,
        trouserBones.map(() => [1, 0, 0]),
      ),
    };
    for (const { mesh } of Object.values(undressed)) {
      mesh.visible = false;
      root.add(mesh);
    }
    finish(root);
  }
  // Keeps the previous figure until every piece of the new one is ready.
  function dress(outfit: number) {
    if (built && worn === outfit) return;
    const figure = shop.get("body", outfit),
      left = shop.get("far-left", outfit),
      right = shop.get("far-right", outfit);
    if (!figure || !left || !right) return;
    for (const { mesh } of Object.values({ ...built, ...undressed }))
      discard(mesh);
    undressed = undefined;
    built = {
      body: rig(figure, bones, references),
      left: hand(left, false),
      right: hand(right, true),
    };
    worn = outfit;
    for (const { mesh } of Object.values(built)) root.add(mesh);
    finish(root);
  }
  const dodge = dodger();
  const gait: Gait = { lean: 0, closed: 0, phase: 0, pace: 0, heading: 0 };
  // Steps taken beside the player's own position to reach the cue.
  const aside = new T.Vector3(),
    drift = new T.Vector3();
  // The joke being played, by the clock of whoever watches it.
  let joke: { name: Emote; take: number; seconds: number } | undefined,
    weight = 0;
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
        progress = detour = weight = 0;
        joke = undefined;
        aside.set(0, 0, 0);
        drift.set(0, 0, 0);
        return false;
      }
      dress(view.outfit);
      undress();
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
        gait.phase =
          (gait.phase + (moved * 2 * Math.PI) / stride) % (2 * Math.PI);
        gait.heading = Math.atan2(dy, dx);
      }
      const { emote } = view;
      if (emote && (emote.name !== joke?.name || emote.take !== joke.take)) {
        joke = { ...emote, seconds: 0 };
        weight = Math.min(weight, 0.3);
      }
      const playing =
        !!joke &&
        !!emote &&
        !view.cue &&
        joke.seconds < gestures[joke.name].seconds - 0.3;
      if (joke) {
        const at = gestures[joke.name].noise ?? Infinity;
        if (playing && joke.seconds < at && joke.seconds + dt >= at)
          noise?.(joke.name, view.x, view.y);
        joke.seconds += dt;
      }
      weight = approach(weight, playing ? 1 : 0, dt / 0.3);
      gait.act =
        joke && weight
          ? { name: joke.name, seconds: joke.seconds, weight: ease(weight) }
          : undefined;
      const pace = dt && moved < 0.5 ? Math.min(1, moved / dt / 1.1) : 0;
      // Infer running from remote travel, without adding a network flag.
      const run =
        dt && moved < 0.5
          ? T.MathUtils.clamp((moved / dt - 1.95) / 0.9, 0, 1)
          : 0;
      gait.run = T.MathUtils.damp(gait.run ?? 0, run, 10, dt);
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
      const line = dodge(aimed?.cue, !!aimed?.rest, balls, dt);
      const p = stance(
        aimed
          ? { ...view, cue: line, stroke: aimed.stroke, rest: aimed.rest }
          : view,
        gait,
        balls,
      );
      detour = p.detour;
      const now = new T.Vector3(p.ground.x - view.x, p.ground.y - view.y, 0);
      drift.subVectors(now, aside);
      aside.copy(now);
      const lowered = p.drop > 0.001 && undressed;
      const figure = lowered ? lowered.bare : built.body;
      built.body.mesh.visible = !lowered;
      if (undressed)
        undressed.bare.mesh.visible = undressed.trousers.mesh.visible =
          !!lowered;
      if (lowered) {
        // The cloth gathers downwards along the legs.
        const tops = p.legs.map(({ hip, knee, ankle }, i) => {
          const way = 0.8 * p.drop,
            total = size.thigh + size.shin,
            thigh = size.thigh / total;
          const top =
            way < thigh
              ? hip.clone().lerp(knee, way / thigh)
              : knee.clone().lerp(ankle, (way - thigh) / (1 - thigh));
          lowered.trousers.set(i, top, ankle, p.ahead, 1 + 0.22 * p.drop);
          return top;
        });
        const [a, b] = tops;
        if (a && b) lowered.trousers.set(2, a, b, p.ahead, 1 - 0.25 * p.drop);
      }
      puff(p.gas, p.pelvis, p.ahead);
      cube(p.chalk, p.hands.front.place.axes);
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
      stick(undefined, undefined, p.cue, view.stick);
      rest(progress > 0.6 ? p.rest : undefined);
      spot.position.set(p.pelvis.x, p.pelvis.y, bed.floor + 0.004);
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
        weight > 0 ||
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
    rest?: RestPose,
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
    const { grasp, place, wrist } = rest
      ? restGrip(
          rest,
          new T.Vector3(...view.eye).addScaledVector(rest.side, sign * 0.16),
          sign,
        )
      : bridgeHand(axis, stroke, ease(closed), sign, balls);
    const { shoulder, elbow, side } = ownArm(
      view.eye,
      wrist,
      axis.direction,
      sign,
      balls,
    );
    pose(parts.palm, grasp, place, elbow);
    parts.sleeve.set(0, shoulder, elbow, side);
    parts.sleeve.set(1, elbow, wrist, side);
    return closed !== goal;
  };
}
