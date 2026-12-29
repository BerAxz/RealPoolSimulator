import { ballsIds, presence } from "@rps/protocol";
import { expect, test } from "vitest";
import { ballSetAt, ballSets, colorOf } from "../../apps/web/src/balls.js";
import { sticks } from "../../apps/web/src/sticks.js";

// CIE L*a*b*, where a distance is close to what the eye tells apart.
function lab(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505),
    y = f(0.2126 * r + 0.7152 * g + 0.0722 * b),
    z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
}
const apart = (a: string, b: string) => {
  const p = lab(a),
    q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

test("VIS-14 el servidor y la web conocen los mismos juegos de bolas", () => {
  expect(ballSets.map((s) => s.id)).toEqual([...ballsIds]);
  expect(new Set(ballSets.map((s) => s.name)).size).toBe(ballSets.length);
  // An unknown one, perhaps saved by another version, is the regulation set.
  expect(ballSetAt("?").id).toBe("clasicas");
});

test("VIS-14 en todos los juegos se distinguen las bolas, sus parejas y las rayadas", () => {
  for (const set of ballSets)
    for (const icon of [false, true]) {
      const colors = Array.from({ length: 9 }, (_, id) =>
        colorOf(set, id, icon),
      );
      for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
      for (const [i, a] of colors.entries())
        for (const b of colors.slice(i + 1))
          expect(apart(a, b), `${set.name}: ${a} ${b}`).toBeGreaterThan(20);
      for (let id = 1; id < 8; id++) {
        expect(colorOf(set, id + 8, icon)).toBe(colorOf(set, id, icon));
        // The band stands out from the rest of the ball.
        expect(
          apart(colorOf(set, id, icon), set.base),
          `${set.name}: banda ${id}`,
        ).toBeGreaterThan(20);
      }
    }
});

test("VIS-12 todos los tacos caben en la postura que recibe el rival", () => {
  expect(new Set(sticks.map((s) => s.name)).size).toBe(sticks.length);
  expect(sticks.filter((s) => "carve" in s)).toHaveLength(8);
  const pose = {
    ...{ x: 0, y: 1, yaw: 0, pitch: 0, crouch: 0, aim: null, rule: null },
    ...{ grip: "open", left: false, outfit: 0, emote: null },
  };
  for (const stick of sticks.keys())
    expect(
      presence.safeParse({ type: "player.pose", pose: { ...pose, stick } })
        .success,
    ).toBe(true);
});
