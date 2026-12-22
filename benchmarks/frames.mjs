// Frame rate on the real GPU while the camera moves, which redraws everything.
// node benchmarks/frames.mjs [dist] [width] [height] [quality,quality...]
import { chromium } from "@playwright/test";
import { preview } from "vite";

const [
  outDir = "dist",
  width = "1920",
  height = "1080",
  list = "Bajo,Medio,Alto,Auto",
] = process.argv.slice(2);
const server = await preview({
  root: "apps/web",
  build: { outDir },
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
  for (const name of list.split(",")) {
    const [quality, style] = name.split("+");
    const page = await browser.newPage({
      viewport: { width: Number(width), height: Number(height) },
    });
    await page.goto(`http://127.0.0.1:${port}`);
    await page.waitForSelector('#view[data-balls="16"]');
    const result = await page.evaluate(
      async ([quality, style]) => {
        const set = (id, value) => {
          const el = document.querySelector(id);
          if (!el) return;
          el.value = value;
          el.dispatchEvent(new Event("change"));
        };
        set("#quality", quality);
        if (style) set("#look", style);
        (
          document.querySelector("#homeLab") ?? document.querySelector("#lab")
        ).click();
        const canvas = document.querySelector("#view");
        const gl = canvas.getContext("webgl2");
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
        let draws = 0;
        for (const key of ["drawElements", "drawArrays"]) {
          const call = gl[key].bind(gl);
          gl[key] = (...args) => {
            draws++;
            call(...args);
          };
        }
        canvas.setPointerCapture = () => {};
        canvas.hasPointerCapture = () => true;
        const frame = () => new Promise(requestAnimationFrame);
        const times = [];
        const orbit = async (ms) => {
          const start = performance.now();
          let last = start;
          for (let i = 0; last - start < ms; i++) {
            canvas.dispatchEvent(
              new PointerEvent("pointermove", {
                movementX: i % 200 < 100 ? 2 : -2,
              }),
            );
            const now = await frame();
            times.push(now - last);
            last = now;
          }
        };
        await orbit(2500);
        times.length = draws = 0;
        await orbit(4000);
        const sorted = [...times].sort((a, b) => a - b);
        const total = times.reduce((a, b) => a + b, 0);
        return {
          gpu,
          buffer: `${canvas.width}x${canvas.height}`,
          fps: Math.round((times.length * 1000) / total),
          p95ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(1)),
          draws: Math.round(draws / times.length),
        };
      },
      [quality, style],
    );
    console.log(name.padEnd(16), JSON.stringify(result));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
