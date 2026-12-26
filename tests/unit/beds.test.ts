import { ball, PhysicsWorld, tables } from "@rps/physics";
import { type Mode, layout, modes, start } from "@rps/rules";
import { inside, overWell } from "../../packages/physics/src/table.js";
import { afterEach, expect, test } from "vitest";
import { bed, count, lay, places } from "../../apps/web/src/bed.js";
import { size } from "../../apps/web/src/figure/body.js";
import { stance } from "../../apps/web/src/figure/stance.js";
import { Walker } from "../../apps/web/src/figure/walker.js";
import { simulation } from "../../apps/web/src/playback.js";
import { Player } from "../../apps/web/src/player/control.js";
import { reach, walkable } from "../../apps/web/src/player/geometry.js";
import { stage } from "../../apps/web/src/player/stage.js";
import { outline } from "../../apps/web/src/table.js";

afterEach(() => lay(0));
test("VIS-13 la pantalla monta la mesa de cada modo con todas sus bolas", () => {
  for (const mode of Object.keys(modes) as Mode[]) {
    lay(modes[mode].table);
    const balls = layout(7, mode);
    expect(balls.length, mode).toBeLessThanOrEqual(count());
    expect(Math.max(...balls.map((b) => b.id))).toBeLessThan(count());
    // The simulation of the screen is the one of that table.
    const frame = simulation(
      -1,
      balls,
      true,
      bed.table.id,
    )({ scenario: -1, target: 1, start: false, revision: 0 });
    expect(frame.to).toHaveLength(balls.length);
    expect(start(1, mode).mode).toBe(mode);
  }
});
test("VIS-13 el paño dibujado es el que apoya las bolas en el motor", () => {
  for (const table of tables) {
    const shape = outline(true, table);
    const within = (x: number, y: number) => {
      let hit = false;
      for (const [i, a] of shape.entries()) {
        const b = shape[(i + 1) % shape.length];
        if (!b) throw Error();
        if (
          a.y > y !== b.y > y &&
          x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
        )
          hit = !hit;
      }
      return hit;
    };
    for (let x = -table.halfLength + 0.003; x < table.halfLength; x += 0.017)
      for (let y = -table.halfWidth + 0.003; y < table.halfWidth; y += 0.013)
        expect(within(x, y), `${table.id} ${x} ${y}`).toBe(
          inside(table, [x, y, 0]) && !overWell(table, [x, y, 0]),
        );
  }
});
test("VIS-13 jugador, rival y figuras rodean cada mesa sin atravesarla", () => {
  for (const { id } of tables) {
    lay(id);
    const p = new Player();
    expect(walkable(p.body.x, p.body.y)).toBe(true);
    const spots = Object.values(places());
    for (const s of spots) expect(walkable(s.x, s.y), `${id}`).toBe(true);
    for (const from of spots)
      for (const to of spots) {
        const w = new Walker();
        w.body = { ...from };
        w.go(to);
        for (let i = 0; i < 600 && !w.arrived; i++) {
          w.step(1 / 60);
          expect(walkable(w.body.x, w.body.y)).toBe(true);
        }
        expect(w.body).toMatchObject({ x: to.x, y: to.y });
        const { eye } = stage(from);
        expect(
          Math.abs(eye[0]) > bed.borderX || Math.abs(eye[1]) > bed.borderY,
        ).toBe(true);
      }
  }
});
test("VIS-13 quien apunta llega a la bola con los pies en el suelo de cada mesa", () => {
  for (const table of tables) {
    lay(table.id);
    const white = ball(
      0,
      -table.halfLength / 2,
      0,
      undefined,
      undefined,
      table.radius,
    );
    const balls = new PhysicsWorld([white], { table: table.id }).snapshot()
      .balls;
    const p = new Player();
    p.key("KeyE", true, balls);
    p.key("KeyE", false, balls);
    let view = p.update(0.02, balls);
    for (let i = 0; i < 60; i++) view = p.update(0.02, balls);
    expect(p.aiming).toBe(true);
    if (!view.cue) throw Error();
    expect(reach(p.body, white.p, 0)).toBeTruthy();
    // The eye stays over the wood and the cloth.
    expect(view.eye[2]).toBeGreaterThan(table.railTop);
    const pose = stance(
      {
        ...{ ...p.body, crouch: 0, stroke: view.stroke ?? 0 },
        ...{ rest: !!view.bridge, grip: "open", left: false },
        ...{ outfit: 0, stick: 0, cue: view.cue },
      },
      { lean: 1, closed: 0, phase: 0, pace: 0, heading: 0 },
      balls,
    );
    for (const leg of pose.legs) {
      expect(leg.ankle.z).toBeGreaterThan(bed.floor);
      expect(leg.ankle.z).toBeLessThan(bed.floor + 0.2);
      expect(leg.hip.distanceTo(leg.knee)).toBeCloseTo(size.thigh, 3);
    }
  }
});
