import {
  type Ball,
  type Event,
  PhysicsWorld,
  type Snapshot,
  type Strike,
} from "@rps/physics";
import { adjudicate, type Match, playable, tableFor } from "@rps/rules";
import { unleash } from "./powers.js";
import {
  breaking,
  command,
  escapes,
  type Level,
  layouts,
  lift,
  pose,
  pushes,
  type Route,
  routes,
} from "./routes.js";

export { type Level, pose, routes };
export const levels = {
  easy: { limit: 3, angle: 0.029, power: 0.23, position: 0 },
  medium: { limit: 7, angle: 0.008, power: 0.1, position: 20 },
  hard: { limit: 15, angle: 0.0015, power: 0.03, position: 50 },
};
export type Plan = {
  cmd: Strike;
  kind: Route["kind"];
  placement: [number, number] | null;
};
export type Request = {
  state: Snapshot;
  match: Match;
  level: Level;
  seed: number;
  retry?: boolean;
};
export type Budget = {
  limit?: number;
  // Told whether there is already a shot to play.
  stop?: (found: boolean) => boolean;
};
export type Result = {
  plan: Plan | null;
  tested: number;
  interrupted: boolean;
  score: number;
  opportunity: number;
};
type Option = { balls: Ball[]; route: Route; cmd: Strike };
function candidates(match: Match, balls: Ball[], level: Level) {
  const table = tableFor(match.mode);
  const pool: { balls: Ball[]; route: Route }[] = [];
  for (const layout of layouts(match, balls)) {
    for (const route of routes(match, layout)) {
      pool.push({ balls: layout, route });
    }
  }
  pool.sort((a, b) => b.route.quality - a.route.quality);
  const shots: Option[] = [],
    guards: Option[] = [],
    banks: Option[] = [];
  for (const { route, balls } of pool) {
    const list =
      route.kind === "defense" ? guards : route.kind === "kick" ? banks : shots;
    if (list.length >= (match.mode === "carom" ? 64 : 16)) continue;
    const cmd = command(route, 0);
    if (!lift(balls, cmd, table)) continue;
    list.push({ route, balls, cmd });
  }
  if (breaking(match)) return shots;
  const mix: Option[] = [];
  function variant(base: Option | undefined, n: number) {
    if (!base) return;
    const cmd = command(base.route, n);
    if (lift(base.balls, cmd, table)) mix.push({ ...base, cmd });
  }
  const best = shots[0];
  mix.push(...shots.slice(0, 2), ...guards.slice(0, 1));
  if (level !== "easy") {
    variant(best, 1);
    variant(best, 2);
  }
  if (level === "hard") {
    for (const n of [3, 4, 5]) variant(best, n);
    mix.push(...banks.slice(0, 1));
  }
  mix.push(
    ...shots.slice(2, 5),
    ...guards.slice(1, 4),
    ...banks.slice(0, 5),
    ...shots.slice(5),
    ...guards.slice(4),
    ...banks.slice(5),
  );
  return [...new Set(mix)];
}
function random(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2147483648 - 1;
  };
}
// The lag: straight up the table and back, as close as possible to the rail
// without a second contact. The lane is empty, so the speed is found by
// halving. The level spreads the shot, never the table.
function lagShot({ state, match, level, seed }: Request, result: Result) {
  const table = tableFor(match.mode),
    { angle, power } = levels[level];
  const at = (cueSpeedMps: number): Strike => ({
    azimuthRad: 0,
    cueSpeedMps,
    elevationRad: 0.09,
    tipOffsetXMeter: 0,
    tipOffsetZMeter: 0,
    ...(state.profile.dynamic ? { contactModel: "dynamic" } : {}),
  });
  const base = at(2);
  if (!lift(state.balls, base, table)) return result;
  const elevationRad = base.elevationRad ?? 0;
  let slow = 0.6,
    fast = 5;
  for (let i = 0; i < 9; i++) {
    const speed = (slow + fast) / 2,
      world = new PhysicsWorld(
        state.balls.filter((b) => !b.id),
        state.profile,
      );
    world.applyCueStrike({ ...at(speed), elevationRad });
    let back = false;
    for (let t = 0; t < state.profile.hz * 24 && !world.isAtRest(); t += 32) {
      world.step(32);
      back ||= world
        .drainEvents()
        .some((e) => e.type === "rail" && (e.x ?? 0) < 0);
      if (back) break;
    }
    result.tested++;
    if (back) fast = speed;
    else slow = speed;
  }
  const rnd = random(seed);
  const cmd = {
    ...at(slow * (1 + 0.5 * power * rnd())),
    elevationRad,
    azimuthRad: 0.6 * angle * rnd(),
  };
  result.plan = {
    cmd: lift(state.balls, cmd, table) ? cmd : { ...at(slow), elevationRad },
    kind: "break",
    placement: null,
  };
  return result;
}
export function selectShot(
  { state, match, level, seed, retry }: Request,
  budget: Budget = {},
): Result {
  const settings = levels[level],
    table = tableFor(match.mode);
  // Three balls are computed several times faster than sixteen.
  const most = settings.limit * (match.mode === "carom" ? 4 : 1);
  const limit = Math.min(most, Math.max(0, Math.floor(budget.limit ?? most)));
  const result: Result = {
    plan: null,
    tested: 0,
    interrupted: false,
    score: -1e6,
    opportunity: 0,
  };
  if (
    !Number.isFinite(limit) ||
    !limit ||
    !Number.isSafeInteger(seed) ||
    !playable(match) ||
    !PhysicsWorld.restore(state).isAtRest()
  )
    return result;
  if (match.phase === "lag")
    return lagShot({ state, match, level, seed }, result);
  if (match.power && !match.hand)
    return unleash({ state, match, level, seed }, limit, result, budget.stop);
  let best: Option | undefined;
  const stop = () => {
    if (budget.stop?.(!!best)) result.interrupted = true;
    return result.interrupted;
  };
  if (stop()) return result;
  let desperate = false;
  let concession: Option | undefined;
  const queue = candidates(match, state.balls, level);
  if (state.profile.dynamic) {
    // Prefer a low, legal shaft for the break and sample steeper escapes.
    for (const option of queue) {
      const low = { ...option.cmd, elevationRad: 0.09 };
      if (pose(option.balls, low, table)) option.cmd = low;
    }
    if (level === "hard" && match.phase === "play") {
      const steep = queue.slice(0, 3).map((o) => ({
        ...o,
        cmd: {
          ...o.cmd,
          contactModel: "dynamic" as const,
          elevationRad: 0.55,
        },
      }));
      queue.splice(9, 0, ...steep.filter((o) => pose(o.balls, o.cmd, table)));
    }
  }
  const regular = Math.min(queue.length, limit);
  queue.length = regular;
  for (let i = 0; i <= queue.length; i++) {
    if (stop()) break;
    if (
      i === regular &&
      !best &&
      match.phase === "play" &&
      budget.limit === undefined
    ) {
      const layout = queue[0]?.balls ?? layouts(match, state.balls)[0];
      if (layout) {
        const rescue = escapes(match, layout, !!state.profile.dynamic);
        // Compensate for the mirror estimate with alternate angles around
        // the rail normal. A retry uses different speed and spin samples.
        const offsets: Option[] = [];
        for (const base of rescue.slice(0, 5)) {
          for (const shift of retry
            ? [0.02, -0.02, 0.105, -0.105]
            : [0.07, -0.07]) {
            const cmd = {
              ...base.cmd,
              azimuthRad: base.cmd.azimuthRad + shift,
              cueSpeedMps: base.cmd.cueSpeedMps * (retry ? 1.27 : 1),
            };
            if (retry && cmd.tipOffsetZMeter === 0)
              cmd.tipOffsetXMeter = shift > 0 ? 0.005 : -0.005;
            if (lift(layout, cmd, table)) offsets.push({ ...base, cmd });
          }
        }
        if (retry) queue.push(...offsets, ...rescue.slice(0, 2));
        else queue.push(...rescue, ...offsets);
      }
    }
    if (
      i === queue.length &&
      !best &&
      !concession &&
      !desperate &&
      match.phase === "play" &&
      budget.limit === undefined
    ) {
      desperate = true;
      const layout = queue[0]?.balls ?? layouts(match, state.balls)[0];
      if (layout) queue.push(...pushes(match, layout));
    }
    const option = queue[i];
    if (!option) break;
    const { route, balls, cmd } = option;
    const world = new PhysicsWorld(balls, state.profile);
    world.applyCueStrike(cmd);
    result.tested++;
    const events: Event[] = [];
    for (
      let t = 0;
      t < state.profile.hz * 24 && !world.isAtRest() && !stop();
      t += 32
    ) {
      world.step(32);
      events.push(...world.drainEvents());
      if (events.length > 2048) break;
    }
    if (!world.isAtRest() || events.length > 2048 || result.interrupted)
      continue;
    const next = adjudicate(match, balls, events);
    const miss = events.some(
      (e) => e.type === "off" || (e.type === "pocket" && e.id === 0),
    );
    // Nobody runs out of shots. When every sampled escape fouls, play the first
    // one that does not lose the match and give the ball in hand away.
    if (
      (match.phase === "play" || match.mode !== "eight") &&
      next.phase !== "ended" &&
      (next.phase === "play" ||
        match.phase === "break" ||
        match.mode === "snooker") &&
      !events.some((e) => e.type === "off")
    )
      concession ??= option;
    if (
      next.hand ||
      miss ||
      (next.winner && next.winner !== match.turn) ||
      (next.phase === "choice" && next.turn !== match.turn)
    )
      continue;
    const stays = next.turn === match.turn;
    const after = world.snapshot().balls;
    const continuation =
      settings.position && next.phase === "play"
        ? routes(next, after, false).find(
            (r) => r.kind === "pot" && lift(after, command(r, 0), table),
          )
        : undefined;
    const opportunity = continuation?.quality ?? 0;
    const cue = after.find((b) => !b.id);
    const central = cue ? 1 - Math.hypot(cue.p[0], cue.p[1]) : 0;
    const trapped =
      cue &&
      (table.pockets.some(
        (h) =>
          Math.hypot(cue.p[0] - h.center[0], cue.p[1] - h.center[1]) < 0.125,
      ) ||
        after.some(
          (b) =>
            b.id &&
            b.state === "REST" &&
            Math.hypot(cue.p[0] - b.p[0], cue.p[1] - b.p[1]) < 0.1,
        ));
    const score =
      (trapped ? -70 : 0) +
      (next.winner ? 1000 : stays ? 100 : route.kind !== "pot" ? 10 : 0) +
      route.quality * 7 +
      settings.position * (stays ? opportunity + 0.14 * central : -opportunity);
    if (score > result.score) {
      result.score = score;
      result.opportunity = opportunity;
      best = option;
    }
    if (next.winner || breaking(match) || i >= regular) break;
  }
  if (budget.limit === undefined && !result.interrupted) best ??= concession;
  if (best) {
    const { cmd, route, balls } = best;
    const rnd = random(seed);
    const noisy = {
      ...cmd,
      azimuthRad:
        cmd.azimuthRad + rnd() * settings.angle * (breaking(match) ? 0.45 : 1),
      cueSpeedMps: Math.min(8, cmd.cueSpeedMps * (1 + rnd() * settings.power)),
    };
    const white = balls.find((b) => !b.id);
    if (white)
      result.plan = {
        cmd: lift(balls, noisy, table) ? noisy : cmd,
        kind: route.kind,
        placement: match.hand ? [white.p[0], white.p[1]] : null,
      };
  }
  return result;
}
