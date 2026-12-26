import { expect, test } from "vitest";
import { bodyParts, bones, outfits } from "../../apps/web/src/figure/body.js";
import type { FineMesh } from "../../apps/web/src/figure/hd/build.js";
import {
  bareLegs,
  handOf,
  looseTrousers,
  lowerBody,
  ownSleeve,
  upperBody,
} from "../../apps/web/src/figure/hd/figure.js";
import { count } from "../../apps/web/src/figure/hd/skeleton.js";
import { assemble } from "../../apps/web/src/figure/model.js";

// Every number that reaches the graphics card, checked once.
function check(mesh: FineMesh, joints: number) {
  const { position, normal, color, finish, skinIndex, skinWeight } = mesh,
    n = position.length / 3;
  expect(normal.length).toBe(3 * n);
  expect(color.length).toBe(3 * n);
  expect(finish.length).toBe(3 * n);
  expect(skinIndex.length).toBe(4 * n);
  expect(skinWeight.length).toBe(4 * n);
  for (const list of [position, normal, color, finish, skinWeight])
    expect(list.findIndex((v) => !Number.isFinite(v))).toBe(-1);
  expect(mesh.index.findIndex((v) => v >= n)).toBe(-1);
  expect(skinIndex.findIndex((v) => v >= joints)).toBe(-1);
  let worst = 0;
  for (let i = 0; i < 4 * n; i += 4) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += skinWeight[i + k] ?? 0;
    worst = Math.max(worst, Math.abs(sum - 1));
  }
  expect(worst).toBeLessThan(1e-4);
  // The light copy for the shadows comes after what is drawn.
  expect(mesh.shown % 3).toBe(0);
  const shadow = mesh.index.length - mesh.shown;
  expect(shadow).toBeGreaterThan(300);
  expect(shadow).toBeLessThan(0.5 * mesh.shown);
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const v = position[i] ?? 0,
      k = i % 3;
    lo[k] = Math.min(lo[k] ?? 0, v);
    hi[k] = Math.max(hi[k] ?? 0, v);
  }
  return { lo, hi, triangles: mesh.shown / 3 };
}
test.each(outfits.map((o, i) => [o.name, i] as const))(
  "VIS-04 %s en alta resolución: piel, pelo y ropa de una pieza y con su peso",
  { timeout: 60000 },
  (_, i) => {
    const top = check(upperBody(i), count),
      legs = check(lowerBody(i), count);
    // The same height and the same floor as the simple figure.
    const simple = assemble(bodyParts(i), bones).position;
    let crown = 0;
    for (let k = 2; k < simple.length; k += 3)
      crown = Math.max(crown, simple[k] ?? 0);
    expect(Math.abs((top.hi[2] ?? 0) - crown)).toBeLessThan(0.04);
    expect(Math.abs(legs.lo[2] ?? 1)).toBeLessThan(0.006);
    // No gap at the waist.
    expect(legs.hi[2]).toBeGreaterThan((top.lo[2] ?? 0) + 0.02);
    expect(top.triangles + legs.triangles).toBeGreaterThan(120000);
    expect(top.triangles + legs.triangles).toBeLessThan(260000);
  },
);
test("VIS-04 las piezas sueltas de alta resolución también son válidas", {
  timeout: 60000,
}, () => {
  check(bareLegs(0), count);
  check(looseTrousers(0), 3);
  check(ownSleeve(0), 2);
  const near = check(handOf(0, 0.0019, false), 32),
    far = check(handOf(0, 0.0031, true), 32);
  expect(far.triangles).toBeLessThan(near.triangles);
  // The right hand is the left one in a mirror.
  const other = check(handOf(0, 0.0031, false), 32);
  expect(far.lo[1]).toBeCloseTo(-(other.hi[1] ?? 0), 6);
  expect(far.hi[1]).toBeCloseTo(-(other.lo[1] ?? 0), 6);
});
test("VIS-04 el mismo personaje sale siempre igual", { timeout: 60000 }, () => {
  const [a, b] = [lowerBody(2), lowerBody(2)];
  expect(b.position).toEqual(a.position);
  expect(b.color).toEqual(a.color);
  expect(b.index).toEqual(a.index);
});
