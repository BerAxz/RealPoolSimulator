import { expect, test } from "@playwright/test";

test("NET-09/10 un espectador mira y raya, otro lo ve y los jugadores no", async ({
  browser,
}) => {
  // The total only: with two cores four scenes need more than 100 s to draw.
  test.setTimeout(240000);
  const errors: string[] = [];
  const open = async () => {
    const p = await browser.newPage({ viewport: { width: 640, height: 480 } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(20000);
    // Four scenes at once are a lot for a machine without a GPU.
    await p.addInitScript(() =>
      localStorage.setItem(
        "rps-visual-v1",
        JSON.stringify({ look: "Cartoon", quality: "Bajo" }),
      ),
    );
    return p;
  };
  const [a, b, v, w] = [await open(), await open(), await open(), await open()];
  // Everything the server sends to the first player.
  const heard: string[] = [];
  a.on("websocket", (ws) =>
    ws.on("framereceived", (f) => heard.push(String(f.payload))),
  );
  await a.goto("/");
  await a.click("[data-go=online]");
  // The place belongs to the match, whatever each one had chosen.
  await a.click("#tabs [data-page=places]");
  await a.click("#venues [data-value=arena]");
  await a.click("#tabs [data-page=balls]");
  await a.click("#ballSets [data-value=television]");
  await a.click("#tabs [data-page=quick]");
  await a.click("#homeCreate");
  await expect(a.locator("#link")).toHaveValue(/#join=/);
  await a.selectOption("#netMode", "nine");
  await expect(a.locator("#goal")).toContainText("Gana quien mete la 9");
  await a.selectOption("#netBreak", { index: 1 });
  await b.goto(await a.inputValue("#link"));
  await b.click("#joinRoom");
  await expect(a.locator("#roster")).toContainText("Invitado · Sin confirmar");
  for (const p of [a, b]) {
    await expect(p.locator("#view")).toHaveAttribute("data-venue", "arena");
    await expect(p.locator("#view")).toHaveAttribute("data-set", "television");
  }
  await expect(b.locator("#netVenue")).toBeDisabled();
  await expect(b.locator("#netBalls")).toBeDisabled();
  await b.screenshot({ path: "test-results/lobby.png" });
  await a.selectOption("#netVenue", "azotea");
  await a.selectOption("#netBalls", "campeonato");
  // Each one takes the cue they like, and the other sees it.
  await b.click("#tabs [data-page=cues]");
  await b.click("#sheet [aria-label='Taco siguiente']");
  await b.click("#sheet [aria-label='Taco siguiente']");
  await expect(b.locator("#sheet .cuePick output")).toHaveText("Fuego");
  await expect(a.locator("#sheet .cuePick output")).toHaveText("Clásico");
  await expect
    .poll(() => heard.some((m) => /"player\.pose".*"stick":2/.test(m)))
    .toBe(true);
  await b.click("#tabs [data-page=net]");
  const link = await a.inputValue("#watchLink");
  expect(link).toMatch(/#watch=[0-9A-F]{10}$/);
  for (const p of [v, w]) {
    await p.goto(link);
    await expect(p.locator("#joinRoom")).toBeHidden();
    await p.click("#watchRoom");
    await expect(p.locator("#board")).toBeVisible();
    await expect(p.locator("#desk")).toBeHidden();
  }
  for (const p of [a, b, v, w]) {
    await expect(p.locator("#view")).toHaveAttribute("data-venue", "azotea");
    await expect(p.locator("#view")).toHaveAttribute("data-set", "campeonato");
  }
  await expect(a.locator("#crowd")).toContainText("2");
  await expect(v.locator("#boardHint")).toContainText("Esperando");
  await a.click("#ready");
  await expect(b.locator("#roster")).toContainText("(tú)");
  await expect(b.locator("#roster")).toContainText("· Listo");
  await b.click("#ready");
  await expect(v.locator("#score")).toBeVisible();
  await expect(v.locator("#score .status [data-id='1']")).toBeVisible();
  // Online tables have every aid that used to be optional.
  for (const id of ["#advanced", "#overheadCameraEnabled"])
    await expect(a.locator(id)).toBeChecked();
  await v.locator("#inks button").nth(2).click();
  await v.mouse.move(250, 230);
  await v.mouse.down();
  await v.mouse.move(330, 260, { steps: 12 });
  await v.mouse.move(400, 220, { steps: 12 });
  await v.mouse.up();
  await expect(w.locator("#view")).toHaveAttribute("data-ink", /^[1-9]/);
  await v.screenshot({ path: "test-results/spectator.png" });
  // Everybody reads the players. Those who look on only read each other.
  const write = async (p: typeof a, text: string) => {
    await p.fill("#say", text);
    await p.press("#say", "Enter");
  };
  await write(a, "¡suerte! <i>");
  for (const p of [a, b, v, w])
    await expect(p.locator("#messages")).toContainText("¡suerte! <i>");
  await expect(a.locator("#messages .own")).toHaveCount(1);
  await expect(b.locator("#messages .own")).toHaveCount(0);
  await write(v, "va por la banda");
  await expect(w.locator("#messages")).toContainText("va por la banda");
  await b.screenshot({ path: "test-results/chat.png" });
  // The player also writes without letting go of the mouse.
  await a.click("#enter");
  await a.waitForFunction(() => document.body.classList.contains("locked"));
  await a.keyboard.press("Enter");
  await expect(a.locator("#say")).toBeFocused();
  await a.keyboard.type("veo la 1");
  await a.keyboard.press("Enter");
  await expect(a.locator("#say")).not.toBeFocused();
  await expect(b.locator("#messages")).toContainText("veo la 1");
  expect(await a.evaluate(() => !!document.pointerLockElement)).toBe(true);
  await a.evaluate(() => document.exitPointerLock());
  expect(heard.some((m) => m.includes("va por la banda"))).toBe(false);
  await v.click("#erase");
  await expect(w.locator("#view")).toHaveAttribute("data-ink", "0");
  await expect(a.locator("#view")).toHaveAttribute("data-ink", "0");
  expect(heard.some((m) => m.includes("room.viewers"))).toBe(true);
  expect(heard.some((m) => m.includes("ink."))).toBe(false);
  // Its part is over: one scene less for the rest of the test.
  await w.click("#quit");
  await w.waitForFunction(() => !sessionStorage.getItem("room"));
  await expect(a.locator("#crowd")).toContainText("1");
  await w.close();
  // Walking around the room and back to the drawing board.
  await v.click("#walk");
  await v.waitForFunction(() => document.body.classList.contains("locked"));
  await expect(v.locator("#board")).toBeHidden();
  await v.keyboard.press("e");
  await expect(v.locator("body")).toHaveAttribute("data-mode", "BALLS_MOVING");
  await v.evaluate(() => document.exitPointerLock());
  await expect(v.locator("#board")).toBeVisible();
  await expect(a.locator("#score")).toBeVisible();
  expect(errors).toEqual([]);
  for (const p of [a, b, v]) await p.close();
});
