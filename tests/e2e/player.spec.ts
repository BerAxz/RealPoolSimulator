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

// Firefox and Zen may send the movements of a captured mouse without buttons.
test("RF-06 el golpe funciona si el navegador no informa del botón al mover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 640 });
  await page.goto("/");
  await page.click("[data-go=train]");
  await page.click("#enter");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  await page.keyboard.press("e");
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-mode", "AIMING");
  const send = (type: string, moves: number[]) =>
    page.evaluate(
      ({ type, moves }) => {
        const start = performance.now();
        for (const [i, movementY] of moves.entries()) {
          const e = new MouseEvent(type, { button: 0, buttons: 0, movementY });
          Object.defineProperty(e, "timeStamp", { value: start + 8 * i });
          document.dispatchEvent(e);
        }
      },
      { type, moves },
    );
  await send("mousedown", [0]);
  await send("mousemove", [60, 60]);
  await expect(body).toHaveAttribute("data-mode", "STROKING");
  await send("mouseup", [0]);
  await expect(body).toHaveAttribute("data-mode", "AIMING");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "0");
  await send("mousedown", [0]);
  await send("mousemove", [60, 60, 60, ...Array(45).fill(-10)]);
  await send("mouseup", [0]);
  await expect(page.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/);
  // MOD-01: R undoes the shot, even while the balls are still moving, and the
  // same shot can be tried again from the same place.
  await page.keyboard.press("r");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "0");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  await expect(page.locator("#toast")).toContainText("Otra vez");
  await expect(page.locator("#instructions")).not.toContainText("Repetir");
  await expect(body).toHaveAttribute("data-mode", "EXPLORING");
  await page.keyboard.press("e");
  await expect(body).toHaveAttribute("data-mode", "AIMING");
  // RF-08 with a touchpad that stops while a key is down: Q, then the finger.
  const height = () =>
    page
      .locator("#point")
      .evaluate((node) => Number.parseFloat((node as HTMLElement).style.top));
  await page.keyboard.press("q");
  await send("mousemove", [40]);
  await expect.poll(height).toBeGreaterThan(51);
  await page.keyboard.press("q");
  const low = await height();
  await page.keyboard.down("ArrowUp");
  await expect.poll(height).toBeLessThan(low - 1);
  await page.keyboard.up("ArrowUp");
  await send("mousedown", [0]);
  await send("mousemove", [60, 60, 60, ...Array(45).fill(-10)]);
  await send("mouseup", [0]);
  await expect(page.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/);
  await expect(page.locator("#view")).toHaveAttribute("data-rest", "true", {
    timeout: 60000,
  });
  await page.keyboard.press("r");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "0");
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(true);
});
