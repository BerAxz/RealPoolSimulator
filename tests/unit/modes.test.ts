import { ball, type Event, inactive, PhysicsWorld } from "@rps/physics";
import { selectShot } from "@rps/bot";
import {
  abandon,
  adjudicate,
  choose,
  layout,
  type Match,
  type Mode,
  modes,
  place,
  settle,
  start,
  targets,
} from "@rps/rules";
import { expect, test } from "vitest";

function event(type: Event["type"], id: number, other = 0, tick = 1): Event {
  return { type, id, other, tick, speedMps: 1, impulseNs: 0.1 };
}
const hit = (id: number) => event("ball", id);
const pot = (id: number) => event("pocket", id, 2, 3);
const rail = event("rail", 0, 2, 2);
const scratch = event("pocket", 0, 1, 4);
const off = (id: number) => ({ type: "off", id, tick: 3 }) as const;
const rails = [1, 2, 3, 4].map((i) => event("rail", i, 1, 2));
const play = (mode: Mode, more: Partial<Match> = {}): Match => ({
  ...start(1, mode),
  phase: "play",
  hand: null,
  ...more,
});
const without = (mode: Mode, ...ids: number[]) =>
  layout(7, mode).filter((b) => !ids.includes(b.id));

test("REG-07 cada modo arma su propio triángulo sin solapes y repetible", () => {
  for (const mode of Object.keys(modes) as Mode[])
    for (const seed of [1, 42, 4294967295]) {
      const balls = layout(seed, mode);
      expect(balls).toEqual(layout(seed, mode));
      expect(new PhysicsWorld(balls).isAtRest()).toBe(true);
      const ids = balls.map((b) => b.id).sort((a, b) => a - b);
      expect(ids).toEqual(
        Array.from({ length: mode === "nine" ? 10 : 16 }, (_, i) => i),
      );
    }
  const nine = layout(5, "nine");
  expect([nine[1]?.id, nine[5]?.id]).toEqual([1, 9]);
  expect(nine[5]?.p[1]).toBe(0);
  const numbers = layout(5, "numbers").map((b) => b.id);
  expect([numbers[1], numbers[5], numbers[11], numbers[15]]).toEqual([
    1, 15, 2, 3,
  ]);
});
test("REG-07 bola 9: la más baja primero, combinación legal, reposición y tres faltas", () => {
  const s = play("nine"),
    balls = layout(7, "nine");
  expect(targets(s, without("nine", 1, 2))).toEqual([3]);
  // The 9 wins whenever the lowest ball was touched first, break included.
  expect(adjudicate(s, balls, [hit(1), pot(9)])).toMatchObject({ winner: 1 });
  expect(adjudicate(start(2, "nine"), balls, [hit(1), pot(9)])).toMatchObject({
    winner: 2,
    message: "9 legal",
  });
  expect(adjudicate(s, balls, [hit(1), pot(5)])).toMatchObject({
    turn: 1,
    hand: null,
  });
  const foul = adjudicate(s, balls, [hit(9), pot(9)]);
  expect(foul).toMatchObject({
    winner: null,
    turn: 2,
    hand: "any",
    respot: [9],
    fouls: [1, 0],
  });
  const after = balls.map((b) =>
    b.id === 9
      ? {
          ...b,
          state: "POCKETED" as const,
          pocket: 0,
          p: [0, 0.68, -0.1] as typeof b.p,
        }
      : b,
  );
  const back = settle(foul, after).find((b) => b.id === 9);
  expect(back && inactive(back)).toBe(false);
  expect(adjudicate(start(1, "nine"), balls, [hit(1), rail])).toMatchObject({
    turn: 2,
    hand: "any",
    message: "Falta · Saque flojo",
  });
  const two = play("nine", { fouls: [2, 0] });
  expect(adjudicate(two, balls, [])).toMatchObject({
    winner: 2,
    message: "Tres faltas seguidas",
  });
  expect(adjudicate(two, balls, [hit(1), rail]).fouls).toEqual([0, 0]);
  expect(adjudicate(two, balls, [hit(1), pot(9), scratch]).winner).toBe(2);
});
test("REG-08 colores: quien mete una busca su pareja y el rival puede quitársela", () => {
  const s = play("colors"),
    balls = layout(7, "colors");
  expect(targets(s, balls)).not.toContain(8);
  const half = adjudicate(s, balls, [hit(3), pot(3)]);
  expect(half).toMatchObject({ turn: 1, scores: [0, 0] });
  const open = without("colors", 3);
  expect(targets(half, open)).toEqual([11]);
  expect(adjudicate(half, open, [hit(5), rail])).toMatchObject({
    hand: "any",
    message: "Falta · Había que tocar primero la 11",
  });
  expect(
    adjudicate({ ...half, turn: 2 }, open, [hit(11), pot(11)]),
  ).toMatchObject({ turn: 2, scores: [0, 1] });
  // Both at once, and the black one simply comes back.
  expect(adjudicate(s, balls, [hit(1), pot(1), pot(9)]).scores).toEqual([1, 0]);
  expect(adjudicate(s, balls, [hit(1), pot(8)])).toMatchObject({
    turn: 2,
    respot: [8],
    winner: null,
  });
  // Nothing sunk on a foul counts.
  expect(adjudicate(half, open, [hit(11), pot(11), scratch])).toMatchObject({
    scores: [0, 0],
    respot: [11],
    turn: 2,
  });
  expect(
    adjudicate({ ...half, scores: [3, 2] }, open, [hit(11), pot(11)]).winner,
  ).toBe(1);
});
test("REG-09 números: suma el valor, repone tras falta, 61 y empate", () => {
  const s = play("numbers"),
    balls = layout(7, "numbers");
  expect(adjudicate(s, balls, [hit(1), pot(15), pot(4)])).toMatchObject({
    scores: [19, 0],
    turn: 1,
  });
  expect(adjudicate(s, balls, [hit(2), pot(15), off(4)])).toMatchObject({
    scores: [0, 0],
    turn: 2,
    respot: [4, 15],
  });
  const near = play("numbers", { scores: [50, 3] });
  expect(adjudicate(near, balls, [hit(1), pot(11)]).winner).toBe(1);
  expect(adjudicate(near, balls, [hit(1), pot(10)]).winner).toBeNull();
  const last = [ball(0, 0, 0), ball(15, 0.5, 0)];
  expect(
    adjudicate(play("numbers", { scores: [45, 60] }), last, [hit(15), pot(15)])
      .winner,
  ).toBe(1);
});
test("REG-10 cutthroat: tres turnos, eliminación, regreso por falta y abandono", () => {
  const s = play("cutthroat"),
    balls = layout(7, "cutthroat");
  expect(adjudicate(s, balls, [hit(6), rail]).turn).toBe(2);
  expect(adjudicate({ ...s, turn: 3 }, balls, [hit(6), rail]).turn).toBe(1);
  expect(adjudicate(s, balls, [hit(6), pot(6)])).toMatchObject({
    turn: 1,
    scores: [5, 4, 5],
  });
  // Sinking only an own ball is legal and passes the turn.
  expect(adjudicate(s, balls, [hit(6), pot(1)])).toMatchObject({
    turn: 2,
    hand: null,
    scores: [4, 5, 5],
  });
  expect(adjudicate(s, balls, [hit(1), rail]).hand).toBe("any");
  // The second seat has lost its five balls and is skipped.
  const out = without("cutthroat", 6, 7, 8, 9, 10);
  expect(adjudicate(s, out, [hit(11), rail]).turn).toBe(3);
  // A foul brings one of them back, and with it the player.
  expect(adjudicate(s, out, [hit(11), pot(12), scratch])).toMatchObject({
    turn: 2,
    respot: [6, 12],
    scores: [5, 1, 5],
  });
  const end = [ball(0, 0, 0), ball(2, 0.5, 0), ball(14, 0.5, 0.2)];
  expect(adjudicate(s, end, [hit(14), pot(14)])).toMatchObject({
    winner: 1,
    message: "Última bola en pie",
  });
  expect(adjudicate(s, end, [hit(14), pot(2)]).winner).toBe(3);
  const two = abandon(s, 1, balls);
  expect(two).toMatchObject({ turn: 2, winner: null, gone: [1] });
  expect(adjudicate({ ...two, turn: 3 }, balls, [hit(6), rail]).turn).toBe(2);
  expect(abandon(two, 3, balls)).toMatchObject({ winner: 2, phase: "ended" });
  expect(abandon(start(1, "cutthroat"), 1, balls)).toMatchObject({
    phase: "break",
    turn: 2,
    hand: "head",
  });
});
test("REG-07/10 saque flojo y rearme conservan el modo", () => {
  for (const mode of ["colors", "numbers", "cutthroat"] as const) {
    const balls = layout(7, mode);
    const soft = adjudicate(start(1, mode), balls, [hit(1), rail]);
    expect(soft).toMatchObject({ phase: "choice", turn: 2 });
    expect(choose(soft, "again")).toEqual(start(2, mode));
    expect(choose(soft, "accept")).toMatchObject({ phase: "play", mode });
    expect(adjudicate(start(1, mode), balls, [hit(1), ...rails])).toMatchObject(
      { phase: "play", turn: 2, hand: null },
    );
  }
});

test("BOT-01 el bot saca y tira de forma legal en cada modo", () => {
  for (const mode of ["nine", "colors", "numbers", "cutthroat"] as const) {
    let match = start(2, mode),
      balls = layout(77, mode);
    for (let i = 0; i < 2 && match.phase !== "choice"; i++) {
      const { plan } = selectShot({
        state: new PhysicsWorld(balls).snapshot(),
        match,
        level: "medium",
        seed: 77000 + i,
      });
      if (!plan) throw Error(`${mode} sin tiro`);
      if (plan.placement)
        balls = place(balls, 0, ...plan.placement, match.hand);
      const w = new PhysicsWorld(balls);
      w.applyCueStrike(plan.cmd);
      while (!w.isAtRest()) w.step(64);
      match = adjudicate(match, balls, w.drainEvents());
      expect(match.message).not.toContain("Había que tocar");
      balls = settle(match, w.snapshot().balls);
    }
  }
}, 20000);
