import { expect, test, vi } from "vitest";
import { PhysicsWorld, ball, maxOffset, maxElevation } from "@rps/physics";
import {
  selectShot,
  pose,
  routes,
  type Plan,
  type Request,
  type Result,
} from "@rps/bot";
import {
  adjudicate,
  layout,
  start,
  place,
  validCall,
  type Match,
} from "@rps/rules";
import { cuePose } from "@rps/shared";
import { opponent, prepare } from "../../apps/web/src/opponent.js";
const match: Match = { ...start(), phase: "play", solids: 1, hand: null };
const balls = [ball(0, -0.68, 0), ball(1, 0.25, 0.3), ball(8, 0.8, -0.25)];
const state = new PhysicsWorld(balls).snapshot();
const query: Request = { state, match, level: "hard", seed: 42 };
function required(plan: Plan | null) {
  if (!plan) throw Error("Falta tiro");
  return plan;
}

test("T-13 mismo plan y semilla, aislamiento y control de posición", () => {
  const before = JSON.stringify(query);
  const hard = selectShot(query);
  const medium = selectShot({ ...query, level: "medium" });
  expect(selectShot(query)).toEqual(hard);
  expect(JSON.stringify(query)).toBe(before);
  expect(hard.tested).toBeGreaterThan(medium.tested);
  expect(hard.opportunity).toBeGreaterThan(medium.opportunity);
  const { cmd, call } = required(hard.plan);
  expect(cmd.tipOffsetZMeter).toBeLessThan(0);
  const w = PhysicsWorld.restore(state);
  w.applyCueStrike(cmd);
  w.step(9000);
  const next = adjudicate(match, balls, w.drainEvents(), call);
  expect(next.turn).toBe(1);
  expect(routes(next, w.snapshot().balls).some((r) => r.kind === "pot")).toBe(
    true,
  );
});
test("T-13 sin línea directa elige seguridad por banda con contacto legal", () => {
  const blocked = [
    ball(0, -0.68, 0),
    ball(1, 0.38, 0),
    ball(9, -0.3, 0),
    ball(8, 0.42, 0.38),
  ];
  expect(routes(match, blocked).every((r) => r.kind === "kick")).toBe(true);
  const w = new PhysicsWorld(blocked);
  const plan = required(selectShot({ ...query, state: w.snapshot() }).plan);
  expect(plan.call).toBe("safety");
  expect(plan.kind).toBe("kick");
  w.applyCueStrike(plan.cmd);
  w.step(9000);
  const events = w.drainEvents();
  expect(events.find((e) => e.type === "rail")?.tick).toBeLessThan(
    events.find((e) => e.type === "ball")?.tick ?? 0,
  );
  expect(adjudicate(match, blocked, events, plan.call)).toMatchObject({
    turn: 2,
    hand: null,
    message: "Seguridad",
  });
});
test("T-13 mano validada, alcance y límites compartidos", () => {
  const raw = layout(38);
  const s = start(2);
  const { cmd, placement, call } = required(
    selectShot({ ...query, state: new PhysicsWorld(raw).snapshot(), match: s })
      .plan,
  );
  if (!placement) throw Error();
  const placed = place(raw, 0, ...placement, s.hand);
  expect(validCall(s, placed, call)).toBe(true);
  expect(pose(placed, cmd)).toBeDefined();
  expect(pose(placed, { ...cmd, cueSpeedMps: 9 })).toBeUndefined();
  expect(
    Math.hypot(cmd.tipOffsetXMeter ?? 0, cmd.tipOffsetZMeter ?? 0),
  ).toBeLessThanOrEqual(maxOffset);
  expect(cmd.elevationRad).toBeLessThanOrEqual(maxElevation);
  const hand = { ...match, hand: "any" as const };
  const plan = required(selectShot({ ...query, match: hand }).plan);
  if (!plan.placement) throw Error();
  expect(pose(place(balls, 0, ...plan.placement), plan.cmd)).toBeDefined();
});
test("T-13 presupuesto nulo, una simulación, cancelación y fase prohibida", () => {
  expect(selectShot(query, { limit: 0 }).tested).toBe(0);
  expect(selectShot(query, { limit: 1 }).tested).toBe(1);
  let n = 0;
  expect(selectShot(query, { stop: () => ++n >= 4 })).toMatchObject({
    tested: 1,
    plan: null,
    interrupted: true,
  });
  expect(
    selectShot({ ...query, match: { ...match, phase: "ended" } }).plan,
  ).toBeNull();
  const w = PhysicsWorld.restore(state);
  w.applyCueStrike({ azimuthRad: 0, cueSpeedMps: 1 });
  expect(selectShot({ ...query, state: w.snapshot() }).tested).toBe(0);
});
test("BOT-06 una sola entrega al contacto y descarte tras cancelación", () => {
  const workers: Mock[] = [];
  class Mock {
    onmessage?: (e: { data: Result }) => void;
    terminate = vi.fn();
    postMessage = vi.fn();
    constructor() {
      workers.push(this);
    }
  }
  vi.stubGlobal("Worker", Mock);
  vi.stubGlobal("window", { setTimeout, clearTimeout });
  const result = selectShot(query, { limit: 1 }),
    plan = required(result.plan);
  const body = pose(balls, plan.cmd),
    p = balls[0]?.p;
  if (!body || !p) throw Error();
  const accept = vi.fn(() => body);
  const rival = opponent(accept, vi.fn());
  try {
    rival.start(query);
    rival.start(query);
    expect(workers.length).toBe(1);
    rival.cancel();
    workers[0]?.onmessage?.({ data: result });
    expect(accept).not.toHaveBeenCalled();
    expect(workers[0]?.terminate).toHaveBeenCalledOnce();
    rival.start(query);
    workers[1]?.onmessage?.({ data: result });
    expect(rival.update(0, p)?.contact).toBe(false);
    expect(prepare(plan, body, p, 1000).view.cue).toEqual(
      cuePose(p, plan.cmd, -0.16),
    );
    const hit = rival.update(3000, p);
    expect(hit?.contact).toBe(true);
    expect(hit?.view.cue).toEqual(cuePose(p, plan.cmd, 0));
    expect(rival.update(3100, p)).toBeUndefined();
    expect(accept).toHaveBeenCalledOnce();
  } finally {
    rival.cancel();
    vi.unstubAllGlobals();
  }
});
test("BOT-05 without a legal exit it concedes a foul instead of stopping", () => {
  // The white is walled in by the opponent's balls.
  const ring = Array.from({ length: 6 }, (_, i) =>
    ball(
      9 + i,
      0.1 * Math.cos((i * Math.PI) / 3),
      0.1 * Math.sin((i * Math.PI) / 3),
    ),
  );
  const closed = [ball(0, 0, 0), ball(1, 1, 0.5), ...ring, ball(8, 1, -0.5)];
  const data = {
    ...query,
    level: "easy" as const,
    state: new PhysicsWorld(closed).snapshot(),
  };
  const plan = required(selectShot(data).plan);
  expect(validCall(match, closed, plan.call)).toBe(true);
  expect(pose(closed, plan.cmd)).toBeDefined();
  const w = new PhysicsWorld(closed);
  w.applyCueStrike(plan.cmd);
  while (!w.isAtRest()) w.step(32);
  expect(
    adjudicate(match, closed, w.drainEvents(), plan.call).winner,
  ).toBeFalsy();
});
