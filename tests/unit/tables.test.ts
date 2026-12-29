import { createHash } from "node:crypto";
import {
  type Ball,
  ball,
  carom,
  type Event,
  PhysicsWorld,
  pool,
  snooker,
  tables,
} from "@rps/physics";
import { selectShot } from "@rps/bot";
import {
  adjudicate,
  baulk,
  choose,
  conclude,
  layout,
  type Match,
  place,
  snookered,
  spots,
  start,
  targets,
} from "@rps/rules";
import { clearElevation, reachable, walkable } from "@rps/shared";
import { expect, test } from "vitest";

const event = (type: Event["type"], id: number, other: number | null = null) =>
  ({ type, id, other, tick: 1, impulseNs: 1, speedMps: 1 }) as Event;
// Contacts in order, then what goes in and what flies out.
function shot(touched: number[], pots: number[] = [], out: number[] = []) {
  return [
    ...touched.map((id, i) => ({ ...event("ball", 0, id), tick: i + 1 })),
    ...pots.map((id) => ({ ...event("pocket", id, 0), tick: 50 })),
    ...out.map((id) => ({ ...event("off", id), tick: 50 })),
  ];
}
const at = (id: number, x: number, y: number, table = snooker) =>
  ball(id, x, y, undefined, undefined, table.radius);

test("FIS-15 la mesa de billar americano no cambia ni un bit", () => {
  const hash = createHash("sha256");
  for (const dynamic of [0, 1])
    for (let i = 0; i < 6; i++) {
      const w = PhysicsWorld.create({ dynamic }, i + 1);
      w.applyCueStrike({
        azimuthRad: ((i * 7) % 24) * 0.2617 + 0.01,
        cueSpeedMps: 1 + i,
        tipOffsetZMeter: ((i % 3) - 1) * 0.007,
        tipOffsetXMeter: ((i % 5) - 2) * 0.003,
        elevationRad: dynamic ? 0.2 + (i % 4) * 0.2 : 0.1,
        contactModel: dynamic ? "dynamic" : "supported",
      });
      while (!w.isAtRest()) w.step(32);
      const { tick, balls, events } = w.snapshot();
      hash.update(JSON.stringify([tick, balls, events]));
    }
  // Taken again when the pockets became round, in version 4 of the engine.
  expect(hash.digest("hex")).toBe(
    "3871d2d0d7eecd290265c9ceeefd61abbbb9e35a667cf3190ba00a49df950b86",
  );
});

test("FIS-15 medidas de cada mesa y de sus bolas", () => {
  expect([snooker.halfLength * 2, snooker.halfWidth * 2]).toEqual([
    3.569, 1.778,
  ]);
  expect(snooker.diameter).toBe(0.0525);
  expect([carom.halfLength * 2, carom.halfWidth * 2]).toEqual([2.84, 1.42]);
  expect(carom.diameter).toBe(0.0615);
  expect(carom.cushion).toBeCloseTo(0.037, 12);
  expect(carom.pockets).toHaveLength(0);
  expect(tables.map((t) => t.pockets.length)).toEqual([6, 6, 0]);
  // Every pocket lets its ball through, and the walls of each table close.
  for (const t of [pool, snooker])
    for (const h of t.pockets)
      expect(
        Math.min(...h.walls.slice(0, h.jaws + 1).map(([, half]) => half)),
      ).toBeGreaterThan(t.radius * 1.3);
  // Behind the jaws the hole is round and closes on the axis.
  for (const t of [pool, snooker])
    for (const h of t.pockets) {
      for (const [depth, half] of h.walls.slice(h.jaws))
        expect(Math.hypot(depth - h.shelf - h.round, half)).toBeCloseTo(
          h.round,
          9,
        );
      expect(h.walls.at(-1)?.[1]).toBe(0);
    }
  // The arcs leave the cushion without a corner.
  for (const h of snooker.pockets)
    for (const [i, wall] of h.walls.slice(0, h.jaws).entries()) {
      const next = h.walls[i + 1];
      if (next) expect(next[1]).toBeLessThanOrEqual(wall[1] + 1e-12);
    }
});

test("FIS-15 una bola cae en cada tronera de snooker y la de carambolas solo se abandona saltando", () => {
  for (const dynamic of [0, 1]) {
    for (const h of snooker.pockets)
      for (const [side, speed] of [
        [0, 0.6],
        [0.025, 2],
        [-0.025, 4],
      ] as const) {
        const [x, y] = [0, 1].map(
          (i) =>
            (h.center[i] ?? 0) -
            0.5 * (h.out[i] ?? 0) +
            side * (h.side[i] ?? 0),
        );
        const w = new PhysicsWorld(
          [
            ball(
              1,
              x ?? 0,
              y ?? 0,
              [h.out[0] * speed, h.out[1] * speed, 0],
              undefined,
              snooker.radius,
            ),
          ],
          { table: 1, dynamic },
        );
        while (!w.isAtRest()) w.step(16);
        expect(w.snapshot().balls[0]?.state).toBe("POCKETED");
      }
    for (let i = 0; i < 24; i++) {
      const w = new PhysicsWorld(layout(1, "carom"), { table: 2, dynamic });
      w.applyCueStrike({
        azimuthRad: i * 0.263,
        cueSpeedMps: 7,
        elevationRad: 0.1,
        contactModel: dynamic ? "dynamic" : "supported",
      });
      while (!w.isAtRest()) w.step(16);
      for (const b of w.snapshot().balls) {
        expect(b.pocket).toBeNull();
        if (dynamic && b.state === "OFF_TABLE") continue;
        expect(b.state).toBe("REST");
        expect(Math.abs(b.p[0])).toBeLessThanOrEqual(
          carom.halfLength - carom.radius + 1e-8,
        );
        expect(Math.abs(b.p[1])).toBeLessThanOrEqual(
          carom.halfWidth - carom.radius + 1e-8,
        );
      }
    }
  }
});

test("FIS-15 desde alrededor de cada mesa se alcanza la blanca en cualquier sitio", () => {
  for (const t of tables)
    for (let i = -4; i <= 4; i++)
      for (let k = -3; k <= 3; k++) {
        const x = (i / 4) * (t.halfLength - 0.1),
          y = (k / 3) * (t.halfWidth - 0.1);
        const white = at(0, x, y, t);
        for (let n = 0; n < 24; n++) {
          const yaw = (n * Math.PI) / 12;
          let found = false;
          for (let d = 0.35; d <= 2.15 && !found; d += 0.05)
            for (let side = -1.27; side <= 1.27 && !found; side += 0.05) {
              const body = {
                x: x - d * Math.cos(yaw) - side * Math.sin(yaw),
                y: y - d * Math.sin(yaw) + side * Math.cos(yaw),
                yaw,
              };
              found =
                walkable(body.x, body.y, t) && reachable(body, white.p, yaw, t);
            }
          expect(found, `${t.id} ${x} ${y} ${yaw}`).toBe(true);
          expect(
            clearElevation(
              white.p,
              { azimuthRad: yaw, contactModel: "dynamic" },
              [white],
              t,
            ),
          ).toBeDefined();
        }
      }
});

const frame: Match = { ...start(1, "snooker"), phase: "play", hand: null };
const all = layout(1, "snooker");
const only = (...ids: number[]) => all.filter((b) => ids.includes(b.id));

test("REG-11 colocación de snooker y blanca en la D", () => {
  expect(all).toHaveLength(22);
  expect(new PhysicsWorld(all, { table: 1 }).isAtRest()).toBe(true);
  expect(start(1, "snooker").hand).toBe("head");
  const lay = (x: number, y: number) => place(all, 0, x, y, "head", snooker);
  expect(() => lay(baulk - 0.1, 0.2)).not.toThrow();
  expect(() => lay(baulk + 0.01, 0.1)).toThrow();
  expect(() => lay(baulk - 0.2, 0.25)).toThrow();
});

test("REG-11 roja, color y vuelta a empezar", () => {
  const potted = adjudicate(frame, all, shot([3], [3]));
  expect(potted).toMatchObject({ turn: 1, stage: "colour", scores: [1, 0] });
  const table = all.filter((b) => b.id !== 3);
  expect(targets(potted, table)).toEqual([16, 17, 18, 19, 20, 21]);
  const black = adjudicate(potted, table, shot([21], [21]));
  expect(black).toMatchObject({
    turn: 1,
    stage: "reds",
    scores: [8, 0],
    run: 8,
    respot: [21],
  });
  expect(adjudicate(black, table, shot([4]))).toMatchObject({
    turn: 2,
    run: 0,
    stage: "reds",
    phase: "play",
  });
  // Two reds at once are two points.
  expect(adjudicate(frame, all, shot([3], [3, 4])).scores).toEqual([2, 0]);
  // The colour after the last red returns, and then they go in order.
  const last = { ...frame, stage: "colour" as const };
  const end = only(0, 16, 17, 18, 19, 20, 21);
  const pink = adjudicate(last, end, shot([20], [20]));
  expect(pink).toMatchObject({ stage: "clear", respot: [20], scores: [6, 0] });
  expect(targets(pink, end)).toEqual([16]);
  const yellow = adjudicate(pink, end, shot([16], [16]));
  expect(yellow).toMatchObject({ turn: 1, respot: [], scores: [8, 0] });
});

test("REG-11 valor de las faltas y opciones del rival", () => {
  const foul = (s: Match, balls: Ball[], events: Event[]) => {
    const next = adjudicate(s, balls, events);
    expect(next).toMatchObject({ phase: "choice", turn: 2 });
    expect(next.choices).toEqual(["accept", "pass"]);
    return next.scores[1];
  };
  expect(foul(frame, all, shot([]))).toBe(4);
  expect(foul(frame, all, shot([16]))).toBe(4);
  expect(foul(frame, all, shot([21]))).toBe(7);
  expect(foul(frame, all, shot([3], [20]))).toBe(6);
  expect(foul(frame, all, shot([3], [3, 0]))).toBe(4);
  const colour = { ...frame, stage: "colour" as const };
  expect(foul(colour, all, shot([3]))).toBe(7);
  expect(foul(colour, all, shot([]))).toBe(7);
  expect(foul(colour, all, shot([19], [0]))).toBe(5);
  expect(foul(colour, all, shot([16], [21]))).toBe(7);
  const clear = { ...frame, stage: "clear" as const };
  const end = only(0, 18, 19, 20, 21);
  expect(foul(clear, end, shot([19]))).toBe(5);
  const scratch = adjudicate(clear, end, shot([18], [18, 0]));
  expect(scratch).toMatchObject({ hand: "head", respot: [18] });
  // Whoever suffers it may send the other back to the table.
  expect(choose(scratch, "pass")).toMatchObject({
    turn: 1,
    phase: "play",
    hand: "head",
    free: false,
  });
});

test("REG-11 bola libre cuando la falta deja tapadas todas las rojas", () => {
  const behind = [at(0, -0.5, 0), at(1, 1, 0), at(19, 0, 0), at(21, 1.46, 0)];
  expect(snookered(frame, behind)).toBe(true);
  // One edge is enough to be snookered, none to be free of it.
  expect(snookered(frame, [at(0, -0.5, 0), at(1, 1, 0), at(19, 0, 0.06)])).toBe(
    true,
  );
  expect(snookered(frame, [at(0, -0.5, 0), at(1, 1, 0), at(19, 0, 0.2)])).toBe(
    false,
  );
  // Reds do not hide each other.
  expect(snookered(frame, [at(0, -0.5, 0), at(1, 1, 0), at(2, 0, 0)])).toBe(
    false,
  );
  const { match } = conclude(adjudicate(frame, behind, shot([])), behind);
  expect(match.free).toBe(true);
  const free = choose(match, "accept");
  expect(targets(free, behind)).toEqual([1, 19, 21]);
  // The blue stands for a red: one point, and it returns to its spot.
  expect(adjudicate(free, behind, shot([19], [19]))).toMatchObject({
    scores: [0, 5],
    stage: "colour",
    respot: [19],
    free: false,
  });
  expect(choose(match, "pass").free).toBe(false);
});

test("REG-11 reposición con el sitio ocupado", () => {
  const spotted = (balls: Ball[], ...ids: number[]) =>
    conclude({ ...frame, respot: ids }, balls).balls.filter((b) =>
      ids.includes(b.id),
    );
  const [, , , blue, pink, black] = spots;
  const base = only(0, 16, 17, 18);
  expect(spotted(base, 19)[0]?.p.slice(0, 2)).toEqual(blue);
  // Its spot is taken and the black one is free.
  const taken = [...base, at(1, 0, 0)];
  expect(spotted(taken, 19)[0]?.p.slice(0, 2)).toEqual(black);
  // With all of them taken, towards the top cushion.
  const full = [
    ...only(0, 16, 17, 18, 20, 21),
    at(1, blue?.[0] ?? 0, blue?.[1] ?? 0),
  ];
  const [moved] = spotted(full, 19);
  expect(moved?.p[1]).toBe(0);
  expect(moved?.p[0]).toBeGreaterThan(snooker.diameter);
  expect(moved?.p[0]).toBeLessThan(snooker.diameter + 0.001);
  expect(pink?.[0]).toBeCloseTo(snooker.halfLength / 2, 12);
});

test("REG-11 la negra cierra la partida y el empate la repone", () => {
  const s = { ...frame, stage: "clear" as const, scores: [40, 30] };
  const end = only(0, 21);
  expect(adjudicate(s, end, shot([21], [21]))).toMatchObject({
    winner: 1,
    phase: "ended",
    scores: [47, 30],
  });
  expect(adjudicate(s, end, shot([]))).toMatchObject({
    winner: 1,
    scores: [40, 37],
  });
  const tie = conclude(
    adjudicate({ ...s, scores: [23, 30] }, end, shot([21], [21])),
    only(0),
  );
  expect(tie.match).toMatchObject({ winner: null, hand: "head", turn: 2 });
  expect(tie.balls.some((b) => b.id === 21 && b.state === "REST")).toBe(true);
});

test("REG-12 carambola, falta de salida y cambio de bola", () => {
  const balls = layout(1, "carom");
  expect(new PhysicsWorld(balls, { table: 2 }).isAtRest()).toBe(true);
  const s = start(1, "carom");
  expect(s.hand).toBeNull();
  expect(targets(s, balls)).toEqual([2]);
  const made = adjudicate(s, balls, shot([2, 1]));
  expect(made).toMatchObject({ turn: 1, scores: [1, 0], swap: false, run: 1 });
  // The opening has to reach the red first. Later any order will do.
  expect(adjudicate(s, balls, shot([1, 2]))).toMatchObject({
    turn: 2,
    scores: [0, 0],
  });
  expect(adjudicate(made, balls, shot([1, 2])).scores).toEqual([2, 0]);
  // Ball 0 is always the one that is struck.
  const miss = conclude(adjudicate(made, balls, shot([2, 2])), balls);
  expect(miss.match.turn).toBe(2);
  expect(miss.balls[0]?.p).toEqual(balls[1]?.p);
  expect(miss.balls[1]?.p).toEqual(balls[0]?.p);
  expect(miss.balls[2]?.p).toEqual(balls[2]?.p);
  const out = conclude(adjudicate(made, balls, shot([2, 1], [], [1])), balls);
  expect(out.match).toMatchObject({ turn: 2, scores: [1, 0] });
  expect(out.balls).toEqual(layout(1, "carom"));
  const near = { ...made, scores: [14, 3] };
  expect(adjudicate(near, balls, shot([1, 2]))).toMatchObject({ winner: 1 });
});

test("MOD-03 el bot saca en las mesas nuevas sin hacer falta", () => {
  for (const mode of ["snooker", "carom"] as const) {
    const match = start(1, mode),
      balls = layout(1, mode),
      table = mode === "snooker" ? snooker : carom;
    const profile = { dynamic: 1, table: table.id };
    const { plan } = selectShot({
      state: new PhysicsWorld(balls, profile).snapshot(),
      match,
      level: "medium",
      seed: 7,
    });
    expect(plan).toBeTruthy();
    if (!plan) return;
    const ready = plan.placement
      ? place(balls, 0, ...plan.placement, match.hand, table)
      : balls;
    const w = new PhysicsWorld(ready, profile);
    w.applyCueStrike(plan.cmd);
    while (!w.isAtRest()) w.step(32);
    expect(adjudicate(match, ready, w.drainEvents()).message).not.toMatch(
      /^Falta/,
    );
  }
});

test("FIS-05 una bola lenta que llega al hueco cae enseguida, sin quedarse en el borde", () => {
  for (const t of [pool, snooker])
    for (const h of t.pockets)
      for (const [turn, side] of [
        [0, 0],
        [0.35, 0.01],
        [-0.35, 0.01],
        [0.55, -0.012],
      ] as const)
        for (const speed of [0.2, 0.25, 0.32, 0.6]) {
          const a = Math.atan2(h.out[1], h.out[0]) + turn,
            [c, s] = [Math.cos(a), Math.sin(a)],
            R = t.radius;
          const w = new PhysicsWorld(
            [
              ball(
                1,
                h.center[0] - 0.14 * c + side * h.side[0],
                h.center[1] - 0.14 * s + side * h.side[1],
                [speed * c, speed * s, 0],
                [(-speed * s) / R, (speed * c) / R, 0],
                R,
              ),
            ],
            { table: t.id, dynamic: 1 },
          );
          let fell: number | undefined;
          for (let i = 0; i < 480 * 6 && !w.isAtRest(); i++) {
            w.step();
            for (const e of w.drainEvents()) {
              if (e.type === "fall") fell ??= e.tick;
              if (e.type === "pocket")
                expect((e.tick - (fell ?? 0)) / 480).toBeLessThan(0.7);
            }
          }
          expect(w.isAtRest()).toBe(true);
          expect(w.snapshot().balls[0]?.state).not.toBe("FALLING");
        }
});
