import { expect, test, type Page } from "@playwright/test";

async function capture(page: Page) {
  await page.click("#enter");
  await page.waitForFunction(
    () =>
      document.pointerLockElement?.id === "view" &&
      document.body.classList.contains("locked"),
  );
}
// The held ball follows the gaze and a click leaves it on the cloth.
async function leave(page: Page) {
  await expect(page.locator("#instructions")).toContainText("Dejarla ahí");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#instructions")).toContainText("Apuntar", {
    timeout: 15000,
  });
}
async function aim(page: Page) {
  await page.keyboard.press("e");
  await expect(page.locator("body")).toHaveAttribute("data-mode", "AIMING", {
    timeout: 10000,
  });
}
async function soft(page: Page) {
  await page.evaluate(() => {
    const send = (type: string, dy: number, time: number) => {
      const e = new MouseEvent(type, { button: 0, buttons: 1, movementY: dy });
      Object.defineProperty(e, "timeStamp", { value: time });
      document.dispatchEvent(e);
    };
    send("mousedown", 0, 1);
    send("mousemove", 5, 11);
    for (let i = 1; i <= 11; i++) send("mousemove", -5, 11 + 50 * i);
    send("mouseup", 0, 600);
  });
}
test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 880, height: 630 });
  // The scripted gestures assume one millimetre of cue per mouse unit.
  await page.addInitScript(() =>
    localStorage.setItem(
      "rps-controls-v1",
      JSON.stringify({ gain: 0.001, revision: 2 }),
    ),
  );
  await page.goto("/");
  await page.click("[data-go=settings]");
  await page.selectOption("#quality", "Bajo");
  await page.click("#closeSetup");
});
test("T-19/25 práctica edita, recupera, invalida guías y repite sin alterar historial", async ({
  page,
}) => {
  const view = page.locator("#view");
  const paths = (n: number) =>
    expect(view).toHaveAttribute("data-guides", String(n), { timeout: 10000 });
  const balls = (n: number) =>
    expect(view).toHaveAttribute("data-balls", String(n), { timeout: 10000 });
  await page.click("[data-go=train]");
  await expect(page.locator("#desk input[type=number]")).toHaveCount(0);
  await page.selectOption("#exercise", { label: "Tiro recto" });
  await balls(2);
  await page.click("#save");
  // Take a ball from the rack, try to leave it over another, open the saved
  // table and take a ball away again.
  await page.click("#arrange");
  await expect(page.locator("#desk")).toBeHidden();
  await page.click('#tray [data-id="5"]');
  await balls(3);
  const scale = 630 / (2 * 3.25 * ((0.525 * 630) / 880 / 0.82));
  const at = (x: number, y: number) =>
    [440 + x * scale, 315 - y * scale] as const;
  // From the foot spot to where the straight shot has its ball.
  await page.mouse.move(...at(0.635, 0));
  await page.mouse.down();
  await page.mouse.move(...at(-0.34, 0), { steps: 8 });
  await page.mouse.up();
  await expect(page.locator("#toast")).toContainText("Ahí no cabe");
  await balls(3);
  await page.keyboard.press("Escape");
  await page.click("#load");
  await balls(2);
  await page.click("#arrange");
  await page.click('#tray [data-id="5"]');
  await balls(3);
  await page.click('#tray [data-id="5"]');
  await balls(2);
  await page.keyboard.press("Escape");
  await capture(page);
  await aim(page);
  await page.keyboard.press("g");
  await paths(1);
  await page.keyboard.press("g");
  await paths(3);
  await page.evaluate(() => {
    for (let i = 0; i < 120; i++) {
      document.dispatchEvent(
        new MouseEvent("mousemove", { movementX: i % 2 ? 45 : -44 }),
      );
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG" }));
    }
  });
  await page.keyboard.press("g");
  await paths(0);
  await expect(view).toHaveAttribute("data-tick", "0");
  await page.keyboard.press("g");
  await paths(1);
  await page.mouse.down();
  await paths(0);
  await page.keyboard.press("g");
  await page.mouse.up();
  await paths(1);
  await soft(page);
  await paths(0);
  await expect(view).toHaveAttribute("data-speed", "0.10", {
    timeout: 15000,
  });
  await page.evaluate(() => document.exitPointerLock());
  await page.selectOption("#guide", "EXTENDED");
  await page.click("#undo");
  await expect(view).toHaveAttribute("data-tick", "0");
  await expect(view).toHaveAttribute("data-speed", "0.10");
  await page.click("#repeat");
  await expect(view).not.toHaveAttribute("data-speed");
  await expect(view).toHaveAttribute("data-tick", /^[1-9]/);
  await expect(view).toHaveAttribute("data-speed", "0.10", {
    timeout: 15000,
  });
});
test("T-10/19 saque sin menús, saque flojo, falta y bola en mano con el ratón capturado", async ({
  page,
}) => {
  const score = page.locator("#score"),
    toast = page.locator("#toast"),
    prompt = page.locator("#prompt");
  await page.click("[data-go=local]");
  await page.locator("#sheet .segment label", { hasText: "Corta" }).click();
  await page.locator("#sheet .segment label", { hasText: "Jugador 1" }).click();
  await page.click("#begin");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  await expect(score.locator(".seat").first()).toHaveClass(/active/);
  await expect(score.locator(".chip.empty")).toHaveCount(14);
  await expect(page.locator("#desk")).toBeHidden();
  await leave(page);
  await aim(page);
  await page.keyboard.press("g");
  await expect(page.locator("#guide")).toHaveValue("BASIC");
  await soft(page);
  await expect(prompt).toContainText("Saque flojo", { timeout: 15000 });
  await page.keyboard.press("1");
  await expect(prompt).toBeHidden();
  await expect(score.locator(".seat").last()).toHaveClass(/active/);
  await aim(page);
  await soft(page);
  await expect(toast).toContainText("No tocó ninguna bola", {
    timeout: 15000,
  });
  await expect(score).toContainText("Bola en mano");
  await expect(score.locator(".seat").first()).toHaveClass(/active/);
  // The whole exchange happened without releasing the mouse.
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(true);
  await leave(page);
});

test("RF-14 tutorial avanza por acciones de colocación, postura, efecto y gesto", async ({
  page,
}) => {
  await page.click("[data-go=tutorial]");
  await page.click("#learnShot");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  await leave(page);
  const lesson = page.locator("#lesson");
  await page.keyboard.down("w");
  await expect(lesson).toContainText("pulsa E");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await expect(lesson).toContainText("Pulsa Q");
  await page.keyboard.press("q");
  await page.evaluate(() =>
    document.dispatchEvent(new MouseEvent("mousemove", { movementY: -15 })),
  );
  await page.keyboard.press("q");
  await expect(lesson).toContainText("retirar");
  await page.mouse.down();
  await page.evaluate(() =>
    document.dispatchEvent(
      new MouseEvent("mousemove", { buttons: 1, movementY: 40 }),
    ),
  );
  await expect(lesson).toContainText("empuja");
  await page.evaluate(() =>
    document.dispatchEvent(
      new MouseEvent("mousemove", { buttons: 1, movementY: -110 }),
    ),
  );
  await page.mouse.up();
  await expect(lesson).toContainText("primer tiro");
});
