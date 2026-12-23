import {
  type Ball,
  halfLength,
  halfWidth,
  radius,
  railTop,
} from "@rps/physics";
import { type CuePose, walkable } from "@rps/shared";
import * as T from "three";
import { size } from "./body.js";
import {
  blend,
  type Grasp,
  type Grip,
  loose,
  type Placement,
  support,
  wrap,
  wristOf,
} from "./hand.js";
import { frame } from "./rig.js";

// What a figure is doing, in table space. It never feeds the engine.
export interface FigureView {
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  crouch: number;
  cue?: CuePose | undefined;
  // Distance of the tip to the contact point, negative behind it.
  stroke: number;
  // The shaft rests on the mechanical bridge instead of the hand.
  rest: boolean;
  grip: Grip;
  left: boolean;
  outfit: number;
}
export interface Gait {
  lean: number;
  closed: number;
  phase: number;
  pace: number;
  heading: number;
}
export interface HandPose {
  grasp: Grasp;
  place: Placement;
  wrist: T.Vector3;
}
export const floor = -0.762;
export const up = new T.Vector3(0, 0, 1);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const plus = (p: T.Vector3, ...terms: [T.Vector3, number][]) =>
  terms.reduce((sum, [v, k]) => sum.addScaledVector(v, k), p.clone());
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = T.MathUtils.clamp;

// Middle joint of a two-bone limb. A target out of reach is approached in line.
export function bend(
  from: T.Vector3,
  to: T.Vector3,
  first: number,
  second: number,
  pole: T.Vector3,
) {
  const span = to.clone().sub(from),
    d = span.length() || 1e-6;
  span.divideScalar(d);
  const l = Math.min(d, first + second - 1e-4);
  const x = clamp((l * l + first * first - second * second) / (2 * l), 0, d);
  const out = plus(pole, [span, -pole.dot(span)]);
  if (out.lengthSq() < 1e-8) out.set(-span.y, span.x, 0.01);
  out.normalize();
  return plus(
    from,
    [span, d > first + second ? (d * first) / (first + second) : x],
    [out, Math.sqrt(Math.max(0, first * first - x * x))],
  );
}

function surface(p: T.Vector3) {
  return Math.abs(p.x) > halfLength + 0.02 || Math.abs(p.y) > halfWidth + 0.02
    ? railTop
    : 0;
}
// The front hand under the shaft. It stays put while the cue slides over it
// and avoids standing on a ball.
export function bridgeHand(
  cue: CuePose,
  stroke: number,
  closed: number,
  sign: number,
  balls: readonly Ball[],
): HandPose {
  const tip = V(...cue.center),
    axis = V(...cue.direction);
  const contact = plus(tip, [axis, -stroke]);
  const side = up.clone().cross(axis).normalize();
  const free = (d: number) =>
    balls.every((b) => {
      if (b.state !== "REST" || !b.id) return true;
      const x = V(...b.p).sub(contact);
      const along = -x.dot(axis) - d,
        across = x.dot(side) * sign;
      return (
        along < -0.075 - radius ||
        along > 0.1 + radius ||
        across < -0.02 - radius ||
        across > 0.1 + radius
      );
    });
  const back = [0.23, 0.2, 0.26, 0.17, 0.3, 0.14].find(free) ?? 0.23;
  const origin = plus(tip, [axis, -Math.max(0.05, back + stroke)]);
  const place = {
    origin,
    axes: frame(V(axis.x, axis.y, 0), side),
    sign,
  };
  const grasp = support(closed, origin.z - surface(origin));
  return { grasp, place, wrist: wristOf(grasp, place) };
}

export function stance(v: FigureView, g: Gait, balls: readonly Ball[] = []) {
  const { lean } = g,
    front = v.left ? -1 : 1;
  const own = V(Math.cos(v.yaw), Math.sin(v.yaw));
  const aim = v.cue
    ? V(...v.cue.direction)
        .setZ(0)
        .normalize()
    : own;
  const ahead = own.clone().lerp(aim, lean).normalize();
  const left = up.clone().cross(ahead);
  const feet = V(v.x, v.y, floor);
  const contact = v.cue
    ? plus(V(...v.cue.center), [V(...v.cue.direction), -v.stroke])
    : plus(feet, [own, 1]);
  const behind = contact.clone().sub(feet).dot(aim);

  // Hips beside the cue line, but never inside the table.
  const across = up.clone().cross(aim);
  const offset = feet.clone().sub(contact).dot(across);
  const wanted = v.rest ? 0 : clamp(front * 0.17 - offset, -0.3, 0.3);
  const shift =
    [1, 0.66, 0.33].find((k) => {
      const p = plus(feet, [across, wanted * k]);
      return walkable(p.x, p.y);
    }) ?? 0;
  const ground = plus(feet, [across, wanted * shift * lean]);
  const walk = g.pace * (1 - lean);
  const squat = Math.min(v.crouch, 0.6) * (1 - lean);
  const pelvis = plus(ground, [
    up,
    size.pelvis -
      0.014 -
      0.05 * lean -
      0.62 * squat -
      0.016 * walk * (1 + Math.cos(2 * g.phase)),
  ]);

  // Bend until the chin nearly touches the cue.
  const slope = v.cue
    ? -v.cue.direction[2] /
      Math.hypot(v.cue.direction[0], v.cue.direction[1] || 1e-9)
    : 0;
  let forward = 0.4,
    height = 0.2;
  for (let i = 0; i < 4; i++) {
    height =
      contact.z + Math.max(0, behind - forward) * slope + 0.175 - pelvis.z;
    forward = Math.min(
      Math.sqrt(Math.max(0.0004, 0.52 ** 2 - height ** 2)),
      Math.max(0.03, behind - 0.4),
    );
    height = Math.sqrt(Math.max(0, 0.52 ** 2 - forward ** 2));
  }
  const torso = plus(up, [ahead, 0.03 + 0.9 * squat])
    .normalize()
    .lerp(plus(aim.clone().multiplyScalar(forward), [up, height]), lean)
    .normalize();
  const waist = plus(pelvis, [
    up.clone().lerp(torso, 0.55).normalize(),
    size.waist - size.pelvis,
  ]);
  const neck = plus(waist, [torso, size.neck - size.waist]);

  // The cue goes from upright beside the body to the line of the shot.
  const upright = plus(
    feet,
    [own, 0.17],
    [up.clone().cross(own), -front * 0.34],
    [up, 1.485 + 0.05 * walk],
  );
  const axis = plus(up, [own, 0.05]).normalize();
  if (v.cue) {
    upright.lerp(V(...v.cue.center), lean);
    axis.lerp(V(...v.cue.direction), lean).normalize();
  }
  const bridge =
    v.cue && !v.rest
      ? bridgeHand(v.cue, v.stroke, g.closed, front, balls)
      : undefined;

  // The front shoulder turns towards the bridge.
  const line = plus(left.clone().multiplyScalar(front), [
    ahead,
    0.6 * lean,
  ]).normalize();
  const joint = (sign: number) =>
    plus(
      neck,
      [torso, size.shoulderHeight - size.neck],
      [line, sign * size.shoulder],
    );
  const reach = size.upperArm + size.forearm - 0.012;
  if (bridge) {
    const gap = bridge.wrist.clone().sub(joint(1)),
      excess = clamp(gap.length() - reach, 0, 0.17) * lean;
    if (excess) {
      const pull = gap.setZ(0).normalize();
      pelvis.addScaledVector(pull, excess * 0.75);
      waist.addScaledVector(pull, excess);
      neck.addScaledVector(pull, excess * 1.15);
    }
  }

  const shoulders = { front: joint(1), back: joint(-1) };
  const swing = 0.13 * walk * Math.cos(g.phase + (front > 0 ? Math.PI : 0));
  const idle: Placement = {
    origin: plus(
      shoulders.front,
      [up, -0.515 + 0.25 * squat],
      [left, front * 0.075],
      [ahead, 0.075 + swing + 0.25 * squat],
    ),
    axes: frame(
      plus(up.clone().negate(), [ahead, 0.25]),
      ahead.clone().multiplyScalar(-front),
    ),
    sign: front,
  };
  let hold: Pick<HandPose, "grasp" | "place"> | undefined = bridge;
  if (v.cue && v.rest) {
    // Follows the stick of the mechanical bridge drawn on the table.
    const turn = Math.atan2(aim.y, aim.x) + 0.2;
    const stick = V(Math.cos(turn), Math.sin(turn));
    const origin = plus(
      V(...v.cue.center),
      [V(...v.cue.direction), -0.3],
      [stick, -clamp(behind - 0.62, 0.3, 1.2)],
      [up, 0.02],
    );
    hold = {
      grasp: wrap,
      place: {
        origin,
        axes: frame(stick, up.clone().cross(stick)),
        sign: front,
      },
    };
  }
  const frontHand = hold
    ? {
        grasp: blend(loose, hold.grasp, lean),
        place: {
          origin: idle.origin.clone().lerp(hold.place.origin, lean),
          axes: turnTo(idle.axes, hold.place.axes, lean),
          sign: front,
        },
      }
    : { grasp: loose, place: idle };

  // The back forearm hangs over the butt when the tip reaches the ball.
  const depth = contact.clone().sub(shoulders.back).dot(aim);
  const distance = lerp(
    0.52 + 0.5 * squat,
    v.rest ? 1.38 : clamp(depth + 0.2, 0.62, 1.34),
    lean,
  );
  const hint = ahead.clone().negate().lerp(up, lean);
  const backHand = {
    grasp: wrap,
    place: {
      origin: plus(upright, [axis, -distance]),
      axes: frame(axis, hint.cross(axis)),
      sign: -front,
    },
  };
  const outward = left.clone().multiplyScalar(front);
  const wrists = {
    front: wristOf(frontHand.grasp, frontHand.place),
    back: wristOf(backHand.grasp, backHand.place),
  };
  const elbows = {
    front: bend(
      shoulders.front,
      wrists.front,
      size.upperArm,
      size.forearm,
      plus(
        ahead.clone().multiplyScalar(-1 + lean),
        [outward, 0.35 + 0.5 * lean],
        [up, -0.25 * lean],
      ),
    ),
    back: bend(
      shoulders.back,
      wrists.back,
      size.upperArm,
      size.forearm,
      plus(
        ahead.clone().multiplyScalar(-1 + 0.3 * lean),
        [outward, -0.45 + 0.1 * lean],
        [up, lean],
      ),
    ),
  };

  // Steps follow the distance walked, so the feet do not slide.
  const way = V(Math.cos(g.heading), Math.sin(g.heading));
  const legs = [1, -1].map((s) => {
    const hip = plus(pelvis, [left, s * size.hip]);
    const phase = g.phase + (s > 0 ? 0 : Math.PI);
    const lead = s === front;
    const ankle = plus(
      ground,
      [up, size.ankle + 0.075 * walk * Math.max(0, -Math.sin(phase))],
      [left, s * lerp(0.1, 0.15, lean)],
      [way, 0.25 * walk * Math.cos(phase)],
      [ahead, lean * (lead ? 0.12 : -0.25) + squat * (lead ? 0.12 : -0.12)],
    );
    const knee = bend(
      hip,
      ankle,
      size.thigh,
      size.shin,
      plus(ahead, [left, s * 0.12]),
    );
    const toe = plus(ankle, [ahead, 0.15], [left, s * 0.015], [up, -0.045]);
    return { hip, knee, ankle, toe };
  });
  const gaze = lerp(-v.pitch * 0.6, 0.3, lean);
  return {
    pelvis,
    waist,
    neck,
    crown: plus(neck, [
      plus(up, [ahead, clamp(gaze, -0.4, 0.8)]).normalize(),
      0.25,
    ]),
    left,
    shoulderLine: line.clone().multiplyScalar(front),
    chest: left.clone().cross(torso),
    shoulders,
    elbows,
    wrists,
    legs,
    hands: { front: frontHand, back: backHand },
    cue: {
      center: upright.toArray() as CuePose["center"],
      direction: axis.toArray() as CuePose["direction"],
    },
  };
}
function turnTo(a: T.Matrix4, b: T.Matrix4, t: number) {
  const q = new T.Quaternion().setFromRotationMatrix(a);
  return new T.Matrix4().makeRotationFromQuaternion(
    q.slerp(new T.Quaternion().setFromRotationMatrix(b), t),
  );
}
