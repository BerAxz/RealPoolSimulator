import { expect, test, type Page } from "@playwright/test";

async function capture(page: Page) {
  await page.click("#enter");
  await page.waitForFunction(
    () =>
      document.pointerLockElement?.id === "view" &&
      document.body.classList.contains("locked"),
  );
}
async function enter(page: Page) {
  await capture(page);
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
  await page.click("#settings");
  await page.selectOption("#quality", "Bajo");
  await page.click("#settings");
  await page.click("[data-go=train]");
  await page.click("#menu");
});
test("T-19/25 práctica edita, recupera, invalida guías y repite sin alterar historial", async ({
  page,
}) => {
  const view = page.locator("#view");
  const paths = (n: number) =>
    expect(view).toHaveAttribute("data-guides", String(n), { timeout: 10000 });
  await page.selectOption("#exercise", { label: "Recto · posición" });
  await page.click("#save");
  await page.selectOption("#piece", "1");
  await page.click("#remove");
  await expect(view).toHaveAttribute("data-balls", "1");
  await page.click("#load");
  await expect(view).toHaveAttribute("data-balls", "2");
  await page.fill("#px", "-.68");
  await page.click("#place");
  await expect(page.locator("#feedback")).toContainText("inválida");
  await enter(page);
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
  await expect(page.locator("#score")).toContainText("0.10 m/s", {
    timeout: 15000,
  });
  await page.evaluate(() => document.exitPointerLock());
  await page.selectOption("#guide", "EXTENDED");
  await page.click("#undo");
  await expect(view).toHaveAttribute("data-tick", "0");
  await page.click("#repeat");
  await expect(view).toHaveAttribute("data-tick", /^[1-9]/);
  await expect(page.locator("#score")).toContainText("0.10 m/s", {
    timeout: 15000,
  });
});
test("T-10/19 mano de saque, política fija, saque insuficiente y seguridad", async ({
  page,
}) => {
  await page.selectOption("#guide", "BASIC");
  await page.click("#local");
  await expect(page.locator("#guide")).toBeDisabled();
  await page.fill("#px", "0");
  await page.click("#place");
  await expect(page.locator("#enter")).toBeDisabled();
  await page.fill("#px", "-0.68");
  await page.click("#place");
  await enter(page);
  await page.keyboard.press("g");
  await expect(page.locator("#score")).toContainText("BASIC");
  await soft(page);
  await expect(page.locator("#score")).toContainText("Saque ilegal", {
    timeout: 15000,
  });
  await page.click("#decisions button:first-child");
  await expect(page.locator("#score")).toContainText("J2");
  await page.selectOption("#called", "safety");
  await enter(page);
  await soft(page);
  await expect(page.locator("#score")).toContainText("Sin contacto", {
    timeout: 15000,
  });
  await expect(page.locator("#enter")).toBeDisabled();
});

test("RF-14 tutorial avanza por acciones de colocación, postura, efecto y gesto", async ({
  page,
}) => {
  await page.click("#tutorial");
  await page.click("#place");
  await capture(page);
  const lesson = page.locator("#lesson");
  await page.keyboard.down("w");
  await expect(lesson).toContainText("pulsa E");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await expect(lesson).toContainText("Mantén Q");
  await page.keyboard.down("q");
  await page.evaluate(() =>
    document.dispatchEvent(new MouseEvent("mousemove", { movementY: -15 })),
  );
  await page.keyboard.up("q");
  await expect(lesson).toContainText("retira");
  await page.mouse.down();
  await page.evaluate(() =>
    document.dispatchEvent(
      new MouseEvent("mousemove", { buttons: 1, movementY: 40 }),
    ),
  );
  await expect(lesson).toContainText("Avanza");
  await page.evaluate(() =>
    document.dispatchEvent(
      new MouseEvent("mousemove", { buttons: 1, movementY: -110 }),
    ),
  );
  await page.mouse.up();
  await expect(lesson).toContainText("Tiro completado");
});
