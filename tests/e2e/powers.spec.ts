import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The policy that the published page has, so that the model loads there too.
const policy = /Content-Security-Policy\s+"([^"]+)"/
  .exec(readFileSync("Caddyfile", "utf8"))?.[1]
  ?.replace("{$DOMAIN}", "localhost");

// The first stroke of the bot goes out with a power, as if it had won it.
for (const power of ["giant", "tiger"] as const)
  test(`VIS-15 REG-15 el poder ${power} se ve, no detiene la partida y deja la escena como estaba`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 960, height: 640 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        /THREE|shader|WebGLProgram|Security Policy/i.test(m.text()) &&
        m.type() === "error"
      )
        errors.push(m.text());
    });
    await page.addInitScript((kind) => {
      const start = AudioBufferSourceNode.prototype.start;
      const heard: number[] = [];
      Object.assign(window, { heard });
      AudioBufferSourceNode.prototype.start = function (...when) {
        if (document.documentElement.dataset.fired)
          heard.push(Math.round((this.buffer?.duration ?? 0) * 100));
        return start.apply(this, when);
      };
      const post = Worker.prototype.postMessage;
      let done = false;
      Worker.prototype.postMessage = function (
        this: Worker,
        data: { shot?: { power?: string } },
        ...rest: never[]
      ) {
        if (data?.shot && !done) {
          done = true;
          data.shot.power = kind;
          document.documentElement.dataset.fired = kind;
        }
        return post.call(this, data, ...rest);
      } as typeof post;
    }, power);
    if (!policy) throw Error("Caddyfile");
    await page.route("/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": policy,
        },
      });
    });
    await page.goto("/");
    await page.selectOption("#quality", "Bajo", { force: true });
    await page.click("[data-go=bot]");
    await page.locator("#modes label", { hasText: "Poderes" }).click();
    for (const label of ["Difícil", "El bot"])
      await page.locator("#sheet .segment label", { hasText: label }).click();
    await page.click("#begin");
    const canvas = page.locator("#view"),
      status = page.locator("#score .status");
    await expect(canvas).toHaveAttribute("data-balls", "29");
    await expect(canvas).toHaveAttribute("data-show", "ready");
    await expect(page.locator("#score")).toContainText("0 de 100");
    await expect(page.locator("html")).toHaveAttribute("data-fired", power);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/power-${power}.png` });
    await expect(status).not.toContainText("Bolas en juego", {
      timeout: 60000,
    });
    // Each phase sounds once. No other sound after the stroke is this long.
    const heard = await page.evaluate(
      () => (window as unknown as { heard: number[] }).heard,
    );
    for (const length of power === "giant" ? [105, 55, 130] : [105, 200, 80])
      expect(heard.filter((n) => n === length)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

test("VIS-15 el modelo del tigre se sirve con su licencia", async ({
  page,
}) => {
  await page.goto("/");
  await page.selectOption("#quality", "Bajo", { force: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const model = await page.request.get("/models/tiger.glb");
  expect(model.ok()).toBe(true);
  expect((await model.body()).subarray(0, 4).toString()).toBe("glTF");
  const credit = await page.request.get("/models/LICENSE.txt");
  expect(await credit.text()).toContain("CC BY 4.0");
  expect(errors).toEqual([]);
});
