import { type Ball, inactive } from "@rps/physics";
import { bed } from "../bed.js";
import { type CuePose, walkable } from "../player/geometry.js";
import * as T from "three";
import { size } from "./body.js";
import { act, type Emote } from "./emotes.js";
import type { Point } from "./sculpt.js";
import {
  blend,
  chalkAt,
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
  // The cue as a ruler, in one hand at this distance from the tip.
  hold?: number | undefined;
  grip: Grip;
  left: boolean;
  outfit: number;
  // The design of the cue.
  stick: number;
  // A joke between shots. `take` changes every time it starts again.
  emote?: { name: Emote; take: number } | null | undefined;
}
export interface Gait {
  lean: number;
  closed: number;
  phase: number;
  pace: number;
  run?: number;
  heading: number;
  act?: { name: Emote; seconds: number; weight: number } | undefined;
}
export interface HandPose {
  grasp: Grasp;
  place: Placement;
  wrist: T.Vector3;
}
// Mechanical bridge: distance of its head to the tip, stick and inclination.
export const bridgeBack = 0.38,
  bridgeLength = 1.3,
  bridgeSlope = 0.05,
  bridgeTurn = 0.2;
export const stride = 1.04;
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

// Room between a limb or a stick and the nearest ball, negative inside it.
export function room(
  a: T.Vector3,
  b: T.Vector3,
  thick: number,
  balls: readonly Ball[],
) {
  const line = new T.Line3(a, b),
    at = V(),
    p = V();
  let least = Infinity;
  for (const ball of balls) {
    if (inactive(ball)) continue;
    p.set(...ball.p);
    line.closestPointToPoint(p, true, at);
    least = Math.min(least, at.distanceTo(p) - bed.table.radius - thick);
  }
  return least;
}
const enough = 0.004;
// The elbow turns around the arm, as little as it takes, so that neither half
// of it goes through a ball.
export function elbowOver(
  from: T.Vector3,
  to: T.Vector3,
  first: number,
  second: number,
  pole: T.Vector3,
  balls: readonly Ball[],
) {
  const span = to.clone().sub(from).normalize();
  let best = bend(from, to, first, second, pole),
    most = -Infinity;
  for (const angle of [
    0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8,
  ]) {
    const elbow = bend(
      from,
      to,
      first,
      second,
      pole.clone().applyAxisAngle(span, angle),
    );
    const free = Math.min(
      room(from, elbow, 0.045, balls),
      room(elbow, to, 0.034, balls),
    );
    if (free > most + 1e-6) {
      best = elbow;
      most = free;
    }
    if (free > enough) break;
  }
  return best;
}
// The cue slides through a stationary fork. The handle starts beside the
// notch, leaving the playing shaft free even at low elevation.
export function bridgeGeometry(
  cue: CuePose,
  stroke: number,
  back: number,
  turn: number,
) {
  const axis = V(...cue.direction);
  const head = plus(V(...cue.center), [axis, -stroke - back]);
  const flat = axis.setZ(0).normalize().applyAxisAngle(up, turn);
  const side = up.clone().cross(flat);
  const handle = plus(head, [side, -Math.sign(turn) * 0.038], [up, 0.004]);
  const direction = plus(flat, [up, -bridgeSlope]).normalize();
  const end = plus(handle, [direction, -bridgeLength]);
  const feet = [-0.044, 0.044].map((offset) => {
    const base = plus(head, [side, offset]);
    return base.setZ(Math.min(surface(base), head.z - 0.022));
  });
  return { head, side, handle, direction, end, feet };
}
export type RestPose = ReturnType<typeof bridgeGeometry>;

export function restGrip(rest: RestPose, shoulder: T.Vector3, sign: number) {
  const { handle, direction } = rest;
  // Intersect the shaft with a comfortable reach sphere, choosing the
  // forward intersection. A continuous solution avoids jumping between grips.
  const delta = handle.clone().sub(shoulder);
  const along = delta.dot(direction);
  const radialSq = delta.lengthSq() - along * along;
  const d = clamp(
    along - Math.sqrt(Math.max(0, 0.46 ** 2 - radialSq)),
    0.4,
    bridgeLength - 0.06,
  );
  const place = {
    origin: plus(handle, [direction, -d]),
    axes: frame(direction, rest.side),
    sign,
  };
  return { grasp: wrap, place, wrist: wristOf(wrap, place) };
}

// Where the head of the mechanical bridge stands under the cue and to which
// side its stick comes out, away from the balls.
export function bridgeRest(
  cue: CuePose,
  turn: number,
  balls: readonly Ball[],
  stroke = 0,
  shoulder?: T.Vector3,
) {
  const tip = plus(V(...cue.center), [V(...cue.direction), -stroke]),
    axis = V(...cue.direction),
    flat = V(axis.x, axis.y).normalize();
  let best = { back: bridgeBack, turn },
    most = -Infinity;
  for (const back of [bridgeBack, 0.42, 0.46, 0.34, 0.3, 0.26, 0.22])
    for (const more of [0, 0.12, -0.1, 0.25, 0.45, 0.65, -0.4, -0.6]) {
      const way = turn + Math.sign(turn) * more,
        stick = flat.clone().applyAxisAngle(up, way),
        side = up.clone().cross(stick);
      const head = plus(tip, [axis, -back], [up, -0.022]);
      const rest = bridgeGeometry(cue, stroke, back, way);
      // When the rail limits the step, swing the handle towards the
      // shoulder before giving up contact with the grip.
      const reach = shoulder
        ? size.upperArm +
          size.forearm -
          0.005 -
          restGrip(rest, shoulder, -Math.sign(turn)).wrist.distanceTo(shoulder)
        : Infinity;
      const clearance = Math.min(
        room(rest.handle, rest.end, 0.0075, balls),
        ...rest.feet.map((foot) =>
          room(foot, foot.clone().setZ(rest.head.z), 0.005, balls),
        ),
        room(plus(head, [side, -0.05]), plus(head, [side, 0.05]), 0.009, balls),
        room(
          plus(head, [up, 0.026]),
          plus(
            head,
            [stick, -bridgeLength],
            [up, 0.026 + bridgeLength * bridgeSlope],
          ),
          0.0075,
          balls,
        ),
      );
      // Prefer a clear path even when the hand cannot quite reach.
      const free = clearance < 0 ? clearance - 2 : Math.min(clearance, reach);
      if (free > most + 1e-6) {
        most = free;
        best = { back, turn: way };
      }
      if (free > enough) return best;
    }
  return best;
}
export function supportPose(
  cue: CuePose,
  stroke: number,
  sign: number,
  balls: readonly Ball[],
  shoulder?: T.Vector3,
) {
  const { back, turn } = bridgeRest(
    cue,
    -sign * bridgeTurn,
    balls,
    stroke,
    shoulder,
  );
  return bridgeGeometry(cue, stroke, back, turn);
}
// After the shot, a ball that comes back would run through the hand, the cue
// or the bridge. They are lifted out of its way. While everything is at rest,
// which is when somebody aims, the cue keeps its exact line.
export function dodger() {
  let lift = 0;
  return (
    cue: CuePose | undefined,
    rest: boolean,
    balls: readonly Ball[],
    seconds: number,
  ): CuePose | undefined => {
    if (!cue) {
      lift = 0;
      return cue;
    }
    const axis = V(...cue.direction)
        .setZ(0)
        .normalize(),
      side = up.clone().cross(axis),
      far = rest ? 1.35 : 0.5;
    const threat = balls.some((b) => {
      const speed = Math.hypot(b.v[0], b.v[1]);
      if (inactive(b) || b.state === "REST" || speed < 0.005) return false;
      return [0, 0.09, 0.18, 0.27].some((t) => {
        const p = V(...b.p)
          .addScaledVector(V(b.v[0], b.v[1]), t)
          .sub(V(...cue.center));
        const back = -p.dot(axis);
        return back > 0.05 && back < far && Math.abs(p.dot(side)) < 0.14;
      });
    });
    lift = clamp(lift + (threat ? seconds / 0.14 : -seconds / 0.35), 0, 1);
    if (!lift) return cue;
    const [x, y, z] = cue.center;
    return {
      center: [x, y, z + 0.13 * lift * lift * (3 - 2 * lift)],
      direction: cue.direction,
    };
  };
}

function surface(p: T.Vector3) {
  return Math.abs(p.x) > bed.table.halfLength + 0.02 ||
    Math.abs(p.y) > bed.table.halfWidth + 0.02
    ? bed.table.railTop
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
  // How far the nearest ball is from the outline of the hand on the cloth.
  const free = (d: number, turn: number) => {
    let least = Infinity;
    for (const b of balls) {
      if (b.state !== "REST" || !b.id) continue;
      const x = V(...b.p)
        .sub(contact)
        .addScaledVector(axis, d)
        .applyAxisAngle(up, -turn);
      const along = -x.dot(axis),
        across = x.dot(side) * sign;
      least = Math.min(
        least,
        Math.max(-0.075 - along, along - 0.1, -0.02 - across, across - 0.1) -
          bed.table.radius,
      );
    }
    return least;
  };
  const put = (d: number, turn: number): HandPose => {
    const origin = plus(tip, [axis, -Math.max(0.05, d + stroke)]);
    const place = {
      origin,
      axes: frame(
        V(axis.x, axis.y, 0).applyAxisAngle(up, turn),
        side.clone().applyAxisAngle(up, turn),
      ),
      sign,
    };
    const grasp = support(closed, origin.z - surface(origin));
    return { grasp, place, wrist: wristOf(grasp, place) };
  };
  // The forearm also needs room behind the wrist. The hand looks for another
  // place, or turns a little, before it goes over a ball.
  let best: HandPose | undefined,
    widest = -Infinity;
  for (const turn of [0, 0.3, -0.3, 0.55])
    for (const d of [0.23, 0.2, 0.26, 0.17, 0.3, 0.14, 0.33, 0.11, 0.36]) {
      const next = put(d, turn * sign);
      const elbow = plus(
        next.wrist,
        [axis, -0.2],
        [side, sign * (0.1 + 0.2 * turn)],
        [up, 0.05],
      );
      const gap = Math.min(
        free(d, turn * sign),
        room(next.wrist, elbow, 0.034, balls),
      );
      if (gap > widest + 1e-6) {
        widest = gap;
        best = next;
      }
      if (gap >= 0) return next;
    }
  return best ?? put(0.23, 0);
}

// Arm of the player over the cloth, as seen from their own eyes. The shoulder
// stays under the head, out of view and clear of the cloth. The elbow opens to
// the side, so that the forearm keeps its length.
export function ownArm(
  from: readonly [number, number, number],
  wrist: T.Vector3,
  direction: readonly number[],
  sign: number,
  balls: readonly Ball[],
) {
  const ahead = V(direction[0], direction[1]).normalize(),
    side = up.clone().cross(ahead).multiplyScalar(sign),
    eye = V(...from);
  const far = wrist.clone().sub(eye).dot(ahead);
  const shoulder = eye
    .addScaledVector(ahead, clamp(far - 0.515, -0.12, 0))
    .addScaledVector(side, 0.16);
  shoulder.z = Math.max(0.07, wrist.z + 0.03, shoulder.z - 0.12);
  const span = shoulder.clone().sub(wrist);
  const reach = size.upperArm + size.forearm - 0.004;
  if (span.length() > reach) shoulder.copy(wrist).add(span.setLength(reach));
  const pole = side.clone().addScaledVector(up, 0.05);
  return {
    side,
    shoulder,
    elbow: elbowOver(shoulder, wrist, size.upperArm, size.forearm, pole, balls),
  };
}
// The butt in one hand, from above, with the arm that comes from behind it.
export function rulerGrip(cue: CuePose, hold: number, sign: number): HandPose {
  const axis = V(...cue.direction);
  const place = {
    origin: plus(V(...cue.center), [axis, -hold]),
    axes: frame(axis, up.clone().cross(axis)),
    sign,
  };
  return { grasp: wrap, place, wrist: wristOf(wrap, place) };
}
// The own arm that goes down to it, at one side of the view.
export function ruleArm(
  from: readonly [number, number, number],
  wrist: T.Vector3,
  direction: readonly number[],
  sign: number,
  balls: readonly Ball[],
) {
  const ahead = V(direction[0], direction[1]).normalize(),
    side = up.clone().cross(ahead).multiplyScalar(sign);
  const shoulder = plus(V(...from), [side, 0.2], [ahead, -0.06], [up, -0.2]);
  const span = shoulder.clone().sub(wrist),
    reach = size.upperArm + size.forearm - 0.004;
  if (span.length() > reach) shoulder.copy(wrist).add(span.setLength(reach));
  const pole = plus(side, [up, -0.6], [ahead, -0.8]);
  return {
    side,
    shoulder,
    elbow: elbowOver(shoulder, wrist, size.upperArm, size.forearm, pole, balls),
  };
}
export function stance(v: FigureView, g: Gait, balls: readonly Ball[] = []) {
  // To measure one stays on their feet: only the arm goes over the table.
  const ruling = !!v.cue && v.hold !== undefined,
    lean = ruling ? 0 : g.lean,
    over = g.lean,
    front = v.left ? -1 : 1;
  const own = V(Math.cos(v.yaw), Math.sin(v.yaw));
  const aim = v.cue
    ? V(...v.cue.direction)
        .setZ(0)
        .normalize()
    : own;
  // Follow the shortest arc even if the gaze is opposite the shot.
  const yaw =
    v.yaw + lean * Math.atan2(own.x * aim.y - own.y * aim.x, own.dot(aim));
  const ahead = V(Math.cos(yaw), Math.sin(yaw));
  const left = up.clone().cross(ahead);
  const outward = left.clone().multiplyScalar(front);
  const joke = g.act && act(g.act.name, g.act.seconds),
    w = joke ? (g.act?.weight ?? 0) * (1 - lean) : 0;
  const direct = ([a, b, c]: Point) =>
    V().addScaledVector(ahead, a).addScaledVector(outward, b).setZ(c);
  const feet = V(v.x, v.y, bed.floor);
  const contact = v.cue
    ? plus(V(...v.cue.center), [V(...v.cue.direction), -v.stroke])
    : plus(feet, [own, 1]);

  // Hips beside the cue line, but never inside the table. The mechanical
  // bridge leaves the butt further away and takes a few steps towards it.
  const across = up.clone().cross(aim);
  const offset = feet.clone().sub(contact).dot(across);
  const wanted = clamp(front * 0.17 - offset, -0.3, 0.3);
  let step = V();
  if (v.cue && v.rest) {
    const goal = plus(
      contact,
      [V(...v.cue.direction), -1.3],
      [aim, -0.12],
      [across, front * 0.17],
    ).setZ(bed.floor);
    let best = goal.distanceTo(feet);
    for (let i = 1; i <= 8; i++)
      for (const drift of [0, 0.15, -0.15, 0.3, -0.3]) {
        const move = goal
          .clone()
          .sub(feet)
          .multiplyScalar(i / 8);
        if (move.length() > 1) continue;
        move.addScaledVector(aim, drift);
        const p = plus(feet, [move, 1]),
          miss = p.distanceTo(goal);
        if (miss < best - 0.02 && walkable(p.x, p.y)) {
          best = miss;
          step = move;
        }
      }
  } else {
    const shift =
      [1, 0.66, 0.33].find((k) => {
        const p = plus(feet, [across, wanted * k]);
        return walkable(p.x, p.y);
      }) ?? 0;
    step = across.clone().multiplyScalar(wanted * shift);
  }
  const ground = plus(feet, [step, lean]);
  const behind = contact.clone().sub(ground).dot(aim);
  const walk = g.pace * (1 - lean);
  const run = (g.run ?? 0) * walk;
  const squat = Math.min(v.crouch, 0.6) * (1 - lean);
  const pelvis = plus(ground, [
    up,
    size.pelvis -
      0.014 -
      0.05 * lean -
      0.62 * squat -
      0.018 * walk * (1 + Math.cos(2 * g.phase)),
  ]);

  if (joke) pelvis.addScaledVector(direct(joke.pelvis), w);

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
  const torso = plus(
    up,
    [
      ahead,
      (ruling ? 0.36 * over : 0) +
        0.03 +
        0.14 * run +
        0.9 * squat +
        w * (joke?.tilt[0] ?? 0),
    ],
    [outward, w * (joke?.tilt[1] ?? 0)],
  )
    .normalize()
    .lerp(
      plus(
        aim.clone().multiplyScalar(forward),
        [up, height],
        [outward, -0.065],
      ),
      lean,
    )
    .normalize();
  const waist = plus(pelvis, [
    up.clone().lerp(torso, 0.55).normalize(),
    size.waist - size.pelvis,
  ]);
  const neck = plus(waist, [torso, size.neck - size.waist]);

  // The cue goes from upright beside the body to the line of the shot.
  const upright = plus(
    ground,
    [own, 0.17],
    [up.clone().cross(own), -front * 0.34],
    [up, 1.485 + 0.05 * walk],
  );
  const vertical = plus(up, [own, 0.05]).normalize();
  if (joke?.stick)
    vertical.lerp(direct(joke.stick.axis).normalize(), w).normalize();
  const axis = v.cue
    ? vertical
        .clone()
        .lerp(V(...v.cue.direction), over)
        .normalize()
    : vertical;
  const bridge =
    v.cue && !v.rest && !ruling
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
  const reach = size.upperArm + size.forearm - 0.005;
  // Where the back hand holds the butt: under the elbow when the tip reaches
  // the ball, or as near to that as the arm allows.
  const butt = (distance: number, center: T.Vector3, line: T.Vector3) => ({
    grasp: wrap,
    place: {
      origin: plus(center, [line, -distance]),
      axes: frame(line, ahead.clone().negate().lerp(up, lean).cross(line)),
      sign: -front,
    },
  });
  const held = (moving = false) => {
    if (!v.cue) return;
    const center = moving ? V(...v.cue.center) : contact,
      line = V(...v.cue.direction);
    if (ruling) {
      const { hold = 0 } = v;
      return { distance: hold, ...rulerGrip(v.cue, hold, -front) };
    }
    const ideal = v.rest
      ? 1.38
      : clamp(contact.clone().sub(joint(-1)).dot(aim) + 0.2, 0.62, 1.34);
    // Project the wrist onto the cue and solve the reach limit continuously.
    const { grasp, place } = butt(0, center, line);
    const delta = wristOf(grasp, place).sub(joint(-1));
    const along = delta.dot(line);
    const half = Math.sqrt(
      Math.max(0, reach ** 2 - delta.lengthSq() + along ** 2),
    );
    const distance = clamp(along + half, v.rest ? 0.8 : 0.6, ideal);
    return { distance, ...butt(distance, center, line) };
  };
  // The body follows a hand that would not get there. Limbs keep their length.
  for (let i = 0; i < 6 && v.cue && over; i++) {
    const back = held();
    for (const [wrist, sign] of [
      [bridge?.wrist, 1],
      [back && wristOf(back.grasp, back.place), -1],
    ] as const) {
      if (!wrist) continue;
      const gap = wrist.clone().sub(joint(sign)),
        excess = clamp(gap.length() - reach, 0, 0.12) * over;
      if (!excess) continue;
      const pull = gap.setZ(0).normalize();
      pelvis.addScaledVector(pull, excess * 0.7);
      waist.addScaledVector(pull, excess);
      neck.addScaledVector(pull, excess * 1.2);
    }
  }
  // Keep the trunk rigid and the hips where the legs hold them.
  const settle = plus(pelvis, [ground, -1]).setZ(0);
  if (settle.length() > 0.22)
    pelvis.sub(settle.setLength(settle.length() - 0.22));
  waist
    .sub(pelvis)
    .setLength(size.waist - size.pelvis)
    .add(pelvis);
  neck
    .sub(waist)
    .setLength(size.neck - size.waist)
    .add(waist);

  const shoulders = { front: joint(1), back: joint(-1) };
  const swing =
    (0.13 * walk + 0.055 * run) * Math.cos(g.phase + (front > 0 ? Math.PI : 0));
  const idle: Placement = {
    origin: plus(
      shoulders.front,
      [up, -0.515 + 0.25 * squat + 0.105 * run],
      [left, front * 0.075],
      [ahead, 0.075 + swing + 0.25 * squat],
    ),
    axes: frame(
      plus(up.clone().negate(), [ahead, 0.25]),
      ahead.clone().multiplyScalar(-front),
    ),
    sign: front,
  };
  let relaxed = loose;
  let hold: Pick<HandPose, "grasp" | "place"> | undefined = bridge;

  let rest: RestPose | undefined;
  if (v.cue && v.rest) {
    rest = supportPose(v.cue, v.stroke, front, balls, shoulders.front);
    hold = restGrip(rest, shoulders.front, front);
  }
  if (joke?.front && w) {
    const { at, fingers, little, grasp } = joke.front;
    idle.origin.lerp(plus(ground, [direct(at), 1]), w);
    idle.axes = turnTo(
      idle.axes,
      frame(direct(fingers), direct(little).multiplyScalar(front)),
      w,
    );
    relaxed = blend(loose, grasp, w);
  }
  // On its way to the cloth and back, the hand passes over the balls.
  const arc = 0.15 * Math.sin(Math.PI * lean);
  const frontHand = hold
    ? {
        grasp: blend(relaxed, hold.grasp, lean),
        place: {
          origin: plus(idle.origin.clone().lerp(hold.place.origin, lean), [
            up,
            arc,
          ]),
          axes: turnTo(idle.axes, hold.place.axes, lean),
          sign: front,
        },
      }
    : { grasp: relaxed, place: idle };

  // Both ends of the way are within reach, so the hand leads and the cue
  // follows it. On the shot itself the cue keeps the exact line.
  const standing = lerp(0.52 + 0.5 * squat, joke?.stick?.from ?? 0.52, w);
  const aimed = held(true);
  const distance = aimed ? lerp(standing, aimed.distance, over) : standing;
  const rising = plus(upright, [vertical, -standing]);
  if (joke?.stick) rising.lerp(plus(ground, [direct(joke.stick.hand), 1]), w);
  if (aimed) rising.lerp(aimed.place.origin, over);
  const backHand = butt(0, rising, axis);
  if (ruling && aimed)
    backHand.place.axes = turnTo(backHand.place.axes, aimed.place.axes, over);
  // A hand never leaves its arm.
  const within = (h: Pick<HandPose, "grasp" | "place">, from: T.Vector3) => {
    const gap = wristOf(h.grasp, h.place).sub(from),
      excess = gap.length() - reach;
    if (excess > 0) h.place.origin.addScaledVector(gap.normalize(), -excess);
  };
  // Carry the bridge along the planned arc. In an impossible stance
  // limit the arm independently so the notch still meets the cue.
  if (rest && hold) {
    const shift = frontHand.place.origin.clone().sub(hold.place.origin);

    for (const p of [rest.head, rest.handle, rest.end, ...rest.feet])
      p.add(shift);
  }
  within(frontHand, shoulders.front);
  within(backHand, shoulders.back);
  const drawn =
    v.cue && over === 1
      ? V(...v.cue.center)
      : plus(backHand.place.origin, [axis, distance]);
  const wrists = {
    front: wristOf(frontHand.grasp, frontHand.place),
    back: wristOf(backHand.grasp, backHand.place),
  };
  const elbows = {
    front: elbowOver(
      shoulders.front,
      wrists.front,
      size.upperArm,
      size.forearm,
      plus(
        ahead.clone().multiplyScalar(-1 + lean),
        [outward, 0.35 + 0.5 * lean],
        [up, -0.25 * lean],
      ),
      balls,
    ),
    back: elbowOver(
      shoulders.back,
      wrists.back,
      size.upperArm,
      size.forearm,
      plus(
        ahead.clone().multiplyScalar(-1 + 0.92 * lean),
        [outward, -0.45 + 0.32 * lean],
        [up, lean],
      ),
      balls,
    ),
  };

  // Steps follow the distance walked, so the feet do not slide.
  const way = V(Math.cos(g.heading), Math.sin(g.heading));
  const legs = [1, -1].map((s) => {
    const hip = plus(pelvis, [left, s * size.hip]);
    const phase = g.phase + (s > 0 ? 0 : Math.PI);
    const lead = s === front;
    // Each foot stays on the floor for half of the stride. During
    // swing it catches up, with matching velocity at heel strike and toe-off.
    const cycle = (phase % (2 * Math.PI)) / Math.PI;
    const t = Math.max(0, cycle - 1);
    const advance = stride * (0.25 - 0.5 * cycle + t * t * (3 - 2 * t));
    const ankle = plus(
      ground,
      [
        up,
        size.ankle + (0.075 * walk + 0.07 * run) * Math.sin(Math.PI * t) ** 2,
      ],
      [left, s * lerp(0.1, 0.15, lean)],
      [way, walk * advance],
      [ahead, lean * (lead ? 0.12 : -0.25) + squat * (lead ? 0.12 : -0.12)],
    );
    const moved = joke?.feet[lead ? 0 : 1];
    if (moved) ankle.addScaledVector(direct(moved), w);
    // The heel gives way before the leg gets longer.
    const span = ankle.clone().sub(hip),
      most = size.thigh + size.shin - 0.004;
    if (span.length() > most) {
      const flat = Math.hypot(span.x, span.y);
      const k = Math.sqrt(Math.max(0, most ** 2 - span.z ** 2)) / (flat || 1);
      ankle.set(hip.x + span.x * k, hip.y + span.y * k, ankle.z);
    }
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
  const gaze = lerp(-v.pitch * 0.6 * (1 - w) + w * (joke?.nod ?? 0), 0.3, lean);
  return {
    pelvis,
    waist,
    neck,
    crown: plus(neck, [
      plus(up, [ahead, clamp(gaze, -0.4, 0.8)]).normalize(),
      0.25,
    ]),
    left,
    ahead,
    shoulderLine: line.clone().multiplyScalar(front),
    chest: left.clone().cross(torso),
    shoulders,
    elbows,
    wrists,
    legs,
    hands: { front: frontHand, back: backHand },
    ground,
    drop: joke ? joke.drop * w : 0,
    gas: joke?.gas !== undefined && w > 0.3 ? joke.gas : undefined,
    chalk: joke?.chalk && w > 0.3 ? chalkAt(frontHand.place) : undefined,
    // Length of the way to the place where the body stands for the shot.
    detour: step.length(),
    rest,
    cue: {
      center: drawn.toArray() as CuePose["center"],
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
