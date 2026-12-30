import { expect, test } from "@playwright/test";

test("MOD-01 la práctica deja poner, mover y quitar bolas desde arriba", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 960, height: 640 });
  await page.goto("/");
  await page.click("[data-go=train]");
  const view = page.locator("#view"),
    balls = (n: number) =>
      expect(view).toHaveAttribute("data-balls", String(n));
  await balls(16);
  await page.click("#arrange");
  await expect(page.locator("#board")).toBeVisible();
  await expect(page.locator("#desk")).toBeHidden();
  await page.click("#blank");
  await balls(1);
  const chip = (id: number) => page.locator(`#tray [data-id="${id}"]`);
  await chip(5).click();
  await chip(12).click();
  await balls(3);
  await chip(12).click();
  await balls(2);
  // The 5 waits on the foot spot: right of the centre, on the long axis.
  const scale = await page.evaluate(() => {
    const h = window.innerHeight;
    return h / (2 * 3.25 * (0.33 / 0.82));
  });
  const at = (x: number, y: number) =>
    [480 + x * scale, 320 - y * scale] as const;
  const drag = async (
    from: readonly [number, number],
    to: readonly [number, number],
  ) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
  };
  await drag(at(0.635, 0), at(0.2, 0.3));
  await balls(2);
  await page.screenshot({ path: "test-results/arrange.png" });
  await page.click("#arranged");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  await expect(page.locator("#instructions")).toContainText("Acomodar bolas");
  await page.keyboard.press("m");
  await expect(page.locator("#board")).toBeVisible();
  // It is where it was left. Dragged off the table it is put away.
  await drag(at(0.2, 0.3), at(1.9, 0.3));
  await balls(1);
  // The white cannot be removed.
  await drag(at(-0.7, 0), at(-1.9, 0));
  await balls(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#desk")).toBeVisible();
  expect(errors).toEqual([]);
});
test("MOD-01 al meter la última bola la mesa de práctica se repone sola", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 640 });
  // A ball in the jaws of a corner and the white on its spot.
  await page.addInitScript(() =>
    localStorage.setItem(
      "rps-layout-v1-1",
      JSON.stringify([
        [0, -0.68, 0, [1, 0, 0, 0]],
        [1, 1.2, -0.565, [1, 0, 0, 0]],
      ]),
    ),
  );
  await page.goto("/");
  await page.click("[data-go=train]");
  await page.selectOption("#slot", { index: 0 }, { force: true });
  await page.click("#load");
  const view = page.locator("#view"),
    body = page.locator("body");
  await expect(view).toHaveAttribute("data-balls", "2");
  await page.click("#enter");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  const send = (moves: [number, number][], buttons: number) =>
    page.evaluate(
      ({ moves, buttons }) => {
        const start = performance.now();
        for (const [i, [movementX, movementY]] of moves.entries()) {
          const e = new MouseEvent("mousemove", {
            buttons,
            movementX,
            movementY,
          });
          Object.defineProperty(e, "timeStamp", { value: start + 8 * i });
          document.dispatchEvent(e);
        }
      },
      { moves, buttons },
    );
  await page.keyboard.press("e");
  await expect(body).toHaveAttribute("data-mode", "AIMING");
  // Aiming turns 0.6 milliradians for each pixel, to the ball by the pocket.
  const turn = Math.round(Math.atan2(0.565, 1.88) / 0.0006 / 10);
  await send(
    Array.from({ length: 10 }, () => [turn, 0]),
    0,
  );
  const stroke = async () => {
    await page.mouse.down();
    await send(
      Array.from({ length: 26 }, () => [0, 10]),
      1,
    );
    await send(
      Array.from({ length: 14 }, () => [0, -40]),
      1,
    );
    await page.mouse.up();
  };
  await stroke();
  await expect(page.locator("#toast")).toContainText("Mesa limpia", {
    timeout: 60000,
  });
  // The same two balls again, and still at the table.
  await expect(view).toHaveAttribute("data-balls", "2");
  await expect(view).toHaveAttribute("data-tick", "0");
  await expect(body).toHaveClass(/locked/);
  // And ready for another shot.
  await expect(body).toHaveAttribute("data-mode", "EXPLORING");
  await page.keyboard.press("e");
  await expect(body).toHaveAttribute("data-mode", "AIMING");
  await stroke();
  await expect(body).toHaveAttribute("data-mode", "BALLS_MOVING");
});
for (const [mode, text, seats] of [
  ["Bola 9", "faltas seguidas", 2],
  ["Colores", "0 de 4 parejas", 2],
  ["Números", "0 de 61 puntos", 2],
  ["Cutthroat", "Le quedan 5", 3],
  ["Snooker", "0 puntos", 2],
  ["Carambolas", "0 de 15", 2],
] as const) {
  test(`REG-07/12 ${mode} empieza con su marcador para ${seats}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 960, height: 640 });
    await page.goto("/");
    await page.click("[data-go=local]");
    await page.locator("#modes label", { hasText: mode }).click();
    if (seats === 3) {
      await page.locator("#thirdFirst").click();
      await page.screenshot({ path: "test-results/menu-modes.png" });
    } else
      await page
        .locator("#sheet .segment label", { hasText: "Jugador 1" })
        .click();
    await page.click("#begin");
    const score = page.locator("#score");
    await expect(score.locator(".seat")).toHaveCount(seats);
    await expect(score).toContainText(text);
    await expect(page.locator("#toast")).toContainText(mode);
    await expect(score.locator(".seat").last()).toHaveClass(
      seats === 3 ? /active/ : /seat/,
    );
    await page.screenshot({ path: `test-results/mode-${seats}.png` });
  });
}
