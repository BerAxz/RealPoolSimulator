import { expect, test } from "vitest";
import {
  Mesh,
  Object3D,
  Quaternion,
  Raycaster,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import {
  pockets,
  segments,
  diameter,
  radius,
  halfLength,
  halfWidth,
  ball,
  type Event,
} from "@rps/physics";
import {
  interpolate,
  position,
  rotation,
} from "../../apps/web/src/transform.js";
import { outline } from "../../apps/web/src/table.js";
import { simulation, hz } from "../../apps/web/src/playback.js";

test("VIS-01 scale, rail endpoints, shelf and open throats of the actual bed", () => {
  expect([2 * halfLength, 2 * halfWidth, diameter]).toEqual([
    2.54, 1.27, 0.05715,
  ]);
  const cloth = outline(true),
    contour = outline(false);
  const bed = new Mesh(new ShapeGeometry(new Shape(cloth)));
  for (const seg of segments) {
    for (const [x, y] of [seg.a, seg.b]) {
      expect(contour.some((v) => Math.hypot(v.x - x, v.y - y) < 1e-9)).toBe(
        true,
      );
      if (seg.kind === "rail")
        expect(cloth.some((v) => Math.hypot(v.x - x, v.y - y) < 1e-9)).toBe(
          true,
        );
    }
  }
  expect(pockets).toHaveLength(6);
  for (const h of pockets) {
    const support = (delta: number) => {
      const source = new Vector3(...h.center).addScaledVector(
        new Vector3(...h.out),
        h.shelf + delta,
      );
      source.z = 0.1;
      return new Raycaster(source, new Vector3(0, 0, -1)).intersectObject(bed)
        .length;
    };
    expect(support(-0.001)).toBeGreaterThan(0);
    expect(support(0.001)).toBe(0);
  }
  bed.geometry.dispose();
});
test("VIS-02 proper basis preserves distances, handedness and spin", () => {
  const x = position([1, 0, 0]),
    y = position([0, 1, 0]),
    z = position([0, 0, 1]);
  expect(x.clone().cross(y).distanceTo(z)).toBeLessThan(1e-12);
  expect(position([1, 2, 3]).toArray()).toEqual([1, 3, -2]);
  const q = new Quaternion().setFromAxisAngle(
    new Vector3(0.3, 0.2, 0.6).normalize(),
    1.8,
  );
  const a = position([1, 2, 3]).applyQuaternion(rotation(q.toArray()));
  const b = position(new Vector3(1, 2, 3).applyQuaternion(q).toArray());
  expect(a.distanceTo(b)).toBeLessThan(1e-12);
});
test("VIS-08 interpolate position and quaternion, never mutate snapshots", () => {
  const a = ball(0, 0, 0),
    b = ball(0, 0.1, 0);
  b.q = [0, 0, 1, 0];
  const source = JSON.stringify([a, b]);
  const mesh = new Object3D();
  interpolate(mesh, a, b, 0.5);
  expect(mesh.position.toArray().slice(0, 2)).toEqual([0.05, radius]);
  expect(new Vector3(1, 0, 0).applyQuaternion(mesh.quaternion).z).toBeCloseTo(
    -1,
  );
  expect(JSON.stringify([a, b])).toBe(source);
});
test("FIS-01/VIS-08 same final tick, quaternion, events and positions at each display cadence", () => {
  function play(fps: number) {
    const run = simulation(0),
      events: Event[] = [];
    for (let i = 1; i <= fps * 15; i++) {
      const f = run({
        scenario: 0,
        target: (i * hz) / fps,
        start: true,
        revision: 0,
      });
      events.push(...f.events);
      if (f.rest) return JSON.stringify([f.tick, f.to, events]);
    }
    throw Error("No rest");
  }
  expect(new Set([30, 60, 144].map(play)).size).toBe(1);
});
test("VIS-08 CCD contact, visible falling ball and capture boundary", () => {
  const run = simulation(3),
    mesh = new Object3D();
  let falling = false,
    hidden = false;
  for (let tick = 1; tick < 300; tick++) {
    const frame = run({
      scenario: 3,
      start: true,
      target: tick - 0.5,
      revision: 2,
    });
    const a = frame.from[0],
      b = frame.to[0];
    if (!a || !b) throw Error();
    interpolate(mesh, a, b, frame.alpha);
    if (b.state === "FALLING") {
      expect(mesh.visible).toBe(true);
      if (mesh.position.y < 0) falling = true;
    }
    if (frame.events.some((e) => e.type === "pocket")) {
      expect(mesh.visible).toBe(true);
      interpolate(mesh, a, b, 1);
      expect(mesh.visible).toBe(false);
      hidden = true;
    }
  }
  expect(falling && hidden).toBe(true);
});

test("VIS-08 visible transfer at the first rack contact with no synthetic displacement", () => {
  const run = simulation(0);
  const cue = new Object3D(),
    object = new Object3D();
  for (let tick = 1; tick <= 120; tick++) {
    const f = run({ revision: 1, scenario: 0, start: true, target: tick });
    const contact = f.events.find(
      (e) => e.type === "ball" && (e.id === 0 || e.other === 0),
    );
    if (!contact) continue;
    const target = contact.id || contact.other;
    const a = f.from[0],
      b = f.to[0],
      c = f.from.find((v) => v.id === target),
      d = f.to.find((v) => v.id === target);
    if (!a || !b || !c || !d) throw Error("Missing ball");
    interpolate(cue, a, b, 1);
    interpolate(object, c, d, 1);
    expect(cue.position.distanceTo(object.position)).toBeGreaterThanOrEqual(
      diameter - 1e-7,
    );
    expect(cue.position.distanceTo(object.position)).toBeLessThan(
      diameter + 0.021,
    );
    expect(cue.position.distanceTo(position(b.p))).toBeLessThan(1e-10);
    expect(object.position.distanceTo(position(d.p))).toBeLessThan(1e-10);
    expect(b.v[0]).toBeLessThan(a.v[0]);
    return;
  }
  throw Error("No collision");
});
