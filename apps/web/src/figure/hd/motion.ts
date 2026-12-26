// Small physics of what the muscles do not hold: springs for soft flesh and
// the inertia of the trunk, and a chain of points for long hair. They follow
// the drawn figure in real time and never reach the engine.
import * as T from "three";

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// Steps short enough for the stiffest spring at any refresh rate.
const slice = 1 / 120;
export const slices = (seconds: number) =>
  Math.max(1, Math.min(12, Math.ceil(seconds / slice)));

// A point tied to another one that moves. Its delay is what is drawn.
export function spring(hertz: number, damping: number, most: number) {
  const w = 2 * Math.PI * hertz,
    at = V(),
    speed = V(),
    lag = V(),
    last = V(),
    now = V();
  let ready = false;
  return {
    lag,
    kick(push: T.Vector3) {
      speed.add(push);
    },
    reset() {
      ready = false;
      speed.set(0, 0, 0);
      lag.set(0, 0, 0);
    },
    update(target: T.Vector3, seconds: number) {
      // A jump is a reconnection or another place, not a movement.
      if (!ready || at.distanceTo(target) > 0.5) {
        at.copy(target);
        last.copy(target);
        speed.set(0, 0, 0);
        ready = true;
      }
      if (seconds > 0) {
        const n = slices(seconds),
          h = seconds / n;
        for (let i = 1; i <= n; i++) {
          // What it follows also advances little by little within a frame.
          now.lerpVectors(last, target, i / n);
          // Implicit in the speed, so it cannot blow up.
          speed
            .addScaledVector(now, w * w * h)
            .addScaledVector(at, -w * w * h)
            .divideScalar(1 + 2 * damping * w * h + w * w * h * h);
          at.addScaledVector(speed, h);
        }
        last.copy(target);
      }
      lag.subVectors(at, target);
      if (lag.length() > most) {
        lag.setLength(most);
        at.copy(target).add(lag);
      }
      return lag;
    },
  };
}
export type Spring = ReturnType<typeof spring>;

// Something round that the hair cannot enter.
export interface Capsule {
  a: T.Vector3;
  b: T.Vector3;
  r: number;
}
export function chain(lengths: readonly number[], stiff: readonly number[]) {
  const points = Array.from({ length: lengths.length + 1 }, () => V()),
    before = points.map((p) => p.clone());
  let ready = false;
  const line = new T.Line3(),
    near = V(),
    move = V();
  return {
    points,
    reset() {
      ready = false;
    },
    // `rest` is the shape it would keep if it were rigid.
    update(
      rest: readonly T.Vector3[],
      solids: readonly Capsule[],
      seconds: number,
    ) {
      const root = rest[0] as T.Vector3;
      if (!ready || (points[0] as T.Vector3).distanceTo(root) > 0.5) {
        for (const [i, p] of points.entries()) {
          p.copy(rest[i] ?? root);
          before[i]?.copy(p);
        }
        ready = true;
      }
      if (seconds <= 0) return points;
      const n = slices(seconds),
        h = seconds / n,
        start = (points[0] as T.Vector3).clone();
      for (let k = 1; k <= n; k++) {
        const top = points[0] as T.Vector3;
        top.lerpVectors(start, root, k / n);
        before[0]?.copy(top);
        for (let i = 1; i < points.length; i++) {
          const p = points[i] as T.Vector3,
            old = before[i] as T.Vector3;
          move.subVectors(p, old).multiplyScalar(Math.exp(-3.2 * h));
          old.copy(p);
          p.add(move);
          p.z -= 9.81 * h * h;
          // The knot holds the first lock better than the last one.
          const goal = rest[i] as T.Vector3;
          p.lerp(goal, 1 - Math.exp(-(stiff[i - 1] ?? 0) * h));
        }
        for (let turn = 0; turn < 4; turn++) {
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1] as T.Vector3,
              b = points[i] as T.Vector3,
              l = lengths[i - 1] ?? 0.05;
            move.subVectors(b, a);
            const d = move.length() || 1e-6,
              fix = (d - l) / d;
            if (i === 1) b.addScaledVector(move, -fix);
            else {
              a.addScaledVector(move, 0.35 * fix);
              b.addScaledVector(move, -0.65 * fix);
            }
          }
          for (const { a, b, r } of solids) {
            line.set(a, b);
            for (let i = 1; i < points.length; i++) {
              const p = points[i] as T.Vector3;
              line.closestPointToPoint(p, true, near);
              move.subVectors(p, near);
              const d = move.length();
              if (d < r && d > 1e-6) p.addScaledVector(move, (r - d) / d);
            }
          }
        }
      }
      return points;
    },
  };
}
export type Chain = ReturnType<typeof chain>;
