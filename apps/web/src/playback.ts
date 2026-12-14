import {
  type Ball,
  PhysicsWorld,
  type Strike,
  type Vec,
  ball,
  type Event,
  standard,
} from "@rps/physics";
import rack from "../../../fixtures/break.json?raw";
import draw from "../../../fixtures/draw.json?raw";
import side from "../../../fixtures/side.json?raw";
import jaw from "../../../fixtures/jaw.json?raw";
import cut from "../../../fixtures/cut.json?raw";

interface Fixture {
  seed?: number;
  balls?: { id: number; x: number; y: number; v?: Vec; w?: Vec }[];
  strike?: Strike;
}
export const scenarios = [
  ["Saque inicial", rack],
  ["Tiro con retroceso", draw],
  ["Corte oblicuo", cut],
  ["Tronera lateral", side],
  ["Rechazo de mandíbula", jaw],
] as const;
export const hz = standard.hz;
export type Request = {
  revision: number;
  scenario: number;
  target: number;
  start: boolean;
};
export type Frame = {
  revision: number;
  from: Ball[];
  to: Ball[];
  alpha: number;
  tick: number;
  events: Event[];
  rest: boolean;
  strike?: Strike;
};

export function simulation(index: number) {
  const fixture: Fixture = JSON.parse(scenarios[index]?.[1] ?? "null");
  const world = fixture.balls
    ? new PhysicsWorld(fixture.balls.map((b) => ball(b.id, b.x, b.y, b.v, b.w)))
    : PhysicsWorld.create({}, fixture.seed);
  let started = false;
  let from = world.snapshot().balls,
    to = from;
  return ({ revision, target, start }: Request): Frame => {
    if (start && !started) {
      if (fixture.strike) world.applyCueStrike(fixture.strike);
      started = true;
      from = to = world.snapshot().balls;
    }
    const goal = Math.min(Math.ceil(target), world.tick + 240);
    if (started) {
      if (goal > world.tick + 1) {
        world.step(goal - world.tick - 1);
        to = world.snapshot().balls;
      }
      if (goal > world.tick) {
        from = to;
        world.step();
        to = world.snapshot().balls;
      }
    }
    const alpha = Math.min(1, Math.max(0, target - world.tick + 1));
    return {
      revision,
      from,
      to,
      alpha,
      tick: world.tick,
      events: world.drainEvents(),
      rest: started && world.isAtRest(),
      ...(!started && fixture.strike ? { strike: fixture.strike } : {}),
    };
  };
}
