// Compares, pixel by pixel, the frame drawn directly with the one that reuses
// the stored room. They must match, or the picture blinks when the camera
// stops. Exits with 1 if more than 0.02 % of the channels differ.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({
  root: "apps/web",
  server: { port: 0, host: "127.0.0.1", hmr: false },
  logLevel: "silent",
});
await server.listen();
const browser = await chromium.launch({
  args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist"],
});
let worst = 0;
try {
  const page = await browser.newPage();
  await page.route("**/blank", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><canvas id="t" style="position:fixed;inset:0;width:1280px;height:720px"></canvas>',
    }),
  );
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/blank`);
  for (const [style, quality] of [
    ["Cartoon", "Auto"],
    ["Cartoon", "Alto"],
    ["Realista", "Auto"],
    ["Realista", "Bajo"],
  ]) {
    const share = await page.evaluate(
      async ([style, quality]) => {
        if (!window.table) {
          const { environment } = await import("/src/scene.ts");
          const { layout } = await import("/@id/@rps/rules");
          const canvas = document.querySelector("#t");
          const gl = canvas.getContext("webgl2", {
            antialias: true,
            alpha: false,
            preserveDrawingBuffer: true,
          });
          window.table = { scene: environment(canvas, gl), gl, canvas, layout };
        }
        const { scene, gl, canvas, layout } = window.table;
        const balls = layout(42);
        const frame = {
          ...{ from: balls, to: balls, alpha: 1, tick: 1, rest: true },
          ...{ events: [], revision: 1 },
        };
        const view = {
          ...{ eye: [-1.74, 0, 0.88], yaw: 0.127, pitch: -0.318, fov: 62 },
          ...{
            overhead: false,
            grip: "open",
            left: false,
            outfit: 0,
            stick: 0,
          },
        };
        scene.graphics(quality);
        scene.style(style);
        const shots = [];
        for (let i = 0; i < 6; i++) {
          scene.draw(frame, false, view);
          const data = new Uint8Array(canvas.width * canvas.height * 4);
          gl.readPixels(
            ...[0, 0, canvas.width, canvas.height],
            ...[gl.RGBA, gl.UNSIGNED_BYTE, data],
          );
          shots.push(data);
        }
        const [, direct, , , stored] = shots;
        return (
          direct.reduce((n, v, i) => n + (Math.abs(v - stored[i]) > 6), 0) /
          direct.length
        );
      },
      [style, quality],
    );
    worst = Math.max(worst, share);
    console.log(`${style} ${quality}: ${(share * 100).toFixed(3)} %`);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = worst > 0.0002 ? 1 : 0;
