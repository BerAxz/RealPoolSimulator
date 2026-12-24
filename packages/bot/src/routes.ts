import {
  type Ball,
  type Strike,
  type Vec,
  diameter as D,
  halfLength,
  halfWidth,
  pockets,
  radius,
} from "@rps/physics";
import { live, type Match, place, railed, targets } from "@rps/rules";
import {
  walkable,
  reachable,
  clearElevation,
  clearStroke,
  type Planar,
} from "@rps/shared";

export type Level = "easy" | "medium" | "hard";
export type Route = {
  angle: number;
  speed: number;
  kind: "pot" | "break" | "kick" | "defense";
  quality: number;
  correction: number;
};
// A triangle is opened with force. Against the cushions the first shot is
// chosen like any other.
export const breaking = (match: Match) =>
  match.phase === "break" && !railed(match.mode);
const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = (a: Vec, b: Vec) => Math.atan2(b[1] - a[1], b[0] - a[0]);
function behind(p: Vec, t: number, d: number): Vec {
  return [p[0] - d * Math.cos(t), p[1] - d * Math.sin(t), radius];
}

// Sweep the centre of a moving sphere against the other object balls.
export function openLane(balls: Ball[], a: Vec, b: Vec, ignore: number) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    l = x * x + y * y;
  if (l < 1e-14) return false;
  return balls.every(({ id, p }) => {
    if (!id || id === ignore) return true;
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l),
    );
    return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t) >= D;
  });
}
export function stance(p: Vec, yaw: number): Planar | undefined {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const open = [0, 0.18, -0.18, 0.36, -0.36],
    bridge = [0, 0.36, -0.36, 0.6, -0.6, 0.82, -0.82, 1.01, -1.01];
  for (const [sides, distances] of [
    [open, [1.08, 0.8, 1.3, 1.459]],
    [bridge, [1.2, 1.459, 1.65, 1.84]],
  ] as const)
    for (const lateral of sides)
      for (const d of distances) {
        const x = p[0] - d * c - lateral * s,
          y = p[1] - d * s + lateral * c;
        const body = { x, y, yaw };
        if (walkable(x, y) && reachable(body, p, yaw)) return body;
      }
}
export function pose(balls: Ball[], cmd: Strike) {
  const cue = balls.find((b) => !b.id && b.state === "REST");
  if (
    !cue ||
    !Number.isFinite(cmd.cueSpeedMps) ||
    cmd.cueSpeedMps < 0.05 ||
    cmd.cueSpeedMps > 8
  )
    return;
  const body = stance(cue.p, cmd.azimuthRad);
  if (body && clearStroke(cue.p, cmd, balls)) return body;
}

// Raise the cue over whatever lies behind the ball, exactly like a player.
export function lift(balls: Ball[], cmd: Strike) {
  const cue = balls.find((b) => !b.id && b.state === "REST");
  const e = cue && clearElevation(cue.p, cmd, balls);
  if (e !== undefined) cmd.elevationRad = e;
  return pose(balls, cmd);
}

export function layouts(match: Match, balls: Ball[]): Ball[][] {
  if (!match.hand) return [balls];
  const options: Ball[][] = [];
  function add(x: number, y: number) {
    try {
      options.push(place(balls, 0, x, y, match.hand));
    } catch {
      /* Occupied or outside the permitted region. */
    }
  }
  if (match.phase === "break") {
    add(-0.7, 0);
    if (!breaking(match)) for (const y of [0.3, -0.3]) add(-0.7, y);
    return options;
  }
  const ids = targets(match, balls);
  for (const b of live(balls)) {
    if (!ids.includes(b.id)) continue;
    for (const h of pockets) {
      for (const length of [0.28, 0.56]) {
        const p = behind(b.p, angle(b.p, h.center), length);
        if (stance(p, angle(p, b.p))) add(p[0], p[1]);
      }
      if (options.length >= 24) return options;
    }
  }
  for (const x of [-0.7, -0.89, 0.68, 0])
    for (const y of [0, 0.32, -0.32]) add(x, y);
  return options;
}

export function routes(match: Match, all: Ball[], kicks = true): Route[] {
  const balls = live(all),
    cue = balls.find((b) => !b.id)?.p;
  if (!cue) return [];
  if (breaking(match))
    return [0.0304, -0.024, 0.006].map((delta) => ({
      angle: delta,
      speed: 6.7,
      quality: 1,
      kind: "break",
      correction: 0,
    }));
  const ids = targets(match, balls);
  const out: Route[] = [];
  for (const b of balls) {
    if (!ids.includes(b.id)) continue;
    const d = dist(cue, b.p);
    const line = angle(cue, b.p);
    const isEight = match.mode === "eight" && b.id === 8 && !match.solids;
    if (openLane(balls, cue, b.p, b.id) && !isEight) {
      out.push({
        angle: line,
        speed: 0.77 + 0.21 * d,
        kind: "defense",
        quality: 1 / (1 + d),
        correction: 0,
      });
    }
    for (const h of pockets) {
      const aim = angle(b.p, h.center);
      const ghost = behind(b.p, aim, D);
      const yaw = angle(cue, ghost),
        cut = aim - yaw,
        cos = Math.cos(cut);
      if (
        cos < 0.24 ||
        Math.abs(ghost[0]) > halfLength - radius ||
        Math.abs(ghost[1]) > halfWidth - radius
      )
        continue;
      if (
        !openLane(balls, b.p, h.center, b.id) ||
        !openLane(balls, cue, ghost, b.id)
      )
        continue;
      const travel = dist(b.p, h.center),
        run = dist(cue, ghost);
      const speed = Math.min(
        3.6,
        Math.sqrt(0.32 * run + (0.3 + 0.47 * travel) / (cos * cos)),
      );
      const quality = (cos * cos) / (0.55 + run + travel * 0.7);
      const correction = (-Math.sin(cut) * 0.045 * D) / Math.max(0.1, run);
      out.push({
        angle: yaw,
        speed,
        quality,
        correction,
        kind: "pot",
      });
    }
    if (!kicks || isEight) continue;
    // Mirror target across the centre's rail plane. Simulation decides the actual rebound.
    for (const axis of [0, 1] as const)
      for (const sign of [-1, 1]) {
        const wall = sign * ((axis ? halfWidth : halfLength) - radius);
        const mirror: Vec = [...b.p];
        mirror[axis] = 2 * wall - b.p[axis];
        const t = (wall - cue[axis]) / (mirror[axis] - cue[axis]);
        if (!(t > 0 && t < 1)) continue;
        const via: Vec = [
          cue[0] + t * (mirror[0] - cue[0]),
          cue[1] + t * (mirror[1] - cue[1]),
          radius,
        ];
        if (!openLane(balls, cue, via, -1) || !openLane(balls, via, b.p, b.id))
          continue;
        out.push({
          angle: angle(cue, via),
          speed: 1.65,
          quality: 0.3 / (1 + dist(cue, mirror)),
          kind: "kick",
          correction: 0,
        });
      }
  }
  return out.sort((a, b) => b.quality - a.quality);
}
export function command(r: Route, variant: number): Strike {
  const spin = variant === 2 ? 0.008 : variant === 3 ? -0.007 : 0;
  const lateral = variant === 4 ? 0.006 : variant === 5 ? -0.006 : 0;
  return {
    azimuthRad: r.angle + (variant === 1 ? r.correction : 0),
    cueSpeedMps: r.speed * ([1, 1.15, 0.9, 1.28, 1.2, 1.1][variant] ?? 1),
    elevationRad: Math.PI / 15,
    tipOffsetXMeter: lateral,
    tipOffsetZMeter: spin,
    contactModel: "supported",
  };
}

// When not even a cushion escape exists, push softly towards a legal ball or
// anywhere the cue fits. The solver still rejects shots that lose the match.
export function pushes(match: Match, all: Ball[]) {
  const balls = live(all),
    white = balls.find((b) => !b.id);
  if (!white) return [];
  const ids = targets(match, balls);
  const angles = balls
    .filter((b) => ids.includes(b.id))
    .map((b) => angle(white.p, b.p));
  for (let i = 0; i < 24; i++) angles.push((i * Math.PI) / 12);
  const out: { route: Route; cmd: Strike; balls: Ball[] }[] = [];
  for (const yaw of angles) {
    const route: Route = {
      angle: yaw,
      speed: 1.1,
      quality: 0,
      kind: "defense",
      correction: 0,
    };
    const cmd = command(route, 0);
    if (lift(all, cmd)) out.push({ route, cmd, balls: all });
    if (out.length === 6) break;
  }
  return out;
}

// For snookers only. Rank reachable escapes by tracing the first few cushion
// contacts on the inset rectangle. The real solver still has the final say.
export function escapes(match: Match, all: Ball[], dynamic = false) {
  const balls = live(all),
    white = balls.find((b) => !b.id);
  if (!white) return [];
  const legal = targets(match, balls);
  const options: { route: Route; cmd: Strike; balls: Ball[] }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 720; i++) {
    const yaw = (i * Math.PI) / 360;
    const route: Route = {
      angle: yaw,
      speed: 1.45,
      quality: 0,
      kind: "kick",
      correction: 0,
    };
    const cmd = command(route, 0);
    if (!lift(all, cmd)) {
      cmd.tipOffsetZMeter = 0.011;
      if (dynamic && !pose(all, cmd)) {
        cmd.contactModel = "dynamic";
        for (const elevation of [0.32, 0.48, 0.68, 0.88, 1.08, 1.28]) {
          cmd.elevationRad = elevation;
          if (pose(all, cmd)) break;
        }
      }
      if (!pose(all, cmd)) continue;
    }
    let [x, y] = white.p,
      u = Math.cos(yaw),
      v = Math.sin(yaw);
    for (let n = 0; n <= 3; n++) {
      const a = u ? (Math.sign(u) * (halfLength - radius) - x) / u : Infinity;
      const b = v ? (Math.sign(v) * (halfWidth - radius) - y) / v : Infinity;
      let length = Math.min(a, b),
        id = 0,
        margin = 0;
      for (const obj of balls) {
        if (!obj.id) continue;
        const dx = obj.p[0] - x,
          dy = obj.p[1] - y;
        const t = dx * u + dy * v,
          cross = Math.abs(dx * v - dy * u);
        if (t <= 0 || cross > D) continue;
        const hit = t - Math.sqrt(D * D - cross * cross);
        if (hit < length) {
          length = hit;
          id = obj.id;
          margin = 1 - cross / D;
        }
      }
      if (id) {
        if (
          legal.includes(id) &&
          (id !== 8 || match.solids || match.mode !== "eight")
        ) {
          const key = [n, id, Math.round(i / 4)].join("/");
          if (!seen.has(key)) {
            seen.add(key);
            route.kind = n ? "kick" : "defense";
            if (dynamic && id === 8) {
              const eight = balls.find((b) => b.id === id);
              const mouth =
                eight &&
                pockets.find((h) => dist(eight.p, h.center) < h.mouth / 2);
              if (mouth) route.kind = "pot";
            }
            route.speed = 1.12 + 0.42 * n;
            route.quality = (1 + margin) / (1 + n);
            cmd.cueSpeedMps =
              cmd.contactModel === "dynamic"
                ? Math.min(4, route.speed / Math.cos(cmd.elevationRad ?? 0))
                : route.speed;
            options.push({ route, cmd, balls: all });
          }
        }
        break;
      }
      if (length < 0) break;
      x += u * length;
      y += v * length;
      if (a < b) u *= -0.78;
      else v *= -0.78;
      const norm = Math.hypot(u, v);
      u /= norm;
      v /= norm;
    }
  }
  return options.sort((a, b) => b.route.quality - a.route.quality).slice(0, 12);
}
