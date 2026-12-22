import { test, expect } from "@playwright/test";
test("el cliente compilado arranca con las 16 bolas y un worker operativo", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Real Pool Simulator" }),
  ).toBeVisible();
  const view = page.locator("#view");
  await expect(view).toHaveAttribute("data-balls", "16", { timeout: 15000 });
  await expect(view).toHaveAttribute("data-tick", "0");
  expect(
    await view.evaluate(
      (el) => !!(el as HTMLCanvasElement).getContext("webgl2"),
    ),
  ).toBe(true);
  await page.locator("#homeLab").click();
  await page.locator("#settings").click();
  await page.selectOption("#quality", "Bajo");
  await page.locator("#debug").click();
  await expect(page.locator("#stats")).toContainText("480 Hz");
  await page.locator("#step").click();
  await expect(view).toHaveAttribute("data-tick", "1");
  await expect(page.locator("#events")).toContainText("Taco");
  await page.selectOption("#camera", "Cenital");
  await page.selectOption("#subject", "8");
  await expect(view).toHaveAttribute("data-tick", "1");
  await page.locator("#reset").click();
  await expect(view).toHaveAttribute("data-tick", "0");
  expect(errors).toEqual([]);
});
test("el escenario lateral cae, registra la captura y se restaura", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto("/");
  await page.locator("#homeLab").click();
  await expect(page.locator("#play")).toBeEnabled({ timeout: 15000 });
  await page.selectOption("#camera", "Tronera");
  await page.selectOption("#scenario", "Tronera lateral");
  await page.locator("#debug").click();
  await page.locator("#play").click();
  await expect(page.locator("#play")).toContainText("Repetir", {
    timeout: 15000,
  });
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "0");
  await expect(page.locator("#events")).toContainText("Caída");
  await expect(page.locator("#events")).toContainText("Embocada");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "282");
  await page.locator("#reset").click();
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "1");
});
test("sin WebGL 2 se informa el requisito y el tiro queda bloqueado", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: () => null,
    });
  });
  await page.goto("/");
  await expect(page.locator("#notice")).toContainText("WebGL 2");
  await expect(page.locator("#play")).toBeDisabled();
});
