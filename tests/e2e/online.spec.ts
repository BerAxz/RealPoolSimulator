import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { envelope, type State, type Action, type Shot } from "@rps/protocol";

declare global {
  interface Window {
    wire: WebSocket;
    room: State;
    rejects: number;
    connections: number;
    netFrames: number;
  }
}
const read = (p: Page) => p.evaluate(() => window.room);
const wait = (p: Page, rev: number) =>
  p.waitForFunction(
    (r) =>
      window.room?.revision > r && window.room.players.every((m) => m.online),
    rev,
    { timeout: 20000 },
  );
const send = async (p: Page, a: Action) => {
  const s = await read(p);
  await p.evaluate(
    (packet) => window.wire.send(JSON.stringify(packet)),
    envelope(s, a),
  );
  await wait(p, s.revision);
};
test("T-11/12/15/19 dos invitados, rack legal, recuperación y revancha", async ({
  browser,
}) => {
  test.setTimeout(300000);
  const a = await browser.newPage({ viewport: { width: 820, height: 600 } }),
    b = await browser.newPage({ viewport: { width: 820, height: 600 } });
  const errors: string[] = [];
  for (const p of [a, b]) {
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.rejects = window.connections = window.netFrames = 0;
      window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          if (!String(url).endsWith("/ws/v1")) return;
          window.wire = this;
          this.addEventListener("open", () => window.connections++);
          this.addEventListener("message", (e) => {
            const s = JSON.parse(e.data);
            if (s.type === "room.state") window.room = s;
            if (s.type === "error") window.rejects++;
            if (s.type === "physics.snapshot") window.netFrames++;
          });
        }
      };
    });
  }
  await a.goto("/");
  await a.selectOption("#quality", "Bajo", { force: true });
  await a.click("[data-go=online]");
  await a.click("#homeCreate");
  await expect(a.locator("#link")).toHaveValue(/#join=/);
  await a.selectOption("#netBreak", { index: 1 });
  await b.goto(await a.inputValue("#link"));
  await b.selectOption("#quality", "Bajo", { force: true });
  await b.click("#joinRoom");
  await a.waitForFunction(
    () => window.room.players.length === 2 && window.room.players[1]?.online,
  );
  await wait(b, 0);
  await b.evaluate(() => window.wire.send("{"));
  await b.waitForFunction(() => window.rejects === 1);
  await b.click("#ready");
  await a.waitForFunction(() => window.room.players[1]?.ready);
  await a.selectOption("#netGuide", "BASIC");
  await b.waitForFunction(() => window.room.settings.aimGuide === "BASIC");
  expect((await read(b)).players.every((p) => !p.ready)).toBeTruthy();
  await send(a, {
    type: "room.settings",
    settings: {
      ...(await read(a)).settings,
      aimGuide: "EXTENDED",
    },
  });
  await wait(b, (await read(a)).revision - 1);
  await a.click("#ready");
  await b.waitForFunction(() => window.room.players[0]?.ready);
  await b.click("#ready");
  await a.waitForFunction(() => !!window.room.match);
  await expect(b.locator("#overheadCameraEnabled")).toBeChecked();
  await expect(b.locator("#manualAxisExtensionEnabled")).toBeChecked();
  await expect(b.locator("#advanced")).toBeChecked();
  await expect(a.locator("#manualAxisExtensionEnabled")).toBeDisabled();
  const fixture: {
    shots: (Pick<Shot, "cmd" | "body"> & {
      xy: null | [number, number];
    })[];
  } = JSON.parse(readFileSync("fixtures/online-match.json", "utf8"));
  let fouls = 0;
  for (const [i, { cmd, body, xy }] of fixture.shots.entries()) {
    const s = await read(a);
    const p = s.match?.turn === 1 ? a : b;
    if (xy) await send(p, { type: "ball.place", x: xy[0], y: xy[1] });
    const before = await read(p);
    const packet = envelope(before, {
      type: "shot.commit",
      shotId: randomUUID(),
      cmd,
      body,
    });
    await p.evaluate(
      ({ packet, i }) => {
        window.wire.send(JSON.stringify(packet));
        if (i === 0) window.wire.send(JSON.stringify(packet));
      },
      { packet, i },
    );
    if (i === 0) {
      await p.waitForFunction(
        () =>
          window.room.moving && window.rejects === 1 && window.netFrames > 0,
      );
      await p.evaluate(() => window.wire.close());
      await p.waitForFunction(() => window.connections === 2);
    }
    for (const side of [a, b])
      await side.waitForFunction(
        (t) =>
          window.room.turnId > t &&
          !window.room.moving &&
          window.room.players.every((m) => m.online),
        s.turnId,
        { timeout: 30000 },
      );
    const result = await read(a);
    expect(result.turnId).toBe(s.turnId + 1);
    expect((await read(b)).snapshot).toEqual(result.snapshot);
    if (result.match?.hand) fouls++;
    if (i === 1) {
      await b.evaluate(() => window.wire.close());
      await b.waitForFunction(() => window.connections === 2);
      await wait(a, result.revision);
      await wait(b, result.revision);
    }
  }
  expect(fouls).toBeGreaterThan(0);
  expect((await read(a)).match).toMatchObject({
    winner: 1,
    message: "8 legal",
  });
  await expect(b.locator("#title")).toHaveText("Esta vez no");
  await expect(a.locator("#title")).toHaveText("¡Ganaste!");
  await expect(b.locator("#score .chip.down")).not.toHaveCount(0);
  await b.click("#again");
  await a.waitForFunction(() => !window.room.match);
  // Whoever lost breaks. The host may still change it.
  expect((await read(a)).settings.breaker).toBe(2);
  await a.selectOption("#netBreak", { index: 1 });
  await b.waitForFunction(() => window.room.settings.breaker === 1);
  await a.waitForFunction(() => window.room.settings.breaker === 1);
  await a.selectOption("#netGuide", "OFF");
  await b.waitForFunction(() => window.room.settings.aimGuide === "OFF");
  await send(b, { type: "room.ready", ready: true });
  await a.waitForFunction(() => window.room.players[1]?.ready);
  await send(a, { type: "room.ready", ready: true });
  const restart = await read(a);
  expect(restart.snapshot.profile.dynamic).toBe(1);
  await a.click("#enter");
  await a.waitForFunction(() => !!document.pointerLockElement);
  await expect(a.locator("#instructions")).toContainText("Dejarla ahí");
  await a.mouse.down();
  await a.mouse.up();
  await wait(a, restart.revision);
  await a.waitForFunction(() => document.body.dataset.mode === "EXPLORING");
  await a.keyboard.press("e");
  await a.waitForFunction(
    () => document.body.dataset.mode === "AIMING",
    undefined,
    { timeout: 10000 },
  );
  // The other side sees this player bend over the cue.
  await expect(b.locator("#view")).toHaveAttribute("data-figure", "aiming");
  // The length of the stroke must not depend on where the button was.
  await a.mouse.move(410, 238);
  await a.mouse.down();
  await a.mouse.move(410, 550);
  await a.mouse.move(410, 50);
  await a.mouse.up();
  await b.waitForFunction(() => window.room.moving);
  await a.waitForFunction((t) => window.room.turnId === t + 1, restart.turnId);
  await b.waitForFunction((t) => window.room.turnId === t + 1, restart.turnId);
  expect((await read(a)).snapshot).toEqual((await read(b)).snapshot);
  await send(a, { type: "match.resign" });
  await b.waitForFunction(() => window.room.match?.winner === 2);
  await b.evaluate(() =>
    window.wire.send(
      JSON.stringify({
        protocolVersion: window.room.protocolVersion,
        roomId: window.room.roomId,
        matchId: window.room.matchId,
        revision: window.room.revision,
        settingsRevision: window.room.settingsRevision,
        turnId: window.room.turnId,
        action: { type: "room.leave" },
      }),
    ),
  );
  await a.waitForFunction(() => !sessionStorage.getItem("room"));
  expect(errors).toEqual([]);
  await a.close();
  await b.close();
});
