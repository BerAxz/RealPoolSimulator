import { ball } from "@rps/physics";
import { cuePose } from "@rps/shared";
import * as T from "three";
import { afterEach, expect, test, vi } from "vitest";
import { bed } from "../../apps/web/src/bed.js";
import { emotes, gestures } from "../../apps/web/src/figure/emotes.js";
import type { FineMesh } from "../../apps/web/src/figure/hd/build.js";
import {
  acting,
  calm,
  type Mood,
  soften,
} from "../../apps/web/src/figure/hd/mood.js";
import { chain, spring } from "../../apps/web/src/figure/hd/motion.js";
import { puppet } from "../../apps/web/src/figure/hd/puppet.js";
import {
  type FigureView,
  type Gait,
  stance,
} from "../../apps/web/src/figure/stance.js";
import { workshop } from "../../apps/web/src/figure/workshop.js";

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const balls = [ball(0, -0.635, 0), ball(1, 0.635, 0)];
afterEach(() => vi.unstubAllGlobals());

test("UX-02 los muelles del cuerpo se mueven igual a 30 y a 240 Hz y se calman", () => {
  const run = (hz: number) => {
    const s = spring(1.7, 0.42, 0.055),
      seen: number[] = [];
    let most = 0;
    // Half a second walking and a sudden stop.
    for (let i = 0; i <= 4 * hz; i++) {
      const t = i / hz;
      s.update(V(1.3 * Math.min(t, 0.5)), 1 / hz);
      most = Math.max(most, s.lag.length());
      if (i % (hz / 10) === 0) seen.push(s.lag.x);
    }
    expect(most).toBeGreaterThan(0.01);
    expect(most).toBeLessThanOrEqual(0.055 + 1e-9);
    expect(s.lag.length()).toBeLessThan(0.0005);
    return seen;
  };
  const slow = run(30),
    fast = run(240);
  for (const [i, x] of slow.entries())
    expect(Math.abs(x - (fast[i] ?? 9))).toBeLessThan(0.008);
});
test("UX-02 una reconexión no lanza el cuerpo ni el pelo", () => {
  const s = spring(1.7, 0.42, 0.055);
  s.update(V(), 1 / 60);
  s.update(V(3, 1), 1 / 60);
  expect(s.lag.length()).toBe(0);
  const hair = chain([0.08, 0.08], [20, 5]);
  const rest = (x: number) => [V(x, 0, 1.6), V(x, 0, 1.52), V(x, 0, 1.44)];
  hair.update(rest(0), [], 1 / 60);
  hair.update(rest(4), [], 1 / 60);
  expect(hair.points[2]?.distanceTo(V(4, 0, 1.44))).toBeLessThan(0.02);
});
test("UX-02 la coleta conserva su largo, se retrasa y no atraviesa la espalda", () => {
  const lengths = [0.06, 0.08, 0.08, 0.07],
    hair = chain(lengths, [26, 7, 2.5, 1.2]);
  const back = { a: V(0, 0, 1.1), b: V(0, 0, 1.45), r: 0.1 };
  let lag = 0;
  for (let i = 0; i < 240; i++) {
    // Turning quickly one way and the other.
    const angle = 1.2 * Math.sin((i / 60) * 5),
      z = 1.6;
    const rest = [0, 0.06, 0.14, 0.22, 0.29].map((l) =>
      V(-0.1 * Math.cos(angle), -0.1 * Math.sin(angle), z - l),
    );
    const points = hair.update(rest, [back], 1 / 60);
    for (const [k, l] of lengths.entries())
      expect(
        Math.abs((points[k] as T.Vector3).distanceTo(points[k + 1] ?? V()) - l),
      ).toBeLessThan(0.3 * l);
    for (const p of points.slice(1)) {
      const z = Math.max(back.a.z, Math.min(back.b.z, p.z));
      expect(p.distanceTo(V(0, 0, z))).toBeGreaterThan(0.085);
    }
    lag = Math.max(lag, points[4]?.distanceTo(rest[4] ?? V()) ?? 0);
  }
  expect(lag).toBeGreaterThan(0.01);
});
test("VIS-04 cada gesto tiene cara propia y termina en calma", () => {
  for (const name of emotes) {
    const face: Mood = { ...calm };
    let moved = 0;
    for (let t = 0; t <= gestures[name].seconds; t += 1 / 60) {
      const goal = { ...calm, ...acting(name, t) };
      for (const v of Object.values(goal)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1.0001);
      }
      soften(face, goal, 0.2);
      moved = Math.max(moved, ...Object.values(face));
    }
    expect(moved).toBeGreaterThan(0.25);
    for (let i = 0; i < 120; i++) soften(face, calm, 0.2);
    for (const key of Object.keys(calm) as (keyof Mood)[])
      expect(face[key]).toBeCloseTo(calm[key], 4);
  }
});
// One triangle is enough skin to move the joints.
const scrap = (): FineMesh => ({
  position: new Float32Array(9),
  normal: new Float32Array(9),
  color: new Float32Array(9),
  finish: new Float32Array(9),
  skinIndex: new Uint16Array(12),
  skinWeight: new Float32Array(12),
  index: new Uint32Array([0, 1, 2]),
  shown: 3,
});
test("VIS-07 el cuerpo detallado respira y mira sin mover el taco ni las manos", () => {
  const body = puppet(scrap(), scrap(), true);
  const aim = {
    azimuthRad: 0.1,
    elevationRad: 0.09,
    contactModel: "supported",
  } as const;
  const matrices = () =>
    body.meshes[0]?.skeleton.bones.map((b) => b.matrixWorld.toArray()) ?? [];
  for (const left of [false, true])
    for (const lean of [0, 1]) {
      const view: FigureView = {
        x: -1.66,
        y: 0.1,
        yaw: 0,
        pitch: 0,
        crouch: 0,
        cue: lean
          ? cuePose((balls[0] as (typeof balls)[0]).p, aim, -0.1, bed.table)
          : undefined,
        stroke: -0.1,
        rest: false,
        grip: "open",
        left,
        outfit: 1,
        stick: 0,
      };
      const gait: Gait = { lean, closed: 0, phase: 0, pace: 0, heading: 0 };
      const poses: number[][][] = [];
      for (let i = 0; i < 90; i++) {
        const p = stance(view, gait, balls);
        const fixed = () =>
          JSON.stringify([p.cue, p.hands, p.wrists, p.rest, p.legs]);
        const before = fixed();
        const elbows = body.update(p, {
          seconds: 1 / 60,
          gait,
          crouch: 0,
          front: left ? -1 : 1,
          balls,
          eye: undefined,
          gesture: undefined,
        });
        // What holds the cue and what stands on the floor is not its own.
        expect(fixed()).toBe(before);
        for (const role of ["front", "back"] as const) {
          expect(elbows[role].toArray().every(Number.isFinite)).toBe(true);
          const [upper, lower] = [
            elbows[role].distanceTo(p.shoulders[role]),
            elbows[role].distanceTo(p.wrists[role]),
          ];
          expect(upper).toBeGreaterThan(0.15);
          expect(lower).toBeGreaterThan(0.15);
        }
        const now = matrices();
        expect(now.flat().every(Number.isFinite)).toBe(true);
        if (i === 30 || i === 89) poses.push(now);
      }
      // Alive even when nothing happens.
      expect(poses[0]).not.toEqual(poses[1]);
    }
  body.dispose();
});
test("RNF-07 si falla una pieza detallada quedan las figuras simples", () => {
  const made: Fake[] = [];
  class Fake {
    onmessage?: (e: unknown) => void;
    onerror?: () => void;
    ended = false;
    orders: { piece: string; outfit: number }[] = [];
    constructor() {
      made.push(this);
    }
    postMessage(order: { piece: string; outfit: number }) {
      this.orders.push(order);
    }
    terminate() {
      this.ended = true;
    }
  }
  vi.stubGlobal("Worker", Fake);
  const shop = workshop();
  expect(shop.get("fine-upper", 0)).toBeUndefined();
  expect(shop.get("body", 0)).toBeUndefined();
  expect(made).toHaveLength(1);
  made[0]?.onerror?.();
  expect(shop.coarse).toBe(true);
  expect(shop.failed).toBe(false);
  expect(made[0]?.ended).toBe(true);
  // The simple one is asked for again and the detailed one is not.
  expect(shop.get("fine-upper", 0)).toBeUndefined();
  expect(shop.get("body", 0)).toBeUndefined();
  expect(made[1]?.orders).toEqual([{ piece: "body", outfit: 0 }]);
  const mesh = scrap();
  made[1]?.onmessage?.({ data: { piece: "body", outfit: 0, mesh } });
  expect(shop.get("body", 0)).toBe(mesh);
  made[1]?.onerror?.();
  expect(shop.failed).toBe(true);
});
