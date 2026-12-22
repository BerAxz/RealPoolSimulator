import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import {
  ball,
  PhysicsWorld,
  experimental as p,
  radius as R,
  diameter as D,
  energy,
  gravity as g,
  type Strike,
  type Ball,
} from "@rps/physics";
import { adjudicate, start, live, layout } from "@rps/rules";
import { selectShot } from "@rps/bot";
import { predict } from "@rps/prediction";
const cmd = (name: string): Strike =>
  JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")).strike;
function first(w: PhysicsWorld) {
  const b = w.snapshot().balls[0];
  if (!b) throw Error();
  return b;
}
const E = (b: Ball) => energy(b, p) + g * p.mass * b.p[2];
test("T-18 horizontal squirt follows shaft inertia and mirrors exactly", () => {
  for (const side of [-0.45, -0.2, 0, 0.2, 0.45]) {
    const w = new PhysicsWorld([ball(0, 0, 0)], p);
    w.applyCueStrike({
      azimuthRad: 0,
      tipOffsetXMeter: side * R,
      cueSpeedMps: 2,
    });
    const b = first(w);
    const c = Math.sqrt(1 - side ** 2);
    expect(b.v[1] / b.v[0]).toBeCloseTo(
      (2.5 * side * c) / (1 + p.mass / p.endMass + 2.5 * c * c),
      13,
    );
    expect(energy(b, p)).toBeLessThan(p.cueMass * 2);
  }
});
test("T-18 salto balístico, paso libre sobre bola, restitución y reanudación", () => {
  const w = new PhysicsWorld([ball(0, -0.4, 0), ball(1, 0, 0)], p);
  w.applyCueStrike(cmd("jump"));
  const vz = first(w).v[2];
  w.step(72);
  expect(first(w).p[2]).toBeCloseTo(R + vz * 0.15 - 0.5 * g * 0.15 ** 2, 11);
  const restored = PhysicsWorld.restore(JSON.parse(w.serialize()));
  w.step(78);
  restored.step(78);
  expect(w.serialize()).toEqual(restored.serialize());
  expect(w.snapshot().balls[1]?.p).toEqual([0, 0, R]);
  expect(first(w).v[2]).toBeCloseTo(
    vz * p.clothE - g * (150 / 480 - (2 * vz) / g),
    10,
  );
  const impacts = w.drainEvents().filter((e) => e.type === "bed");
  expect(impacts).toHaveLength(2);
  expect(
    ((impacts[1]?.tick ?? 0) - 1) / 480 + (impacts[1]?.withinTick ?? 0),
  ).toBeCloseTo((2 * vz) / g, 10);
});
test("T-18 CCD y momento en el aire, cruce de la normal vertical", () => {
  const a = ball(0, 0, 0, [0, 0, -3]),
    b = ball(1, 0, 0, [0, 0, 1]);
  a.p[2] = 0.3 + D + 0.004;
  b.p[2] = 0.3;
  const w = new PhysicsWorld([a, b], { ...p, ballE: 1, ballMu: 0 });
  w.step();
  expect(w.drainEvents().filter((e) => e.type === "ball")).toHaveLength(1);
  expect(first(w).v[2]).toBeCloseTo(1 - g / 480, 10);
  expect(w.snapshot().balls.reduce((t, b) => t + E(b), 0)).toBeCloseTo(
    E(a) + E(b),
    10,
  );
});
test("T-18 swerve cambia el sentido transversal y massé curva tras el impacto con el paño", () => {
  for (const name of ["swerve", "masse"]) {
    const w = new PhysicsWorld([ball(0, -0.4, 0)], p);
    w.applyCueStrike(cmd(name));
    const a = first(w).v;
    w.step(240);
    const b = first(w).v;
    expect(Math.atan2(b[1], b[0])).toBeLessThan(Math.atan2(a[1], a[0]) - 0.04);
    if (name === "swerve") expect(a[1] * b[1]).toBeLessThan(0);
  }
});
test("T-18 salida real genera falta, baja reglamentaria y derrota con la ocho", () => {
  const game = { ...start(), phase: "play" as const, hand: null };
  for (const id of [0, 8]) {
    const balls = [ball(id, -0.4, 0, [6, 0, 3])];
    const w = new PhysicsWorld(balls, p);
    w.step(500);
    expect(first(w).state).toBe("OFF_TABLE");
    expect(live(w.snapshot().balls)).toEqual([]);
    const ev = w.drainEvents();
    expect(ev.filter((e) => e.type === "off")).toHaveLength(1);
    const outcome = adjudicate(game, balls, ev, "safety");
    if (id === 8) expect(outcome.winner).toBe(2);
    else expect(outcome.hand).toBe("any");
  }
});
test("T-06/18 el labio y el revestimiento no aportan energía", () => {
  for (const speed of [0.35, 0.45, 0.6, 1, 2, 4, 7]) {
    const w = new PhysicsWorld([ball(0, 0, 0.6, [0, speed, 0])], p);
    let before = E(first(w));
    for (let i = 0; i < 500 && !w.isAtRest(); i++) {
      w.step();
      const after = E(first(w));
      expect(after - before).toBeLessThan(1e-10);
      before = after;
    }
    expect(first(w).state).toBe("POCKETED");
  }
});
test("T-07 residuo de velocidad vertical submicrométrico de la semilla 652", () => {
  const w = new PhysicsWorld([ball(0, 0, 0, [0, 0, 8e-17])], p);
  w.step();
  expect(first(w).v[2]).toBe(0);
  expect(w.drainEvents()).toEqual([]);
});
test("T-13/20 predicción tridimensional y bot comparten perfil sin modificar el estado", () => {
  const w = new PhysicsWorld([ball(0, -0.4, 0), ball(1, 0, 0)], p);
  const state = w.snapshot(),
    strike = cmd("jump");
  const path = predict({ revision: 1, state, level: "EXTENDED", cmd: strike })
    .paths[0];
  w.applyCueStrike(strike);
  w.step(72);
  expect(path?.points[12]).toEqual(first(w).p);
  expect(state.balls[0]?.state).toBe("REST");
  const rack = new PhysicsWorld(layout(38), p).snapshot();
  const plan = selectShot({
    state: rack,
    match: start(),
    level: "medium",
    seed: 38,
  });
  expect(plan.plan).not.toBeNull();
  expect(rack.tick).toBe(0);
});
test("T-16 calibración ciega con dos trayectorias analíticas, informe y gráfico", () => {
  const out = mkdtempSync(join(tmpdir(), "pool-fit-"));
  try {
    execFileSync(process.execPath, [
      "tools/calibrate.mjs",
      "fixtures/calibration/synthetic.json",
      out,
    ]);
    const report = JSON.parse(readFileSync(join(out, "report.json"), "utf8"));
    expect(report.source).toBe("analytic");
    expect(report.profile.roll).toBeCloseTo(0.012, 5);
    expect(report.validation.p.max).toBeLessThan(0.0001);
    expect(report.validation.p.rms).toBeLessThan(report.validationBefore.p.rms);
    expect(readFileSync(join(out, "errors.svg"), "utf8")).toContain(
      "<polyline",
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 30000);
test("T-06/18 restaura el vuelo tras superar el labio en la semilla 415", () => {
  const seed = 415;
  const world = PhysicsWorld.create(p, seed);
  world.applyCueStrike({
    azimuthRad: 0.043 * ((2 * ((seed * 617) % 1000)) / 999 - 1),
    contactModel: "dynamic",
    elevationRad: 0.07 + (0.045 * (seed % 13)) / 12,
    cueSpeedMps: 8,
    tipOffsetXMeter: 0.006 * Math.sin(seed),
    tipOffsetZMeter: 0.006 * Math.cos(seed),
  });
  world.step(224);
  expect(first(world).state).toBe("AIRBORNE");
  expect(first(world).p[2]).toBeGreaterThan(R);
  const restored = PhysicsWorld.restore(world.snapshot());
  restored.step(50);
  world.step(50);
  expect(restored.serialize()).toBe(world.serialize());
});

test("FIS-06/11 a ball resting on the rim against a jaw never stops the solver", () => {
  for (const seed of [241, 699, 1440]) {
    const w = PhysicsWorld.create(p, seed);
    w.applyCueStrike({
      azimuthRad: 0.043 * ((2 * ((seed * 617) % 1000)) / 999 - 1),
      contactModel: "dynamic",
      elevationRad: 0.07 + (0.045 * (seed % 13)) / 12,
      cueSpeedMps: 3 + (5 * ((seed * 179) % 1000)) / 999,
      tipOffsetXMeter: 0.006 * Math.sin(seed),
      tipOffsetZMeter: 0.006 * Math.cos(seed),
    });
    while (!w.isAtRest() && w.tick < 30000) {
      w.step(16);
      w.drainEvents();
    }
    expect(w.isAtRest()).toBe(true);
  }
});
