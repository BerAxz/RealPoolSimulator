// Short local render probe. This is not the 30-minute hardware acceptance run.
import { chromium } from "playwright";
import { preview } from "vite";
import { cpus } from "node:os";
import { readFileSync } from "node:fs";
import { PhysicsWorld } from "@rps/physics";

// The final tick depends on the physics revision, so solve it here.
const { seed, strike } = JSON.parse(readFileSync("fixtures/break.json"));
const world = PhysicsWorld.create({}, seed);
world.applyCueStrike(strike);
let rest = 0;
while (!world.isAtRest()) {
  if (++rest > 20000) throw Error("Break did not come to rest");
  world.step(1);
}

const server = await preview({
  root: "apps/web",
  preview: { host: "127.0.0.1", port: 4186, strictPort: true },
});
const browser = await chromium.launch();
try {
  const viewport = { width: 1280, height: 720 };
  const page = await browser.newPage({ viewport });
  await page.goto("http://127.0.0.1:4186/?lab");
  await page.click("#homeLab");
  await page.waitForSelector('#view[data-balls="16"]');
  const result = await page.evaluate(
    async ({ preset, rest }) => {
      const canvas = document.querySelector("#view");
      const gl = canvas.getContext("webgl2");
      const diag = gl.getExtension("WEBGL_debug_renderer_info");
      const gpu = diag
        ? gl.getParameter(diag.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      const quality = document.querySelector("#quality");
      quality.value = preset;
      quality.dispatchEvent(new Event("change"));
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const times = [],
        start = performance.now();
      const observer = new MutationObserver(() => {
        if (Number(canvas.dataset.tick) > 0) times.push(performance.now());
      });
      observer.observe(canvas, { attributeFilter: ["data-tick"] });
      document.querySelector("#play").click();
      while (Number(canvas.dataset.tick) < rest) {
        if (performance.now() - start > 90000)
          throw Error("Break did not finish in 90 s");
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      observer.disconnect();
      const duration = performance.now() - start;
      const intervals = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        gpu,
        quality: quality.value,
        buffer: [canvas.width, canvas.height],
        frames: times.length,
        ms: duration,
        submittedFPS: (times.length * 1000) / duration,
        p95ms: intervals[Math.ceil(intervals.length * 0.95) - 1],
        tick: Number(canvas.dataset.tick),
      };
    },
    { preset: process.argv[2] ?? "Bajo", rest },
  );
  console.log(
    JSON.stringify(
      { cpu: cpus()[0].model, browser: browser.version(), viewport, ...result },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  await server.close();
}
