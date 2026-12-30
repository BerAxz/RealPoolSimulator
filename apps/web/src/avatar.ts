import type { Ball } from "@rps/physics";
import * as T from "three";
import { bed } from "./bed.js";
import {
  bones,
  limb,
  outfits,
  references,
  size,
  sleeveBones,
  trouserBones,
} from "./figure/body.js";
import { type Emote, gestures } from "./figure/emotes.js";
import { blend, fist, hand, pose } from "./figure/hand.js";
import { type Puppet, puppet } from "./figure/hd/puppet.js";
import type { Mesh } from "./figure/model.js";
import { frame, type Rig, rig } from "./figure/rig.js";
import {
  bridgeHand,
  dodger,
  type FigureView,
  type Gait,
  ownArm,
  type RestPose,
  restGrip,
  ruleArm,
  rulerGrip,
  stance,
  stride,
} from "./figure/stance.js";
import type { Workshop } from "./figure/workshop.js";
import type { PlayerView } from "./player/control.js";
import type { Shapes } from "./shapes.js";
import { bridge, chalk, cue } from "./table.js";

type Pose = ReturnType<typeof stance>;
const ease = (t: number) => t * t * (3 - 2 * t);
const approach = (from: number, to: number, step: number) =>
  from + Math.max(-step, Math.min(step, to - from));
type Finish = (group: T.Object3D) => void;
function discard(mesh: T.SkinnedMesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.skeleton.dispose();
  (mesh.material as T.Material).dispose();
}

// What a figure is made of: one skinned body, or the detailed one.
type Built = { left: Rig; right: Rig } & (
  | { body: Rig; fine?: undefined }
  | { fine: Puppet; body?: undefined }
);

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
  // Whether the detailed figures are wanted.
  detailed: () => boolean = () => false,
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
  let built: Built | undefined,
    undressed: { bare: Rig | T.SkinnedMesh; trousers: Rig } | undefined,
    worn = "";
  const outfitOf = () => Number(worn.split("/")[1]);
  const meshes = () => [
    ...(built ? [built.left.mesh, built.right.mesh] : []),
    ...(built?.body ? [built.body.mesh] : []),
    ...(undressed
      ? [
          "mesh" in undressed.bare ? undressed.bare.mesh : undressed.bare,
          undressed.trousers.mesh,
        ]
      : []),
  ];
  // Only needed for one of the jokes, so it is made after everything else.
  function undress() {
    if (undressed || !built) return;
    const outfit = outfitOf(),
      { fine } = built;
    const cloth = shop.get(fine ? "fine-trousers" : "trousers", outfit);
    if (fine) {
      const bare = shop.get("fine-bare", outfit);
      if (!bare || !cloth) return;
      undressed = { bare: fine.share(bare), trousers: loose(cloth) };
    } else {
      const bare = shop.get("bare", outfit);
      if (!bare || !cloth) return;
      undressed = {
        bare: rig(bare, bones, references),
        trousers: loose(cloth),
      };
    }
    for (const mesh of meshes().slice(-2)) {
      mesh.visible = false;
      root.add(mesh);
    }
    finish(root);
  }
  const loose = (cloth: Mesh) =>
    rig(
      cloth,
      trouserBones,
      trouserBones.map(() => [1, 0, 0]),
    );
  function wear(next: Built, name: string) {
    for (const mesh of meshes()) discard(mesh);
    built?.fine?.dispose();
    undressed = undefined;
    built = next;
    worn = name;
    root.add(...meshes(), ...(next.fine?.meshes ?? []));
    finish(root);
  }
  // Keeps the previous figure until every piece of the new one is ready. The
  // simple one stands in while the detailed one is being made.
  function dress(outfit: number) {
    const rich = detailed() && !shop.coarse,
      name = `${rich ? "fine" : "simple"}/${outfit}`;
    if (built && worn === name) return true;
    if (!rich || worn !== `simple/${outfit}`) {
      const figure = shop.get("body", outfit),
        left = shop.get("far-left", outfit),
        right = shop.get("far-right", outfit);
      if (figure && left && right && !(rich && ready(outfit)))
        wear(
          {
            body: rig(figure, bones, references),
            left: hand(left, false),
            right: hand(right, true),
          },
          `simple/${outfit}`,
        );
    }
    const all = rich && ready(outfit);
    if (all)
      wear(
        {
          fine: puppet(all.upper, all.lower, outfits[outfit]?.style === "tail"),
          left: hand(all.left, false),
          right: hand(all.right, true),
        },
        name,
      );
    return worn === name;
  }
  function ready(outfit: number) {
    const upper = shop.get("fine-upper", outfit),
      lower = shop.get("fine-lower", outfit),
      left = shop.get("fine-far-left", outfit),
      right = shop.get("fine-far-right", outfit);
    return upper && lower && left && right
      ? { upper, lower, left, right }
      : undefined;
  }
  // Joints of the simple figure straight from the pose.
  function simple(figure: Rig, p: Pose, left: boolean) {
    if (!built) return;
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
      const role = (sign === 1) !== left ? "front" : "back";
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
      side.applyQuaternion(new T.Quaternion().setFromUnitVectors(upper, lower));
      figure.set(limb.forearm + i, elbow, p.wrists[role], side);
      const { grasp, place } = p.hands[role];
      pose(sign === 1 ? built.left : built.right, grasp, place, elbow);
    }
  }
  // The detailed figure adds its own life over the same pose.
  function live(
    figure: Puppet,
    p: Pose,
    view: FigureView,
    balls: readonly Ball[],
    seconds: number,
    eye: readonly [number, number, number] | undefined,
  ) {
    if (!built) return;
    const front = view.left ? -1 : 1,
      free = (1 - gait.lean) * (1 - ease(weight));
    // At rest the arms hang by the body and the cue stands closer to it.
    const inward = p.left.clone().multiplyScalar(front);
    for (const [role, by] of [
      ["front", -0.04],
      ["back", 0.062],
    ] as const) {
      p.hands[role].place.origin.addScaledVector(inward, by * free);
      p.wrists[role].addScaledVector(inward, by * free);
    }
    const [x, y, z] = p.cue.center;
    p.cue.center = [
      x + inward.x * 0.062 * free,
      y + inward.y * 0.062 * free,
      z,
    ];
    clock += seconds;
    const elbows = figure.update(p, {
      seconds,
      gait,
      crouch: view.crouch,
      front,
      balls,
      eye,
      gesture: gait.act,
    });
    for (const [i, sign] of [1, -1].entries()) {
      const role = sign === front ? "front" : "back";
      const { grasp, place } = p.hands[role];
      // An idle hand is never quite still.
      const curl =
        role === "front" ? free * (0.16 + 0.07 * Math.sin(clock * 0.9 + i)) : 0;
      pose(
        sign === 1 ? built.left : built.right,
        curl ? blend(grasp, fist, curl) : grasp,
        place,
        elbows[role],
      );
    }
  }
  const dodge = dodger();
  const gait: Gait = { lean: 0, closed: 0, phase: 0, pace: 0, heading: 0 };
  // Steps taken beside the player's own position to reach the cue.
  const aside = new T.Vector3(),
    drift = new T.Vector3();
  // The joke being played, by the clock of whoever watches it.
  let joke: { name: Emote; take: number; seconds: number } | undefined,
    weight = 0;
  let clock = 0;
  let detour = 0,
    progress = 0,
    before: FigureView | undefined,
    aimed: FigureView | undefined;
  return {
    // Has the pieces made before the figure is seen.
    prepare(outfit: number) {
      if (!root.visible && dress(outfit)) undress();
    },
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
        built?.fine?.reset();
        return false;
      }
      const dressed = dress(view.outfit);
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
          ? {
              ...view,
              cue: line,
              stroke: aimed.stroke,
              rest: aimed.rest,
              hold: aimed.hold,
            }
          : view,
        gait,
        balls,
      );
      detour = p.detour;
      const now = new T.Vector3(p.ground.x - view.x, p.ground.y - view.y, 0);
      drift.subVectors(now, aside);
      aside.copy(now);
      const lowered = p.drop > 0.001 && undressed;
      const legs = built.fine ? built.fine.legs : built.body.mesh;
      legs.visible = !lowered;
      for (const mesh of undressed ? meshes().slice(-2) : [])
        mesh.visible = !!lowered;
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
      if (built.fine) live(built.fine, p, view, balls, dt, eye);
      else
        simple(
          lowered && "set" in lowered.bare ? lowered.bare : built.body,
          p,
          view.left,
        );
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
        (!dressed && !shop.failed) ||
        // Breathing and looking around never end.
        !!built.fine ||
        progress !== (view.cue ? 1 : 0) ||
        gait.pace > 0.01 ||
        weight > 0 ||
        gait.closed !== (view.grip === "closed" ? 1 : 0)
      );
    },
  };
}

// The player's own front hand under the cue.
export function ownHand(
  parent: T.Group,
  shop: Workshop,
  finish: Finish,
  detailed: () => boolean = () => false,
) {
  const root = new T.Group();
  parent.add(root);
  // The hand of the bridge and the one that holds the ruler.
  const made = new Map<number, { key: string; palm: Rig; sleeve: Rig }>();
  let closed = 0;
  function make(sign: number, outfit: number) {
    const rich = detailed() && !shop.coarse,
      key = `${outfit}/${rich}`,
      old = made.get(sign);
    if (old?.key === key) return old;
    // Asked for on entering the table, well before the first shot. Meanwhile
    // the previous one stays.
    const side = sign < 0 ? "right" : "left",
      skin = shop.get(rich ? (`fine-${side}` as const) : side, outfit),
      cloth = shop.get(rich ? "fine-sleeve" : "sleeve", outfit);
    if (!skin || !cloth) return old;
    if (old) for (const { mesh } of [old.palm, old.sleeve]) discard(mesh);
    const parts = {
      key,
      palm: hand(skin, sign < 0),
      sleeve: rig(cloth, sleeveBones, [
        [0, 1, 0],
        [0, 1, 0],
      ]),
    };
    root.add(parts.palm.mesh, parts.sleeve.mesh);
    finish(root);
    made.set(sign, parts);
    return parts;
  }
  return (
    view: PlayerView | undefined,
    seconds: number,
    balls: readonly Ball[],
    rest?: RestPose,
  ) => {
    root.visible = false;
    if (!view) return false;
    const { cue: axis, stroke, outfit } = view,
      // The ruler is held by the other hand.
      sign = (view.left ? -1 : 1) * (view.hold === undefined ? 1 : -1),
      goal = view.grip === "closed" ? 1 : 0,
      parts = make(sign, outfit);
    make(-sign, outfit);
    const ruling = view.hold !== undefined,
      held = axis && (ruling || stroke !== undefined) && !view.overhead;
    closed = held
      ? approach(closed, goal, Math.min(0.1, seconds) / 0.25)
      : goal;
    if (!held) return false;
    if (!parts) return !shop.failed;
    root.visible = true;
    for (const [side, { palm, sleeve }] of made)
      palm.mesh.visible = sleeve.mesh.visible = side === sign;
    const { grasp, place, wrist } = ruling
      ? rulerGrip(axis, view.hold ?? 0, sign)
      : rest
        ? restGrip(
            rest,
            new T.Vector3(...view.eye).addScaledVector(rest.side, sign * 0.16),
            sign,
          )
        : bridgeHand(axis, stroke ?? 0, ease(closed), sign, balls);
    const { shoulder, elbow, side } = (ruling ? ruleArm : ownArm)(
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
