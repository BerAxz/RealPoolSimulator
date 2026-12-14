import { test, expect } from "vitest";
import { ball, type Event, diameter } from "@rps/physics";
import {
  start,
  layout,
  headOptions,
  place,
  choose,
  spot,
  stalemate,
  validCall,
  adjudicate,
  head,
  type Match,
} from "@rps/rules";
const balls = layout(43);
const open: Match = { ...start(), phase: "play", hand: null };
const solids: Match = { ...open, solids: 1 };
const call = { ball: 1, pocket: 2 };
const eight = { ball: 8, pocket: 2 };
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
  adjudicate(start(), balls, [hit, ...events], null);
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
  expect(choose(serve(...rails, scratch), "head").hand).toBe("head");
  expect(serve(...rails, off).choices).toEqual(["accept", "head"]);
  expect(() => adjudicate(start(), balls, [], call)).toThrow();
});
test("T-10 canto, seguridad, grupos, combinaciones y prioridad de falta", () => {
  expect(adjudicate(open, balls, [hit, pot], call)).toMatchObject({
    solids: 1,
    turn: 1,
  });
  expect(
    adjudicate(open, balls, [hit, event("pocket", 10, 1)], {
      ball: 10,
      pocket: 1,
    }),
  ).toMatchObject({ solids: 2, turn: 1 });
  expect(adjudicate(open, balls, [hit, pot], "safety")).toMatchObject({
    solids: null,
    turn: 2,
  });
  expect(
    adjudicate(open, balls, [hit, pot], { ...call, pocket: 3 }),
  ).toMatchObject({ solids: null, turn: 2, hand: null });
  expect(adjudicate(open, balls, [hit, pot, scratch], call)).toMatchObject({
    solids: null,
    turn: 2,
    hand: "any",
  });
  expect(validCall(solids, balls, eight)).toBe(false);
  expect(validCall(solids, balls, { ...call, ball: 9 })).toBe(false);
  expect(validCall(solids, balls, null)).toBe(false);
  expect(adjudicate(open, balls, [event("ball", 8), pot], call).hand).toBe(
    "any",
  );
  expect(
    adjudicate(solids, balls, [event("ball", 9), hit, rail], call).hand,
  ).toBeNull();
  expect(
    adjudicate(
      solids,
      balls,
      [event("ball", 9), { ...hit, tick: 2 }, rail],
      call,
    ).hand,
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
    expect(adjudicate(solids, balls, events, call).hand).toBe("any");
  }
  expect(adjudicate(solids, balls, [hit, rail], call).hand).toBeNull();
  const behind = place(balls, 1, -1, 0);
  const s = { ...open, hand: "head" as const };
  expect(adjudicate(s, behind, [hit, pot], call).hand).toBe("any");
  expect(
    adjudicate(s, behind, [{ ...rail, tick: 0, x: 1 }, hit, pot], call).hand,
  ).toBeNull();
});
test("T-10 ocho anticipada, temporal, legal, con falta, fuera y estancamiento", () => {
  const end = balls.filter((b) => !b.id || b.id >= 8);
  const h = event("ball", 8);
  for (const s of [open, solids])
    expect(adjudicate(s, end, [h, black], eight).winner).toBe(1);
  for (const events of [
    [h, black, scratch],
    [h, { ...black, other: 1 }],
    [h, { ...off, id: 8 }],
  ])
    expect(adjudicate(solids, end, events, eight).winner).toBe(2);
  expect(adjudicate(solids, balls, [hit, pot, black], call).winner).toBe(2);
  expect(adjudicate(solids, end, [h, scratch], eight).winner).toBeNull();
  expect(stalemate({ ...solids, turn: 2 }, true, true)).toEqual(start());
  expect(() => stalemate(solids, true, false)).toThrow();
  expect(() =>
    adjudicate(adjudicate(solids, end, [h, black], eight), end, [], eight),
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
