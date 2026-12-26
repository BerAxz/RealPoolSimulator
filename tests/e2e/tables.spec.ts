import { expect, test } from "@playwright/test";

for (const [mode, table, balls, opening] of [
  ["Snooker", "1", "22", /una roja|roja/],
  ["Carambolas", "2", "3", /Carambolas/],
] as const)
  test(`MOD-03 VIS-13 el bot saca en la mesa de ${mode} y la partida sigue`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 960, height: 640 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.selectOption("#quality", "Bajo", { force: true });
    await page.click("[data-go=bot]");
    for (const label of [mode, "Difícil", "El bot"])
      await page.locator("#setup label", { hasText: label }).click();
    await page.click("#begin");
    const canvas = page.locator("#view"),
      score = page.locator("#score");
    await expect(page.locator("#toast")).toContainText(opening);
    await expect(canvas).toHaveAttribute("data-table", table);
    await expect(canvas).toHaveAttribute("data-balls", balls);
    await expect(canvas).toHaveAttribute("data-figure", "aiming");
    await page.screenshot({ path: `test-results/table-${table}.png` });
    await expect(canvas).toHaveAttribute("data-opponent", "moving");
    // Its shot ends and somebody plays the next one.
    await expect(score.locator(".status")).not.toContainText("Saque");
    await expect(score.locator(".status")).not.toContainText("Bolas en juego", {
      timeout: 45000,
    });
    await expect(page.locator("#prompt")).not.toContainText("no encuentra");
    // Leaving puts the pool table back.
    page.on("dialog", (d) => d.accept());
    await page.evaluate(() => document.exitPointerLock());
    await page.click("#exit");
    await page.click("[data-go=train]");
    await expect(canvas).toHaveAttribute("data-table", "0");
    await expect(canvas).toHaveAttribute("data-balls", "16");
    expect(errors).toEqual([]);
  });
