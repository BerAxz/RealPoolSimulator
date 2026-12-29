import { type Request, selectShot } from "@rps/bot";
import {
  type Ball,
  ball,
  type Event,
  fans,
  fire,
  giant,
  halfLength,
  halfWidth,
  hole,
  ice,
  inactive,
  ninjas,
  PhysicsWorld,
  type PowerKind,
  pool,
  powers,
  standard,
  swing,
  tank,
  thunder,
  tiger,
  tilt,
  tiltEnd,
  trace,
  trail,
} from "@rps/physics";
import {
  adjudicate,
  full,
  goal,
  layout,
  type Match,
  settle,
  start,
} from "@rps/rules";
import { expect, test } from "vitest";
import { speak, voices } from "../../apps/web/src/powers/voice.js";

const { hz } = standard;
const cmd = (azimuthRad = 0, cueSpeedMps = 4) => ({
  azimuthRad,
  elevationRad: 0,
  tipOffsetXMeter: 0,
  tipOffsetZMeter: 0,
  cueSpeedMps,
});
const table = (balls: Ball[]) => new PhysicsWorld(balls, { dynamic: 1 });
const line = () => [
  ball(0, -0.8, 0),
  ...[0, 0.2, 0.4, 0.6, 0.8].map((x, i) => ball(i + 1, x, 0.01 * i)),
  ball(9, 0.3, 0.45),
];
function shoot(kind: PowerKind | undefined, balls = line(), azimuth = 0) {
  const world = table(balls);
  world.applyCueStrike(cmd(azimuth), kind);
  const events: Event[] = [];
  for (let i = 0; i < 40 && !world.isAtRest(); i++) {
    world.step(hz);
    events.push(...world.drainEvents());
  }
  return { world, events, balls: world.snapshot().balls };
}

test("FIS-16 la blanca gigante espera 1 s, crece, arrolla y vuelve a su tamaño", () => {
  const world = table(line());
  world.applyCueStrike(cmd(), "giant");
  const white = () => world.snapshot().balls[0] as Ball;
  const from = white().p;
  world.step(hz * giant.hold - 1);
  expect(white().p).toEqual(from);
  expect(white().k ?? 1).toBe(1);
  world.step(hz * giant.grow);
  expect(white().k).toBeGreaterThan(2.5);
  expect(white().k).toBeLessThanOrEqual(giant.size);
  world.step(hz * 20);
  expect(world.isAtRest()).toBe(true);
  expect(white().k ?? 1).toBe(1);
  // It cannot be lost in a pocket while it is large.
  expect(inactive(white())).toBe(false);
});
test("FIS-16 el tigre sigue la línea del taco y rompe las bolas que encuentra", () => {
  const { events, balls } = shoot("tiger");
  const burst = events.filter((e) => e.type === "burst");
  expect(burst.length).toBeGreaterThanOrEqual(4);
  expect(burst.length).toBeLessThanOrEqual(tiger.most);
  expect(Math.min(...burst.map((e) => e.tick))).toBeGreaterThan(
    tiger.roar * hz,
  );
  for (const { id } of burst)
    expect(balls.find((b) => b.id === id)?.state).toBe("BROKEN");
  // Aimed the other way it finds nothing: nobody corrects the line.
  const away = shoot("tiger", [ball(0, -0.4, -0.4), ball(1, 0.5, 0.45)], 0);
  expect(away.events.some((e) => e.type === "burst")).toBe(false);
  const [first, back] = trail([-0.8, 0, 0], 0, pool);
  expect(first?.yaw).toBe(0);
  expect(Math.abs(back?.yaw ?? 0)).toBeCloseTo(Math.PI, 6);
});
// Every state of a stroke, four times each tenth of a second.
function watch(kind: PowerKind, balls = line(), azimuth = 0) {
  const world = table(balls);
  world.applyCueStrike(cmd(azimuth), kind);
  const seen = [world.snapshot()],
    events: Event[] = [];
  for (let i = 0; i < 40 * 40 && !world.isAtRest(); i++) {
    world.step(hz / 40);
    seen.push(world.snapshot());
    events.push(...world.drainEvents());
  }
  return { seen, events, last: world.snapshot() };
}
const bursts = (events: Event[]) => events.filter((e) => e.type === "burst");
test("FIS-16 el fuego quema lo que toca la blanca en su camino real, con un máximo", () => {
  const { events, seen } = watch("fire");
  const burnt = bursts(events);
  expect(burnt.length).toBeGreaterThanOrEqual(4);
  expect(burnt.length).toBeLessThanOrEqual(fire.most);
  expect(Math.min(...burnt.map((e) => e.tick))).toBeGreaterThan(
    fire.charge * hz,
  );
  const from = seen[0]?.balls[0]?.p;
  expect(seen[30]?.balls[0]?.p).toEqual(from);
  // Aimed at nothing it burns nothing.
  expect(
    bursts(watch("fire", [ball(0, -0.4, -0.4), ball(1, 0.5, 0.45)]).events),
  ).toEqual([]);
});
test("FIS-16 cada ninja golpea una bola y no rompe ninguna", () => {
  const { events, seen } = watch("ninjas");
  const marks = seen.flatMap((s) => s.power?.marks ?? []);
  const each = new Set(marks.map((m) => m.id));
  expect(each.size).toBeGreaterThanOrEqual(3);
  expect(each.size).toBeLessThanOrEqual(ninjas.count);
  expect(bursts(events)).toEqual([]);
});
test("FIS-16 el kraken lleva una bola a cada tronera, también desde el grupo apilado", () => {
  for (const balls of [line(), layout(3, "powers")]) {
    const { seen, last } = watch("kraken", balls);
    const marks = seen.findLast((s) => s.power?.marks.length)?.power?.marks;
    if (!marks) throw Error("No eligió ninguna");
    expect(marks.length).toBeGreaterThanOrEqual(3);
    expect(new Set(marks.map((m) => m.hole)).size).toBe(marks.length);
    for (const { id, hole } of marks)
      expect(last.balls.find((b) => b.id === id)).toMatchObject({
        state: "POCKETED",
        pocket: hole,
      });
  }
});
test("FIS-16 el agujero se abre donde toca la blanca y traga de una en una", () => {
  const { events, seen } = watch("hole", layout(3, "powers"));
  const gone = bursts(events);
  expect(gone).toHaveLength(hole.most);
  const open = seen.find((s) => s.power?.marks.length);
  const core = open?.power?.marks[0],
    white = open?.balls[0]?.p;
  // The turn of each one is counted from the opening.
  for (const [i, e] of gone.entries())
    expect(e.tick - (core?.age ?? 0)).toBeGreaterThanOrEqual(
      (hole.first + i * hole.every) * hz,
    );
  expect(core?.x).toBeCloseTo(white?.[0] ?? 9, 1);
  expect(core?.y).toBeCloseTo(white?.[1] ?? 9, 1);
});
test("FIS-16 la ventisca congela y la blanca rompe el hielo", () => {
  const { events, seen } = watch("ice");
  const frozen = new Set(
    seen.flatMap((s) => s.power?.marks ?? []).map((m) => m.id),
  );
  const broken = bursts(events);
  expect(broken.length).toBeGreaterThanOrEqual(3);
  expect(broken.length).toBeLessThanOrEqual(ice.most);
  for (const e of broken) {
    expect(frozen).toContain(e.id);
    expect(e.tick).toBeGreaterThan(ice.leave * hz);
  }
});
test("FIS-16 el trueno salta de bola en bola, a menos de tres destellos por segundo", () => {
  const { events } = watch("thunder");
  const struck = bursts(events);
  expect(struck.length).toBeGreaterThanOrEqual(3);
  expect(struck.length).toBeLessThanOrEqual(thunder.most);
  for (const [i, e] of struck.entries())
    if (i) expect(e.tick - (struck[i - 1]?.tick ?? 0)).toBeGreaterThan(hz / 3);
});
test("FIS-16 las turbinas se llevan por el aire solo lo que está cerca de una tronera", () => {
  const near = ball(1, 1.18, 0.5),
    far = ball(2, 0.3, 0.1);
  const { last, seen } = watch("fans", [ball(0, -0.8, 0), near, far], 2);
  expect(last.balls.find((b) => b.id === 1)?.state).toBe("POCKETED");
  expect(last.balls.find((b) => b.id === 2)?.p).toEqual(far.p);
  expect(
    Math.max(...seen.map((s) => s.power?.marks.length ?? 0)),
  ).toBeLessThanOrEqual(fans.most);
  // They lift it over the cushion instead of pushing it through.
  const high = seen.map((s) => s.balls[1]?.p[2] ?? 0);
  expect(Math.max(...high)).toBeGreaterThan(0.1);
});
test("FIS-16 la mesa se inclina hacia la esquina a la que apunta el taco", () => {
  const { seen, last } = watch("tilt", line(), 0.4);
  const mark = seen.find((s) => s.power?.marks.length)?.power?.marks[0];
  expect(mark?.yaw).toBeCloseTo(Math.atan2(halfWidth, halfLength), 1);
  const at = (tick: number, id: number) =>
    seen.findLast((s) => s.tick <= tick)?.balls.find((b) => b.id === id)?.p;
  const before = at(tilt.grab * hz - 12, 9),
    after = at(tiltEnd * hz - 12, 9);
  expect(before).toEqual(line()[6]?.p);
  expect(after?.[0]).toBeGreaterThan((before?.[0] ?? 9) + 0.1);
  // The white waits on its spot until the table is down again.
  expect(at(tiltEnd * hz - 12, 0)).toEqual([-0.8, 0, pool.radius]);
  expect(last.balls.every((b) => b.p.every(Number.isFinite))).toBe(true);
});
test("FIS-16 el tanque dispara tres obuses por la línea del taco y luego la blanca", () => {
  const { events, seen, last } = watch("tank");
  const marks = seen.findLast((s) => (s.power?.marks.length ?? 0) === 3)?.power
    ?.marks;
  if (!marks) throw Error("Faltan obuses");
  // The line is the one of the player: nobody corrects it.
  for (const [i, m] of marks.entries()) {
    expect(m.yaw).toBeCloseTo(swing(i), 9);
    expect(m.age).toBe(Math.round((tank.first + i * tank.every) * hz));
    expect(m.hole).toBeGreaterThan(m.age);
  }
  const gone = bursts(events);
  expect(gone.length).toBeGreaterThanOrEqual(2);
  expect(gone.length).toBeLessThanOrEqual(tank.shells * tank.each);
  // The white waits inside until the last shell has gone off.
  const out = tank.first + 2 * tank.every + tank.last;
  const white = (s: number) =>
    seen.findLast((x) => x.tick <= s * hz)?.balls[0]?.p;
  expect(white(out - 0.1)).toEqual([-0.8, 0, pool.radius]);
  expect(white(out + 0.2)?.[0]).toBeGreaterThan(-0.2);
  expect(last.balls.every((b) => b.p.every(Number.isFinite))).toBe(true);
});
test("FIS-17 el tanque deja una mina que estalla una vez con la primera bola", () => {
  const world = table(line());
  world.applyCueStrike(cmd(), "tank");
  while (!world.isAtRest()) world.step(8);
  const { left } = world;
  if (!left) throw Error("Falta la mina");
  expect(left).toMatchObject({ kind: "tank", hole: 0 });
  const mined = { ...left, x: 0, y: 0 };
  const hit = (y: number) => {
    const next = table([
      ball(0, -0.6, y),
      ball(1, 0.12, 0.12),
      ball(2, 1, -0.5),
    ]);
    next.applyCueStrike(cmd(0, 2), null, mined);
    next.step(hz * 14);
    return {
      events: next.drainEvents().filter((e) => e.type === "mine"),
      balls: next.snapshot().balls,
    };
  };
  const on = hit(0),
    beside = hit(-0.3);
  expect(on.events).toMatchObject([{ id: 0 }]);
  expect(on.balls[1]?.p[0]).toBeGreaterThan(0.16);
  // It breaks nothing, and what is far does not notice.
  expect(on.balls.some((b) => b.state === "BROKEN")).toBe(false);
  expect(beside.events).toEqual([]);
  expect(beside.balls[1]?.p).toEqual([0.12, 0.12, pool.radius]);
});
test("FIS-17 la ventisca deja hielo que el siguiente golpe rompe", () => {
  const world = table(line());
  world.applyCueStrike(cmd(), "ice");
  while (!world.isAtRest()) world.step(8);
  const { left } = world;
  expect(left?.kind).toBe("ice");
  expect(left?.ids.length).toBeGreaterThanOrEqual(1);
  const [id = 0] = left?.ids ?? [];
  // A soft touch leaves the ball where it is; a hard one frees it.
  const hit = (speed: number) => {
    const next = table([ball(0, -0.12, 0), ball(id, 0, 0)]);
    next.applyCueStrike(cmd(0, speed), null, { ...ice0, ids: [id] });
    next.step(hz * 12);
    return { p: next.snapshot().balls[1]?.p, events: next.drainEvents() };
  };
  const soft = hit(0.15),
    hard = hit(3);
  expect(soft.p?.[0]).toBeCloseTo(0, 3);
  expect(soft.events.some((e) => e.type === "thaw")).toBe(false);
  expect(Math.abs(hard.p?.[0] ?? 0)).toBeGreaterThan(0.03);
  expect(hard.events.filter((e) => e.type === "thaw")).toHaveLength(1);
});
const ice0 = { kind: "ice" as const, ids: [], x: 0, y: 0, yaw: 0, hole: -1 };
test("FIS-17 el tentáculo que queda en una tronera devuelve lo que se acerca", () => {
  const world = table(line());
  world.applyCueStrike(cmd(), "kraken");
  while (!world.isAtRest()) world.step(8);
  const { left } = world;
  expect(left?.kind).toBe("kraken");
  const [side] = pool.pockets.filter((h) => !h.out[0] && h.out[1] > 0);
  if (!left || !side) throw Error("Falta");
  const shot = (guard: boolean) => {
    const next = table([ball(0, 0, -0.2)]);
    const y = side.center[1] - 0.18;
    next.applyCueStrike(
      cmd(Math.PI / 2, 2),
      null,
      guard ? { ...left, hole: side.id, x: 0, y } : null,
    );
    next.step(hz * 12);
    return next
      .drainEvents()
      .filter((e) => e.type === "swat" || e.other === side.id)
      .map((e) => e.type);
  };
  expect(shot(false)).toContain("pocket");
  expect(shot(true)).toContain("swat");
  // It may even go to the pocket on the other side, but not to this one.
  expect(shot(true)).not.toContain("pocket");
});
test("FIS-17 lo que dejan el agujero y la mesa desvía la siguiente trayectoria", () => {
  const end = (left?: Parameters<PhysicsWorld["applyCueStrike"]>[2]) => {
    const next = table([ball(0, -0.8, 0)]);
    next.applyCueStrike(cmd(0, 1.2), null, left);
    next.step(hz * 15);
    expect(next.isAtRest()).toBe(true);
    // It is over when the stroke is.
    expect(next.trace).toBeUndefined();
    return next.snapshot().balls[0]?.p[1] ?? 0;
  };
  expect(end()).toBeCloseTo(0, 6);
  expect(end({ ...ice0, kind: "hole", x: 0, y: 0.2 })).toBeGreaterThan(0.01);
  expect(end({ ...ice0, kind: "tilt", yaw: Math.PI / 2 })).toBeGreaterThan(
    0.02,
  );
  expect(trace.frozen).toBeGreaterThan(0);
});
test("FIS-17 un snapshot conserva el rastro y rechaza uno alterado", () => {
  const next = table([ball(0, -0.8, 0), ball(3, 0.4, 0)]);
  next.applyCueStrike(cmd(0, 3), null, { ...ice0, ids: [3] });
  next.step(20);
  const saved = next.snapshot();
  const copy = PhysicsWorld.restore(JSON.parse(JSON.stringify(saved)));
  next.step(hz * 6);
  copy.step(hz * 6);
  expect(copy.snapshot()).toEqual(next.snapshot());
  expect(() =>
    PhysicsWorld.restore({ ...saved, trace: { ...ice0, ids: [8] } }),
  ).toThrow();
});
test("REG-15 lo que deja un poder vale para un solo turno", () => {
  const left = { ...ice0, ids: [4] };
  const after = adjudicate(play({ power: "ice" }), rack, [], left);
  expect(after).toMatchObject({ turn: 2, trace: left });
  expect(adjudicate(after, rack, []).trace).toBeNull();
});
test("FIS-16 mismo tiro con poder, mismo resultado, también tras restaurar a mitad", () => {
  for (const kind of powers) {
    const once = shoot(kind);
    expect(shoot(kind).balls).toEqual(once.balls);
    const half = table(line());
    half.applyCueStrike(cmd(), kind);
    half.step(hz * 1.3);
    const saved = JSON.parse(JSON.stringify(half.snapshot()));
    const copy = PhysicsWorld.restore(saved);
    half.step(hz * 6);
    copy.step(hz * 6);
    expect(copy.snapshot()).toEqual(half.snapshot());
  }
}, 60000);
test("FIS-16 sin poder el tiro no cambia y un snapshot normal no lo menciona", () => {
  const plain = table(line()),
    same = table(line());
  plain.applyCueStrike(cmd());
  same.applyCueStrike(cmd(), undefined);
  plain.step(hz * 4);
  same.step(hz * 4);
  expect(same.snapshot()).toEqual(plain.snapshot());
  expect(plain.snapshot().power).toBeUndefined();
  expect(plain.snapshot().balls.every((b) => b.k === undefined)).toBe(true);
});

const event = (type: Event["type"], id: number, tick = 1): Event => ({
  type,
  id,
  other: 0,
  tick,
  speedMps: 1,
  impulseNs: 0.1,
});
const off = (id: number) => ({ type: "off", id, tick: 3 }) as const;
const play = (more: Partial<Match> = {}): Match => ({
  ...start(1, "powers"),
  phase: "play",
  hand: null,
  ...more,
});
const rack = layout(3, "powers");
test("REG-15 empieza con veintiocho bolas y el saque ya puede dar un poder", () => {
  expect(rack).toHaveLength(full + 1);
  const after = adjudicate(play({ phase: "break" }), rack, [
    event("ball", 1),
    event("pocket", 7, 9),
    event("pocket", 20, 12),
  ]);
  expect(after).toMatchObject({ turn: 1, scores: [2, 0], run: 2 });
  expect(powers).toContain(after.power);
});
test("REG-15 los poderes salen todos las mismas veces, sin repetir hasta que han salido todos", () => {
  let match = play();
  const got: PowerKind[] = [];
  for (let i = 0; i < powers.length * 40; i++) {
    match = adjudicate(play({ drawn: match.drawn }), rack, [
      { ...event("ball", 1, i), x: Math.sin(i), y: Math.cos(3 * i) },
      event("pocket", 1 + (i % 20), 9 + i),
    ]);
    if (match.power) got.push(match.power);
  }
  expect(got).toHaveLength(powers.length * 40);
  for (let i = 0; i < got.length; i += powers.length)
    expect(new Set(got.slice(i, i + powers.length)).size).toBe(powers.length);
  for (const [i, kind] of got.entries()) expect(kind).not.toBe(got[i + 1]);
  // The order is not always the same.
  const decks = Array.from({ length: 40 }, (_, i) =>
    got.slice(i * powers.length, (i + 1) * powers.length).join(),
  );
  expect(new Set(decks).size).toBeGreaterThan(30);
});
test("REG-15 con poder puntúa todo lo que sale de la mesa y pasa el turno", () => {
  const after = adjudicate(play({ power: "tiger", scores: [5, 9] }), rack, [
    event("burst", 3),
    event("burst", 4),
    event("pocket", 5),
    off(6),
    // The same ball counts once.
    event("pocket", 3),
  ]);
  expect(after).toMatchObject({ turn: 2, scores: [9, 9], power: null, run: 4 });
  expect(adjudicate(play({ power: "giant" }), rack, [])).toMatchObject({
    turn: 2,
    power: null,
    scores: [0, 0],
  });
});
test("REG-15 fallar no es falta, y perder la blanca no puntúa ni da poder", () => {
  expect(adjudicate(play(), rack, [])).toMatchObject({
    turn: 2,
    hand: null,
    power: null,
  });
  const lost = adjudicate(play(), rack, [
    event("ball", 1),
    event("pocket", 1, 5),
    event("pocket", 0, 6),
  ]);
  expect(lost).toMatchObject({
    turn: 2,
    hand: "any",
    power: null,
    scores: [0, 0],
  });
  // An ordinary shot only counts what goes down.
  expect(adjudicate(play(), rack, [off(4)]).scores).toEqual([0, 0]);
});
test("REG-15 gana quien llega a cincuenta, sin pasar de ahí", () => {
  const after = adjudicate(play({ power: "tiger", scores: [48, 49] }), rack, [
    event("burst", 3),
    event("burst", 4),
    event("burst", 5),
  ]);
  expect(after).toMatchObject({
    phase: "ended",
    winner: 1,
    scores: [goal, 49],
  });
  expect(
    adjudicate(play({ scores: [49, 0] }), rack, [event("pocket", 2)]),
  ).toMatchObject({ phase: "ended", winner: 1 });
});
test("REG-15 la mesa se rellena al quedar pocas, sin mover las que hay", () => {
  const some = rack.filter((b) => b.id <= 10);
  const filled = settle(play(), some);
  expect(filled).toHaveLength(full + 1);
  for (const b of some)
    expect(filled.find((o) => o.id === b.id)?.p).toEqual(b.p);
  expect(settle(play(), some)).toEqual(filled);
  expect(new PhysicsWorld(filled).isAtRest()).toBe(true);
  const eleven = rack.filter((b) => b.id <= 11);
  expect(settle(play(), eleven)).toHaveLength(12);
});
test("REG-15 MOD-03 el bot usa su poder y puntúa más que en una dirección cualquiera", () => {
  const spread = settle(play(), [ball(0, -0.6, 0.1)]);
  const match = play({ power: "tiger", turn: 1 });
  const query: Request = {
    state: table(spread).snapshot(),
    match,
    level: "medium",
    seed: 4,
  };
  const { plan } = selectShot(query);
  if (!plan) throw Error("Falta tiro");
  expect(selectShot(query).plan).toEqual(plan);
  const w = PhysicsWorld.restore(query.state);
  w.applyCueStrike(plan.cmd, "tiger");
  w.step(hz * 30);
  const after = adjudicate(match, spread, w.drainEvents());
  expect(after.run).toBeGreaterThanOrEqual(3);
}, 30000);
test("AUD-04 cada poder tiene sus sonidos, repetibles, sin cortes ni saturación", () => {
  const made = voices.map((name) => [name, speak(48000, name)] as const);
  for (const [name, wave] of made) {
    expect(speak(48000, name), name).toEqual(wave);
    let peak = 0;
    for (const v of wave) peak = Math.max(peak, Math.abs(v));
    expect(peak, name).toBeGreaterThan(0.9);
    expect(peak, name).toBeLessThanOrEqual(1);
    expect(Math.abs(wave.at(-1) ?? 1), name).toBeLessThan(0.02);
  }
  expect(new Set(made.map(([, w]) => w.length)).size).toBeGreaterThan(5);
  // The roar lasts what the engine waits before the tiger runs.
  expect(speak(48000, "roar").length / 48000).toBeCloseTo(tiger.roar, 1);
}, 30000);
