import assert from "node:assert/strict";
import { selectShot, pose } from "@rps/bot";
import { ball, PhysicsWorld } from "@rps/physics";
import { start, validCall, adjudicate } from "@rps/rules";
const match = { ...start(), phase: "play", solids: 1, hand: null };
let previous = -1;
for (const level of ["easy", "medium", "hard"]) {
  const times = [];
  let made = 0,
    fouls = 0,
    tested = 0;
  for (let i = 0; i < 24; i++) {
    const seed = 42 + i * 71717;
    const y = i % 2 ? 1 : -1;
    const balls = [
      ball(0, -0.68, 0),
      ball(1, 0.05 + 0.015 * i, y * (0.17 + 0.007 * i)),
      ball(8, 0.8, -y * 0.25),
    ];
    const world = new PhysicsWorld(balls);
    const state = world.snapshot();
    const begin = performance.now();
    const result = selectShot({ state, level, seed, match });
    times.push(performance.now() - begin);
    assert.equal(world.serialize(), JSON.stringify(state));
    tested += result.tested;
    const plan = result.plan;
    assert.ok(
      plan && validCall(match, balls, plan.call) && pose(balls, plan.cmd),
    );
    world.applyCueStrike(plan.cmd);
    world.step(480 * 24);
    assert.ok(world.isAtRest());
    const next = adjudicate(match, balls, world.drainEvents(), plan.call);
    if (next.turn === 1) made++;
    if (next.hand || next.winner === 2) fouls++;
  }
  console.log({
    level,
    samples: times.length,
    made,
    fouls,
    tested,
    p95ms: times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1],
  });
  assert.ok(made > previous);
  previous = made;
}
