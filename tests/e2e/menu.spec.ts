import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 640 });
});
test("UX el menú muestra la bola y el taco, golpea y abre la partida elegida", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const bot = page.locator("[data-go=bot]");
  const ball = page.locator("#orb");
  await expect(ball).toBeVisible();
  await bot.hover();
  await expect(bot).toHaveClass(/aimed/);
  // It stops beside the option that is pointed at.
  await expect
    .poll(async () => {
      const [a, b] = await Promise.all([ball.boundingBox(), bot.boundingBox()]);
      return a && b ? Math.abs(a.y + a.height / 2 - b.y - b.height / 2) : 999;
    })
    .toBeLessThan(3);
  // Record how far over the letters the ball goes, and if the cue is seen.
  await page.evaluate(() => {
    const sample = () => {
      const ball = document.querySelector("#orb")?.getBoundingClientRect();
      const word = document
        .querySelector("[data-go=bot] b")
        ?.getBoundingClientRect();
      const { dataset } = document.body;
      if (ball?.width && word)
        dataset.passed = String(
          Math.max(Number(dataset.passed ?? -9999), ball.right - word.right),
        );
      if (document.querySelector("#choices.struck .bumped"))
        dataset.bumped = "true";
      requestAnimationFrame(sample);
    };
    sample();
  });
  await bot.click();
  await expect(page.locator("#setup")).toBeVisible();
  await expect(page.locator("#setupTitle")).toHaveText("Contra el bot");
  expect(
    Number(await page.evaluate(() => document.body.dataset.passed)),
  ).toBeGreaterThan(0);
  await expect(page.locator("body")).toHaveAttribute("data-bumped", "true");
  // Inside there is no ball waiting: only words.
  await expect(ball).toBeHidden();
  await expect(page.locator("#tabs .eight")).toBeHidden();
  await page.locator(".forBot label", { hasText: "Difícil" }).click();
  // Everything of the match is on the same page, without other tabs.
  await expect(page.locator("#tabs [data-page]:visible")).toHaveCount(0);
  await expect(page.locator("#kit .kitCard")).toHaveCount(4);
  await page.click("#kit [data-kit=cues] .face");
  await page.click("#cues [aria-label='Taco anterior']");
  await expect(page.locator("#cues .cuePick output")).toHaveText("Damasco");
  await expect(page.locator("#kit [data-kit=cues]")).toContainText("Damasco");
  await page.click("#kit [data-kit=places] .face");
  await expect(page.locator("#cues")).toBeHidden();
  await page.click("#venues [data-value=sotano]");
  await page.click("#begin");
  await expect(page.locator("#home")).toBeHidden();
  await expect(page.locator("#score")).toContainText("Bot difícil");
  await expect(page.locator("#view")).toHaveAttribute("data-venue", "sotano");
  await page.waitForFunction(() => !!document.pointerLockElement);
  await page.evaluate(() => document.exitPointerLock());
  // The match waits behind the menu and can be resumed.
  await page.click("#exit");
  await expect(page.locator("#home")).toBeVisible();
  await page.click("#resume");
  await expect(page.locator("#score")).toContainText("Bot difícil");
  // Nothing in the game speaks of a simulator or a laboratory.
  await expect(page.locator("#lab")).toBeHidden();
  await expect(page.locator("#homeLab")).toBeHidden();
  expect(await page.locator("body").innerText()).not.toMatch(
    /simula|laboratorio|diagn|m\/s/i,
  );
  expect(errors).toEqual([]);
});
test("RNF-07 teclado, movimiento reducido y estilo recordado sin tocar la física", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?lab");
  await page.focus("[data-go=online]");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-go=local]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#setupTitle")).toHaveText("En este equipo");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).toBeHidden();
  const run = async (style: string, venue: string, balls: string) => {
    await page.selectOption("#look", style, { force: true });
    await page.selectOption("#venue", venue, { force: true });
    await page.selectOption("#ballSet", balls, { force: true });
    await page.reload();
    await expect(page.locator("#look")).toHaveValue(style);
    await expect(page.locator("#view")).toHaveAttribute("data-venue", venue);
    await expect(page.locator("#view")).toHaveAttribute("data-set", balls);
    await page.click("#homeLab");
    await page.selectOption("#quality", "Bajo", { force: true });
    await page.selectOption("#scenario", "Tronera lateral");
    await page.click("#debug");
    await page.click("#play");
    await expect(page.locator("#play")).toContainText("Repetir", {
      timeout: 20000,
    });
    // The last picture may come after the button on a machine without a GPU.
    await expect(page.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/);
    await expect(page.locator("#view")).toHaveAttribute("data-rest", "true");
    const events = await page.locator("#events").textContent();
    const tick = await page.locator("#view").getAttribute("data-tick");
    await page.reload();
    return [events, tick];
  };
  expect(await run("Cartoon", "arena", "dragon")).toEqual(
    await run("Realista", "club", "clasicas"),
  );
});

test("VIS-11/12/14 el taco, las bolas y el escenario se eligen en el menú y se recuerdan", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.selectOption("#quality", "Bajo", { force: true });
  await page.click("[data-go=style]");
  await expect(page.locator("#sticks button")).toHaveCount(18);
  await expect(page.locator("#ballSets button")).toHaveCount(8);
  await expect(page.locator("#venues button")).toHaveCount(4);
  const view = page.locator("#view");
  await page.click("#tabs [data-page=places]");
  for (const venue of ["arena", "sotano", "club", "azotea"]) {
    const card = page.locator(`#venues [data-value=${venue}]`);
    await card.click();
    await expect(card).toHaveAttribute("aria-checked", "true");
    await expect(view).toHaveAttribute("data-venue", venue);
  }
  await page.click("#tabs [data-page=balls]");
  for (const set of ["television", "granito", "galaxia", "marmol"]) {
    const card = page.locator(`#ballSets [data-value=${set}]`);
    await card.click();
    await expect(card).toHaveAttribute("aria-checked", "true");
    await expect(view).toHaveAttribute("data-set", set);
  }
  await page.screenshot({ path: "test-results/menu-balls.png" });
  await page.click("#tabs [data-page=cues]");
  // One of those carved in relief, and then a painted one.
  await page.locator("#sticks button", { hasText: "Celta" }).click();
  await expect(page.locator("#stick")).toHaveValue("13");
  await page.locator("#sticks button", { hasText: "Galaxia" }).click();
  await page.screenshot({ path: "test-results/menu-style.png" });
  await page.reload();
  await expect(view).toHaveAttribute("data-venue", "azotea");
  await expect(view).toHaveAttribute("data-set", "marmol");
  await expect(page.locator("#stick")).toHaveValue("3");
  await expect(view).toHaveAttribute("data-balls", "16");
  // What used to be optional is on for whoever never chose.
  for (const id of [
    "#advanced",
    "#overheadCameraEnabled",
    "#manualAxisExtensionEnabled",
  ])
    await expect(page.locator(id)).toBeChecked();
  expect(errors).toEqual([]);
});

test("VIS-04/11/12 recorrido, visor de taco y selección compartida de personaje", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.selectOption("#quality", "Bajo", { force: true });
  const movie = page.locator("#tour");
  await expect(movie).not.toHaveAttribute("src", /.+/);
  await page.click("[data-go=bot]");
  await page.click("#kit [data-kit=places] .face");
  await page.click("#venues [data-value=arena]");
  await expect(movie).toHaveAttribute("poster", "/tours/arena.webp");
  await expect(movie).not.toHaveAttribute("src", /.+/);
  await page.click("#kit [data-kit=player] .face");
  await page.click("#players [data-value='2']");
  await expect(page.locator("#outfit")).toHaveValue("2");
  await page.click("#kit [data-kit=cues] .face");
  const cue = page.locator("#sheet .cue3d");
  const pixels = () => cue.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect(cue).toHaveAttribute("width", "800");
  const start = await pixels();
  await cue.press("ArrowRight");
  await expect.poll(pixels).not.toBe(start);
  const roll = await pixels();
  await cue.press("Enter");
  await expect.poll(pixels).not.toBe(roll);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.click("#kit [data-kit=places] .face");
  await expect
    .poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0);
  await page.click("#tourToggle");
  await expect(movie).toHaveJSProperty("paused", true);
  await page.click("#tourToggle");
  await expect(movie).toHaveJSProperty("paused", false);
  await page.click("#closeSetup");
  await expect(movie).toHaveJSProperty("paused", true);
  await page.click("[data-go=settings]");
  await page.click("[data-page=player]");
  await expect(page.locator("#players [data-value='2']")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.click("#players [data-value='3']");
  await page.click("[data-page=control]");
  await expect(page.locator("#sensitivity")).toBeVisible();
  await page.click("[data-page=rules]");
  await expect(page.locator("#advanced")).toBeVisible();
  await page.click("#closeSetup");
  await page.reload();
  await expect(page.locator("#outfit")).toHaveValue("3");
  expect(errors).toEqual([]);
});
test("UX-02 el golpe se ajusta al ratón desde el menú principal y se vuelve a él", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("[data-go=settings]");
  await page.click("#tabs [data-page=control]");
  await page.click("#calibrate");
  await page.waitForFunction(() => !!document.pointerLockElement);
  for (let i = 1; i < 4; i++) {
    await expect(page.locator("#tip")).toContainText(`${i} de 3`);
    await page.mouse.move(480, 320);
    await page.mouse.down();
    await page.mouse.move(480, 600, { steps: 4 });
    await page.mouse.move(480, 60, { steps: 6 });
    await page.mouse.up();
  }
  await page.waitForFunction(() => !document.pointerLockElement);
  await expect(page.locator("#control")).toBeVisible();
  await expect(page.locator("#closeSetup")).toBeVisible();
  await page.click("#closeSetup");
  await expect(page.locator("[data-go=bot]")).toBeVisible();
});

test("NET-16 el menú dice cuántas personas hay en línea y cuántas buscan en cada modo", async ({
  page,
}) => {
  await page.route("/api/v1/lobby", (route) =>
    route.fulfill({
      json: { online: 7, searching: { nine: 2, any: 1 } },
    }),
  );
  await page.goto("/");
  await expect(page.locator("#online")).toHaveText("7 en línea");
  await expect(page.locator("#seeking")).toHaveText("3 buscando partida");
  await page.click("[data-go=online]");
  const nine = page.locator("#quick .segment button", { hasText: "Bola 9" });
  await expect(nine).toContainText("2 buscando");
  await expect(
    page.locator("#quick .segment button", { hasText: "Snooker" }),
  ).toHaveText("Snooker");
});
