import type { Ball, Vec } from "@rps/physics";
import { bed } from "./bed.js";

export interface Body {
  x: number;
  y: number;
}
// Last metres of a ball that has already left the table. The engine takes it
// out at the edge of the frame, so nothing here returns to the match: it only
// draws where it goes and tells whom it hits.
export interface Loose {
  id: number;
  p: Vec;
  v: Vec;
  left: number;
  hit: boolean;
}
const gravity = 9.81,
  // Half the width of a person and the height of the head.
  girth = 0.17,
  room: readonly [number, number] = [3.98, 2.96];
export function advance(
  ball: Loose,
  seconds: number,
  bodies: readonly (Body | undefined)[],
  struck: (who: number, speed: number) => void,
) {
  const { borderX, borderY, floor } = bed,
    { radius, railTop } = bed.table,
    height = floor + 1.78;
  ball.left -= seconds;
  const { p, v } = ball;
  for (let rest = Math.min(0.1, seconds); rest > 1e-6; rest -= 0.004) {
    const dt = Math.min(0.004, rest);
    v[2] -= gravity * dt;
    for (const i of [0, 1, 2] as const) p[i] += v[i] * dt;
    // The wood of the frame, and beyond it the floor.
    const over =
      Math.abs(p[0]) < borderX + radius / 2 &&
      Math.abs(p[1]) < borderY + radius / 2;
    const above = p[2] > railTop - radius;
    // Sent back against the side of the table. Lower than that it rolls under.
    if (over && !above && p[2] > floor + 0.4) {
      const [out, i] =
        borderX - Math.abs(p[0]) < borderY - Math.abs(p[1])
          ? ([borderX, 0] as const)
          : ([borderY, 1] as const);
      const way = Math.sign(p[i]);
      p[i] = way * (out + radius / 2);
      v[i] = way * Math.abs(v[i]) * 0.5;
    }
    const ground = (over && above ? railTop : floor) + radius;
    if (p[2] < ground) {
      p[2] = ground;
      v[2] = v[2] < -0.35 ? -0.45 * v[2] : 0;
      if (!v[2] && !over) {
        const k = Math.exp(-dt * 0.9);
        v[0] *= k;
        v[1] *= k;
      }
    }
    for (const i of [0, 1] as const) {
      const most = room[i] - radius;
      if (Math.abs(p[i]) > most) {
        p[i] = Math.sign(p[i]) * most;
        v[i] *= -0.5;
      }
    }
    if (p[2] > height) continue;
    for (const [who, body] of bodies.entries()) {
      if (!body) continue;
      const dx = p[0] - body.x,
        dy = p[1] - body.y,
        d = Math.hypot(dx, dy) || 1e-6;
      const into = (v[0] * dx + v[1] * dy) / d;
      if (d > girth + radius || into >= 0) continue;
      // A person is soft: the ball falls almost at their feet.
      v[0] -= (1.25 * into * dx) / d;
      v[1] -= (1.25 * into * dy) / d;
      v[2] *= 0.3;
      if (!ball.hit && p[2] > floor + 0.2 && into < -0.4) {
        ball.hit = true;
        struck(who, -into);
      }
    }
  }
}
export function flights() {
  const loose = new Map<number, Loose>(),
    before = new Map<number, Vec>();
  return {
    get active() {
      return [...loose.values()].some((b) => b.left > 0);
    },
    get balls(): readonly Loose[] {
      return [...loose.values()].filter((b) => b.left > 0);
    },
    // Every state counts, also those that a slow machine never draws: the last
    // one before the engine takes a ball out has its speed.
    follow(balls: readonly Ball[]) {
      for (const { id, v, state } of balls)
        if (state !== "OFF_TABLE") before.set(id, [...v]);
    },
    // Lets go the balls that are out in what is being drawn.
    watch(balls: readonly Ball[]) {
      for (const { id, p, v, state } of balls) {
        if (state !== "OFF_TABLE") {
          loose.delete(id);
          if (!before.has(id)) before.set(id, [...v]);
          continue;
        }
        const last = before.get(id);
        if (!last) continue;
        before.delete(id);
        const flat = Math.hypot(last[0], last[1]);
        // Another table was loaded, nothing flew.
        if (flat < 0.02) continue;
        // A slow one still has to leave the frame.
        const k = flat < 0.5 ? 0.5 / flat : 1;
        loose.set(id, {
          id,
          p: [p[0], p[1], Math.max(p[2], bed.table.railTop + bed.table.radius)],
          v: [last[0] * k, last[1] * k, last[2]],
          left: 6,
          hit: false,
        });
      }
    },
    step(
      seconds: number,
      bodies: readonly (Body | undefined)[],
      struck: (who: number, speed: number) => void,
    ) {
      for (const ball of loose.values())
        if (ball.left > 0) advance(ball, seconds, bodies, struck);
    },
  };
}
