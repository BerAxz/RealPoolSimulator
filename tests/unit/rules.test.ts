import { ball, diameter, type Event } from "@rps/physics";
import {
  adjudicate,
  choose,
  head,
  headOptions,
  layout,
  type Match,
  place,
  playable,
  spot,
  stalemate,
  start,
} from "@rps/rules";
import { expect, test } from "vitest";

const balls = layout(43);
const open: Match = { ...start(), phase: "play", hand: null };
const solids: Match = { ...open, solids: 1 };
function event(type: Event["type"], id: number, other = 0, tick = 1): Event {
  return { type, id, other, tick, speedMps: 1, impulseNs: 0.1 };
}
const hit = event("ball", 1),
  rail = event("rail", 0, 2, 2),
  pot = event("pocket", 1, 2),
  black = event("pocket", 8, 2),
  scratch = event("pocket", 0);
const rails = [1, 2, 3, 4].map((i) => event("rail", i));
const off = { type: "off", id: 3, tick: 3 } as const;
const serve = (...events: (Event | typeof off)[]) =>
  adjudicate(start(), balls, [hit, ...events]);
test("T-10 disposición, colocación y reposición", () => {
  expect(layout(43)).toEqual(balls);
  expect(layout(42)).not.toEqual(balls);
  expect(balls[5]?.id).toBe(8);
  expect((balls[11]?.id ?? 8) < 8).not.toBe((balls[15]?.id ?? 8) < 8);
  expect(balls[0]?.p[0]).toBeLessThan(head);
  expect(place(balls, 0, -0.8, 0.1, "head")[0]?.p[0]).toBe(-0.8);
  for (const [x, y] of [
    [head, 0],
    [1.28, 0.63],
    [0.635, 0],
    [Number.NaN, 0],
  ] as const)
    expect(() => place(balls, 0, x, y, x === head ? "head" : "any")).toThrow();
  expect(spot([ball(0, 0.635, 0)], 8)[1]?.p[0]).toBeGreaterThan(
    0.635 + diameter,
  );
});
test("T-10 cuatro numeradas distintas, rearmado y opciones de saque", () => {
  expect(serve(...rails)).toMatchObject({
    turn: 2,
    phase: "play",
    solids: null,
  });
  const illegal = serve(...rails.slice(1), event("jaw", 2), rail);
  expect(illegal.choices).toEqual(["accept", "again", "pass"]);
  expect(choose(illegal, "pass")).toEqual(start(1));
  expect(choose(illegal, "again")).toEqual(start(2));
  expect(choose(illegal, "accept").phase).toBe("play");
  expect(() => choose(illegal, "head")).toThrow();
  expect(serve(pot)).toMatchObject({ turn: 1, solids: null });
  expect(serve(black)).toMatchObject({
    turn: 1,
    winner: null,
    choices: ["accept", "again"],
  });
  expect(serve(black, scratch)).toMatchObject({
    turn: 2,
    winner: null,
    choices: ["head", "again"],
  });
  // A scratch leaves nothing to choose: ball in hand behind the line.
  expect(serve(...rails, scratch)).toMatchObject({
    turn: 2,
    phase: "play",
    hand: "head",
    choices: [],
  });
  expect(serve(...rails, off).choices).toEqual(["accept", "head"]);
});
test("T-10 sin canto, grupos por la primera embocada y prioridad de falta", () => {
  expect(adjudicate(open, balls, [hit, pot])).toMatchObject({
    solids: 1,
    turn: 1,
  });
  // Any pocket counts, and the first numbered ball decides the group.
  expect(
    adjudicate(open, balls, [hit, event("pocket", 10, 5), pot]),
  ).toMatchObject({ solids: 2, turn: 1 });
  expect(adjudicate(solids, balls, [hit, event("pocket", 4, 3)])).toMatchObject(
    { turn: 1, hand: null },
  );
  // Only a ball of the rival: legal shot, but the turn passes.
  expect(
    adjudicate(solids, balls, [hit, event("pocket", 10, 1)]),
  ).toMatchObject({ solids: 1, turn: 2, hand: null });
  expect(adjudicate(open, balls, [hit, pot, scratch])).toMatchObject({
    solids: null,
    turn: 2,
    hand: "any",
  });
  expect(playable(solids)).toBe(true);
  expect(playable({ ...solids, phase: "choice" })).toBe(false);
  expect(adjudicate(open, balls, [event("ball", 8), pot]).hand).toBe("any");
  expect(
    adjudicate(solids, balls, [event("ball", 9), hit, rail]).hand,
  ).toBeNull();
  expect(
    adjudicate(solids, balls, [event("ball", 9), { ...hit, tick: 2 }, rail])
      .hand,
  ).toBe("any");
});
test("T-10 banda posterior, scratch, salidas y línea de cabecera", () => {
  for (const events of [
    [],
    [rail],
    [hit],
    [rail, { ...hit, tick: 3 }],
    [hit, off],
    [hit, scratch],
    [hit, { ...off, id: 0 }],
  ]) {
    expect(adjudicate(solids, balls, events).hand).toBe("any");
  }
  expect(adjudicate(solids, balls, [hit, rail]).hand).toBeNull();
  const behind = place(balls, 1, -1, 0);
  const s = { ...open, hand: "head" as const };
  expect(adjudicate(s, behind, [hit, pot]).hand).toBe("any");
  expect(
    adjudicate(s, behind, [{ ...rail, tick: 0, x: 1 }, hit, pot]).hand,
  ).toBeNull();
});
test("T-10 ocho anticipada, temporal, legal, con falta, fuera y estancamiento", () => {
  const end = balls.filter((b) => !b.id || b.id >= 8);
  const h = event("ball", 8);
  for (const s of [open, solids])
    expect(adjudicate(s, end, [h, black]).winner).toBe(1);
  for (const events of [
    [h, black, scratch],
    [h, { ...off, id: 8 }],
  ])
    expect(adjudicate(solids, end, events).winner).toBe(2);
  // The 8 may fall in any pocket, never before the group is finished.
  expect(adjudicate(solids, end, [h, { ...black, other: 1 }]).winner).toBe(1);
  expect(adjudicate(solids, balls, [hit, pot, black]).winner).toBe(2);
  const mixed = [...end, ...balls.filter((b) => b.id === 1)];
  expect(adjudicate(open, mixed, [hit, black]).winner).toBe(2);
  expect(adjudicate(solids, end, [h, scratch]).winner).toBeNull();
  expect(stalemate({ ...solids, turn: 2 }, true, true)).toEqual(start());
  expect(() => stalemate(solids, true, false)).toThrow();
  expect(() =>
    adjudicate(adjudicate(solids, end, [h, black]), end, []),
  ).toThrow();
});

test("T-10 1.6 solo se ofrece reponer la legal más cercana detrás de línea", () => {
  const s: Match = { ...solids, hand: "head" };
  const behind = [
    ball(0, -0.9, 0),
    ball(1, -1, 0.2),
    ball(2, -0.8, 0.3),
    ball(3, -0.8, -0.3),
    ball(9, 0.3, 0),
  ];
  expect(headOptions(s, behind)).toEqual([2, 3]);
  expect(headOptions(s, [...behind, ball(4, head, 0.15)])).toEqual([]);
  expect(headOptions(solids, behind)).toEqual([]);
  expect(() => place(behind, 0, 1.24, 0.605)).toThrow();
});
