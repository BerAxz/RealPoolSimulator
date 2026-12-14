import { test, expect } from "vitest";
import { createServer } from "../../apps/server/src/app.js";
test("salud HTTP", async ({ onTestFinished }) => {
  const app = createServer();
  onTestFinished(async () => {
    await app.close();
  });
  const response = await app.inject({ method: "GET", url: "/health/live" });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ok" });
});
