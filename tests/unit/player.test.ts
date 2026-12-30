import { test, expect } from "vitest";
import { ball, maxOffset, PhysicsWorld, type Strike } from "@rps/physics";
import {
  defaults,
  holdSeconds,
  Player,
} from "../../apps/web/src/player/control.js";
import {
  arm,
  cuePose,
  holds,
  referencePose,
  walkable,
  walk,
} from "../../apps/web/src/player/geometry.js";
import { calibratedGain, Stroke } from "../../apps/web/src/player/stroke.js";
import { presence } from "@rps/protocol";
import { simulation } from "../../apps/web/src/playback.js";
const white = ball(0, -0.635, 0);
const balls = [white, ball(1, 0.635, 0)];
function tap(p: Player, key: string, world = balls) {
  p.key(key, true, world);
  p.key(key, false, world);
}
function gesture(p: Player, fps = 60, back = 30, forward = 15) {
  p.press(0, balls);
  let t = 5;
  const hits: Strike[] = [];
  for (let frame = 1; t <= 400; frame++) {
    while (t <= (frame * 1000) / fps && t <= 400) {
      const cmd = p.mouse(0, t === 5 ? back : -forward, t, balls);
      if (cmd) hits.push(cmd);
      t += 5;
    }
    p.update(1 / fps, balls);
  }
  expect(hits).toHaveLength(1);
  const hit = hits[0];
  if (!hit) throw Error("missing strike");
  expect(p.update(0, balls).cue).toEqual(cuePose(white.p, hit, 0));
  return hit;
}
function ready() {
  const p = new Player();
  // One millimetre per unit keeps the expected speeds legible.
  p.settings.gain = 0.001;
  tap(p, "KeyE");
  return p;
}
test("T-08 mismo comando, impacto y snapshot a 30, 60 y 144 FPS", () => {
  const results = [30, 60, 144].map((fps) => {
    const cmd = gesture(ready(), fps);
    expect(cmd.cueSpeedMps).toBeCloseTo(3, 10);
    const run = simulation(-1);
    const req = {
      scenario: -1,
      revision: 1,
      start: true,
      shot: { seq: 1, cmd },
    };
    let strikes = 0;
    let frame: ReturnType<typeof run> | undefined;
    for (let i = 0; i <= fps; i++) {
      frame = run({ ...req, target: (i * 480) / fps });
      strikes += frame.events.filter((e) => e.type === "strike").length;
    }
    expect(strikes).toBe(1);
    expect(frame?.tick).toBe(480);
    const nodeWorld = PhysicsWorld.create({}, 42);
    nodeWorld.applyCueStrike(JSON.parse(JSON.stringify(cmd)));
    for (let tick = 0; tick < 480; tick++) nodeWorld.step();
    expect(frame?.to).toEqual(nodeWorld.snapshot().balls);
    return { cmd, state: frame?.to };
  });
  expect(results[0]).toEqual(results[1]);
  expect(results[0]).toEqual(results[2]);
});
test("T-09 llegada rápida corta supera lenta larga, sin duplicar tras reposo", () => {
  const slow = gesture(ready(), 60, 220, 5);
  expect(slow.cueSpeedMps).toBeCloseTo(1);
  expect(gesture(ready(), 60, 10, 20).cueSpeedMps).toBeCloseTo(4);
  const run = simulation(-1);
  const req = {
    scenario: -1,
    revision: 1,
    target: 20000,
    start: true,
    shot: { seq: 1, cmd: slow },
  };
  let frame = run(req);
  for (let i = 0; i < 80 && !frame.rest; i++) frame = run(req);
  expect(frame.rest).toBe(true);
  expect(run(req).events).toEqual([]);
  expect(
    run({ ...req, target: frame.tick, shot: { seq: 2, cmd: slow } }).events[0]
      ?.type,
  ).toBe("strike");
});
test("T-09 cancelación, reversión, umbral y reloj", () => {
  for (const reason of ["release", "cancel", "stand"]) {
    const p = ready();
    p.press(0, balls);
    p.mouse(0, 35, 10, balls);
    p.mouse(0, -30, 20, balls);
    if (reason === "stand") tap(p, "KeyE");
    else if (reason === "release") p.release();
    else p.cancel();
    expect(p.mouse(0, -100, 30, balls)).toBeUndefined();
    expect(p.moving).toBe(false);
  }
  const s = new Stroke();
  s.arm(10);
  expect(s.sample(9, 0.2, 0.001)).toBeUndefined();
  expect(s.sample(10, 0.02, 0.001)).toBeUndefined();
  expect(s.sample(20, 0.03, 0.001)?.time).toBeCloseTo(19);
  s.arm(0);
  expect(s.sample(2000, 0.05, 0.001)).toBeUndefined();
  s.sample(2010, -0.0004, 0.001);
  expect(s.sample(2011, 0.001, 0.001)).toBeUndefined();
  s.sample(2020, -0.5, 0.001);
  expect(s.s).toBe(-0.35);
  expect(s.sample(2030, 0.5, 0.001)?.speed).toBe(8);
});
test("T-09 calibración, sensibilidad, contacto y elevación", () => {
  const p = new Player();
  p.settings.sensitivity = 2;
  p.mouse(100, 0, 10, balls);
  expect(p.body.yaw).toBeCloseTo(-0.4);
  expect(calibratedGain(0.001, [0.25, 0.75, 8])).toBe(0.002);
  const a = ready();
  a.settings.gain = 0.002;
  a.key("KeyQ", true, balls);
  a.mouse(10, -20, 10, balls);
  a.key("KeyQ", false, balls);
  a.wheel(-1);
  const hit = gesture(a);
  expect(hit.cueSpeedMps).toBeCloseTo(6);
  expect(hit.tipOffsetXMeter).toBeGreaterThan(0);
  expect(hit.tipOffsetZMeter).toBeGreaterThan(0);
  expect(((hit.elevationRad ?? 0) * 180) / Math.PI).toBeCloseTo(5.5);
});
const sides = [
  [-1.74, 0, 0],
  [1.74, 0, Math.PI],
  [0, 1.2, -Math.PI / 2],
  [0, -1.2, Math.PI / 2],
] as const;
test("T-14 perímetro, mesa, paredes, taburetes y postura desde cuatro lados", () => {
  const p = new Player();
  for (const [key, n] of [
    ["KeyA", 10],
    ["KeyW", 23],
    ["KeyD", 20],
    ["KeyS", 23],
    ["KeyA", 10],
  ] as const) {
    p.key(key, true, balls);
    for (let i = 0; i < n; i++) {
      const view = p.update(0.1, balls);
      expect(walkable(p.body.x, p.body.y)).toBe(true);
      expect(view.eye[2]).toBeGreaterThan(0.15);
    }
    p.key(key, false, balls);
  }
  expect(p.body.x).toBeCloseTo(-1.74);
  expect(p.body.y).toBeCloseTo(0);
  walk(p.body, 9, 0);
  expect(p.body.x).toBeLessThan(-1.63);
  walk(p.body, -10, 0);
  expect(p.body.x).toBeCloseTo(-3.85, 1);
  expect(walkable(0.87, 2.8)).toBe(false);
  tap(p, "KeyE");
  expect(p.mode).toBe("EXPLORING");
  for (const [x, y, yaw] of sides) {
    const a = new Player();
    Object.assign(a.body, { x, y, yaw });
    const world = [ball(0, Math.sign(x) * 0.635, 0)];
    tap(a, "KeyE", world);
    expect(a.mode).toBe("AIMING");
    for (let i = 0; i < 20; i++) {
      const view = a.update(0.016, world);
      expect(view.eye[2]).toBeGreaterThan(0.1);
      expect(view.cue).toBeDefined();
    }
    expect([a.body.x, a.body.y]).toEqual([x, y]);
  }
});
test("T-21 eje arbitrario en cuatro lados, sin impulsos ni selección", () => {
  const before = JSON.stringify(balls);
  for (const [x, y, yaw] of sides) {
    const p = new Player();
    Object.assign(p.body, { x, y, yaw });
    tap(p, "KeyV");
    tap(p, "KeyL");
    expect(p.update(0.1, balls).line).toBeUndefined();
    p.policy.manualAxisExtensionEnabled = true;
    tap(p, "KeyL");
    const from = p.reference.yaw;
    p.mouse(173, 0, 1, balls);
    expect(p.reference.yaw).toBeCloseTo(from - 173 * 0.002 * 0.6);
    const view = p.update(0.1, balls);
    if (!view.line || !view.cue) throw Error("missing axis");
    const {
      direction: [u, v],
      center: [cx, cy],
    } = view.cue;
    for (const [a, b] of view.line)
      expect((a - cx) * v - (b - cy) * u).toBeCloseTo(0, 12);
    p.press(2, balls);
    expect(p.mouse(0, -120, 22, balls)).toBeUndefined();
    p.policy.manualAxisExtensionEnabled = false;
    expect(p.update(0.1, balls).line).toBeUndefined();
    tap(p, "KeyV");
    expect(p.mode).toBe("EXPLORING");
  }
  expect(JSON.stringify(balls)).toBe(before);
});
test("CAM-08 la regla llega solo hasta donde alcanza el brazo", () => {
  for (const left of [false, true])
    for (const push of [-9000, 9000])
      for (const turn of [-4000, 0, 4000]) {
        const p = new Player();
        p.settings.left = left;
        Object.assign(p.body, { x: -1.9, y: 0.2, yaw: 0 });
        tap(p, "KeyV");
        for (let i = 0; i < 60; i++) {
          p.mouse(turn / 60, push / 60, 5 * i, balls);
          p.update(0.02, balls);
        }
        const { x, y, yaw, height, held, hand } = p.reference,
          span = Math.sqrt(held ** 2 - (height - hand) ** 2),
          dx = x - span * Math.cos(yaw) - p.body.x,
          dy = y - span * Math.sin(yaw) - p.body.y,
          c = Math.cos(p.body.yaw),
          s = Math.sin(p.body.yaw),
          side = (c * dy - s * dx) * (left ? 1 : -1);
        // The hand is where one arm can have it, and it holds the cue itself.
        expect(Math.hypot(c * dx + s * dy, side - arm.side)).toBeLessThan(
          arm.reach + 1e-6,
        );
        expect(span).toBeLessThan(arm.long + 1e-6);
        expect(span).toBeGreaterThan(arm.short - 1e-6);
        // The other person gets the same cue.
        const { rule } = p.pose(balls);
        expect(rule).toMatchObject({ x, y, height, held, hand });
        expect(
          presence.safeParse({ type: "player.pose", pose: p.pose(balls) })
            .success,
        ).toBe(true);
      }
  expect(holds(0, 0)).toBe(false);
});
test("CAM-08 con el botón la regla gira sobre la punta, que no se mueve", () => {
  const p = new Player();
  Object.assign(p.body, { x: -1.9, y: 0.2, yaw: 0 });
  tap(p, "KeyV");
  const { x, y, yaw } = p.reference;
  p.press(0, []);
  p.mouse(80, 0, 5, []);
  expect(p.reference.x).toBeCloseTo(x, 9);
  expect(p.reference.y).toBeCloseTo(y, 9);
  expect(Math.abs(p.reference.yaw - yaw)).toBeGreaterThan(0.05);
  expect(p.body.yaw).toBe(0);
  p.cancel();
  p.mouse(0, -80, 10, []);
  expect(p.reference.x).toBeGreaterThan(x + 0.01);
});
test("CAM-08 la regla pasa por encima de bolas y bandas sin moverlas", () => {
  const p = new Player();
  Object.assign(p.body, { x: -1.9, y: 0, yaw: 0 });
  const world = Array.from({ length: 9 }, (_, i) =>
      ball(i, -1.1 + 0.07 * i, 0.03 * Math.sin(i)),
    ),
    before = JSON.stringify(world);
  tap(p, "KeyV", world);
  for (let i = 0; i < 200; i++) {
    p.mouse(6 * Math.sin(i / 9), -2, 5 * i, world);
    p.update(0.016, world);
    const { center, direction } = referencePose(p.reference);
    for (let t = 0; t < 1; t += 0.01) {
      const at = center.map((v, k) => v - t * (direction[k] ?? 0));
      for (const b of world)
        expect(
          Math.hypot(...at.map((v, k) => v - (b.p[k] ?? 0))),
        ).toBeGreaterThan(0.0286 + 0.004);
    }
  }
  expect(JSON.stringify(world)).toBe(before);
});
test("T-22 inspección y cambios de cámara preservan comando", () => {
  const p = ready();
  p.settings.left = true;
  p.settings.fov = 80;
  p.settings.eye = 1.8;
  tap(p, "KeyO");
  expect(p.update(0.1, balls).overhead).toBe(false);
  p.policy.overheadCameraEnabled = true;
  tap(p, "KeyO");
  expect(p.update(0.1, balls).overhead).toBe(true);
  p.press(0, balls);
  expect(p.preparing).toBe(false);
  tap(p, "KeyO");
  for (const code of ["AltLeft", "KeyC"]) {
    p.key(code, true, balls);
    p.press(0, balls);
    expect(p.preparing).toBe(false);
    for (const dx of [600, -1200]) {
      p.mouse(dx, 0, 1, balls);
      expect(p.update(0.1, balls).fov).toBe(80);
    }
    p.key(code, false, balls);
    if (code === "KeyC") tap(p, code);
  }
  expect(gesture(p)).toEqual(gesture(ready()));
});
test("CAM-05 the view stays still while the follow-through moves the mouse", () => {
  const p = ready();
  for (let i = 0; i < 30; i++) p.update(0.016, balls);
  p.press(0, balls);
  p.mouse(0, 30, 10, balls);
  expect(p.mouse(0, -90, 40, balls)).toBeDefined();
  const before = p.update(0, balls),
    { yaw, pitch } = p.body;
  let elapsed = 0;
  while (elapsed + 0.016 < holdSeconds) {
    p.mouse(35, -60, 1000 + elapsed * 1000, balls);
    p.acknowledge(false);
    const view = p.update(0.016, balls);
    expect([view.eye, view.yaw, view.pitch]).toEqual([
      before.eye,
      before.yaw,
      before.pitch,
    ]);
    elapsed += 0.016;
  }
  expect([p.body.yaw, p.body.pitch]).toEqual([yaw, pitch]);
  p.update(0.02, balls);
  expect(p.holding).toBe(false);
  p.mouse(100, 0, 3000, balls);
  expect(p.body.yaw).toBeLessThan(yaw);
  const later = p.update(0.016, balls);
  expect(Math.abs(later.pitch - before.pitch)).toBeLessThan(0.08);
});
test("T-09 the initial gain gives ordinary speeds to ordinary hand movements", () => {
  expect(defaults.gain).toBe(0.0004);
  const p = new Player();
  tap(p, "KeyE");
  // 800 counts per inch: 0.12 m/s of hand speed gives about 1.5 m/s of cue.
  expect(gesture(p, 60, 60, 19).cueSpeedMps).toBeCloseTo(1.52, 5);
});
test("T-09 a key is not lost when the balls stop during the camera pause", () => {
  const p = new Player();
  tap(p, "KeyE");
  gesture(p);
  p.acknowledge(false);
  tap(p, "KeyE");
  expect(p.aiming).toBe(false);
  p.acknowledge(true);
  tap(p, "KeyE");
  expect(p.aiming).toBe(true);
  expect(p.holding).toBe(false);
});

test("T-09 clics y movimientos con relojes distintos miden igual el golpe", () => {
  const run = (shift: number) => {
    const s = new Stroke();
    s.arm(5000);
    s.sample(5010 - shift, 0, 0.001);
    s.sample(5020 - shift, -0.05, 0.001);
    for (let i = 1; i < 20; i++) {
      const hit = s.sample(5020 + 10 * i - shift, 0.01, 0.001);
      if (hit) return hit.speed;
    }
  };
  expect(run(0)).toBeCloseTo(1);
  expect(run(3000)).toBeCloseTo(run(0) ?? 0);
});
test("MOD-01 repetir el tiro devuelve a la persona a su sitio, lista para apuntar", () => {
  const p = ready();
  const { x, y, yaw, pitch } = p.body;
  gesture(p);
  // The balls are still rolling when the shot is taken back.
  p.acknowledge(false);
  p.back({ x, y, yaw, pitch });
  p.update(0.016, balls);
  expect(p.mode).toBe("EXPLORING");
  expect(p.moving).toBe(false);
  expect(p.body).toMatchObject({ x, y, yaw, pitch });
  tap(p, "KeyE");
  expect(p.mode).toBe("AIMING");
  gesture(p);
});
test("RF-08 el efecto se elige sin mantener una tecla, con Q o con las flechas", () => {
  // A touchpad that goes quiet while a key is down: Q first, then the finger.
  const p = ready();
  tap(p, "KeyQ");
  expect(p.adjusting).toBe(true);
  const aim = p.aim.azimuthRad;
  p.mouse(20, 20, 10, balls);
  expect(p.aim.azimuthRad).toBe(aim);
  const { tipOffsetXMeter: x = 0, tipOffsetZMeter: z = 0 } = p.aim;
  expect(x).toBeGreaterThan(0);
  expect(z).toBeLessThan(0);
  tap(p, "KeyQ");
  expect(p.adjusting).toBe(false);
  p.mouse(20, 0, 20, balls);
  expect(p.aim.tipOffsetXMeter).toBe(x);
  // Holding it still works and does not stay on.
  p.key("KeyQ", true, balls);
  p.mouse(5, 0, 30, balls);
  p.key("KeyQ", false, balls);
  expect(p.adjusting).toBe(false);
  // A click settles the point and strikes with it.
  tap(p, "KeyQ");
  const chosen = p.aim.tipOffsetXMeter;
  expect(gesture(p).tipOffsetXMeter).toBe(chosen);
  const q = ready();
  q.key("ArrowUp", true, balls);
  for (let i = 0; i < 300; i++) q.update(1 / 60, balls);
  q.key("ArrowUp", false, balls);
  expect(q.aim.tipOffsetZMeter).toBeCloseTo(maxOffset);
  expect(q.aim.tipOffsetXMeter).toBeCloseTo(0);
});

test("T-14 Shift corre sin ventaja diagonal y conserva el ajuste fino sobre el taco", () => {
  for (const shift of ["ShiftLeft", "ShiftRight"]) {
    for (const diagonal of [false, true]) {
      const p = new Player();
      Object.assign(p.body, { x: -2.5, y: 0, yaw: 0 });
      p.key(shift, true, balls);
      p.key("KeyW", true, balls);
      if (diagonal) p.key("KeyD", true, balls);
      p.update(0.1, balls);
      expect(Math.hypot(p.body.x + 2.5, p.body.y)).toBeCloseTo(0.285, 8);
      p.key(shift, false, balls);
      const { x, y } = p.body;
      p.update(0.1, balls);
      expect(Math.hypot(p.body.x - x, p.body.y - y)).toBeCloseTo(0.155, 8);
      p.key(shift, true, balls);
      for (let i = 0; i < 20; i++) {
        p.update(0.1, balls);
        expect(walkable(p.body.x, p.body.y)).toBe(true);
      }
    }
    const a = ready(),
      b = ready();
    a.key(shift, true, balls);
    a.mouse(50, 0, 10, balls);
    b.mouse(10, 0, 10, balls);
    expect(a.aim).toEqual(b.aim);
  }
});

test("RF-02 Z agacha igual que Ctrl, para no depender de una tecla del navegador", () => {
  const heights = ["ControlLeft", "KeyZ"].map((code) => {
    const p = new Player();
    const eye = () => p.update(0.05, []).eye[2];
    const standing = eye();
    p.key(code, true, []);
    for (let i = 0; i < 40; i++) eye();
    const low = eye();
    p.key(code, false, []);
    expect(low).toBeLessThan(standing - 0.2);
    // The height stays until Space raises it.
    expect(eye()).toBeCloseTo(low, 6);
    p.key("Space", true, []);
    for (let i = 0; i < 80; i++) eye();
    expect(eye()).toBeGreaterThanOrEqual(standing);
    return low;
  });
  expect(heights[1]).toBeCloseTo(heights[0] ?? 0, 9);
});
