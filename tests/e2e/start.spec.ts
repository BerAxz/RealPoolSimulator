import { test, expect } from "@playwright/test";
test("el cliente compilado arranca", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toHaveText("Real Pool Simulator");
  await expect(page.locator("#status")).toContainText("Entorno inicializado");
});
