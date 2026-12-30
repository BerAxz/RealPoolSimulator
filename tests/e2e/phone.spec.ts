import {
  type Browser,
  type CDPSession,
  devices,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { grain, lane } from "../../apps/web/src/player/pad.js";
import { defaults } from "../../apps/web/src/player/control.js";

const sideways = devices["Pixel 7 landscape"],
  upright = devices["iPhone 13"];
test.use(sideways);
// The picture is not what is tested here, and it is drawn without a GPU.
const plain = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem("rps-visual-v1", '{"quality":"Bajo"}'),
  );
test.beforeEach(({ page }) => plain(page));

// Real touches of the browser, several at once and each with its own time, so
// that a slow machine does not change how fast the finger went.
async function hand(page: Page) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const down = new Map<number, { x: number; y: number; id: number }>();
  let clock = Date.now() / 1000;
  const send = (type: "touchStart" | "touchMove" | "touchEnd") =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: [...down.values()],
      timestamp: clock,
    });
  const at = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw Error(`${selector} is not on screen`);
    return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
  };
  const put = async (id: number, x: number, y: number) => {
    const type = down.has(id) ? "touchMove" : "touchStart";
    if (type === "touchStart") clock = Math.max(clock, Date.now() / 1000);
    down.set(id, { x, y, id });
    await send(type);
  };
  const lift = async (id: number) => {
    down.delete(id);
    await send("touchEnd");
  };
  const tap = async (selector: string) => {
    const { cx, cy } = await at(selector);
    await put(9, cx, cy);
    await lift(9);
  };
  // Draws the cue back and pushes it at so many pixels each millisecond.
  const strike = async (back: number, pace: number) => {
    const { cx, y: top } = await at("#strike .lane");
    let y = top + 40;
    await put(7, cx, y);
    for (const step of Array(back / 10).fill(10)) {
      clock += 0.016;
      y += step;
      await put(7, cx, y);
    }
    clock += 0.1;
    await put(7, cx, y);
    while (y > top - 30) {
      clock += 0.008;
      y -= 8 * pace;
      await put(7, cx, y);
    }
    await lift(7);
  };
  return { put, lift, tap, at, strike };
}
const mode = (page: Page, name: string | RegExp) =>
  expect(page.locator("body")).toHaveAttribute("data-mode", name);
const playing = (page: Page) =>
  page.waitForFunction(() => document.body.classList.contains("locked"));
async function practise(page: Page) {
  await page.goto("/");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  await page.locator("[data-go=train]").tap();
  await page.locator("#enter").tap();
  await playing(page);
}

test("RF-02, RF-09 y RF-16 en un teléfono se camina, se mira, se apunta y se golpea con los dedos", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await practise(page);
  // Nothing was asked of a mouse, and nothing speaks of keys.
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false);
  await expect(page.locator("#instructions")).toBeEmpty();
  await expect(page.locator("#joystick")).toBeVisible();
  await expect(page.locator("#strike")).toBeHidden();
  await expect(page.locator("#tip")).toContainText("Camina con la palanca");
  const h = await hand(page);
  // One thumb walks while the other turns the view.
  const stick = await h.at("#joystick > i");
  await h.put(1, stick.cx, stick.cy);
  await h.put(1, stick.cx + 48, stick.cy);
  await expect(page.locator("#joystick > i")).toHaveClass(/on/);
  await h.put(2, 430, 120);
  for (let i = 1; i <= 8; i++) await h.put(2, 430 - 6 * i, 120);
  await h.lift(2);
  await h.put(1, stick.cx - 48, stick.cy);
  await h.lift(1);
  await expect(page.locator("#joystick > i")).not.toHaveClass(/on/);
  // Back to the start, to know what is in front.
  await h.tap("#stop");
  await expect(page.locator("#sheet")).toBeVisible();
  await page.locator("#exercise").selectOption({ index: 2 }, { force: true });
  await page.locator("#enter").tap();
  await playing(page);
  await h.tap("#acts [data-icon=aim]");
  await mode(page, "AIMING");
  await expect(page.locator("#joystick")).toBeHidden();
  await expect(page.locator("#strike")).toBeVisible();
  // Lets go before the ball: no shot.
  const { cx, y: top } = await h.at("#strike .lane");
  await h.put(3, cx, top + 40);
  await h.put(3, cx, top + 90);
  await h.put(3, cx, top + 130);
  await mode(page, "STROKING");
  await h.lift(3);
  await mode(page, "AIMING");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "0");
  // The point where to hit, by tapping and by dragging, and the tilt.
  const point = () =>
    page
      .locator("#point")
      .evaluate((n) => [
        Number.parseFloat((n as HTMLElement).style.left),
        Number.parseFloat((n as HTMLElement).style.top),
      ]);
  const white = await h.at("#white");
  await h.put(4, white.cx, white.cy + 12);
  await h.lift(4);
  await expect.poll(async () => (await point())[1]).toBeCloseTo(61.1, 0);
  await h.put(4, white.cx, white.cy);
  await h.put(4, white.cx + 10, white.cy);
  await h.put(4, white.cx + 20, white.cy);
  await h.lift(4);
  await expect.poll(async () => (await point())[0]).toBeGreaterThan(52);
  await h.put(4, white.cx, white.cy);
  await h.lift(4);
  await expect.poll(point).toEqual([50, 50]);
  for (let i = 0; i < 4; i++) await h.tap("#tilt button:first-child");
  await expect(page.locator("#degrees")).toContainText("7°");
  for (let i = 0; i < 4; i++) await h.tap("#tilt button:last-child");
  await expect(page.locator("#degrees")).toContainText("5°");
  // The speed of the finger, and nothing else, is that of the cue.
  await h.strike(100, 0.8);
  await expect(page.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/);
  await expect(page.locator("#view")).toHaveAttribute("data-rest", "true", {
    timeout: 60000,
  });
  const speed = Number(await page.locator("#view").getAttribute("data-speed"));
  expect(speed).toBeCloseTo(0.8 * 1000 * grain * defaults.gain, 1);
  expect(grain * defaults.gain * lane).toBeCloseTo(0.35);
  // Back to before the shot, with a button.
  await h.tap("#acts [data-icon=back]");
  await expect(page.locator("#view")).toHaveAttribute("data-tick", "0");
  await mode(page, "EXPLORING");
  expect(errors).toEqual([]);
});

test("UX-02 en un teléfono la pausa se abre con su botón y con el gesto de volver, sin perder la partida", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[data-go=bot]").tap();
  await page.locator("#firsts label:nth-child(2)").tap();
  await page.locator("#begin").tap();
  await playing(page);
  const h = await hand(page);
  // The white follows the view until it is left.
  await h.tap("#acts [data-icon=done]");
  await expect(page.locator("#acts [data-icon=aim]")).toBeVisible();
  await h.tap("#acts [data-icon=above]");
  await expect(page.locator("#joystick")).toBeHidden();
  await h.tap("#acts [data-icon=above]");
  await expect(page.locator("#joystick")).toBeVisible();
  await h.tap("#acts [data-icon=joke]");
  await page.locator("#emotes button").first().tap();
  await expect(page.locator("#view")).toHaveAttribute("data-emote", /./);
  // Walking ends the joke at once.
  const stick = await h.at("#joystick > i");
  await h.put(1, stick.cx, stick.cy);
  await h.put(1, stick.cx, stick.cy + 40);
  await expect(page.locator("#view")).toHaveAttribute("data-emote", "");
  await h.lift(1);
  await h.tap("#stop");
  await expect(page.locator("#title")).toHaveText("Pausa");
  await expect(page.locator("#pad")).toBeHidden();
  await page.locator("#tabs [data-page=keys]").tap();
  await expect(page.locator("#keys")).toContainText("Palanca");
  await expect(page.locator("#keys")).not.toContainText("W");
  await page.locator("#enter").tap();
  await playing(page);
  await page.goBack();
  await expect(page.locator("#title")).toHaveText("Pausa");
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  await page.locator("#enter").tap();
  await playing(page);
});

test("UX-02 el golpe se ajusta al dedo desde el menú principal y se vuelve a él", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[data-go=settings]").tap();
  await page.locator("#tabs [data-page=control]").tap();
  await expect(page.locator("#gainValue")).toHaveText("100 %");
  await page.locator("#calibrate").tap();
  await playing(page);
  const h = await hand(page);
  for (const [i, pace] of [0.4, 0.8, 1.6].entries()) {
    await expect(page.locator("#tip")).toContainText(`${i + 1} de 3`);
    await h.strike(100, pace);
  }
  await expect(page.locator("#control")).toBeVisible();
  await expect(page.locator("#gainValue")).not.toHaveText("100 %");
  // Right after so quick a stroke, the browser may take a tap as what stops the
  // movement of the finger, and then it is not a click.
  await expect(async () => {
    await page.locator("#closeSetup").tap({ timeout: 1000 });
    await expect(page.locator("[data-go=bot]")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

for (const [name, device] of [
  ["horizontal", sideways],
  ["vertical", upright],
  [
    "horizontal pequeño",
    { ...sideways, viewport: { width: 667, height: 331 } },
  ],
  ["vertical pequeño", { ...upright, viewport: { width: 360, height: 560 } }],
] as const)
  test(`UX-01 los menús y los controles caben en un teléfono ${name}`, async ({
    browser,
  }) => {
    const { defaultBrowserType: _, ...options } = device;
    const context = await browser.newContext({ ...options });
    const page = await context.newPage();
    await plain(page);
    await page.goto("/");
    await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
    const { width, height } = device.viewport;
    const fits = async (selector: string) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw Error(`${selector} is not on screen`);
      expect(box.x, selector).toBeGreaterThanOrEqual(-1);
      expect(box.y, selector).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 1);
      expect(box.y + box.height, selector).toBeLessThanOrEqual(height + 1);
      return box;
    };
    for (const place of [
      "online",
      "bot",
      "local",
      "style",
      "tutorial",
      "settings",
    ]) {
      await page.locator(`[data-go=${place}]`).tap();
      await expect(page.locator("#sheet")).toBeVisible();
      await page.waitForFunction(() =>
        document
          .querySelector("#screen")
          ?.getAnimations()
          .every((a) => a.playState !== "running"),
      );
      const sheet = await fits("#sheet");
      // Never a narrow strip: the page of each option has to be read.
      expect(sheet.width).toBeGreaterThan(Math.min(320, width * 0.55));
      // Nothing is cut at the side.
      const wide = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            "#sheet, #sheet .page:not([hidden]), #tabs .option b",
          ),
        ]
          .filter((n) => n.offsetParent && n.scrollWidth > n.clientWidth + 1)
          .map((n) => n.id || n.textContent),
      );
      expect(wide).toEqual([]);
      await fits("header nav");
      await page.locator("#closeSetup").tap();
      await expect(page.locator("#sheet")).toBeHidden();
    }
    await page.locator("[data-go=train]").tap();
    await page.locator("#enter").tap();
    await playing(page);
    const h = await hand(page);
    const apart = async (selectors: string[]) => {
      const boxes = await Promise.all(selectors.map(fits));
      for (const [i, a] of boxes.entries())
        for (const [j, b] of boxes.entries())
          if (i < j)
            expect(
              a.x + a.width <= b.x + 1 ||
                b.x + b.width <= a.x + 1 ||
                a.y + a.height <= b.y + 1 ||
                b.y + b.height <= a.y + 1,
              `${selectors[i]} y ${selectors[j]} se tapan`,
            ).toBe(true);
    };
    // What the match says goes in the corner of the left and never over the
    // middle of the table, with all of it at once.
    await page.evaluate(() => {
      const fill = (id: string, html: string) => {
        const node = document.getElementById(id) as HTMLElement;
        node.innerHTML = html;
        node.hidden = false;
      };
      const seat =
        "<div class=seat><b>Invitado</b><small>12 de 50</small></div>";
      const badge =
        "<div class=badge><i>8</i><div><b>Mesa inclinada</b></div></div>";
      fill("score", `${seat}<div class=status>Bolas en juego</div>${seat}`);
      fill("toast", "<b>Turno del rival</b><span>Metiste la blanca</span>");
      fill("spell", badge + badge.replace("badge", "'badge left'"));
      fill("messages", "<p>Uno</p><p>Dos</p>");
      (document.getElementById("chat") as HTMLElement).hidden = false;
    });
    for (const id of ["#toast", "#spell"]) {
      const box = await fits(id);
      expect(box.x, id).toBeLessThan(40);
      expect(box.x + box.width, id).toBeLessThan(width * 0.72);
      expect(box.y + box.height, id).toBeLessThan(height * 0.45);
      await apart(["#score", id, "#stop", "#chalk", "#joystick > i"]);
    }
    await apart(["#toast", "#messages", "#joystick > i"]);
    // The players, in the middle of the screen.
    const score = await fits("#score");
    expect(Math.abs(score.x + score.width / 2 - width / 2)).toBeLessThan(2);
    await page.evaluate(() => {
      for (const id of ["score", "toast", "spell", "chat"])
        (document.getElementById(id) as HTMLElement).hidden = true;
    });
    // The buttons are laid out again without the one of the chat.
    await expect(page.locator("#acts [data-icon=talk]")).toHaveCount(0);
    await h.tap("#acts [data-icon=more]");
    await apart(["#joystick > i", "#stop", "#chalk", "#acts .main"]);
    await h.tap("#acts [data-icon=more]");
    await h.tap("#acts [data-icon=aim]");
    await mode(page, "AIMING");
    await page.waitForFunction(() =>
      document
        .querySelector("#strike")
        ?.getAnimations()
        .every((a) => a.playState !== "running"),
    );
    await apart([
      "#contact",
      "#tilt",
      "#acts",
      "#strike .lane",
      "#stop",
      "#chalk",
    ]);
    await context.close();
  });

test("NET-01 un teléfono y un ordenador juegan en la misma sala", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.locator("[data-go=online]").tap();
  await page.locator("#homeCreate").tap();
  await expect(page.locator("#link")).toHaveValue(/#join=/);
  await page.locator("#netBreak").selectOption({ index: 1 }, { force: true });
  const computer = await desktop(browser, await page.inputValue("#link"));
  await computer.click("#joinRoom");
  await expect(page.locator("#roster")).toContainText(
    "Invitado · Sin confirmar",
  );
  await computer.click("#ready");
  await expect(page.locator("#roster")).not.toContainText(
    "Invitado · Sin confirmar",
  );
  await page.locator("#ready").tap();
  await page.locator("#enter").tap();
  await playing(page);
  const h = await hand(page);
  // The chat opens with its button and goes away once the message is sent.
  await page.locator("#acts [data-icon=talk]").tap();
  await expect(page.locator("#say")).toBeFocused();
  await page.keyboard.type("Hola desde el teléfono");
  await page.keyboard.press("Enter");
  await expect(computer.locator("#messages")).toContainText("Hola desde el");
  await expect(page.locator("#say")).not.toBeFocused();
  await h.tap("#acts [data-icon=done]");
  await h.tap("#acts [data-icon=aim]");
  await mode(page, "AIMING");
  await h.strike(120, 2.4);
  // The server took the stroke of the finger, and both see the same.
  for (const p of [page, computer])
    await expect(p.locator("#view")).toHaveAttribute("data-tick", /^[1-9]/, {
      timeout: 30000,
    });
  await computer.context().close();
});
async function desktop(browser: Browser, url: string) {
  const context = await browser.newContext({
    ...devices["Desktop Chrome"],
    viewport: { width: 960, height: 640 },
  });
  const page = await context.newPage();
  await plain(page);
  await page.goto(url);
  await expect(page.locator("#view")).toHaveAttribute("data-balls", "16");
  // With a mouse nothing changes: no controls on screen, and the keys.
  await expect(page.locator("body")).not.toHaveClass(/touch/);
  await expect(page.locator("#pad")).toHaveCount(0);
  return page;
}
