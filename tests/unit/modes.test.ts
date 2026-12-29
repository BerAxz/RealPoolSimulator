import {
  ball,
  type Event,
  halfLength,
  halfWidth,
  inactive,
  PhysicsWorld,
  radius,
} from "@rps/physics";
import { selectShot } from "@rps/bot";
import {
  abandon,
  adjudicate,
  choose,
  home,
  layout,
  type Match,
  type Mode,
  modes,
  place,
  settle,
  start,
  tableFor,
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

test("REG-07 cada modo coloca sus bolas sin solapes y repetible", () => {
  for (const mode of Object.keys(modes) as Mode[])
    for (const seed of [1, 42, 4294967295]) {
      const balls = layout(seed, mode);
      expect(balls).toEqual(layout(seed, mode));
      const { id: table } = tableFor(mode);
      expect(new PhysicsWorld(balls, { table }).isAtRest()).toBe(true);
      const ids = balls.map((b) => b.id).sort((a, b) => a - b);
      expect(ids).toEqual(
        Array.from(
          {
            length:
              { nine: 10, snooker: 22, carom: 3, powers: 29 }[mode as string] ??
              16,
          },
          (_, i) => i,
        ),
      );
    }
  const nine = layout(5, "nine");
  expect([nine[1]?.id, nine[5]?.id]).toEqual([1, 9]);
  expect(nine[5]?.p[1]).toBe(0);
});
test("REG-08/09 colores y números empiezan pegados a las bandas, frente a los diamantes", () => {
  for (const mode of ["colors", "numbers"] as const) {
    const balls = layout(5, mode);
    expect(balls).toEqual(layout(6, mode));
    for (const { id, p } of balls.slice(1)) {
      const long = halfWidth - radius - Math.abs(p[1]),
        foot = halfLength - radius - p[0];
      expect(Math.min(long, foot)).toBeCloseTo(0.002, 9);
      const along = long < 0.01 ? p[0] : p[1];
      expect((along * 4) / halfLength).toBeCloseTo(
        Math.round((along * 4) / halfLength),
        9,
      );
      // Odd ones on one side, even ones on the other, the 1 in the middle.
      expect(Math.sign(p[1])).toBe(id === 1 ? 0 : id % 2 ? 1 : -1);
    }
    const [a, b] = [3, 15].map((id) => balls[id]?.p ?? []);
    expect(a?.[0]).toBeGreaterThan(b?.[0] ?? 9);
    // The engine leaves them where they are.
    const w = new PhysicsWorld(balls);
    w.applyCueStrike({ azimuthRad: Math.PI, cueSpeedMps: 0.2 });
    while (!w.isAtRest()) w.step(64);
    expect(
      w
        .snapshot()
        .balls.slice(1)
        .map((x) => x.p),
    ).toEqual(balls.slice(1).map((x) => x.p));
  }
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
test("REG-09 números: suma el valor, pillos, vuelta a la banda, 61 y empate", () => {
  const s = play("numbers"),
    balls = layout(7, "numbers");
  expect(adjudicate(s, balls, [hit(1), pot(15), pot(4)])).toMatchObject({
    scores: [19, 0],
    turn: 1,
  });
  expect(adjudicate(s, balls, [hit(2), pot(15), off(4)])).toMatchObject({
    scores: [0, 1],
    turn: 2,
    respot: [4, 15],
    message: "Pillo de 1 · Bola fuera de mesa · Había que tocar primero la 1",
  });
  // Half of the ball touched by mistake or, without one, of the right one.
  const late = without("numbers", 1, 2, 3, 4);
  for (const [events, points] of [
    [[hit(10), rail], 5],
    [[hit(9), rail], 5],
    [[], 3],
    [[hit(5), scratch], 3],
  ] as const)
    expect(adjudicate(s, late, events)).toMatchObject({
      scores: [0, points],
      turn: 2,
      hand: "any",
    });
  // The right ball first is enough, no cushion needed.
  expect(adjudicate(s, late, [hit(5)])).toMatchObject({
    scores: [0, 0],
    hand: null,
  });
  expect(
    adjudicate(play("numbers", { scores: [9, 58] }), late, []),
  ).toMatchObject({ winner: 2, message: "61 puntos" });
  // Back to its diamond, or beside it when another ball is there.
  const [x, y] = home(15);
  for (const [where, moved] of [
    [0, 0],
    [x, 0.02],
  ] as const) {
    const [white, ...rest] = without("numbers", 15);
    if (!white) throw Error();
    const after = settle({ ...s, respot: [15] }, [
      ball(0, where, where ? y : 0),
      ...rest,
    ]).find((b) => b.id === 15);
    expect(after?.p[1]).toBeCloseTo(y, 9);
    expect(Math.abs((after?.p[0] ?? 9) - x)).toBeGreaterThanOrEqual(moved);
    expect(Math.abs((after?.p[0] ?? 9) - x)).toBeLessThan(0.07);
  }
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
  // Nothing to open: the first shot needs neither force nor a choice.
  for (const mode of ["colors", "numbers"] as const) {
    const balls = layout(7, mode);
    expect(adjudicate(start(1, mode), balls, [hit(1), rail])).toMatchObject({
      phase: "play",
      turn: 2,
      hand: null,
      choices: [],
    });
    // It has to leave the head of the table before touching a ball there.
    expect(
      adjudicate(start(1, mode), balls, [hit(15), rail]).message,
    ).toContain("no cruzó la línea");
  }
  for (const mode of ["cutthroat"] as const) {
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
