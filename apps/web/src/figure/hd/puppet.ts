// The skeleton of a high resolution figure. It takes the pose shared with the
// simple figures, keeps hands, feet and cue where the pose puts them, and adds
// what makes a body look alive: weight, breath, inertia, gaze and expression.
import { type Ball, inactive } from "@rps/physics";
import * as T from "three";
import { size } from "../body.js";
import type { Emote } from "../emotes.js";
import type { Point } from "../sculpt.js";
import { bend, type Gait, type stance } from "../stance.js";
import { skin } from "../rig.js";
import type { FineMesh } from "./build.js";
import { flesh } from "./material.js";
import { acting, calm, type Mood, soften } from "./mood.js";
import { chain, spring } from "./motion.js";
import {
  arm,
  count,
  eye,
  joint,
  kneeHeight,
  sided,
  sides,
  skull,
  tail,
} from "./skeleton.js";

type Pose = ReturnType<typeof stance>;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const at = (p: Point) => V(...p);
const up = V(0, 0, 1);
const clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp,
  smooth = T.MathUtils.smoothstep;

const neckRest = V(-0.012, 0, size.neck),
  skullRest = at(skull),
  waistRest = V(0, 0, size.waist),
  pelvisRest = V(0, 0, size.pelvis);
const chestTop = V(0, 0, size.neck);

function shell(data: FineMesh, material: T.Material) {
  const mesh = skin(data, material);
  mesh.receiveShadow = true;
  return mesh;
}
// Rotation from the rest position to a basis given by its forward and up.
const turned = (ahead: T.Vector3, above: T.Vector3) => {
  const z = above.clone().normalize(),
    y = z.clone().cross(ahead).normalize(),
    x = y.clone().cross(z);
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, z),
  );
};
const between = (a: T.Vector3, b: T.Vector3) =>
  new T.Quaternion().setFromUnitVectors(
    a.clone().normalize(),
    b.clone().normalize(),
  );
const axis = (v: T.Vector3, angle: number) =>
  new T.Quaternion().setFromAxisAngle(v, angle);
const half = (a: T.Quaternion, b: T.Quaternion, t = 0.5) =>
  a.clone().slerp(b, t);

export interface Scene {
  seconds: number;
  gait: Gait;
  crouch: number;
  // 1 if the bridge is made with the left hand and -1 with the right one.
  front: number;
  balls: readonly Ball[];
  // The camera, for whoever looks back at it.
  eye: readonly [number, number, number] | undefined;
  gesture: { name: Emote; seconds: number; weight: number } | undefined;
}

export function puppet(upper: FineMesh, lower: FineMesh, long: boolean) {
  const material = flesh();
  const bones = Array.from({ length: count }, () => new T.Bone());
  const skeleton = new T.Skeleton(
    bones,
    bones.map(() => new T.Matrix4()),
  );
  const top = shell(upper, material),
    legs = shell(lower, material);
  for (const mesh of [top, legs]) mesh.bind(skeleton, new T.Matrix4());

  const matrix = new T.Matrix4(),
    back = new T.Matrix4();
  // Moves a joint: what was at `from` goes to `to` and turns around it.
  const set = (
    id: number,
    from: T.Vector3,
    to: T.Vector3,
    turn: T.Quaternion,
    scale?: T.Vector3,
  ) => {
    const bone = bones[id];
    if (!bone) return;
    matrix.compose(to, turn, scale ?? V(1, 1, 1));
    bone.matrixWorld.multiplyMatrices(
      matrix,
      back.makeTranslation(-from.x, -from.y, -from.z),
    );
  };
  const trunk = spring(1.7, 0.42, 0.055),
    flesh_ = spring(4.2, 0.22, 0.012),
    locks = spring(3.1, 0.2, 0.022),
    nod = spring(2.3, 0.5, 0.03);
  const segments = tail
    .slice(1)
    .map((p, i) => at(p).distanceTo(at(tail[i] ?? p)));
  const pony = chain(segments, [26, 7, 2.5, 1.2]);
  const mood: Mood = { ...calm };
  let clock = 0,
    blink = 1.5,
    shut = 0,
    glance = 0,
    exertion = 0,
    seen: string | undefined;
  const look = V(1, 0, 0),
    wander = { x: 0, y: 0 };
  // Everyone keeps their own rhythm.
  const own = Math.random() * 100;

  return {
    meshes: [top, legs],
    legs,
    material,
    // Another skin on the same joints.
    share(data: FineMesh) {
      const mesh = shell(data, material.clone());
      mesh.material.onBeforeCompile = material.onBeforeCompile;
      mesh.material.customProgramCacheKey = material.customProgramCacheKey;
      mesh.bind(skeleton, new T.Matrix4());
      return mesh;
    },
    reset() {
      for (const s of [trunk, flesh_, locks, nod, pony]) s.reset();
    },
    dispose() {
      for (const mesh of [top, legs]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      skeleton.dispose();
      material.dispose();
    },
    // Returns the pose with the elbows where the living body has them.
    update(p: Pose, scene: Scene) {
      const { gait, seconds: dt, gesture } = scene;
      clock += dt;
      const t = clock + own,
        lean = gait.lean,
        walk = gait.pace * (1 - lean),
        run = (gait.run ?? 0) * walk,
        play = gesture ? gesture.weight * (1 - lean) : 0,
        idle = (1 - lean) * (1 - walk) * (1 - play);
      exertion +=
        (Math.max(run, 0.7 * play) - exertion) * (1 - Math.exp(-dt * 0.5));

      // A blow or the start of a gesture shakes what is loose.
      const now = gesture && gesture.weight > 0.05 ? gesture.name : undefined;
      if (now !== seen) {
        seen = now;
        if (now === "ouch") {
          trunk.kick(p.ahead.clone().multiplyScalar(0.9).setZ(-0.5));
          nod.kick(p.ahead.clone().multiplyScalar(0.7));
          flesh_.kick(V(0, 0, -0.3));
        }
      }

      // ---- Trunk ----
      const breath = Math.sin(t * lerp(1.45, 3.4, exertion)),
        deep = lerp(0.6, 1.5, exertion) * (1 - 0.55 * lean);
      const step = Math.sin(gait.phase);
      const shift = Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.171 + 1.3) * 0.4;
      const pelvis = p.pelvis
        .clone()
        .addScaledVector(p.left, 0.016 * idle * shift + 0.017 * walk * step)
        .addScaledVector(up, -0.004 * idle * Math.abs(shift));
      trunk.update(pelvis, dt);
      const sway = trunk.lag.clone().multiplyScalar(1 - 0.92 * lean);
      // The hips turn with the leg that goes ahead and the shoulders against it.
      const stridden = Math.cos(gait.phase);
      const ahead = p.ahead.clone();
      const hips = turned(
        ahead,
        up
          .clone()
          .addScaledVector(
            ahead,
            0.12 * scene.crouch * (1 - lean) + 0.22 * lean,
          )
          .addScaledVector(p.left, 0.035 * idle * shift + 0.05 * walk * step),
      ).multiply(axis(up, (0.085 + 0.05 * run) * walk * -stridden));
      const chestUp = p.neck.clone().sub(p.waist).normalize();
      const shoulderLine = p.shoulderLine.clone();
      const chestAhead = shoulderLine.clone().cross(chestUp);
      const tilt = chestUp
        .clone()
        .addScaledVector(p.left, -0.03 * idle * shift - 0.03 * walk * step)
        .addScaledVector(sway.clone().setZ(0), 2.6);
      const chest = turned(chestAhead, tilt).multiply(
        axis(
          up,
          ((0.075 + 0.06 * run) * stridden * walk +
            0.025 * idle * Math.sin(t * 0.23)) *
            (1 - lean),
        ),
      );
      const waist = pelvis
        .clone()
        .add(p.waist.clone().sub(p.pelvis))
        .addScaledVector(sway, 0.35);
      const neck = waist
        .clone()
        .add(V(0, 0, p.neck.distanceTo(p.waist)).applyQuaternion(chest))
        .addScaledVector(up, 0.0022 * breath * deep);
      flesh_.update(waist, dt);
      set(joint("pelvis"), pelvisRest, pelvis, hips);
      const belly = half(hips, chest, 0.5);
      set(
        joint("belly"),
        waistRest,
        waist.clone().addScaledVector(flesh_.lag, 0.8),
        belly,
        V(1 - 0.006 * breath * deep, 1 - 0.003 * breath * deep, 1),
      );
      // The ribs open with the air.
      set(
        joint("chest"),
        chestTop,
        neck.clone().addScaledVector(flesh_.lag, 0.25),
        chest,
        V(1 + 0.017 * breath * deep, 1 + 0.008 * breath * deep, 1),
      );

      // ---- Head ----
      const straight = turned(
        p.left.clone().cross(p.crown.clone().sub(p.neck)),
        p.crown.clone().sub(p.neck),
      );
      nod.update(neck, dt);
      const drift = nod.lag.clone().multiplyScalar(1 - 0.8 * lean);
      const head = straight.clone();
      head
        .premultiply(axis(p.left, 2.2 * drift.dot(ahead) - 0.4 * drift.z))
        .premultiply(axis(ahead, -1.8 * drift.dot(p.left)))
        .multiply(
          axis(
            V(1, 0, 0),
            0.035 * idle * Math.sin(t * 0.31 + 2) + 0.02 * walk * step,
          ),
        )
        .multiply(axis(up, 0.1 * wander.x * (1 - lean) * (1 - play)));
      const nape = half(chest, head, 0.5);
      const crown = neck
        .clone()
        .add(skullRest.clone().sub(neckRest).applyQuaternion(nape));
      set(joint("neck"), neckRest, neck, nape);
      set(joint("head"), skullRest, crown, head);

      // ---- Face ----
      const goal: Mood = {
        ...calm,
        focus: 0.05 + 0.5 * lean + 0.25 * run,
        squint: 0.12 + 0.28 * lean,
        press: 0.35 * lean,
        open: 0.18 * run + 0.1 * exertion,
        smile: 0.08 + 0.22 * idle * smooth(Math.sin(t * 0.19), 0.6, 0.95),
      };
      if (gesture && play > 0)
        for (const [key, value] of Object.entries(
          acting(gesture.name, gesture.seconds),
        ) as [keyof Mood, number][])
          goal[key] = lerp(goal[key], value, play);
      soften(mood, goal, 1 - Math.exp(-dt * 11));
      blink -= dt;
      if (blink < 0) {
        // Now and then twice in a row, and seldom while aiming.
        shut = 1;
        blink =
          Math.random() < 0.14
            ? 0.28
            : (2 + 3.6 * Math.random()) * (1 + 1.2 * lean);
      }
      shut = Math.max(0, shut - dt / 0.17);
      const lid = Math.max(
        Math.sin(Math.PI * Math.min(1, shut)) ** 0.7,
        mood.shut,
      );
      // Eyes: what moves, the white, the ball ahead or whoever watches.
      glance -= dt;
      if (glance < 0) {
        glance = 0.5 + 2.4 * Math.random() * (1 + lean);
        wander.x = (Math.random() - 0.5) * 2;
        wander.y = (Math.random() - 0.5) * 2;
      }
      const seenFrom = crown
        .clone()
        .add(V(eye.x, 0, eye.z).sub(skullRest).applyQuaternion(head));
      const face = V(1, 0, 0).applyQuaternion(head);
      const target = V();
      let best = -Infinity;
      const consider = (q: T.Vector3, want: number) => {
        const d = q.clone().sub(seenFrom).normalize(),
          facing = d.dot(face);
        if (facing > 0.72 && want + facing > best) {
          best = want + facing;
          target.copy(q);
        }
      };
      for (const b of scene.balls) {
        if (inactive(b)) continue;
        const speed = Math.hypot(b.v[0], b.v[1]);
        consider(
          V(...b.p),
          (speed > 0.02 ? 1 + Math.min(1, speed) : 0) + (b.id ? 0 : 0.35),
        );
      }
      if (scene.eye && lean < 0.5)
        consider(V(...scene.eye), 0.4 + 0.9 * wander.x);
      const line =
        best > -Infinity ? target.sub(seenFrom).normalize() : face.clone();
      line.lerp(face, 0.25).normalize();
      // Quick jumps from one place to another.
      look.lerp(line, 1 - Math.exp(-dt * 26)).normalize();
      const inside = look.clone().applyQuaternion(head.clone().invert());
      const side = clamp(
          Math.atan2(inside.y, inside.x) + 0.035 * wander.x,
          -0.5,
          0.5,
        ),
        rise = clamp(
          Math.asin(clamp(inside.z, -1, 1)) + 0.02 * wander.y,
          -0.42,
          0.35,
        );

      const place = (
        id: number,
        pivot: T.Vector3,
        turn: T.Quaternion | undefined,
        move: T.Vector3 | undefined,
        parent?: { pivot: T.Vector3; turn: T.Quaternion },
      ) => {
        const q = move ? pivot.clone().add(move) : pivot.clone(),
          r = turn?.clone() ?? new T.Quaternion();
        if (parent) {
          q.sub(parent.pivot).applyQuaternion(parent.turn).add(parent.pivot);
          r.premultiply(parent.turn);
        }
        q.sub(skullRest).applyQuaternion(head).add(crown);
        set(id, pivot, q, r.premultiply(head));
      };
      const { smile, sad, open, press, kiss, focus, worry, surprise, doubt } =
        mood;
      const hinge = V(-0.004, 0, 1.611),
        left = V(0, 1, 0);
      const jaw = {
        pivot: hinge,
        turn: axis(left, 0.3 * open - 0.012 * press),
      };
      place(joint("jaw"), hinge, undefined, undefined, jaw);
      place(
        joint("lipUp"),
        V(0.09, 0, 1.578),
        undefined,
        V(
          -0.0012 * press + 0.003 * kiss - 0.0012 * smile,
          0,
          0.0014 * smile + 0.002 * open - 0.0009 * press,
        ),
      );
      place(
        joint("lipDown"),
        V(0.09, 0, 1.569),
        undefined,
        V(
          -0.0012 * press + 0.003 * kiss - 0.001 * smile,
          0,
          0.0012 * press + 0.0006 * smile,
        ),
        jaw,
      );
      for (const s of sides) {
        const only = s > 0 ? 1 : 0.55;
        place(
          sided("corner", s),
          V(0.081, 0.0245 * s, 1.5735),
          undefined,
          V(
            -0.0052 * smile + 0.002 * kiss,
            s * (0.0058 * smile - 0.006 * kiss - 0.001 * sad),
            0.0066 * smile * lerp(1, only, doubt) - 0.0058 * sad,
          ),
          { pivot: hinge, turn: axis(left, 0.14 * open) },
        );
        place(
          sided("cheek", s),
          V(0.06, 0.041 * s, 1.606),
          undefined,
          V(
            0.0022 * smile,
            0.0012 * s * smile,
            0.0046 * smile + 0.0012 * mood.squint,
          ),
        );
        const one = s > 0 ? doubt : -0.35 * doubt;
        place(
          sided("browIn", s),
          V(0.092, 0.014 * s, 1.659),
          undefined,
          V(
            0,
            -s * 0.0032 * focus,
            -0.0052 * focus + 0.0058 * worry + 0.0052 * surprise + 0.0035 * one,
          ),
        );
        place(
          sided("browOut", s),
          V(0.08, 0.044 * s, 1.66),
          undefined,
          V(
            0,
            -s * 0.0008 * focus,
            -0.0014 * focus - 0.0025 * worry + 0.0048 * surprise + 0.0062 * one,
          ),
        );
        const centre = V(eye.x, eye.y * s, eye.z);
        // The eyes meet at what they look at.
        const turn = axis(up, side - s * 0.02).multiply(axis(left, -rise));
        place(sided("eye", s), centre, turn, undefined);
        const narrow = clamp(
          mood.squint + 0.35 * smile - 0.6 * surprise,
          -0.3,
          0.8,
        );
        const close = lerp(
            0.2 * narrow -
              0.62 * Math.min(0, rise) * 0.9 -
              0.45 * Math.max(0, rise),
            0.6,
            lid,
          ),
          raise = lerp(
            0.17 * narrow + 0.3 * Math.min(0, rise) * -0.5,
            0.13,
            lid,
          );
        place(sided("lidUp", s), centre, axis(left, close), undefined);
        place(sided("lidDown", s), centre, axis(left, -raise), undefined);
      }

      // ---- Hair ----
      const crest = crown.clone().add(V(0, 0, 0.14).applyQuaternion(head));
      locks.update(crest, dt);
      const loose = locks.lag.clone().applyQuaternion(head.clone().invert());
      set(
        joint("hair"),
        skullRest,
        crown,
        head
          .clone()
          .multiply(axis(left, clamp(loose.x * 5, -0.09, 0.09)))
          .multiply(axis(V(1, 0, 0), clamp(-loose.y * 5, -0.09, 0.09))),
      );
      if (long) {
        const rest = tail.map((q) =>
          at(q).sub(skullRest).applyQuaternion(head).add(crown),
        );
        // Hangs from the knot whatever the head does.
        for (let i = 1; i < rest.length; i++) {
          const q = rest[i] as T.Vector3,
            o = rest[0] as T.Vector3;
          q.lerp(
            V(o.x, o.y, o.z)
              .addScaledVector(
                V(-1, 0, 0).applyQuaternion(head).setZ(0),
                0.03 + 0.004 * i,
              )
              .addScaledVector(up, -0.052 * i),
            0.55,
          );
        }
        const points = pony.update(
          rest,
          [
            {
              a: crown.clone().add(V(-0.006, 0, 0.09).applyQuaternion(head)),
              b: crown.clone().add(V(-0.012, 0, 0.05).applyQuaternion(head)),
              r: 0.118,
            },
            { a: crown, b: neck, r: 0.077 },
            {
              a: neck.clone().addScaledVector(shoulderLine, 0.12),
              b: neck.clone().addScaledVector(shoulderLine, -0.12),
              r: 0.085,
            },
            { a: neck, b: waist, r: 0.142 },
          ],
          dt,
        );
        for (let i = 0; i < 4; i++) {
          const a = at(tail[i] as Point),
            b = at(tail[i + 1] as Point),
            from = points[i] as T.Vector3,
            to = points[i + 1] as T.Vector3;
          const before = b.sub(a).applyQuaternion(head);
          set(
            joint(`tail${i}`),
            a,
            from,
            between(before, to.clone().sub(from)).multiply(head),
          );
        }
      }

      // ---- Arms ----
      const elbows = { ...p.elbows };
      for (const s of sides) {
        const role = s === scene.front ? "front" : "back";
        const socket = V(0, s * size.shoulder, size.shoulderHeight);
        const lift = 0.004 * breath * deep * (1 - lean);
        const shoulder = neck
          .clone()
          .add(socket.clone().sub(chestTop).applyQuaternion(chest))
          .addScaledVector(up, lift);
        // While aiming the shoulders stay where the pose needs them.
        shoulder.lerp(p.shoulders[role], lean);
        const wrist = p.wrists[role];
        const reach = size.upperArm + size.forearm - 0.004,
          gap = wrist.clone().sub(shoulder);
        if (gap.length() > reach)
          shoulder.copy(wrist).addScaledVector(gap.normalize(), -reach);
        const pole = p.elbows[role]
          .clone()
          .sub(p.shoulders[role].clone().lerp(wrist, 0.5));
        // At rest the elbow points back rather than out.
        pole.addScaledVector(
          p.left,
          -0.55 * (1 - lean) * (1 - play) * pole.dot(p.left),
        );
        const elbow = bend(shoulder, wrist, size.upperArm, size.forearm, pole);
        if (lean > 0) elbow.lerp(p.elbows[role], lean);
        elbows[role] = elbow;
        const hang = V(0, s, -1).normalize();
        const upperWay = elbow.clone().sub(shoulder),
          lowerWay = wrist.clone().sub(elbow);
        const upperTurn = between(
          hang.clone().applyQuaternion(chest),
          upperWay,
        ).multiply(chest);
        const lowerTurn = between(upperWay, lowerWay).multiply(upperTurn);
        // The collarbone follows an arm that goes up.
        const raised = smooth(
          upperWay.clone().normalize().dot(chestUp),
          -0.5,
          0.9,
        );
        const collar = half(chest, upperTurn, 0.06 + 0.1 * raised);
        set(
          sided("collar", s),
          socket,
          shoulder,
          collar,
          V(1 + 0.008 * breath * deep, 1, 1),
        );
        set(sided("shoulder", s), socket, shoulder, half(chest, upperTurn));
        set(sided("upper", s), socket, shoulder, upperTurn);
        const joint_ = at(arm(s, size.upperArm));
        const fold =
          1 -
          clamp(upperWay.normalize().dot(lowerWay.clone().normalize()), -1, 1);
        set(
          sided("elbow", s),
          joint_,
          elbow,
          half(upperTurn, lowerTurn),
          V(1 + 0.07 * fold, 1 + 0.07 * fold, 1 + 0.07 * fold),
        );
        set(sided("fore", s), joint_, elbow, lowerTurn);
        set(
          sided("twist", s),
          at(arm(s, size.upperArm + size.forearm)),
          wrist,
          lowerTurn,
        );
      }

      // ---- Legs ----
      for (const [i, s] of sides.entries()) {
        const leg = p.legs[i];
        if (!leg) continue;
        const hip = pelvis
          .clone()
          .add(V(0, s * size.hip, 0).applyQuaternion(hips));
        // Heel first, then the whole foot, then the toes.
        const cycle =
          ((gait.phase + (s > 0 ? 0 : Math.PI)) % (2 * Math.PI)) / Math.PI;
        const strike = 1 - smooth(cycle, 0, 0.22),
          push = smooth(cycle, 0.62, 1) * (1 - smooth(cycle, 1.05, 1.45)),
          swing = smooth(cycle, 1.5, 1.95);
        const heel = walk * (0.62 + 0.2 * run) * push,
          toe = walk * 0.27 * Math.max(strike, swing);
        const forward = leg.toe.clone().sub(leg.ankle).setZ(0).normalize();
        const across = up.clone().cross(forward);
        const ankle = leg.ankle.clone();
        // The ball of the foot stays on the floor while the heel leaves it.
        const pivot = ankle.clone().addScaledVector(forward, 0.1);
        pivot.z -= 0.052;
        ankle.sub(pivot).applyAxisAngle(across, heel).add(pivot);
        const most = size.thigh + size.shin - 0.003,
          span = ankle.clone().sub(hip);
        if (span.length() > most) ankle.copy(hip).add(span.setLength(most));
        const pole = leg.knee.clone().sub(leg.hip.clone().lerp(leg.ankle, 0.5));
        pole.addScaledVector(ahead, 0.02);
        const knee = bend(hip, ankle, size.thigh, size.shin, pole);
        const thigh = between(
            V(0, 0, -1).applyQuaternion(hips),
            knee.clone().sub(hip),
          ).multiply(hips),
          shin = between(
            knee.clone().sub(hip),
            ankle.clone().sub(knee),
          ).multiply(thigh);
        const hipRest = V(0, s * size.hip, size.pelvis),
          kneeRest = V(0, s * size.hip, kneeHeight),
          ankleRest = V(0, s * size.hip, size.ankle),
          ballRest = V(0.1, s * size.hip, 0.028);
        const flex =
          1 -
          clamp(
            knee
              .clone()
              .sub(hip)
              .normalize()
              .dot(ankle.clone().sub(knee).normalize()),
            -1,
            1,
          );
        set(sided("groin", s), hipRest, hip, half(hips, thigh));
        set(sided("thigh", s), hipRest, hip, thigh);
        set(
          sided("knee", s),
          kneeRest,
          knee,
          half(thigh, shin),
          V(1 + 0.05 * flex, 1 + 0.05 * flex, 1 + 0.05 * flex),
        );
        set(sided("shin", s), kneeRest, knee, shin);
        const flat = turned(forward, up);
        const tipped = axis(across, heel - toe).multiply(flat);
        set(sided("foot", s), ankleRest, ankle, tipped);
        const ballAt = ankle
          .clone()
          .add(ballRest.clone().sub(ankleRest).applyQuaternion(tipped));
        set(
          sided("toes", s),
          ballRest,
          ballAt,
          axis(across, -Math.min(heel, 0.55)).multiply(tipped),
        );
      }
      return elbows;
    },
  };
}
export type Puppet = ReturnType<typeof puppet>;
