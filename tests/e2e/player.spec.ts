import { test, expect } from "@playwright/test";
test("T-09 Pointer Lock cancela al soltar, perder foco o captura y permite otro gesto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 640 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.click("[data-go=train]");
  const view = page.locator("#view");
  async function enter() {
    await page.click("#enter");
    // The game takes clicks once it hears of the capture, not before.
    await page.waitForFunction(
      () =>
        document.pointerLockElement?.id === "view" &&
        document.body.classList.contains("locked"),
    );
  }
  await enter();
  await page.keyboard.press("e");
  const aim = () =>
    expect(page.locator("body")).toHaveAttribute("data-mode", "AIMING", {
      timeout: 10000,
    });
  await aim();
  await page.keyboard.press("t");
  await expect(page.locator("#tip")).toContainText("Agarre cerrado");
  await expect(page.locator("#grip")).toHaveValue("closed");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("rps-controls-v1") ?? "{}").grip,
    ),
  ).toBe("closed");
  await page.mouse.down();
  await page.mouse.move(480, 580);
  await page.mouse.up();
  await aim();
  for (const reason of ["blur", "exit"]) {
    await page.mouse.down();
    await page.evaluate((r) => {
      if (r === "blur") window.dispatchEvent(new Event("blur"));
      else document.exitPointerLock();
    }, reason);
    await page.waitForFunction(() => !document.pointerLockElement);
    await page.mouse.move(480, 110);
    await page.mouse.up();
    await enter();
    await aim();
    await expect(view).toHaveAttribute("data-tick", "0");
  }
  // The button left the pointer high on the page. Give the stroke full travel.
  await page.mouse.move(480, 320);
  await page.mouse.down();
  await page.mouse.move(480, 580);
  // One jump of the scripted mouse can take seconds on a slow machine, which
  // is rightly too slow to strike. Push like a mouse does: 47 events in 0.4 s.
  await page.evaluate(() => {
    const start = performance.now();
    for (let i = 1; i <= 47; i++) {
      const e = new MouseEvent("mousemove", { buttons: 1, movementY: -10 });
      Object.defineProperty(e, "timeStamp", { value: start + 8 * i });
      document.dispatchEvent(e);
    }
  });
  await page.mouse.up();
  await expect(view).toHaveAttribute("data-tick", /^[1-9]/, { timeout: 15000 });
  expect(errors).toEqual([]);
});
