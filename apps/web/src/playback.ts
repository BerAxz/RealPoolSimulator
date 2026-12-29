import off from "../../../fixtures/off.json?raw";
import swerve from "../../../fixtures/swerve.json?raw";
import masse from "../../../fixtures/masse.json?raw";
import jump from "../../../fixtures/jump.json?raw";
import {
  type Ball,
  PhysicsWorld,
  type Strike,
  type Vec,
  ball,
  type Event,
  type Power,
  type PowerKind,
  standard,
  type Trace,
} from "@rps/physics";
import rack from "../../../fixtures/break.json?raw";
import draw from "../../../fixtures/draw.json?raw";
import side from "../../../fixtures/side.json?raw";
import jaw from "../../../fixtures/jaw.json?raw";
import cut from "../../../fixtures/cut.json?raw";

interface Fixture {
  profile?: { dynamic: number };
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
  ["3D · Salto sobre bola", jump],
  ["3D · Massé", masse],
  ["3D · Curvatura por efecto", swerve],
  ["3D · Salida de mesa", off],
] as const;
export const hz = standard.hz;
export type Request = {
  revision: number;
  scenario: number;
  dynamic?: boolean;
  table?: number;
  initial?: Ball[];
  target: number;
  start: boolean;
  shot?: {
    seq: number;
    cmd: Strike;
    power?: PowerKind | null;
    trace?: Trace | null;
  };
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
  // The power at work, as the engine has it.
  power?: Power;
  // What an earlier power left, and what this one leaves behind.
  trace?: Trace;
  left?: Trace;
  // Ticks between the two states. One, unless they come from the network.
  span?: number;
};

export function simulation(
  index: number,
  initial?: Ball[],
  dynamic = false,
  table = 0,
) {
  const fixture: Fixture = JSON.parse(
    scenarios[index === -1 ? 0 : index]?.[1] ?? "null",
  );
  const world = initial
    ? new PhysicsWorld(initial, { dynamic: Number(dynamic), table })
    : fixture.balls
      ? new PhysicsWorld(
          fixture.balls.map((b) => ball(b.id, b.x, b.y, b.v, b.w)),
          fixture.profile,
        )
      : PhysicsWorld.create(fixture.profile, fixture.seed);
  let started = false,
    accepted = 0;
  let from = world.snapshot().balls,
    to = from;
  return ({ revision, target, start, shot }: Request): Frame => {
    if (index === -1 && shot && shot.seq === accepted + 1 && world.isAtRest()) {
      world.applyCueStrike(shot.cmd, shot.power, shot.trace);
      accepted = shot.seq;
      started = true;
      from = to = world.snapshot().balls;
    }
    if (index !== -1 && start && !started) {
      if (fixture.strike) world.applyCueStrike(fixture.strike);
      started = true;
      from = to = world.snapshot().balls;
    }
    const goal = Math.min(Math.ceil(target), world.tick + 240);
    if (started) {
      if (goal > world.tick + 1) {
        // Stop on the exact settling tick regardless of the request cadence.
        while (world.tick < goal - 1 && !world.isAtRest()) world.step();
        to = world.snapshot().balls;
      }
      if (goal > world.tick && !world.isAtRest()) {
        from = to;
        world.step();
        to = world.snapshot().balls;
      }
    }
    const alpha = world.isAtRest()
      ? 1
      : Math.min(1, Math.max(0, target - world.tick + 1));
    const { power, trace, left } = world;
    return {
      revision,
      ...(power ? { power } : {}),
      ...(trace ? { trace } : {}),
      ...(left ? { left } : {}),
      from,
      to,
      alpha,
      tick: world.tick,
      events: world.drainEvents(),
      rest: started && world.isAtRest(),
      ...(index !== -1 && !started && fixture.strike
        ? { strike: fixture.strike }
        : {}),
    };
  };
}
