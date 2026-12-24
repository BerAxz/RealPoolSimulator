import { expect, test } from "@playwright/test";
import type { State, Update } from "@rps/protocol";

declare global {
  interface Window {
    seen: Update[];
    jokes: string[];
  }
}
test("VIS-09 los gestos se eligen con el teclado y caminar o apuntar los corta", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("[data-go=bot]");
  await page.click("#begin");
  await page.waitForFunction(() => document.body.classList.contains("locked"));
  const list = page.locator("#emotes"),
    view = page.locator("#view");
  // Every change counts, however briefly it is on screen.
  await page.evaluate(() => {
    window.jokes = [];
    const canvas = document.querySelector<HTMLElement>("#view");
    if (!canvas) throw Error();
    new MutationObserver(() =>
      window.jokes.push(canvas.dataset.emote ?? ""),
    ).observe(canvas, { attributeFilter: ["data-emote"] });
  });
  // With the white in the hand first comes the white.
  await page.keyboard.press("x");
  await expect(list).toBeHidden();
  await expect(page.locator("#tip")).toContainText("deja la bola");
  await expect(async () => {
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.locator("#instructions")).toContainText("Gestos", {
      timeout: 500,
    });
  }).toPass();
  for (const [i, name] of [
    "dance",
    "finger",
    "trousers",
    "chalk",
    "fart",
  ].entries()) {
    await page.keyboard.press("x");
    await expect(list).toBeVisible();
    await expect(list.locator("button")).toHaveCount(5);
    await page.keyboard.press(String(i + 1));
    await expect(list).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.jokes)).toContain(name);
    if (name === "trousers") {
      await page.keyboard.press("w");
      await expect(view).toHaveAttribute("data-emote", "");
    }
  }
  // One key is enough to be back over the cue.
  await page.keyboard.press("e");
  await expect(page.locator("body")).toHaveAttribute("data-mode", "AIMING");
  await expect(view).toHaveAttribute("data-emote", "");
  await page.keyboard.press("x");
  await expect(list).toBeHidden();
});
test("VIS-09 NET-08 el rival en línea recibe el gesto y su fin", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage();
  await a.addInitScript(() => {
    window.seen = [];
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        this.addEventListener("message", (e) =>
          window.seen.push(JSON.parse(e.data)),
        );
      }
    };
  });
  await a.goto("/");
  await a.click("[data-go=online]");
  await a.click("#homeCreate");
  await expect(a.locator("#link")).toHaveValue(/#join=/);
  await b.goto(await a.inputValue("#link"));
  await b.click("#joinRoom");
  await expect(b.locator("#ready")).toBeVisible();
  await b.click("#ready");
  await a.click("#ready");
  const state = () =>
    a.evaluate(
      () =>
        window.seen.filter((m) => m.type === "room.state").at(-1) as
          | State
          | undefined,
    );
  await expect.poll(async () => !!(await state())?.match).toBe(true);
  await b.click("#enter");
  await b.waitForFunction(() => document.body.classList.contains("locked"));
  const before = await state();
  await b.keyboard.press("x");
  await b.keyboard.press("2");
  const last = () =>
    a.evaluate(() => {
      const m = window.seen.filter((m) => m.type === "player.pose").at(-1);
      return m?.type === "player.pose" ? (m.pose.emote?.name ?? null) : null;
    });
  await expect.poll(last).toBe("finger");
  await expect(a.locator("#view")).toHaveAttribute("data-figure", "standing");
  await expect.poll(last).toBeNull();
  // It is only a drawing: the match has not moved.
  expect((await state())?.revision).toBe(before?.revision);
});
