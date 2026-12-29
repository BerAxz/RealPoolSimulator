import { expect, test } from "vitest";
import { drive, fleet, green, lanes } from "../../apps/web/src/city.js";
import { random } from "../../apps/web/src/materials.js";

test("VIS-16 los autos de la azotea circulan, paran en rojo y no se atraviesan", () => {
  const ways = lanes(),
    cars = fleet(random(515), ways);
  let moved = 0,
    stopped = 0,
    // Let those that start too close spread out.
    time = 0;
  for (; time < 40; time += 0.05) drive(cars, ways, time, 0.05);
  for (; time < 160; time += 0.05) {
    expect(green(0, time) && green(1, time)).toBe(false);
    drive(cars, ways, time, 0.05);
    for (const [i, a] of cars.entries()) {
      if (a.v > 1) moved++;
      else stopped++;
      for (const b of cars.slice(i + 1)) {
        if (a.lane !== b.lane) continue;
        const gap = Math.abs(a.at - b.at);
        if (Math.min(gap, 300 - gap) < (a.long + b.long) / 2)
          throw Error(`Choque en el carril ${a.lane} a los ${time}`);
      }
    }
  }
  expect(moved).toBeGreaterThan(stopped);
  expect(stopped).toBeGreaterThan(0);
});
