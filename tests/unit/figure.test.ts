import { type Ball, ball, PhysicsWorld, type Strike } from "@rps/physics";
import { presence } from "@rps/protocol";
import { clearElevation, cuePose, reach, walkable } from "@rps/shared";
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
  bridgeRest,
  supportPose,
  stride,
  dodger,
  type FigureView,
  ownArm,
  room,
  stance,
} from "../../apps/web/src/figure/stance.js";
import { opponent } from "../../apps/web/src/opponent.js";
import { Walker } from "../../apps/web/src/figure/walker.js";
import { Player } from "../../apps/web/src/player/control.js";
import { stage } from "../../apps/web/src/player/stage.js";
import { bed } from "../../apps/web/src/bed.js";
import { emotes, gestures, jokes } from "../../apps/web/src/figure/emotes.js";
import { type Body, flights } from "../../apps/web/src/flight.js";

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
      expect(m.color.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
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
        stick: 0,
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
                  ...{ grip: "open", outfit: 0, stick: 0 },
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
test("VIS-09 ni los brazos ni el extensor atraviesan bolas en reposo", () => {
  let seed = 5;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const spot = (id: number) =>
    ball(id, (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 1.15);
  const seen = { hand: 0, bridge: 0 };
  let brushed = 0,
    through = 0;
  for (let k = 0; k < 2500; k++) {
    const white = spot(0),
      world: Ball[] = [white];
    for (let i = 1; i < 12; i++) {
      const b = spot(i);
      if (
        world.every((o) => Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1]) > 0.06)
      )
        world.push(b);
    }
    const yaw = rnd() * 2 * Math.PI,
      back = 0.5 + rnd() * 1.35,
      side = (rnd() - 0.5) * 2;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const x = white.p[0] - back * c - side * s,
      y = white.p[1] - back * s + side * c;
    const kind = walkable(x, y) && reach({ x, y, yaw }, white.p, yaw);
    if (!kind) continue;
    const aim = {
      azimuthRad: yaw,
      elevationRad: 0.087,
      contactModel: "dynamic",
    } as const;
    const elevationRad = clearElevation(white.p, aim, world);
    if (elevationRad === undefined || elevationRad > 0.6) continue;
    const cue = cuePose(white.p, { ...aim, elevationRad }, -0.04),
      others = world.slice(1),
      left = k % 2 === 1;
    seen[kind]++;
    for (const lean of [1, 0.75, 0.5]) {
      const p = stance(
        {
          ...{ x, y, yaw, pitch: 0, crouch: 0, cue, stroke: -0.04 },
          ...{
            rest: kind === "bridge",
            grip: "open",
            left,
            outfit: 0,
            stick: 0,
          },
        },
        { lean, closed: 0, phase: 0, pace: 0, heading: 0 },
        world,
      );
      for (const role of ["front", "back"] as const) {
        const elbow = p.elbows[role],
          wrist = p.wrists[role];
        for (const [a, b, thick] of [
          [p.shoulders[role], elbow, 0.04],
          [elbow, wrist, 0.03],
          [wrist, p.hands[role].place.origin, 0.02],
        ] as const)
          expect(
            room(a, b, thick, others),
            `${k} ${lean} ${role}`,
          ).toBeGreaterThan(-0.002);
      }
    }
    // The stick of the bridge also has to go between them.
    if (kind === "bridge") {
      const { turn, back } = bridgeRest(cue, left ? 0.2 : -0.2, world);
      const head = new T.Vector3(...cue.center)
        .addScaledVector(new T.Vector3(...cue.direction), -back)
        .add(new T.Vector3(0, 0, 0.004));
      const end = head
        .clone()
        .add(
          new T.Vector3(
            -Math.cos(yaw + turn),
            -Math.sin(yaw + turn),
            0.05,
          ).multiplyScalar(1.3),
        );
      expect(room(head, end, 0.0075, others), `${k}`).toBeGreaterThan(0);
    } else {
      const { wrist } = bridgeHand(cue, -0.04, 0, 1, world);
      const eye = [white.p[0] - 0.9 * c, white.p[1] - 0.9 * s, 0.25] as const;
      const arm = ownArm(eye, wrist, cue.direction, 1, world);
      const least = room(arm.elbow, wrist, 0.03, others);
      if (least < 0) brushed++;
      if (least < -0.02) through++;
    }
  }
  expect(seen.hand).toBeGreaterThan(150);
  expect(seen.bridge).toBeGreaterThan(600);
  // Under the player's own eyes the shoulder has less freedom: a sleeve may
  // brush a ball in a crowd, but never swallow it.
  expect(brushed / seen.hand).toBeLessThan(0.03);
  expect(through).toBe(0);
});
test("VIS-09 el taco y la mano se apartan de una bola que vuelve", () => {
  const cue = cuePose(
    white.p,
    { azimuthRad: 0, elevationRad: 0.09, contactModel: "supported" },
    0,
  );
  const dodge = dodger();
  // While somebody aims nothing moves, and the exact line is kept.
  expect(dodge(cue, false, balls, 0.05)).toBe(cue);
  const back = [
    { ...white, state: "ROLLING" as const, v: [-1, 0, 0] as const },
  ] as never;
  let seen = cue;
  for (let i = 0; i < 5; i++) seen = dodge(cue, false, back, 0.05) ?? cue;
  expect(seen.center[2] - cue.center[2]).toBeGreaterThan(0.1);
  expect(seen.direction).toEqual(cue.direction);
  for (let i = 0; i < 10; i++) seen = dodge(cue, false, balls, 0.05) ?? cue;
  expect(seen).toBe(cue);
});
test("VIS-10 una bola que sale de la mesa vuela, golpea a quien está delante y no toca la partida", () => {
  const launch = (bodies: readonly (Body | undefined)[], every = 1) => {
    const world = new PhysicsWorld([ball(0, 0.95, 0)], { dynamic: 1 }),
      air = flights(),
      hits: number[] = [];
    world.applyCueStrike({
      azimuthRad: 0,
      elevationRad: 0.5,
      cueSpeedMps: 5,
      contactModel: "dynamic",
    });
    let lowest = 9;
    for (let i = 0; i < 480; i++) {
      if (!world.isAtRest()) world.step(8);
      const before = world.serialize();
      air.follow(world.snapshot().balls);
      // A slow machine only draws one state out of forty.
      if (i % every === 0) air.watch(world.snapshot().balls);
      air.step(1 / 60, bodies, (who, speed) => {
        hits.push(who);
        expect(speed).toBeGreaterThan(0.4);
      });
      for (const { p } of air.balls) lowest = Math.min(lowest, p[2]);
      expect(world.serialize()).toBe(before);
    }
    expect(world.snapshot().balls[0]?.state).toBe("OFF_TABLE");
    // It reached the floor, stayed on it and then stopped being drawn.
    expect(lowest).toBeCloseTo(bed.floor + 0.028575, 3);
    expect(air.active).toBe(false);
    return hits;
  };
  // Only whoever is in the way, and only once.
  expect(
    launch([
      { x: -1.7, y: 0 },
      { x: 1.95, y: 0.02 },
    ]),
  ).toEqual([1]);
  expect(launch([undefined, { x: 1.95, y: 0.02 }], 40)).toEqual([1]);
  expect(launch([undefined, { x: 1.95, y: 0.8 }])).toEqual([]);
  // A ball missing from a table that has just been loaded did not fly.
  const air = flights();
  air.follow([ball(3, 0, 0)]);
  air.watch([ball(3, 0, 0)]);
  air.watch([{ ...ball(3, 0, 0), state: "OFF_TABLE" }]);
  expect(air.active).toBe(false);
});
test("VIS-10 el pelotazo no se elige y alcanza a quien mira alrededor o al bot", () => {
  expect(jokes).toEqual(["dance", "finger", "trousers", "chalk", "fart"]);
  const p = new Player();
  p.key("AltLeft", true, balls);
  expect(p.looking).toBe(true);
  expect(p.emote("dance")).toBe(false);
  expect(p.emote("ouch")).toBe(true);
  const pose = p.pose(balls);
  expect(pose.emote?.name).toBe("ouch");
  expect(presence.safeParse({ type: "player.pose", pose }).success).toBe(true);
  // Somebody over the cue is never interrupted.
  const q = new Player();
  q.key("KeyE", true, balls);
  expect(q.emote("ouch")).toBe(false);
  const bot = opponent(
    () => undefined,
    () => undefined,
  );
  bot.stand({ x: 1.95, y: 0, yaw: 0 });
  bot.figure(1000, 0, 0);
  bot.hurt(1000);
  expect(bot.figure(1050, 0, 0)?.emote?.name).toBe("ouch");
  expect(
    bot.figure(1100 + gestures.ouch.seconds * 1000, 0, 0)?.emote,
  ).toBeUndefined();
});
test("VIS-09 los gestos se dibujan completos, sin alargar brazos ni piernas", () => {
  for (const left of [false, true])
    for (const name of emotes)
      for (let seconds = 0; seconds < gestures[name].seconds; seconds += 0.07)
        for (const weight of [0.4, 1]) {
          const p = stance(
            {
              ...{ x: -1.7, y: 0.1, yaw: 0.4, pitch: 0, crouch: 0, stroke: 0 },
              ...{ rest: false, grip: "open", left, outfit: 0, stick: 0 },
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
    const emote = bot.figure(now, 0, 0, now < 2800 ? joke : undefined)?.emote;
    if (now < 2800) expect(emote).toBeUndefined();
    if (emote) names.push(emote.name);
  }
  expect(new Set(names).size).toBe(1);
  expect(bot.waiting).toBe(false);
});

test("RF-13 VIS-09 el extensor queda plantado y la mano sujeta el mango durante todo el ensayo", () => {
  for (const left of [true, false]) {
    const aim = {
      azimuthRad: 0,
      elevationRad: 0.08,
      contactModel: "supported",
    } as const;
    const target = ball(0, 0, 0);
    const world = [target, ball(1, -0.41, 0)];
    const pose = (stroke: number, lean = 1) => {
      const cue = cuePose(target.p, aim, stroke);
      return stance(
        {
          x: -1.65,
          y: 0,
          yaw: 0,
          pitch: 0,
          crouch: 0,
          cue,
          stroke,
          rest: true,
          grip: "open",
          left,
          outfit: 0,
          stick: 0,
        },
        { lean, closed: 0, phase: 0, pace: 0, heading: 0 },
        world,
      );
    };
    const start = pose(0);
    const support = supportPose(
      cuePose(target.p, aim, 0),
      0,
      left ? -1 : 1,
      world,
    );
    for (const stroke of [0, -0.04, -0.16, -0.25, -0.35, -0.12, 0]) {
      const p = pose(stroke);
      const rest = p.rest;
      if (!rest) throw new Error("Falta el extensor");
      expect(rest.head.distanceTo(support.head)).toBeLessThan(1e-8);
      expect(rest.end.distanceTo(support.end)).toBeLessThan(1e-8);
      expect(rest.end.distanceTo(rest.handle)).toBeCloseTo(1.3, 8);
      expect(room(rest.handle, rest.end, 0.0075, world)).toBeGreaterThan(0);
      for (const foot of rest.feet) expect(foot.z).toBeCloseTo(0, 8);
      for (const key of ["ground", "neck", "pelvis"] as const)
        expect(p[key].distanceTo(start[key])).toBeLessThan(1e-8);
      expect(p.wrists.front.distanceTo(start.wrists.front)).toBeLessThan(1e-8);
      expect(p.cue.center).toEqual(cuePose(target.p, aim, stroke).center);
    }
    for (const lean of [0.7, 0.8, 0.95, 1]) {
      const p = pose(-0.1, lean);
      if (!p.rest) throw new Error("Falta el extensor");
      const line = new T.Line3(p.rest.handle, p.rest.end),
        grip = p.hands.front.place.origin;
      expect(
        line.closestPointToPoint(grip, true, new T.Vector3()).distanceTo(grip),
      ).toBeLessThan(1e-8);
    }
  }
});

test("VIS-04 el pie de apoyo permanece plantado durante el paso", () => {
  for (const t of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
    const p = stance(
      {
        x: -1.7,
        y: (t * stride) / 2,
        yaw: Math.PI / 2,
        pitch: 0,
        crouch: 0,
        stroke: 0,
        rest: false,
        grip: "open",
        left: false,
        outfit: 0,
        stick: 0,
      },
      { lean: 0, pace: 1, phase: t * Math.PI, heading: Math.PI / 2, closed: 0 },
    );
    expect(p.legs[0]?.ankle.y).toBeCloseTo(stride / 4, 6);
    expect(p.legs[0]?.ankle.z).toBeCloseTo(bed.floor + size.ankle, 6);
  }
});

test("VIS-09 junto a la banda el mango gira hacia la mano sin desplazar la horquilla", () => {
  for (const side of [1, -1]) {
    const target = ball(0, -1, side * 0.5);
    const yaw = (side * 7 * Math.PI) / 8;
    const cue = cuePose(
      target.p,
      { azimuthRad: yaw, elevationRad: 0.08, contactModel: "supported" },
      -0.1,
    );
    const p = stance(
      {
        x: 0.30656,
        y: side * 1.0412,
        yaw,
        stroke: -0.1,
        grip: "open",
        outfit: 0,
        stick: 0,
        left: side > 0,
        rest: true,
        cue,
        crouch: 0,
        pitch: 0,
      },
      { lean: 1, closed: 0, phase: 0, pace: 0, heading: 0 },
      [target],
    );
    if (!p.rest) throw new Error("Falta el extensor");
    const { handle, end, head } = p.rest;
    const grip = p.hands.front.place.origin;
    expect(
      new T.Line3(handle, end)
        .closestPointToPoint(grip, true, new T.Vector3())
        .distanceTo(grip),
    ).toBeLessThan(1e-8);
    expect(
      head
        .clone()
        .sub(new T.Vector3(...cue.center))
        .cross(new T.Vector3(...cue.direction))
        .length(),
    ).toBeLessThan(1e-8);
  }
});
test("CAM-08 quien mide está de pie y solo una mano tiene el taco", () => {
  for (const left of [false, true]) {
    const p = new Player();
    p.settings.left = left;
    Object.assign(p.body, { x: -1.75, y: 0.1, yaw: 0 });
    p.key("KeyV", true, []);
    for (let i = 0; i < 30; i++) p.mouse(0, -6 * (i % 3), 5 * i, []);
    const { cue, hold } = p.update(0.016, []);
    if (!cue || hold === undefined) throw Error("no ruler");
    const q = stance(
      {
        ...{ ...p.body, pitch: 0, crouch: 0, stroke: 0, cue, hold },
        ...{ rest: false, grip: "open", left, outfit: 0, stick: 0 },
      },
      { lean: 1, closed: 0, phase: 0, pace: 0, heading: 0 },
    );
    const grip = new T.Vector3(...cue.center).addScaledVector(
      new T.Vector3(...cue.direction),
      -hold,
    );
    expect(q.wrists.back.distanceTo(grip)).toBeLessThan(0.14);
    expect(q.wrists.front.distanceTo(grip)).toBeGreaterThan(0.25);
    expect(
      new T.Vector3(...q.cue.center).distanceTo(new T.Vector3(...cue.center)),
    ).toBeLessThan(1e-6);
    // On their feet, not over the table.
    expect(q.shoulders.back.z).toBeGreaterThan(0.45);
    for (const role of ["front", "back"] as const) {
      const elbow = q.elbows[role];
      expect(
        Math.abs(elbow.distanceTo(q.shoulders[role]) - size.upperArm),
      ).toBeLessThan(1e-3);
      expect(
        Math.abs(elbow.distanceTo(q.wrists[role]) - size.forearm),
      ).toBeLessThan(1e-3);
    }
  }
});
