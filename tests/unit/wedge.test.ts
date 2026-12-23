import { readFileSync } from "node:fs";
import { PhysicsWorld } from "@rps/physics";
import { expect, it } from "vitest";

// Found by the easy bot, seed 43: the cue ball pushes the 13 into a jaw.
it("FIS-05 una bola encajada entre otra y la boca se detiene sin abortar el tiro", () => {
  const { state, cmd } = JSON.parse(
    readFileSync("fixtures/wedged-pair.json", "utf8"),
  );
  const run = () => {
    const world = PhysicsWorld.restore(state);
    world.applyCueStrike(cmd);
    while (!world.isAtRest() && world.tick < 9600) world.step(32);
    return world;
  };
  const world = run();
  expect(world.isAtRest()).toBe(true);
  const [a, b] = [0, 13].map((id) =>
    world.snapshot().balls.find((ball) => ball.id === id),
  );
  if (!a || !b) throw Error("Missing ball");
  const gap = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) - 0.05715;
  expect(gap).toBeGreaterThan(-1e-9);
  expect(run().serialize()).toBe(world.serialize());
}, 20000);
