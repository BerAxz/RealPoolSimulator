import { ball, type Strike } from "@rps/physics";
import { presence } from "@rps/protocol";
import { cuePose, reach, walkable } from "@rps/shared";
import * as T from "three";
import { expect, test } from "vitest";
import {
  bodyParts,
  bones,
  outfits,
  size,
  sleeveBones,
  sleeveParts,
  trouserBones,
  trouserParts,
} from "../../apps/web/src/figure/body.js";
import {
  handParts,
  bones as fingers,
} from "../../apps/web/src/figure/hand-model.js";
import { assemble } from "../../apps/web/src/figure/model.js";
import { remote } from "../../apps/web/src/figure/remote.js";
import {
  bend,
  bridgeHand,
  type FigureView,
  stance,
} from "../../apps/web/src/figure/stance.js";
import { opponent } from "../../apps/web/src/opponent.js";
import { Walker } from "../../apps/web/src/figure/walker.js";
import { Player } from "../../apps/web/src/player/control.js";
import { stage } from "../../apps/web/src/player/stage.js";
import { emotes, gestures } from "../../apps/web/src/figure/emotes.js";

const white = ball(0, -0.635, 0);
const balls = [white, ball(1, 0.635, 0)];
const moving = [{ ...white, state: "SLIDING" as const }, ball(1, 0.635, 0)];
function shoot(grip: "open" | "closed", outfit: number) {
  const p = new Player();
  p.settings.gain = 0.001;
  p.settings.grip = grip;
  p.settings.outfit = outfit;
  p.key("KeyE", true, balls);
  p.key("KeyE", false, balls);
  p.press(0, balls);
  let hit: Strike | undefined;
  for (let t = 5; t <= 400 && !hit; t += 5) {
    hit = p.mouse(0, t === 5 ? 30 : -15, t, balls);
    p.update(0.005, balls);
    const before = JSON.stringify([p.body, p.aim, p.stroke.s, p.mode]);
    p.pose(balls);
    expect(JSON.stringify([p.body, p.aim, p.stroke.s, p.mode])).toBe(before);
  }
  return { hit, p };
}
test("VIS-09 el agarre y la ropa no cambian el golpe ni la vista", () => {
  const { hit, p } = shoot("open", 0);
  expect(hit?.cueSpeedMps).toBeGreaterThan(1);
  for (const outfit of [1, 3]) {
    const other = shoot("closed", outfit);
    expect(other.hit).toEqual(hit);
    const { grip, outfit: _, ...view } = other.p.update(0, balls);
    expect(p.update(0, balls)).toMatchObject(view);
    expect(grip).toBe("closed");
  }
});
test("VIS-09 la mano sigue abajo tras el golpe y el taco no cruza la blanca", () => {
  const { hit, p } = shoot("closed", 0);
  if (!hit) throw Error();
  const away = [{ ...white, state: "SLIDING" as const, v: [2, 0, 0] as const }];
  const seen = p.update(0.1, away as never);
  expect(seen.cue).toEqual(cuePose(white.p, hit, 0));
  expect(seen.stroke).toBe(0);
  expect(p.pose(away as never).aim?.stroke).toBe(0);
  const back = [
    { ...white, state: "SLIDING" as const, v: [-1, 0, 0] as const },
  ];
  expect(p.update(0.1, back as never).stroke).toBeLessThan(-0.05);
  for (let i = 0; i < 10; i++) p.update(0.1, back as never);
  expect(p.update(0.1, back as never).cue).toBeUndefined();
  expect(p.pose(back as never).aim).toBeNull();
});
test("NET-08 la postura enviada cumple el contrato y el rival la reproduce", () => {
  const { p } = shoot("closed", 2);
  p.body.yaw = 9;
  const pose = p.pose(balls);
  expect(presence.safeParse({ type: "player.pose", pose }).success).toBe(true);
  for (const change of [{ x: 9 }, { yaw: 4 }, { grip: "fist" }, { ball: 1 }])
    expect(
      presence.safeParse({ type: "player.pose", pose: { ...pose, ...change } })
        .success,
    ).toBe(false);
  const rival = remote();
  expect(rival.view(0, balls)).toBeUndefined();
  const still = { ...pose, aim: null, x: -1.8, y: 0, yaw: 3.1 };
  rival.receive(still, 0);
  rival.view(200, balls);
  rival.receive({ ...still, x: -1.7, yaw: -3.1 }, 300);
  const half = rival.view(390, balls);
  expect(half?.x).toBeCloseTo(-1.75, 6);
  // The short way round, not a full turn.
  expect(Math.abs(half?.yaw ?? 0)).toBeGreaterThan(3.1);
  expect(half?.cue).toBeUndefined();
  rival.receive(pose, 480);
  const aimed = rival.view(900, balls)?.cue;
  const own = cuePose(white.p, p.aim, 0);
  for (const key of ["center", "direction"] as const)
    for (let i = 0; i < 3; i++)
      expect(aimed?.[key][i]).toBeCloseTo(own[key][i] ?? NaN, 9);
  const elsewhere = [ball(0, 0.3, 0.2)];
  // A forged contact outside the ball is ignored instead of failing.
  const forged = remote();
  if (!pose.aim) throw Error();
  const far = { ...pose.aim, tipOffsetXMeter: 0.03, tipOffsetZMeter: 0.03 };
  forged.receive({ ...pose, aim: far }, 0);
  expect(forged.view(500, balls)).toMatchObject({ x: pose.x, cue: undefined });
  // The line stays where the shot was made after the white has left.
  expect(rival.view(910, moving)?.cue).toEqual(aimed);
  expect(rival.view(920, elsewhere)?.cue).toEqual(aimed);
});
test("VIS-04 el bot rodea la mesa sin atravesarla y llega orientado", () => {
  const spots = [
    { x: -1.7, y: 0, yaw: 0 },
    { x: 0.2, y: 1.03, yaw: -1.4 },
    { x: 1.7, y: -0.3, yaw: 3 },
    { x: -0.6, y: -1.05, yaw: 1 },
    { x: 1.66, y: 1.02, yaw: -2.4 },
  ];
  for (const from of spots)
    for (const to of spots) {
      const w = new Walker();
      w.body = { ...from };
      w.go(to);
      let steps = 0;
      do {
        w.step(1 / 60);
        const { x, y } = w.body;
        expect(walkable(x, y), `${x} ${y}`).toBe(true);
      } while (!w.arrived && ++steps < 400);
      expect(steps).toBeLessThan(300);
      expect(w.body).toMatchObject({ x: to.x, y: to.y });
      expect(Math.cos(w.body.yaw - to.yaw)).toBeGreaterThan(0.99);
    }
});
const models = {
  vestidas: () => outfits.map((_, i) => assemble(bodyParts(i), bones)),
  "en calzoncillos": () =>
    outfits.map((_, i) => assemble(bodyParts(i, true), bones)),
  "de manos y ropa suelta": () => [
    assemble(handParts(0xd9a383), fingers),
    assemble(handParts(0xd9a383), fingers, true),
    assemble(handParts(0xd9a383, 1.75), fingers),
    assemble(sleeveParts(0), sleeveBones),
    assemble(trouserParts(0), trouserBones),
  ],
};
test.each(Object.entries(models))(
  "VIS-04 las mallas %s son cerradas, finitas y con pesos completos",
  (_, make) => {
    for (const m of make()) {
      expect(m.index.length / 3).toBeLessThan(60000);
      expect(m.position.every(Number.isFinite)).toBe(true);
      expect(m.normal.every(Number.isFinite)).toBe(true);
      let worst = 0;
      for (let i = 0; i < m.skinWeight.length; i += 4)
        worst = Math.max(
          worst,
          Math.abs(m.skinWeight.slice(i, i + 4).reduce((s, w) => s + w, 0) - 1),
        );
      expect(worst).toBeLessThan(1e-5);
      // Outward winding gives a positive volume, also in the mirrored hand.
      let volume = 0;
      const p = (i: number) =>
        new T.Vector3().fromArray(m.position, (m.index[i] ?? 0) * 3);
      for (let i = 0; i < m.index.length; i += 3)
        volume += p(i).dot(p(i + 1).cross(p(i + 2))) / 6;
      expect(volume).toBeGreaterThan(0);
    }
  },
);
test("VIS-04 la postura une manos y taco sin estirar brazos ni piernas", () => {
  for (const left of [false, true])
    for (const az of [-0.3, 0, 0.25]) {
      const aim = {
        azimuthRad: az,
        elevationRad: 0.09,
        contactModel: "supported",
      } as const;
      const view: FigureView = {
        x: -1.66,
        y: 0.1,
        yaw: 0,
        pitch: 0,
        crouch: 0,
        cue: cuePose(white.p, aim, -0.1),
        stroke: -0.1,
        rest: false,
        grip: "open",
        left,
        outfit: 0,
      };
      const p = stance(
        view,
        { lean: 1, closed: 0, phase: 0, pace: 0, heading: 0 },
        balls,
      );
      const flat = [
        ...Object.values(p.elbows),
        ...Object.values(p.wrists),
        ...p.legs.flatMap((l) => Object.values(l)),
      ].flatMap((v) => v.toArray());
      expect(flat.every(Number.isFinite)).toBe(true);
      for (const side of ["front", "back"] as const)
        expect(
          p.elbows[side].distanceTo(p.wrists[side]),
          `${side} ${left} ${az}`,
        ).toBeLessThan(0.265 * 1.15);
      // The hips never enter the table.
      expect(walkable(p.pelvis.x, p.pelvis.y)).toBe(true);
      for (const [i, n] of p.cue.center.entries())
        expect(n).toBeCloseTo(view.cue?.center[i] ?? NaN, 9);
    }
  const middle = bend(
    new T.Vector3(),
    new T.Vector3(0.4, 0, 0),
    0.29,
    0.265,
    new T.Vector3(0, 1, 0),
  );
  expect(middle.length()).toBeCloseTo(0.29, 6);
  expect(middle.distanceTo(new T.Vector3(0.4, 0, 0))).toBeCloseTo(0.265, 6);
});
test("VIS-04 ningún tiro permitido alarga las extremidades, tampoco con el puente", () => {
  const seen = { hand: 0, bridge: 0 };
  let loose = 0;
  for (const spot of [
    [-1.2, -0.58],
    [-0.4, 0],
    [0.8, 0.58],
  ] as const)
    for (let turn = 0; turn < 12; turn++)
      for (let along = 0.35; along < 1.86; along += 0.25)
        for (const side of [-1, -0.35, 0, 0.35, 1])
          for (const left of [false, true]) {
            const az = (turn * Math.PI) / 6 - Math.PI,
              c = Math.cos(az),
              s = Math.sin(az),
              p = ball(0, spot[0], spot[1]).p,
              x = p[0] - c * along - s * side,
              y = p[1] - s * along + c * side;
            const how = reach({ x, y, yaw: az }, p, az);
            if (!how || !walkable(x, y)) continue;
            seen[how]++;
            const cue = cuePose(
              p,
              { azimuthRad: az, elevationRad: 0.08, contactModel: "dynamic" },
              -0.15,
            );
            for (const lean of [0.15, 0.5, 0.85, 1]) {
              const g = { lean, closed: 0, phase: 1, pace: 0.5, heading: 0 };
              const q = stance(
                {
                  ...{ x, y, yaw: az + 0.4, pitch: 0, crouch: 0, cue, left },
                  ...{ stroke: -0.15, rest: how === "bridge" },
                  ...{ grip: "open", outfit: 0 },
                },
                g,
              );
              const where = `${how} ${spot} ${turn} ${along} ${side} ${lean}`;
              for (const role of ["front", "back"] as const) {
                const elbow = q.elbows[role];
                expect(
                  Math.abs(elbow.distanceTo(q.shoulders[role]) - size.upperArm),
                  where,
                ).toBeLessThan(1e-3);
                expect(
                  Math.abs(elbow.distanceTo(q.wrists[role]) - size.forearm),
                  where,
                ).toBeLessThan(1e-3);
              }
              for (const leg of q.legs) {
                expect(
                  Math.abs(leg.hip.distanceTo(leg.knee) - size.thigh),
                  where,
                ).toBeLessThan(1e-3);
                expect(
                  Math.abs(leg.knee.distanceTo(leg.ankle) - size.shin),
                  where,
                ).toBeLessThan(1e-3);
              }
              if (lean < 1) continue;
              expect(q.cue.center).toEqual(cue.center);
              const off = q.hands.back.place.origin
                .clone()
                .sub(new T.Vector3(...cue.center))
                .cross(new T.Vector3(...cue.direction))
                .length();
              if (off > 0.03) loose++;
            }
          }
  expect(seen.hand).toBeGreaterThan(100);
  expect(seen.bridge).toBeGreaterThan(100);
  // Only in a corner with seats behind may the hand fall short of the butt.
  expect(loose / (seen.hand + seen.bridge)).toBeLessThan(0.02);
});
test("VIS-09 la mano no se mueve con el vaivén y evita apoyarse en una bola", () => {
  const aim = {
    azimuthRad: 0,
    elevationRad: 0.09,
    contactModel: "supported",
  } as const;
  const at = (s: number, world = balls) =>
    bridgeHand(cuePose(white.p, aim, s), s, 0, 1, world).place.origin;
  expect(at(-0.15).distanceTo(at(0))).toBeLessThan(1e-9);
  const near = [white, ball(1, -0.635 - 0.23, 0.05)];
  expect(at(-0.05, near).distanceTo(at(-0.05))).toBeGreaterThan(0.02);
});
test("VIS-09 los gestos se dibujan completos, sin alargar brazos ni piernas", () => {
  for (const left of [false, true])
    for (const name of emotes)
      for (let seconds = 0; seconds < gestures[name].seconds; seconds += 0.07)
        for (const weight of [0.4, 1]) {
          const p = stance(
            {
              ...{ x: -1.7, y: 0.1, yaw: 0.4, pitch: 0, crouch: 0, stroke: 0 },
              ...{ rest: false, grip: "open", left, outfit: 0 },
            },
            {
              ...{ lean: 0, closed: 0, phase: 0, pace: 0, heading: 0 },
              act: { name, seconds, weight },
            },
          );
          const where = `${name} ${seconds} ${weight} ${left}`;
          for (const role of ["front", "back"] as const) {
            const elbow = p.elbows[role];
            for (const [d, l] of [
              [elbow.distanceTo(p.shoulders[role]), size.upperArm],
              [elbow.distanceTo(p.wrists[role]), size.forearm],
            ] as const)
              expect(Math.abs(d - l), where).toBeLessThan(1e-3);
          }
          for (const leg of p.legs) {
            for (const [d, l] of [
              [leg.hip.distanceTo(leg.knee), size.thigh],
              [leg.knee.distanceTo(leg.ankle), size.shin],
            ] as const)
              expect(Math.abs(d - l), where).toBeLessThan(1e-3);
            expect(leg.ankle.z, where).toBeGreaterThan(-0.762 + 0.07);
          }
          expect(p.drop).toBeLessThanOrEqual(name === "trousers" ? 1 : 0);
          // Neither the hands nor the cue go through the floor.
          const { center, direction } = p.cue;
          expect(center[2] - 1.47 * direction[2], where).toBeGreaterThan(-0.79);
        }
});
test("VIS-09 un gesto no cambia el tiro y se corta al caminar o apuntar", () => {
  const still = shoot("open", 0);
  const p = new Player();
  p.settings.gain = 0.001;
  expect(p.emote("dance")).toBe(true);
  const own = p.pose(balls);
  expect(own).toMatchObject({ emote: { name: "dance" }, aim: null });
  expect(presence.safeParse({ type: "player.pose", pose: own }).success).toBe(
    true,
  );
  for (const emote of [{ name: "kick", take: 1 }, { name: "dance" }, "dance"])
    expect(
      presence.safeParse({ type: "player.pose", pose: { ...own, emote } })
        .success,
    ).toBe(false);
  const { x, y, yaw } = p.body;
  for (let i = 0; i < 20; i++) p.update(0.05, balls);
  expect(p.update(0, balls)).toMatchObject({ emote: { name: "dance" } });
  expect(p.body).toMatchObject({ x, y, yaw });
  // The same shot as if nothing had happened.
  p.key("KeyE", true, balls);
  p.key("KeyE", false, balls);
  expect(p.joking).toBe(false);
  expect(p.emote("finger")).toBe(false);
  p.press(0, balls);
  let hit: Strike | undefined;
  for (let t = 5; t <= 400 && !hit; t += 5) {
    hit = p.mouse(0, t === 5 ? 30 : -15, t, balls);
    p.update(0.005, balls);
  }
  expect(hit).toEqual(still.hit);
  const q = new Player();
  q.emote("chalk");
  q.key("KeyW", true, balls);
  expect(q.pose(balls).emote).toBeNull();
  q.key("KeyW", false, balls);
  // Repeating one tells the other player to start it again.
  q.emote("chalk");
  const first = q.pose(balls).emote?.take;
  q.emote("chalk");
  expect(q.pose(balls).emote?.take).not.toBe(first);
  // Four slow frames a second must not make it last longer. The first one
  // only starts the clock.
  for (let i = 0; i < 15; i++) q.update(0.25, balls);
  expect(q.joking).toBe(false);
});
test("VIS-09 la cámara del gesto queda dentro de la sala y ve las piernas", () => {
  for (let x = -1.95; x <= 1.95; x += 0.3)
    for (let y = -1.3; y <= 1.3; y += 0.26)
      for (let yaw = -3; yaw < 3; yaw += 0.5) {
        if (!walkable(x, y)) continue;
        const { eye } = stage({ x, y, yaw });
        expect(Math.abs(eye[0])).toBeLessThan(4.1);
        expect(Math.abs(eye[1])).toBeLessThan(3.1);
        expect(Math.hypot(eye[0] - x, eye[1] - y)).toBeGreaterThan(1.5);
      }
});
test("VIS-09 el bot contesta una sola vez y nunca durante su turno", () => {
  const bot = opponent(
    () => undefined,
    () => {},
  );
  bot.stand({ x: 0.85, y: -1.5, yaw: 2.35 });
  const joke = { name: "finger", take: 1 } as const;
  const names: string[] = [];
  for (let now = 0; now < 20000; now += 50) {
    const emote = bot.figure(now, 0, now < 2800 ? joke : undefined)?.emote;
    if (now < 2800) expect(emote).toBeUndefined();
    if (emote) names.push(emote.name);
  }
  expect(new Set(names).size).toBe(1);
  expect(bot.waiting).toBe(false);
});
