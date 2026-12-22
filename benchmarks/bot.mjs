import { selectShot, pose } from "@rps/bot";
import { PhysicsWorld } from "@rps/physics";
import {
  layout,
  adjudicate,
  place,
  validCall,
  start,
  choose,
  spot,
} from "@rps/rules";
import assert from "node:assert/strict";
const dynamic = Number(process.argv.includes("--3d"));
const level = process.argv[2] ?? "hard",
  seed = Number(
    process.argv.slice(3).find((s) => s !== "--3d") ??
      { easy: 47, medium: 30, hard: 6 }[level],
  );
let match = start(),
  balls = layout(seed);
const times = [];
let fouls = 0,
  pots = 0,
  total = 0;
for (let i = 0; i < 100 && !match.winner; i++) {
  if (match.phase === "choice") {
    match = choose(match, match.choices.includes("head") ? "head" : "accept");
  }
  const state = new PhysicsWorld(balls, { dynamic }).snapshot();
  const before = JSON.stringify(state);
  const t = performance.now();
  const { plan, tested } = selectShot({
    match,
    state,
    level,
    seed: seed * 1879 + i * 11743,
  });
  times.push(performance.now() - t);
  total += tested;
  assert.equal(JSON.stringify(state), before);
  if (!plan) {
    console.log(
      "blocked",
      i,
      match,
      balls
        .filter((b) => b.state === "REST")
        .map((b) => [b.id, ...b.p.slice(0, 2)]),
    );
    break;
  }
  const { cmd, placement, call } = plan;
  assert.equal(!!placement, !!match.hand);
  if (placement) balls = place(balls, 0, ...placement, match.hand);
  assert.ok(validCall(match, balls, call) && pose(balls, cmd));
  const w = new PhysicsWorld(balls, { dynamic });
  w.applyCueStrike(cmd);
  while (!w.isAtRest() && w.tick < 480 * 60) w.step(64);
  assert.ok(w.isAtRest());
  const events = w.drainEvents();
  assert.equal(events.filter((e) => e.type === "strike").length, 1);
  const next = adjudicate(match, balls, events, call);
  balls = w.snapshot().balls;
  if (
    match.phase === "break" &&
    events.some((e) => (e.type === "pocket" || e.type === "off") && e.id === 8)
  )
    balls = spot(balls, 8);
  console.log(
    i,
    match.turn,
    plan.kind,
    call?.ball ?? "-",
    tested,
    Math.round(times.at(-1)),
    next.message,
  );
  if (next.hand) fouls++;
  pots += events.filter((e) => e.type === "pocket" && e.id).length;
  match = next;
}
console.log({
  level,
  seed,
  winner: match.winner,
  strokes: times.length,
  fouls,
  pots,
  total,
  p95: times.sort((a, b) => a - b)[Math.ceil(0.95 * times.length) - 1],
});
assert.ok(match.winner);
if (!process.argv[3]) assert.equal(match.message, "8 legal");
