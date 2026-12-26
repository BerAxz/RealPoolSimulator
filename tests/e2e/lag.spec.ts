import { expect, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 640 });
  await page.addInitScript(() =>
    localStorage.setItem(
      "rps-visual-v1",
      JSON.stringify({ look: "Cartoon", quality: "Bajo" }),
    ),
  );
});
const locked = (page: Page) =>
  page.waitForFunction(() => document.body.classList.contains("locked"));
async function shoot(page: Page) {
  await expect(async () => {
    await page.keyboard.press("e");
    await expect(page.locator("body")).toHaveAttribute("data-mode", "AIMING", {
      timeout: 3000,
    });
  }).toPass();
  // The same gesture with its own clock, whatever the machine takes to draw.
  await page.evaluate(() => {
    const send = (type: string, dy: number, time: number) => {
      const e = new MouseEvent(type, { button: 0, buttons: 1, movementY: dy });
      Object.defineProperty(e, "timeStamp", { value: time });
      document.dispatchEvent(e);
    };
    const t = performance.now();
    send("mousedown", 0, t);
    for (let i = 1; i <= 10; i++) send("mousemove", 12, t + i * 16);
    for (let i = 1; i <= 12; i++) send("mousemove", -30, t + 160 + i * 8);
    send("mouseup", 0, t + 300);
  });
}
test("REG-13 el saque se decide con un tiro a banda y el bot responde", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.click("[data-go=bot]");
  await expect(page.locator("#firsts input").first()).toBeChecked();
  await page.locator("#sheet .segment label", { hasText: "Difícil" }).click();
  await page.click("#begin");
  await locked(page);
  const score = page.locator("#score"),
    view = page.locator("#view");
  await expect(score.locator(".status")).toContainText("Tiro a banda");
  await expect(score).toContainText("Por tirar");
  await expect(view).toHaveAttribute("data-balls", "1");
  await page.screenshot({ path: "test-results/lag.png" });
  await shoot(page);
  // My result is on the board while the bot plays its own ball.
  await expect(score.locator(".seat").first()).toContainText(
    /A \d+ cm|Tiro nulo/,
    { timeout: 30000 },
  );
  // Then the rack, with whoever won the lag.
  await expect(view).toHaveAttribute("data-balls", "16", { timeout: 45000 });
  await expect(page.locator("#toast")).toContainText(/Sacas tú|Saca Bot/);
  expect(errors).toEqual([]);
});

test("UX empezar otra partida desde una con el bot nunca deja la pantalla sin control", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const begin = async () => {
    await page.click("[data-go=bot]");
    await page.locator("#firsts label", { hasText: "Tú" }).click();
    await page.click("#begin");
  };
  const out = async () => {
    await page.evaluate(() => document.exitPointerLock());
    await page.click("#exit");
  };
  await begin();
  await locked(page);
  await out();
  // Saying no keeps the menu and the match behind it.
  await begin();
  await page.locator(".ask button", { hasText: "Cancelar" }).click();
  await expect(page.locator("#home")).toBeVisible();
  await page.click("#begin");
  await page.click(".ask .main");
  await locked(page);
  await expect(page.locator("#instructions")).toContainText("Dejarla ahí");
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.down("s");
  await expect(page.locator("#instructions")).toContainText("Apuntar");
  await page.keyboard.up("s");
  await out();
  // The page loses the focus while the browser is still deciding, and refuses.
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) throw Error();
    canvas.requestPointerLock = async () => {
      window.dispatchEvent(new Event("blur"));
      throw new DOMException("refused", "WrongDocumentError");
    };
  });
  await page.click("[data-go=local]");
  await page.click("#begin");
  await page.click(".ask .main");
  await expect(page.locator("#desk")).toBeVisible();
  await expect(page.locator("#enter")).toBeEnabled();
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas") as unknown as Record<
      string,
      unknown
    >;
    delete canvas.requestPointerLock;
  });
  await page.click("#enter");
  await locked(page);
  expect(errors).toEqual([]);
});

test("MOD-07 el tutorial enseña cada modo sobre su mesa y deja repetir", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.click("[data-go=tutorial]");
  await expect(page.locator("#topics button")).toHaveCount(8);
  await expect(page.locator("#topics")).toBeVisible();
  await page.screenshot({ path: "test-results/tutorial.png" });
  await page.click("[data-topic=snooker]");
  await locked(page);
  const lesson = page.locator("#lesson"),
    prompt = page.locator("#prompt");
  await expect(lesson).toContainText("Snooker · 1 de 3");
  await expect(page.locator("#view")).toHaveAttribute("data-table", "1");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "5");
  // A shot at nothing in particular is judged by the rules of the mode.
  await shoot(page);
  await expect(prompt).toBeVisible({ timeout: 45000 });
  await page.screenshot({ path: "test-results/lesson.png" });
  await page.keyboard.press("r");
  await expect(prompt).toBeHidden();
  await expect(lesson).toContainText("1 de 3");
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator("#title")).toHaveText("Tutorial");
  await page.click("#exit");
  // Nothing is lost by leaving a lesson, so nothing is asked.
  await page.click("[data-go=tutorial]");
  await page.click("[data-topic=lag]");
  await locked(page);
  await expect(lesson).toContainText("¿Quién saca?");
  expect(errors).toEqual([]);
});
