// T-23. Observe the real worker boundary without changing its messages.
import { chromium } from "playwright";
import { preview } from "vite";
import { createHash } from "node:crypto";
import { cpus } from "node:os";
const server = await preview({
  root: "apps/web",
  preview: { host: "127.0.0.1", port: 4187, strictPort: true },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 840, height: 580 } });
  await page.addInitScript(() => {
    // The synthetic gesture assumes 1 mm per unit.
    localStorage.setItem(
      "rps-controls-v1",
      JSON.stringify({ gain: 0.001, revision: 2 }),
    );
    window.traces = [];
    window.delays = [];
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", ({ data }) => {
          if (data.paths) {
            window.delays.push(performance.now() - this.start);
            return;
          }
          if (!this.current) return;
          this.current.events.push(...data.events);
          if (data.rest) {
            window.traces.push({
              ...this.current,
              tick: data.tick,
              balls: data.to,
            });
            this.current = null;
          }
        });
      }
      postMessage(data, ...args) {
        if (data.level) this.start = performance.now();
        if (data.shot) this.current = { cmd: data.shot.cmd, events: [] };
        super.postMessage(data, ...args);
      }
    };
  });
  await page.goto("http://127.0.0.1:4187");
  await page.click("[data-go=train]");
  await page.click("#menu");
  await page.selectOption("#exercise", { label: "Recto · posición" });
  const hashes = new Set();
  for (const quality of ["Bajo", "Medio", "Alto", "Ultra"]) {
    for (const level of ["OFF", "BASIC", "EXTENDED"]) {
      const n = await page.evaluate(() => window.traces.length);
      if (n) await page.click("#undo");
      await page.selectOption("#guide", level);
      await page.evaluate((q) => {
        const s = document.querySelector("#quality");
        s.value = q;
        s.dispatchEvent(new Event("change"));
      }, quality);
      await page.click("#enter");
      await page.waitForFunction(
        () =>
          !!document.pointerLockElement &&
          document.body.classList.contains("locked"),
      );
      await page.keyboard.press("e");
      await page.waitForFunction(
        (n) =>
          document.body.dataset.mode === "AIMING" &&
          Number(document.querySelector("#view").dataset.guides || 0) === n,
        level === "OFF" ? 0 : level === "BASIC" ? 1 : 3,
      );
      await page.evaluate(() => {
        function sample(type, dy, time) {
          const e = new MouseEvent(type, { buttons: 1, movementY: dy });
          Object.defineProperty(e, "timeStamp", { value: time });
          document.dispatchEvent(e);
        }
        sample("mousedown", 0, 1);
        sample("mousemove", 5, 11);
        for (let i = 1; i <= 11; i++) sample("mousemove", -5, 11 + 12.5 * i);
        sample("mouseup", 0, 160);
      });
      await page.keyboard.down("Alt");
      await page.mouse.move(220, 280);
      await page.keyboard.up("Alt");
      await page.waitForFunction((count) => window.traces.length > count, n);
      await page.evaluate(() => document.exitPointerLock());
      const trace = await page.evaluate(() => window.traces.at(-1));
      if (!trace.events.some((e) => e.type === "ball"))
        throw Error("No object contact");
      const hash = createHash("sha256")
        .update(JSON.stringify(trace))
        .digest("hex");
      hashes.add(hash);
      console.log(quality, level, trace.tick, hash);
    }
  }
  const times = (await page.evaluate(() => window.delays)).sort(
    (a, b) => a - b,
  );
  console.log({
    cpu: cpus()[0].model,
    browser: browser.version(),
    samples: times.length,
    p95ms: times[Math.ceil(times.length * 0.95) - 1],
  });
  if (hashes.size !== 1) throw Error("T-23 divergence");
} finally {
  await browser.close();
  await server.close();
}

// Isolate solver time from the browser frame and message queues.
const { PhysicsWorld, ball } = await import("@rps/physics");
const { predict } = await import("@rps/prediction");
for (const w of [
  new PhysicsWorld([ball(0, -0.68, 0), ball(1, -0.34, 0)]),
  PhysicsWorld.create({}, 42),
]) {
  const state = w.snapshot(),
    times = [];
  for (let i = 0; i < 100; i++) {
    const t = performance.now();
    predict({
      state,
      level: "EXTENDED",
      revision: i,
      cmd: {
        cueSpeedMps: 2,
        azimuthRad: (i - 50) * 0.0005,
        elevationRad: Math.PI / 36,
        contactModel: "supported",
      },
    });
    times.push(performance.now() - t);
  }
  console.log({
    node: process.version,
    balls: state.balls.length,
    samples: times.length,
    p95ms: times.sort((a, b) => a - b)[94],
  });
}
