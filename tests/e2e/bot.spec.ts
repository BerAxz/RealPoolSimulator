import { test, expect } from "@playwright/test";

test("T-13/19 el bot prepara el saque sin guías y entrega un solo comando al worker oficial", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 900, height: 640 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data) {
      if (data.shot)
        document.body.dataset.strikes = String(
          1 + Number(document.body.dataset.strikes ?? 0),
        );
      post.call(this, data);
    };
  });
  await page.goto("/");
  await page.click("[data-go=settings]");
  await page.selectOption("#quality", "Bajo");
  await page.click("#closeSetup");
  await page.click("[data-go=bot]");
  for (const label of ["Difícil", "El bot", "Larga"])
    await page.locator("#sheet .segment label", { hasText: label }).click();
  await page.click("#begin");
  const canvas = page.locator("#view");
  await expect(canvas).toHaveAttribute("data-opponent", "preparing", {
    timeout: 15000,
  });
  // It bends over the cue in sight of the player, who waits beside the table.
  await expect(canvas).toHaveAttribute("data-figure", "aiming");
  await expect(page.locator("#guide")).toBeDisabled();
  await expect(page.locator("#score")).toContainText("Bot difícil");
  await expect(canvas).not.toHaveAttribute("data-guides", /^[1-9]/);
  await expect(canvas).toHaveAttribute("data-opponent", "moving", {
    timeout: 15000,
  });
  await expect(canvas).toHaveAttribute("data-tick", /^[1-9]/, {
    timeout: 15000,
  });
  await expect(page.locator("body")).toHaveAttribute("data-strikes", "1");
  expect(errors).toEqual([]);
});

test("NET-17 al bot se le puede dar con el taco si se activa al crear la partida", async ({
  page,
}) => {
  test.setTimeout(90000);
  // Steps are as long as the frames allow: a small window gives more of them.
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto("/");
  await page.selectOption("#quality", "Bajo", { force: true });
  await page.click("[data-go=bot]");
  await page.locator("label.switch", { hasText: "Pegar con el taco" }).click();
  await page.click("#begin");
  await page.waitForFunction(() => !!document.pointerLockElement);
  const toast = page.locator("#toast"),
    help = page.locator("body");
  await expect(help).toContainText("Pegar con el taco");
  await expect(toast).toContainText("Tu tiro a banda");
  // The bot waits along the right side of the table. From afar nothing happens.
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await expect(toast).not.toContainText("¡Toma!");
  // Around the corner of the table until it is within reach.
  const view = page.locator("#view");
  await expect(view).toHaveAttribute("data-reach", "false");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await expect(view).toHaveAttribute("data-reach", "true", { timeout: 45000 });
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.mouse.down();
  await page.mouse.up();
  await expect(toast).toContainText("¡Toma!");
});
