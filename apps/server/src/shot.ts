import { parentPort, workerData } from "node:worker_threads";
import { PhysicsWorld, type Snapshot, type Event } from "@rps/physics";
export type Frame = { snapshot: Snapshot; events: Event[]; rest: boolean };
const world = PhysicsWorld.restore(workerData);
const start = performance.now();
function advance() {
  for (let i = 0; i < 20 && !world.isAtRest(); i++) world.step();
  const events = world.drainEvents();
  const rest = world.isAtRest();
  parentPort?.postMessage({
    snapshot: world.snapshot(),
    events,
    rest,
  } satisfies Frame);
  if (!rest)
    setTimeout(
      advance,
      start + ((world.tick + 20) * 1000) / 480 - performance.now(),
    );
}
setTimeout(advance, 1000 / 24);
