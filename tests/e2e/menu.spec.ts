import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 960, height: 640 });
});
test("UX el menú muestra la bola y el taco, golpea y abre la partida elegida", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const bot = page.locator("[data-go=bot]");
  await expect(page.locator(".rig")).toHaveCount(0);
  await bot.hover();
  await expect(bot.locator(".eight")).toBeVisible();
  await expect(bot.locator(".stick")).toBeVisible();
  // Record the leftmost point the ball reaches while it crosses the button.
  await page.evaluate(() => {
    const sample = () => {
      const ball = document.querySelector(".eight")?.getBoundingClientRect();
      const box = document
        .querySelector("[data-go=bot]")
        ?.getBoundingClientRect();
      if (ball && box)
        document.body.dataset.passed = String(
          Math.min(
            Number(document.body.dataset.passed ?? 9999),
            ball.left - box.left,
          ),
        );
      requestAnimationFrame(sample);
    };
    sample();
  });
  await bot.click();
  await expect(page.locator("#setup")).toBeVisible();
  await expect(page.locator("#setupTitle")).toHaveText("Contra el bot");
  expect(
    Number(await page.evaluate(() => document.body.dataset.passed)),
  ).toBeLessThan(120);
  await page.locator(".forBot label", { hasText: "Difícil" }).click();
  await page.click("#begin");
  await expect(page.locator("#home")).toBeHidden();
  await expect(page.locator("#score")).toContainText("Bot difícil");
  await page.waitForFunction(() => !!document.pointerLockElement);
  await page.evaluate(() => document.exitPointerLock());
  // The match waits behind the menu and can be resumed.
  await page.click("#exit");
  await expect(page.locator("#home")).toBeVisible();
  await page.click("#resume");
  await expect(page.locator("#score")).toContainText("Bot difícil");
  // Nothing in the game speaks of a simulator or a laboratory.
  await expect(page.locator("#lab")).toBeHidden();
  await expect(page.locator("#homeLab")).toBeHidden();
  expect(await page.locator("body").innerText()).not.toMatch(
    /simula|laboratorio|diagn|m\/s/i,
  );
  expect(errors).toEqual([]);
});
test("RNF-07 teclado, movimiento reducido y estilo recordado sin tocar la física", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?lab");
  await page.focus("[data-go=online]");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-go=local]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#setupTitle")).toHaveText("En este equipo");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).toBeHidden();
  const run = async (style: string) => {
    await page.selectOption("#homeLook", style);
    await page.reload();
    await expect(page.locator("#look")).toHaveValue(style);
    await page.click("#homeLab");
    await page.selectOption("#quality", "Bajo", { force: true });
    await page.selectOption("#scenario", "Tronera lateral");
    await page.click("#debug");
    await page.click("#play");
    await expect(page.locator("#play")).toContainText("Repetir", {
      timeout: 20000,
    });
    // The last picture may come after the button on a machine without a GPU.
    await expect(page.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/);
    await expect(page.locator("#view")).toHaveAttribute("data-rest", "true");
    const events = await page.locator("#events").textContent();
    const tick = await page.locator("#view").getAttribute("data-tick");
    await page.reload();
    return [events, tick];
  };
  expect(await run("Cartoon")).toEqual(await run("Realista"));
});
