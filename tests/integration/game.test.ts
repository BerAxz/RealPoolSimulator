import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { PhysicsWorld, ball, type Strike, type Event } from "@rps/physics";
import { adjudicate, layout, place, start, type Call } from "@rps/rules";
import { predict } from "@rps/prediction";
import {
  walkable,
  clearStroke,
  reachable,
} from "../../apps/web/src/player/geometry.js";
import { simulation } from "../../apps/web/src/playback.js";

test("T-10 partida local completa con comandos y eventos del worker hasta la 8 cantada", () => {
  const fixture: {
    seed: number;
    winner: number;
    shots: {
      xy: [number, number] | null;
      cmd: Strike;
      call: Call;
      body: { x: number; y: number };
    }[];
  } = JSON.parse(readFileSync("fixtures/local-match.json", "utf8"));
  let s = start(),
    balls = layout(fixture.seed);
  for (const { cmd, xy, call, body } of fixture.shots) {
    expect(!!s.hand).toBe(!!xy);
    if (xy) balls = place(balls, 0, ...xy, s.hand);
    const p = balls.find((b) => !b.id)?.p;
    if (!p) throw Error("Sin blanca");
    expect(
      walkable(body.x, body.y) &&
        reachable({ ...body, yaw: cmd.azimuthRad }, p, cmd.azimuthRad) &&
        clearStroke(p, cmd, balls),
    ).toBe(true);
    const run = simulation(-1, balls);
    const events: Event[] = [];
    const input = { revision: 1, target: 0, start: true, scenario: -1 };
    let frame = run({ ...input, shot: { seq: 1, cmd } });
    while (!frame.rest && frame.tick < 480 * 60) {
      events.push(...frame.events);
      frame = run({ ...input, target: frame.tick + 120 });
    }
    expect(frame.rest).toBe(true);
    events.push(...frame.events);
    s = adjudicate(s, balls, events, call);
    balls = frame.to;
  }
  expect(s).toMatchObject({
    phase: "ended",
    winner: fixture.winner,
    message: "8 legal",
  });
}, 20000);

test("T-20 segmentos sobre corte, giro, obstáculo, banda y boca", () => {
  for (const [balls, cmd] of [
    [
      [ball(0, -0.6, 0), ball(1, 0, 0.028), ball(2, 0.15, 0.11)],
      { azimuthRad: 0, cueSpeedMps: 3, tipOffsetXMeter: 0.007 },
    ],
    [
      [ball(0, -0.2, 0), ball(3, 0, 0), ball(1, 0.16, 0)],
      { azimuthRad: 0, cueSpeedMps: 7 },
    ],
    [[ball(0, 0.1, 0)], { azimuthRad: 0, cueSpeedMps: 4 }],
    [[ball(0, 0, 0)], { azimuthRad: Math.PI / 2, cueSpeedMps: 2 }],
  ] as const) {
    const ref = new PhysicsWorld([...balls]),
      state = ref.snapshot();
    const query = { state, cmd, revision: 8 };
    const basic = predict({ ...query, level: "BASIC" }).paths;
    const extended = predict({ ...query, level: "EXTENDED" }).paths;
    expect(basic.length).toBe(1);
    expect(extended[0]).toEqual(basic[0]);
    expect(extended.length).toBe(balls.length === 1 ? 1 : 3);
    ref.applyCueStrike(cmd);
    let first: Event | undefined;
    const ends = new Map<number, number[]>();
    for (let i = 1; i < 1200; i++) {
      ref.step();
      for (const e of ref.drainEvents()) {
        if (e.type === "strike" || e.type === "rest") continue;
        if (!first) {
          first = e;
          const [x, y] = basic[0]?.points.at(-1) ?? [Infinity, Infinity];
          const dx = x - Number(e.id ? e.otherX : e.x),
            dy = y - Number(e.id ? e.otherY : e.y);
          expect(Math.hypot(dx, dy)).toBeLessThan(0.005);
          continue;
        }
        if (!ends.has(e.id)) ends.set(e.id, [Number(e.x), Number(e.y)]);
        if (e.type === "ball" && e.other !== null && !ends.has(e.other))
          ends.set(e.other, [Number(e.otherX), Number(e.otherY)]);
      }
      if (first && i === first.tick + Math.ceil(0.42 * 480)) break;
    }
    expect(first).toBeDefined();
    for (const path of extended.slice(1)) {
      expect(path.points.at(-1)).toEqual(
        ends.get(path.id) ??
          ref
            .snapshot()
            .balls.find((b) => b.id === path.id)
            ?.p.slice(0, 2),
      );
    }
    expect(
      predict({ ...query, state: ref.snapshot(), level: "BASIC" }).paths,
    ).toEqual([]);
  }
});
test("T-19/23 misma física y eventos con las tres políticas", () => {
  const hashes = new Set<string>();
  for (const level of ["OFF", "BASIC", "EXTENDED"] as const) {
    const w = new PhysicsWorld(layout(12)),
      state = w.snapshot();
    const cmd = { azimuthRad: 0.02, cueSpeedMps: 6 };
    const before = JSON.stringify(state);
    const { paths } = predict({ revision: 3, cmd, state, level });
    expect(paths.length).toBe(level === "OFF" ? 0 : level === "BASIC" ? 1 : 3);
    expect(JSON.stringify(state)).toBe(before);
    expect(w.serialize()).toBe(before);
    w.applyCueStrike(cmd);
    w.step(700);
    hashes.add(createHash("sha256").update(w.serialize()).digest("hex"));
  }
  expect(hashes.size).toBe(1);
});
