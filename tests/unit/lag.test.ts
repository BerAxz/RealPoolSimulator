import { selectShot } from "@rps/bot";
import { type Event, PhysicsWorld, type Strike } from "@rps/physics";
import {
  adjudicate,
  conclude,
  lagging,
  type Match,
  loser,
  modes,
  opening,
  playable,
  start,
  tableFor,
  targets,
} from "@rps/rules";
import { expect, test } from "vitest";
import { lessons, topics } from "../../apps/web/src/course.js";
import { shadeAt } from "../../apps/web/src/table.js";
import { thin } from "../../apps/web/src/sketch.js";

type Balls = ReturnType<typeof opening>;
function play(match: Match, balls: Balls, cmd: Strike) {
  const world = new PhysicsWorld(balls, {
    dynamic: 1,
    table: tableFor(match.mode).id,
  });
  world.applyCueStrike(cmd, match.power);
  const events: Event[] = [];
  while (!world.isAtRest()) {
    world.step(32);
    events.push(...world.drainEvents());
  }
  return conclude(adjudicate(match, balls, events), world.snapshot().balls);
}
const cmd = (cueSpeedMps: number, azimuthRad = 0): Strike => ({
  cueSpeedMps,
  azimuthRad,
  elevationRad: 0.12,
  contactModel: "dynamic",
});
test("REG-13 saca quien deja su bola más cerca, y solo cuentan los tiros válidos", () => {
  const first = lagging("eight");
  expect(playable(first)).toBe(true);
  expect(targets(first, opening(first, 1))).toEqual([]);
  const one = play(first, opening(first, 1), cmd(2));
  expect(one.match).toMatchObject({ phase: "lag", turn: 2 });
  const d = one.match.lag[0] ?? -1;
  expect(d).toBeGreaterThan(0);
  // The ball of the first player waits where it stopped, with its number.
  expect(one.balls.map((b) => b.id).sort()).toEqual([0, 1]);
  const stopped = one.balls.find((b) => b.id === 1);
  expect((stopped?.p[0] ?? 0) + 1.27 - 0.028575).toBeCloseTo(d, 6);
  // A little closer, and a void shot, which loses against any other.
  const reach = [1.8, 1.9, 2.1, 2.2, 2.3].map((v) =>
    play(one.match, one.balls, cmd(v)),
  );
  for (const { match } of reach) {
    const [a, b] = match.lag;
    if (match.phase !== "break" || typeof a !== "number") throw Error();
    expect(match.turn).toBe((b ?? -1) >= 0 && (b ?? 9) < a ? 2 : 1);
    expect(match.breaker).toBe(match.turn);
  }
  expect(new Set(reach.map((r) => r.match.turn)).size).toBe(2);
  for (const [bad, why] of [
    [cmd(0.6), "No llegó a la banda del fondo"],
    [cmd(2, -0.4), "Tocó una banda lateral"],
    [cmd(6), "Tocó dos veces la banda del fondo"],
  ] as const) {
    const { match } = play(first, opening(first, 1), bad);
    expect(match).toMatchObject({ phase: "lag", turn: 2, lag: [-1, null] });
    expect(match.message).toBe(`Tiro nulo · ${why}`);
  }
  // Nobody made it: once more from the beginning.
  const none = play(first, opening(first, 1), cmd(0.6));
  expect(play(none.match, none.balls, cmd(0.6)).match).toMatchObject({
    phase: "lag",
    turn: 1,
    lag: [null, null],
  });
});
test("REG-13 un empate se repite", () => {
  const first = lagging("eight");
  const one = play(first, opening(first, 1), cmd(2));
  // Both lanes are a mirror of each other, and so are both shots.
  expect(play(one.match, one.balls, cmd(2)).match).toMatchObject({
    phase: "lag",
    lag: [null, null],
    message: "Empate · se repite",
  });
});
test("REG-14 en la revancha saca quien perdió, y entre tres el siguiente", () => {
  const ended = (mode: Match["mode"], winner: 1 | 2 | 3, gone: 3[] = []) =>
    loser({ ...start(1, mode), winner, gone });
  expect([ended("eight", 1), ended("nine", 2)]).toEqual([2, 1]);
  expect([1, 2, 3].map((n) => ended("cutthroat", n as 1 | 2 | 3))).toEqual([
    2, 3, 1,
  ]);
  expect(ended("cutthroat", 2, [3])).toBe(1);
});
test("MOD-03 el bot hace un tiro a banda válido en cada mesa y nivel", () => {
  for (const mode of ["eight", "snooker", "carom", "cutthroat"] as const)
    for (const level of ["easy", "medium", "hard"] as const) {
      const match = lagging(mode),
        balls = opening(match, 1);
      const state = new PhysicsWorld(balls, {
        dynamic: 1,
        table: tableFor(mode).id,
      }).snapshot();
      const { plan } = selectShot({ state, match, level, seed: 5 });
      if (!plan) throw Error(mode);
      expect(play(match, balls, plan.cmd).match.lag[0]).not.toBeNull();
      if (level === "hard")
        expect(
          play(match, balls, plan.cmd).match.lag[0],
        ).toBeGreaterThanOrEqual(0);
    }
}, 30000);
test("MOD-07 cada situación del tutorial cabe en su mesa y se puede resolver", () => {
  const unsolved: string[] = [];
  expect(topics.map((t) => t.id)).toEqual(["lag", ...Object.keys(modes)]);
  for (const { id } of topics)
    for (const [i, { match, balls, done }] of lessons(id).entries()) {
      // A tap that gets nowhere is not enough.
      expect(done(play(match, balls, cmd(0.3, -1.5)).match)).toBe(false);
      const table = tableFor(match.mode);
      const state = new PhysicsWorld(balls, {
        dynamic: 1,
        table: table.id,
      }).snapshot();
      expect(state.balls).toHaveLength(balls.length);
      const { plan } = selectShot({ state, match, level: "hard", seed: 77 });
      let ok = !!plan && done(play(match, balls, plan.cmd).match);
      // What the bot would not choose: the object ball straight to the corner.
      const [white, object] = balls;
      if (!ok && plan && white && object) {
        const dx = table.halfLength - object.p[0],
          dy = table.halfWidth - object.p[1],
          d = Math.hypot(dx, dy) / (2 * table.radius);
        const aim = Math.atan2(
          object.p[1] - dy / d - white.p[1],
          object.p[0] - dx / d - white.p[0],
        );
        for (const speed of [1.5, 2.2, 3])
          for (let k = -8; k <= 8 && !ok; k++)
            ok = done(
              play(match, balls, {
                ...plan.cmd,
                cueSpeedMps: speed,
                tipOffsetXMeter: 0,
                tipOffsetZMeter: 0,
                azimuthRad: aim + k * 0.0015,
              }).match,
            );
      }
      if (!ok) unsolved.push(`${id} ${i + 1}`);
    }
  expect(unsolved).toEqual([]);
}, 60000);
test("NET-10 adelgazar una raya conserva su forma y sus extremos", () => {
  const curve = Array.from(
    { length: 200 },
    (_, i) => [i / 200, 0.2 * Math.sin(i / 20)] as [number, number],
  );
  const less = thin(curve);
  expect(less.length).toBeLessThan(60);
  expect([less[0], less.at(-1)]).toEqual([curve[0], curve.at(-1)]);
  for (const [x, y] of curve) {
    const i = Math.max(
      1,
      less.findIndex((p) => p[0] >= x),
    );
    const [a, b] = [less[i - 1], less[i]];
    if (!a || !b) throw Error();
    const t = (x - a[0]) / (b[0] - a[0]);
    expect(Math.abs(a[1] + t * (b[1] - a[1]) - y)).toBeLessThan(0.002);
  }
});
test("VIS-08 la sombra de la banda se apaga sin saltos al alejarse", () => {
  let last = shadeAt(0);
  expect(last).toBeGreaterThan(0.2);
  for (let d = 0.001; d < 0.3; d += 0.001) {
    const now = shadeAt(d);
    expect(now).toBeLessThanOrEqual(last + 1e-9);
    expect(last - now).toBeLessThan(0.05);
    last = now;
  }
  expect(last).toBeCloseTo(0, 2);
});
