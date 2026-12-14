import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { PhysicsWorld } from "../../packages/physics/src/index.js";

test("el módulo ESM compilado reproduce el saque en Chromium y Node", async ({
  page,
}) => {
  await page.route("**/physics/*.js", async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop();
    if (!file || !/^\w+\.js$/.test(file)) return route.abort();
    await route.fulfill({
      contentType: "text/javascript",
      body: await readFile(`packages/physics/dist/${file}`),
    });
  });
  await page.goto("/");
  const strike = { azimuthRad: 0.007, cueSpeedMps: 7, tipOffsetXMeter: 0.003 };
  const browser = await page.evaluate(async (cmd) => {
    const url = "/physics/index.js";
    const api: typeof import("../../packages/physics/src/index.js") =
      await import(url);
    const w = api.PhysicsWorld.create({}, 42);
    w.applyCueStrike(cmd);
    w.step(480);
    return w.snapshot();
  }, strike);
  const node = PhysicsWorld.create({}, 42);
  node.applyCueStrike(strike);
  node.step(480);
  const local = node.snapshot();
  expect(browser.events.map((e) => [e.tick, e.type, e.id, e.other])).toEqual(
    local.events.map((e) => [e.tick, e.type, e.id, e.other]),
  );
  for (const [i, b] of browser.balls.entries()) {
    const a = local.balls[i];
    if (!a) throw Error("Bola ausente");
    expect(b.state).toBe(a.state);
    const expected = [...a.p, ...a.v, ...a.w, ...a.q];
    for (const [j, value] of [...b.p, ...b.v, ...b.w, ...b.q].entries())
      expect(value).toBeCloseTo(expected[j] ?? NaN, 7);
  }
});
