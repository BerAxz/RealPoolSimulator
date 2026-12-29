import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { envelope, type State } from "@rps/protocol";
import { clearStroke, reachable, walkable } from "@rps/shared";
import { powers } from "@rps/physics";
import { expect, test } from "@playwright/test";

// The policy that the published page has, so that the model loads there too.
const policy = /Content-Security-Policy\s+"([^"]+)"/
  .exec(readFileSync("Caddyfile", "utf8"))?.[1]
  ?.replace("{$DOMAIN}", "localhost");

// The first stroke of the bot goes out with a power, as if it had won it.
// What it has to sound like, by the length of each voice in hundredths, and how
// many times: from, to.
const sounds = {
  giant: { 105: [1, 1], 55: [1, 1], 130: [1, 1] },
  tiger: { 105: [1, 1], 200: [1, 1], 80: [1, 1] },
  fire: { 105: [1, 1], 140: [1, 9], 65: [1, 7] },
  ninjas: { 45: [2, 7], 20: [1, 6] },
  kraken: { 230: [1, 1], 95: [2, 7] },
  hole: { 105: [1, 1], 260: [1, 1], 125: [1, 1] },
  // Up to eight that the white breaks, and as many that thaw afterwards.
  ice: { 150: [1, 1], 75: [1, 16] },
  thunder: { 180: [1, 1], 190: [1, 6], 30: [1, 1] },
  fans: { 460: [1, 1], 70: [0, 30] },
  tilt: { 180: [1, 1], 230: [1, 1], 130: [1, 1], 90: [1, 1] },
  tank: { 520: [1, 1], 130: [1, 1], 165: [4, 4], 135: [3, 4] },
} as const;
for (const power of powers)
  test(`VIS-15 REG-15 el poder ${power} se ve, no detiene la partida y deja la escena como estaba`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 960, height: 640 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        /THREE|shader|WebGLProgram|Security Policy/i.test(m.text()) &&
        m.type() === "error"
      )
        errors.push(m.text());
    });
    await page.addInitScript((kind) => {
      const start = AudioBufferSourceNode.prototype.start;
      const heard: number[] = [];
      Object.assign(window, { heard });
      AudioBufferSourceNode.prototype.start = function (...when) {
        if (document.documentElement.dataset.fired)
          heard.push(Math.round((this.buffer?.duration ?? 0) * 100));
        return start.apply(this, when);
      };
      const post = Worker.prototype.postMessage;
      let done = false;
      Worker.prototype.postMessage = function (
        this: Worker,
        data: { shot?: { power?: string } },
        ...rest: never[]
      ) {
        if (data?.shot && !done) {
          done = true;
          data.shot.power = kind;
          document.documentElement.dataset.fired = kind;
        }
        return post.call(this, data, ...rest);
      } as typeof post;
    }, power);
    if (!policy) throw Error("Caddyfile");
    await page.route("/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": policy,
        },
      });
    });
    await page.goto("/");
    await page.selectOption("#quality", "Bajo", { force: true });
    await page.click("[data-go=bot]");
    await page.locator("#modes label", { hasText: "Poderes" }).click();
    for (const label of ["Difícil", "El bot"])
      await page.locator("#sheet .segment label", { hasText: label }).click();
    await page.click("#begin");
    const canvas = page.locator("#view"),
      status = page.locator("#score .status");
    await expect(canvas).toHaveAttribute("data-balls", "29");
    // Eleven powers take the processor alone some 25 s to prepare.
    await expect(canvas).toHaveAttribute("data-show", "ready", {
      timeout: 40000,
    });
    await expect(page.locator("#score")).toContainText("0 de 50");
    await expect(page.locator("html")).toHaveAttribute("data-fired", power);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/power-${power}.png` });
    await expect(status).toContainText("Bolas en juego");
    await expect(status).not.toContainText("Bolas en juego", {
      timeout: 60000,
    });
    // Nothing else after the stroke has these lengths.
    const heard = await page.evaluate(
      () => (window as unknown as { heard: number[] }).heard,
    );
    for (const [length, [from, to]] of Object.entries(sounds[power])) {
      const times = heard.filter((n) => n === Number(length)).length;
      expect(times, length).toBeGreaterThanOrEqual(from);
      expect(times, length).toBeLessThanOrEqual(to);
    }
    expect(errors).toEqual([]);
  });

test("VIS-15 el modelo del tigre se sirve con su licencia", async ({
  page,
}) => {
  await page.goto("/");
  await page.selectOption("#quality", "Bajo", { force: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const model = await page.request.get("/models/tiger.glb");
  expect(model.ok()).toBe(true);
  expect((await model.body()).subarray(0, 4).toString()).toBe("glTF");
  const credit = await page.request.get("/models/LICENSE.txt");
  expect(await credit.text()).toContain("CC BY 4.0");
  expect(errors).toEqual([]);
});

declare global {
  interface Window {
    wire: WebSocket;
    room: State;
    shown: string[];
  }
}
const stroke = (azimuthRad: number, cueSpeedMps: number) => ({
  azimuthRad,
  elevationRad: 0.09,
  tipOffsetXMeter: 0,
  tipOffsetZMeter: 0,
  cueSpeedMps,
  contactModel: "dynamic" as const,
});
test("NET-08 REG-15 dos personas ganan y ven el mismo poder en su sala", async ({
  browser,
}) => {
  const errors: string[] = [];
  const person = async () => {
    const context = await browser.newContext({
        viewport: { width: 820, height: 600 },
      }),
      p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem(
        "rps-visual-v1",
        JSON.stringify({ look: "Cartoon", quality: "Bajo" }),
      );
      window.shown = [];
      window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          if (!String(url).endsWith("/ws/v1")) return;
          window.wire = this;
          this.addEventListener("message", (e) => {
            const s = JSON.parse(e.data);
            if (s.type === "room.state") window.room = s;
            const kind = s.snapshot?.power?.kind;
            if (s.type === "physics.snapshot" && kind) window.shown.push(kind);
          });
        }
      };
    });
    return p;
  };
  const [a, b] = [await person(), await person()];
  await a.goto("/");
  await a.click("[data-go=online]");
  await a.click("#homeCreate");
  await expect(a.locator("#link")).toHaveValue(/#join=/);
  await a.selectOption("#netMode", "powers");
  await a.waitForFunction(() => window.room.settings.mode === "powers");
  await a.selectOption("#netBreak", { index: 1 });
  await b.goto(await a.inputValue("#link"));
  await b.click("#joinRoom");
  await b.waitForFunction(
    () =>
      window.room?.settings.mode === "powers" &&
      window.room.settings.breaker === 1 &&
      window.room.players.length === 2,
  );
  await a.click("#ready");
  await b.waitForFunction(() => window.room.players[0]?.ready);
  await b.click("#ready");
  for (const p of [a, b]) {
    await p.waitForFunction(() => !!window.room.match);
    await expect(p.locator("#view")).toHaveAttribute("data-balls", "29");
    await expect(p.locator("#view")).toHaveAttribute("data-show", "ready");
  }
  const strike = async (azimuthRad: number, cueSpeedMps: number) => {
    const s = await a.evaluate(() => window.room);
    const white = s.snapshot.balls[0]?.p ?? [0, 0, 0];
    await a.evaluate(
      (packet) => window.wire.send(JSON.stringify(packet)),
      envelope(s, {
        type: "shot.commit",
        shotId: randomUUID(),
        body: {
          x: white[0] - 1.04 * Math.cos(azimuthRad),
          y: white[1] - 1.04 * Math.sin(azimuthRad),
        },
        cmd: stroke(azimuthRad, cueSpeedMps),
      }),
    );
    for (const p of [a, b])
      await p.waitForFunction(
        (t) =>
          window.room.turnId > t &&
          !window.room.moving &&
          window.room.players.every((m) => m.online),
        s.turnId,
        { timeout: 60000 },
      );
  };
  const start = await a.evaluate(() => window.room);
  const [x, y] = start.snapshot.balls[0]?.p ?? [0, 0];
  await a.evaluate(
    (packet) => window.wire.send(JSON.stringify(packet)),
    envelope(start, { type: "ball.place", x, y }),
  );
  await a.waitForFunction((n) => window.room.revision > n, start.revision);
  // The rack of this server is always the same and this break pots a ball.
  await strike(-0.068, 6);
  const won = await b.evaluate(() => window.room.match);
  expect(won?.turn).toBe(1);
  expect(won?.scores[0]).toBeGreaterThan(0);
  const power = won?.power;
  expect(powers).toContain(power);
  // Any stroke that the player can make from where the white has stopped.
  const { balls } = (await a.evaluate(() => window.room)).snapshot;
  const white = balls[0]?.p ?? [0, 0, 0];
  const open = Array.from(
    { length: 72 },
    (_, i) => ((i - 35) * Math.PI) / 36,
  ).find((yaw) => {
    const body = {
      x: white[0] - 1.04 * Math.cos(yaw),
      y: white[1] - 1.04 * Math.sin(yaw),
      yaw,
    };
    return (
      walkable(body.x, body.y) &&
      reachable(body, white, yaw) &&
      clearStroke(white, stroke(yaw, 4), balls)
    );
  });
  if (open === undefined) throw Error("Ningún tiro posible");
  await strike(open, 4);
  const ends = await Promise.all(
    [a, b].map((p) =>
      p.evaluate(() => ({
        shown: [...new Set(window.shown)],
        match: window.room.match,
        balls: window.room.snapshot.balls,
      })),
    ),
  );
  expect(ends[0]).toEqual(ends[1]);
  expect(ends[0]?.shown).toEqual([power]);
  expect(ends[0]?.match).toMatchObject({ turn: 2, power: null });
  await b.screenshot({ path: "test-results/power-room.png" });
  expect(errors).toEqual([]);
  for (const p of [a, b]) await p.context().close();
});
