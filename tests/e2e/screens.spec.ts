import { expect, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});
// Lends the keyboard as Chrome does in full screen, and keeps what was asked.
const lend = (page: Page) =>
  page.addInitScript(() => {
    const seen: string[][] = [];
    Object.assign(window, { lent: seen });
    Object.defineProperty(navigator, "keyboard", {
      value: {
        lock: async (keys: string[]) => {
          seen.push(keys);
        },
        unlock() {},
      },
    });
  });
const lent = (page: Page) =>
  page.evaluate(() => (window as unknown as { lent: string[][] }).lent);
const captured = (page: Page) =>
  page.waitForFunction(() => document.body.classList.contains("locked"));

test("UX-01 todos los menús comparten la misma pantalla, sitio y taco animado", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  const places: string[] = [];
  const open = async (button: string, title: string) => {
    await page.click(button);
    await expect(page.locator("#setupTitle")).toHaveText(title);
    await expect(page.locator("#sheet")).toBeVisible();
    // The ball and the cue of the front page follow the chosen option.
    await expect(page.locator("#tabs .eight")).toBeVisible();
    await expect(page.locator("#tabs .stick")).toBeVisible();
    // The entrance ends before measuring.
    await page.waitForFunction(() =>
      ["#tabs", "#sheet", "#screen"].every((id) =>
        document
          .querySelector(id)
          ?.getAnimations()
          .every((a) => a.playState !== "running"),
      ),
    );
    const [tabs, sheet] = await Promise.all(
      ["#tabs", "#sheet"].map((id) => page.locator(id).boundingBox()),
    );
    places.push(
      [tabs?.x, tabs?.y, sheet?.x, sheet?.y, sheet?.width]
        .map((v) => Math.round(v ?? -1))
        .join(),
    );
    await page.click("#closeSetup");
    await expect(page.locator("#sheet")).toBeHidden();
  };
  await open("[data-go=online]", "Jugar online");
  await open("[data-go=bot]", "Contra el bot");
  await open("[data-go=local]", "En este equipo");
  await open("[data-go=style]", "Tacos, bolas y escenarios");
  await open("[data-go=tutorial]", "¿Qué quieres aprender?");
  await open("[data-go=settings]", "Ajustes");
  await open("#me", "Tu cuenta");
  expect(new Set(places).size).toBe(1);
});

test("UX-01 Esc muestra de una vez todo lo que se puede hacer en la partida", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("[data-go=bot]");
  await page.click("#firsts label:nth-child(2)");
  await page.click("#begin");
  await captured(page);
  await page.evaluate(() => document.exitPointerLock());
  // Without another click: going on, the settings and the way out.
  for (const id of ["#enter", "#exit"])
    await expect(page.locator(id)).toBeVisible();
  const pages = ["display", "control", "keys", "player", "cues", "rules"];
  for (const name of pages)
    await expect(page.locator(`#tabs [data-page=${name}]`)).toBeVisible();
  // One of them is already open, and each one opens with a single click.
  await expect(page.locator("#sheet .page:visible")).toHaveCount(1);
  for (const name of pages) {
    await page.click(`#tabs [data-page=${name}]`);
    await expect(page.locator(`#sheet #${name}`)).toBeVisible();
    await expect(page.locator("#sheet .page:visible")).toHaveCount(1);
  }
  await page.click("#enter");
  await captured(page);
  await expect(page.locator("#sheet")).toBeHidden();
});

test("VIS-04 los personajes de alta y baja resolución se eligen, se ven y se recuerdan", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const pieces: string[] = [];
    Object.assign(window, { pieces });
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: [unknown]) {
      const piece = (args[0] as { piece?: string } | undefined)?.piece;
      if (piece) {
        this.addEventListener("message", (e) => {
          if (e.data.piece === piece) pieces.push(piece);
        });
      }
      return send.apply(this, args);
    } as typeof send;
  });
  const made = () =>
    page.evaluate(() => (window as unknown as { pieces: string[] }).pieces);
  const view = page.locator("#view");
  await page.goto("/");
  await expect(view).toHaveAttribute("data-balls", "16");
  await page.click("[data-go=settings]");
  await page.click("#tabs [data-page=player]");
  const portrait = page.locator("#players img").first();
  const choose = (name: string) =>
    page.locator("#sheet #player .segment button", { hasText: name }).click();
  await choose("Baja resolución");
  await expect(view).toHaveAttribute("data-figures", "low");
  await expect(portrait).toHaveAttribute("src", "/players/0.webp");
  await choose("Alta resolución");
  await expect(view).toHaveAttribute("data-figures", "high");
  await expect(portrait).toHaveAttribute("src", "/players/high-0.webp");
  await expect
    .poll(() => portrait.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(200);
  // The same choice is in the graphics page, and a reload keeps it.
  await expect(page.locator("#figures")).toHaveValue("high");
  await page.reload();
  await expect(view).toHaveAttribute("data-figures", "high");
  await page.click("[data-go=bot]");
  await page.click("#firsts label:nth-child(2)");
  await page.click("#begin");
  await captured(page);
  await expect
    .poll(made, { timeout: 60000 })
    .toEqual(expect.arrayContaining(["fine-upper", "fine-lower"]));
  await expect(view).toHaveAttribute("data-figure", /./);
  // Back to the simple ones in the middle of the match.
  await page.evaluate(() => document.exitPointerLock());
  await page.click("#tabs [data-page=display]");
  await page
    .locator("#sheet #display .segment button", { hasText: "Baja resolución" })
    .click();
  await expect(view).toHaveAttribute("data-figures", "low");
  await expect.poll(made).toContain("body");
  expect(errors).toEqual([]);
});

test("RNF-07 jugar pide la pantalla completa y el teclado, y Ctrl + W se queda en el juego", async ({
  page,
}) => {
  await lend(page);
  await page.goto("/");
  await page.click("[data-go=train]");
  await page.click("#enter");
  await captured(page);
  await page.waitForFunction(() => !!document.fullscreenElement);
  await expect.poll(async () => (await lent(page)).at(-1)).toBeTruthy();
  const keys = (await lent(page)).at(-1);
  expect(keys).toEqual(expect.arrayContaining(["KeyW", "KeyZ", "Escape"]));
  // Walking while crouched is only movement: nothing closes and nothing warns.
  await page.keyboard.down("ControlLeft");
  await expect(page.locator("#tip")).not.toContainText("Ctrl + W");
  const kept = await page.evaluate(() => {
    const e = new KeyboardEvent("keydown", {
      code: "KeyW",
      key: "w",
      ctrlKey: true,
      cancelable: true,
      bubbles: true,
    });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(kept).toBe(true);
  await page.keyboard.up("ControlLeft");
  // Esc no longer belongs to the browser either: it pauses.
  await page.keyboard.press("Escape");
  await expect(page.locator("#sheet")).toBeVisible();
});

test("RNF-07 sin pantalla completa avisa de Ctrl + W y el navegador pregunta antes de cerrar", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  await page.click("[data-go=settings]");
  await page.click("#tabs [data-page=control]");
  await page.click("#sheet label.switch:has(#immersive)");
  await expect(page.locator("#immersive")).not.toBeChecked();
  await page.click("#closeSetup");
  await page.click("[data-go=train]");
  await page.click("#enter");
  await captured(page);
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await page.keyboard.press("ControlLeft");
  await expect(page.locator("#tip")).toContainText("Agáchate con Z");
  let asked = "";
  page.on("dialog", async (dialog) => {
    asked = dialog.type();
    await dialog.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => asked).toBe("beforeunload");
  expect(page.isClosed()).toBe(false);
  // The match is still there.
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
});
