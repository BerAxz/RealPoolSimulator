import {
  PhysicsWorld,
  type Snapshot,
  type Strike,
  type Event,
  type Trace,
} from "@rps/physics";
export type Guide = "OFF" | "BASIC" | "EXTENDED";
export type Point = [number, number, number?];
export type Path = { id: number; points: Point[] };
export interface Query {
  revision: number;
  level: Guide;
  state: Snapshot;
  cmd: Strike;
  // What a power left on the table for this stroke.
  trace?: Trace | null;
}
export interface Result {
  revision: number;
  paths: Path[];
}
function point(e: Event, id: number): Point {
  const [x, y] = id === e.id ? [e.x, e.y] : [e.otherX, e.otherY];
  if (x === undefined || y === undefined) throw Error("Missing contact");
  const z = id === e.id ? e.z : e.otherZ;
  return z === undefined ? [x, y] : [x, y, z];
}
export function predict({ state, level, cmd, revision, trace }: Query): Result {
  const paths: Path[] = [];
  const result = { revision, paths };
  if (level === "OFF") return result;
  const world = PhysicsWorld.restore(state);
  const cue = state.balls.find((b) => !b.id);
  if (cue?.state !== "REST" || !world.isAtRest()) return result;
  world.drainEvents();
  world.applyCueStrike(cmd, null, trace);
  const hz = state.profile.hz;
  let limit = Math.ceil(2 * hz);
  const tracking = new Map<number, Point[]>();
  function begin(id: number, p: Point) {
    const points = [p];
    paths.push({ id, points });
    tracking.set(id, points);
  }
  begin(0, [cue.p[0], cue.p[1]]);
  for (let i = 1; i <= limit && tracking.size && !world.isAtRest(); i++) {
    world.step();
    for (const e of world.drainEvents()) {
      if (e.type === "jump" || e.type === "bed") continue;
      if (e.type === "strike" || e.type === "rest") continue;
      if (e.type === "miscue" || e.type === "thaw") continue;
      if (!tracking.size) break;
      for (const [id, points] of tracking) {
        if (e.id !== id && (e.type !== "ball" || e.other !== id)) continue;
        points.push(point(e, id));
        tracking.delete(id);
      }
      if (
        paths.length === 1 &&
        !tracking.size &&
        level === "EXTENDED" &&
        e.type === "ball"
      ) {
        const target = e.id || e.other;
        if (target) {
          begin(0, point(e, 0));
          begin(target, point(e, target));
          limit = i + Math.ceil(0.42 * hz);
        }
      }
    }
    if (tracking.size && (i % 6 === 0 || i === limit || world.isAtRest())) {
      for (const b of world.snapshot().balls)
        tracking
          .get(b.id)
          ?.push(state.profile.dynamic ? [...b.p] : [b.p[0], b.p[1]]);
    }
  }
  return result;
}
