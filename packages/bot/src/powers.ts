import {
  inactive,
  PhysicsWorld,
  powers,
  type PowerKind,
  type Strike,
} from "@rps/physics";
import { adjudicate } from "@rps/rules";
import type { Request, Result } from "./index.js";
import { lift } from "./routes.js";

// How wide a strip each power clears, to choose the directions worth trying.
const strip: Record<PowerKind, number> = {
  giant: 0.14,
  tiger: 0.13,
  fire: 0.08,
  ninjas: 0.3,
  kraken: 0.3,
  hole: 0.2,
  ice: 0.12,
  thunder: 0.15,
  fans: 0.15,
  tilt: 0.1,
  tank: 0.16,
};
const tries = { easy: 1, medium: 3, hard: 6 };
export function unleash(
  { state, match, level, seed }: Request,
  limit: number,
  result: Result,
  stop?: (found: boolean) => boolean,
): Result {
  const power = match.power ?? powers[0],
    white = state.balls.find((b) => !b.id);
  if (!white) return result;
  const rest = state.balls.filter((b) => b.id && !inactive(b));
  const aims = Array.from({ length: 72 }, (_, i) => {
    const azimuthRad = (i * Math.PI) / 36 - Math.PI,
      c = Math.cos(azimuthRad),
      s = Math.sin(azimuthRad);
    let worth = 0;
    for (const b of rest) {
      const x = b.p[0] - white.p[0],
        y = b.p[1] - white.p[1];
      if (x * c + y * s > 0 && Math.abs(y * c - x * s) < strip[power]) worth++;
    }
    return { azimuthRad, worth };
  }).sort((a, b) => b.worth - a.worth);
  // The easy one does not always see the best line.
  if (level === "easy") aims.splice(0, (seed >>> 0) % 9);
  const most = Math.min(tries[level], limit);
  let score = -1;
  for (const { azimuthRad } of aims) {
    if (result.tested >= most) break;
    if (stop?.(!!result.plan)) {
      result.interrupted = true;
      break;
    }
    const cmd: Strike = {
      azimuthRad,
      cueSpeedMps: level === "easy" ? 3.5 : 5,
      elevationRad: 0.09,
      tipOffsetXMeter: 0,
      tipOffsetZMeter: 0,
      contactModel: "dynamic",
    };
    if (!lift(state.balls, cmd)) continue;
    // Something to play, even if there is no time to look any further.
    result.plan ??= { cmd, kind: "break", placement: null };
    const world = new PhysicsWorld(state.balls, state.profile);
    world.applyCueStrike(cmd, power, match.trace);
    const events = [];
    while (
      !world.isAtRest() &&
      world.tick < state.profile.hz * 30 &&
      !stop?.(true)
    ) {
      world.step(16);
      events.push(...world.drainEvents());
    }
    result.tested++;
    const next = adjudicate(match, state.balls, events);
    const points = next.run - (next.hand ? 2 : 0);
    if (points <= score) continue;
    score = points;
    result.score = points;
    result.plan = { cmd, kind: "break", placement: null };
  }
  return result;
}
