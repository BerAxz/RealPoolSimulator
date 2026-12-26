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
    await page.locator("#modes label", { hasText: mode }).click();
    for (const label of ["Difícil", "El bot"])
      await page.locator("#sheet .segment label", { hasText: label }).click();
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
    await page.evaluate(() => document.exitPointerLock());
    await page.click("#exit");
    await page.click("[data-go=train]");
    await page.click(".ask .main");
    await expect(canvas).toHaveAttribute("data-table", "0");
    await expect(canvas).toHaveAttribute("data-balls", "16");
    expect(errors).toEqual([]);
  });

test("NET-11 VIS-13 al elegir modo en una sala los dos ven su mesa y sus bolas", async ({
  browser,
}) => {
  const people = [];
  const errors: string[] = [];
  for (let i = 0; i < 2; i++) {
    const page = await browser.newPage({
      viewport: { width: 820, height: 600 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    people.push(page);
  }
  const [a, b] = people;
  if (!a || !b) throw Error();
  await a.goto("/");
  await a.selectOption("#quality", "Bajo", { force: true });
  await a.click("[data-go=online]");
  await a.click("#homeCreate");
  await expect(a.locator("#link")).toHaveValue(/#join=/);
  await a.selectOption("#netBreak", { index: 1 });
  await b.goto(await a.inputValue("#link"));
  await b.selectOption("#quality", "Bajo", { force: true });
  await b.click("#joinRoom");
  await expect(b.locator("#roster")).toContainText("(tú)");
  await a.selectOption("#netMode", "carom");
  await expect(b.locator("#netMode")).toHaveValue("carom");
  await expect(b.locator("#goal")).toContainText("otras dos bolas");
  await a.click("#ready");
  await expect(b.locator("#roster")).toContainText("Listo");
  await b.click("#ready");
  for (const p of people) {
    await expect(p.locator("#view")).toHaveAttribute("data-table", "2");
    await expect(p.locator("#view")).toHaveAttribute("data-balls", "3");
    await expect(p.locator("#score")).toContainText("0 de 15");
    // The first player has the white and the second the yellow, on any screen.
    await expect(p.locator("#score .seat .chip").last()).toHaveAttribute(
      "data-id",
      "1",
    );
  }
  expect(errors).toEqual([]);
});
