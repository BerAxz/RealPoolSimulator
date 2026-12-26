// Cost of the other player's figure on the real GPU: the same moving view of a
// match against the bot, which waits in sight, and of one without it.
// node benchmarks/figure.mjs [width] [height] [quality,quality...] [high|low]
import { chromium } from "@playwright/test";
import { preview } from "vite";

const [
  width = "1920",
  height = "1080",
  list = "Bajo,Medio,Alto,Auto",
  figures = "high",
] = process.argv.slice(2);
const server = await preview({
  root: "apps/web",
  preview: { host: "127.0.0.1", port: 0 },
});
const { port } = server.httpServer.address();
const browser = await chromium.launch({
  args: [
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--disable-gpu-vsync",
    "--disable-frame-rate-limit",
  ],
});
try {
  for (const quality of list.split(","))
    for (const mode of ["local", "bot"]) {
      const page = await browser.newPage({
        viewport: { width: Number(width), height: Number(height) },
      });
      await page.goto(`http://127.0.0.1:${port}`);
      await page.waitForSelector('#view[data-balls="16"]');
      await page.selectOption("#quality", quality, { force: true });
      await page.selectOption("#figures", figures, { force: true });
      await page.click(`[data-go=${mode}]`);
      await page.click("#firsts label:nth-child(2)");
      await page.click("#begin");
      await page.waitForFunction(() => !!document.pointerLockElement);
      // The detailed figure takes a few seconds to be made.
      if (mode === "bot") await page.waitForTimeout(5000);
      const result = await page.evaluate(async () => {
        // Waiting for the GPU makes each interval the real cost of a frame.
        const gl = document.querySelector("#view").getContext("webgl2"),
          pixel = new Uint8Array(4);
        const times = [],
          start = performance.now();
        let last = start;
        for (let i = 0; last - start < 4500; i++) {
          document.dispatchEvent(
            new MouseEvent("mousemove", { movementX: i % 120 < 60 ? 2 : -2 }),
          );
          await new Promise(requestAnimationFrame);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          const now = performance.now();
          if (now - start > 2000) times.push(now - last);
          last = now;
        }
        times.sort((a, b) => a - b);
        return {
          medianMs: Number(times[times.length >> 1].toFixed(1)),
          fps: Math.round(
            (times.length * 1000) / times.reduce((a, b) => a + b, 0),
          ),
          p95ms: Number(times[Math.floor(times.length * 0.95)].toFixed(1)),
          figure: document.querySelector("#view").dataset.figure || "none",
        };
      });
      console.log(
        quality.padEnd(6),
        mode.padEnd(6),
        figures.padEnd(5),
        JSON.stringify(result),
      );
      await page.close();
    }
} finally {
  await browser.close();
  await server.close();
}
