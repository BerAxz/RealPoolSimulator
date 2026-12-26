import {
  type Ball,
  pool,
  type Strike,
  type Table,
  type Vec,
} from "@rps/physics";
import {
  baulk,
  live,
  type Match,
  place,
  railed,
  red,
  tableFor,
  targets,
  value,
} from "@rps/rules";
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
  // Height of the tip over the centre, when the route depends on it.
  spin?: number;
};
// A triangle is opened with force. Against the cushions the first shot is
// chosen like any other.
export const breaking = (match: Match) =>
  match.phase === "break" &&
  !railed(match.mode) &&
  match.mode !== "snooker" &&
  match.mode !== "carom";
const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = (a: Vec, b: Vec) => Math.atan2(b[1] - a[1], b[0] - a[0]);
function behind(p: Vec, t: number, d: number): Vec {
  return [p[0] - d * Math.cos(t), p[1] - d * Math.sin(t), p[2]];
}

// Sweep the centre of a moving sphere against the other object balls.
// The height of its start is its radius.
export function openLane(balls: Ball[], a: Vec, b: Vec, ignore: number) {
  const D = 2 * a[2];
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
export function stance(p: Vec, yaw: number, table: Table): Planar | undefined {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const open = [0, 0.18, -0.18, 0.36, -0.36],
    bridge = [0, 0.36, -0.36, 0.6, -0.6, 0.82, -0.82, 1.01, -1.01, 1.25, -1.25];
  for (const [sides, distances] of [
    [open, [1.08, 0.8, 1.3, 1.459]],
    [bridge, [1.2, 1.459, 1.65, 1.84, 2, 2.13]],
  ] as const)
    for (const lateral of sides)
      for (const d of distances) {
        const x = p[0] - d * c - lateral * s,
          y = p[1] - d * s + lateral * c;
        const body = { x, y, yaw };
        if (walkable(x, y, table) && reachable(body, p, yaw, table))
          return body;
      }
}
export function pose(balls: Ball[], cmd: Strike, table: Table = pool) {
  const cue = balls.find((b) => !b.id && b.state === "REST");
  if (
    !cue ||
    !Number.isFinite(cmd.cueSpeedMps) ||
    cmd.cueSpeedMps < 0.05 ||
    cmd.cueSpeedMps > 8
  )
    return;
  const body = stance(cue.p, cmd.azimuthRad, table);
  if (body && clearStroke(cue.p, cmd, balls, table)) return body;
}

// Raise the cue over whatever lies behind the ball, exactly like a player.
export function lift(balls: Ball[], cmd: Strike, table: Table = pool) {
  const cue = balls.find((b) => !b.id && b.state === "REST");
  const e = cue && clearElevation(cue.p, cmd, balls, table);
  if (e !== undefined) cmd.elevationRad = e;
  return pose(balls, cmd, table);
}

export function layouts(match: Match, balls: Ball[]): Ball[][] {
  if (!match.hand) return [balls];
  const table = tableFor(match.mode),
    { pockets } = table;
  const options: Ball[][] = [];
  function add(x: number, y: number) {
    try {
      options.push(place(balls, 0, x, y, match.hand, table));
    } catch {
      /* Occupied or outside the permitted region. */
    }
  }
  if (match.mode === "snooker") {
    for (const y of [0.17, -0.17, 0.27, -0.27, 0.08, -0.08])
      for (const back of [0.004, 0.1]) add(baulk - back, y);
    return options;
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
        if (stance(p, angle(p, b.p), table)) add(p[0], p[1]);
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
  const table = tableFor(match.mode),
    { halfLength, halfWidth, pockets, radius, diameter: D } = table;
  if (match.mode === "carom") return cannons(match, balls, cue, table);
  const ids = targets(match, balls);
  const out: Route[] = [];
  if (match.mode === "snooker") out.push(...glances(ids, balls, cue, D));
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
      // A dearer colour is worth a harder shot.
      const worth =
        match.mode === "snooker" && !red(b.id) ? 0.8 + 0.08 * value(b.id) : 1;
      const quality = (worth * cos * cos) / (0.55 + run + travel * 0.7);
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
          cue[2],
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
// Snooker is defended by clipping a ball on, also one inside the pack, and
// bringing the white back.
function glances(ids: number[], balls: Ball[], cue: Vec, D: number) {
  const out: Route[] = [];
  for (const b of balls) {
    if (!ids.includes(b.id)) continue;
    const d = dist(cue, b.p);
    for (const part of [0.85, -0.85, 0.6, -0.6, 0.2, -0.2]) {
      const yaw = angle(cue, b.p) + Math.asin((part * D) / Math.max(d, D));
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      let hit: Ball | undefined,
        near = Infinity;
      for (const o of balls) {
        if (!o.id) continue;
        const x = o.p[0] - cue[0],
          y = o.p[1] - cue[1];
        const along = x * c + y * s,
          miss = Math.abs(x * s - y * c);
        if (along <= 0 || miss >= D) continue;
        const reach = along - Math.sqrt(D * D - miss * miss);
        if (reach < near) {
          near = reach;
          hit = o;
        }
      }
      if (hit?.id !== b.id) continue;
      out.push({
        angle: yaw,
        speed: Math.abs(part) > 0.8 ? 2 + 0.35 * d : 1.1 + 0.3 * d,
        kind: "defense",
        quality: (Math.abs(part) > 0.8 ? 0.5 : 0.4) / (1 + d),
        correction: 0,
      });
    }
  }
  return out;
}
// Carom: for each side of the first ball, where the white leaves it. A stunned
// one goes off at a right angle, a rolling one about thirty degrees, and spin
// moves it between both. Those that pass near the other ball are simulated.
function cannons(match: Match, balls: Ball[], cue: Vec, table: Table) {
  const { diameter: D, halfLength, halfWidth, radius } = table;
  const out: Route[] = [];
  const legal = targets(match, balls);
  for (const first of balls) {
    const second = balls.find((b) => b.id && b.id !== first.id);
    if (!legal.includes(first.id) || !second) continue;
    const d = dist(cue, first.p),
      line = angle(cue, first.p);
    if (d <= D) continue;
    for (const spin of [-0.4, 0, 0.4]) {
      const best: Route[] = [];
      for (let i = -38; i <= 38; i++) {
        const offset = (i / 40) * D;
        if (!i) continue;
        const yaw = line + Math.asin(offset / d);
        const run =
          Math.sqrt(d * d - offset * offset) -
          Math.sqrt(D * D - offset * offset);
        const at: Vec = [
          cue[0] + run * Math.cos(yaw),
          cue[1] + run * Math.sin(yaw),
          cue[2],
        ];
        const normal = angle(at, first.p),
          cut = Math.cos(normal - yaw);
        // Velocity after the impact plus what the roll gives back later.
        const roll = (2 / 7) * (1 + spin * 2);
        const u =
            Math.cos(yaw) * (5 / 7 + roll) -
            (5 / 7) * 0.975 * cut * Math.cos(normal),
          v =
            Math.sin(yaw) * (5 / 7 + roll) -
            (5 / 7) * 0.975 * cut * Math.sin(normal);
        const kept = Math.hypot(u, v);
        if (kept < 0.12) continue;
        let [x, y] = at,
          a = u / kept,
          b = v / kept,
          travel = 0;
        for (let bounces = 0; bounces <= 3; bounces++) {
          const tx = a
              ? (Math.sign(a) * (halfLength - radius) - x) / a
              : Infinity,
            ty = b ? (Math.sign(b) * (halfWidth - radius) - y) / b : Infinity;
          const length = Math.min(tx, ty);
          const dx = second.p[0] - x,
            dy = second.p[1] - y;
          const along = dx * a + dy * b,
            miss = Math.abs(dx * b - dy * a);
          if (along > 0 && along < length + radius && miss < D) {
            const way = run + travel + along;
            best.push({
              angle: yaw,
              speed: Math.min(
                6,
                Math.sqrt(0.5 + 0.35 * run + (0.45 * (travel + along)) / kept) *
                  (1 + 0.25 * bounces),
              ),
              kind: "pot",
              quality: (1 - miss / D) / ((1 + 1.2 * bounces) * (0.6 + way)),
              correction: 0,
              spin: spin * radius,
            });
            break;
          }
          x += a * length;
          y += b * length;
          travel += length;
          if (tx < ty) a *= -0.8;
          else b *= -0.8;
          const n = Math.hypot(a, b);
          a /= n;
          b /= n;
        }
      }
      best.sort((p, q) => q.quality - p.quality);
      // Neighbours are almost the same shot.
      const kept: Route[] = [];
      for (const r of best)
        if (
          kept.length < 4 &&
          kept.every((k) => Math.abs(k.angle - r.angle) > 0.012)
        )
          kept.push(r);
      out.push(...kept);
    }
    out.push({
      angle: line,
      speed: 1.2 + 0.3 * d,
      kind: "defense",
      quality: 0.001,
      correction: 0,
    });
  }
  return out.sort((p, q) => q.quality - p.quality);
}
export function command(r: Route, variant: number): Strike {
  const spin = variant === 2 ? 0.008 : variant === 3 ? -0.007 : 0;
  const lateral = variant === 4 ? 0.006 : variant === 5 ? -0.006 : 0;
  return {
    azimuthRad: r.angle + (variant === 1 ? r.correction : 0),
    cueSpeedMps: r.speed * ([1, 1.15, 0.9, 1.28, 1.2, 1.1][variant] ?? 1),
    elevationRad: Math.PI / 15,
    tipOffsetXMeter: lateral,
    tipOffsetZMeter: r.spin ?? spin,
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
    if (lift(all, cmd, tableFor(match.mode)))
      out.push({ route, cmd, balls: all });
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
  const table = tableFor(match.mode),
    { halfLength, halfWidth, pockets, radius, diameter: D } = table;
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
    if (!lift(all, cmd, tableFor(match.mode))) {
      cmd.tipOffsetZMeter = 0.011;
      if (dynamic && !pose(all, cmd, table)) {
        cmd.contactModel = "dynamic";
        for (const elevation of [0.32, 0.48, 0.68, 0.88, 1.08, 1.28]) {
          cmd.elevationRad = elevation;
          if (pose(all, cmd, table)) break;
        }
      }
      if (!pose(all, cmd, table)) continue;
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
