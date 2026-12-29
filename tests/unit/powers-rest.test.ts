import {
  ball,
  halfLength,
  halfWidth,
  inactive,
  PhysicsWorld,
  type PowerKind,
  powers,
  standard,
} from "@rps/physics";
import { layout } from "@rps/rules";
import { expect, test } from "vitest";

// Apart from the rest, so that both files run at the same time.
test.each(powers)(
  "FIS-16 %s en varias direcciones termina en reposo y dentro de la mesa",
  (kind) => {
    for (let i = 0; i < 6; i++) {
      const world = new PhysicsWorld(layout(i + 1, "powers"), { dynamic: 1 });
      world.applyCueStrike(
        {
          azimuthRad: (i * 2 * Math.PI) / 6 + 0.1,
          elevationRad: 0,
          tipOffsetXMeter: 0,
          tipOffsetZMeter: 0,
          cueSpeedMps: 4,
        },
        kind,
      );
      for (let n = 0; n < 40 && !world.isAtRest(); n++) {
        world.step(standard.hz);
        world.drainEvents();
      }
      const { balls } = world.snapshot();
      expect(world.isAtRest(), `${kind} ${i}`).toBe(true);
      for (const b of balls) {
        expect(b.p.every(Number.isFinite)).toBe(true);
        if (inactive(b)) continue;
        expect(Math.abs(b.p[0])).toBeLessThan(halfLength);
        expect(Math.abs(b.p[1])).toBeLessThan(halfWidth);
      }
    }
  },
  60000,
);
