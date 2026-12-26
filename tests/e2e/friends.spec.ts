import { type Browser, expect, test } from "@playwright/test";

const errors: string[] = [];
// Each one with their own cookies.
async function person(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 960, height: 640 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "rps-visual-v1",
      JSON.stringify({ look: "Cartoon", quality: "Bajo" }),
    ),
  );
  await page.goto("/");
  return page;
}
test("NET-13/14 dos cuentas se hacen amigas y una invita a la otra a su sala", async ({
  browser,
}) => {
  const [a, b] = [await person(browser), await person(browser)];
  const tag = Date.now().toString(36);
  const names = [`Ana_${tag}`, `Leo_${tag}`];
  for (const [i, p] of [a, b].entries()) {
    await p.click("#me");
    await p.fill("#accountName", names[i] ?? "");
    await p.fill("#accountPassword", "corta");
    await p.click("#register");
    await expect(p.locator("#accountNote")).toContainText("8 caracteres");
    await p.fill("#accountPassword", "bola-ocho-8");
    await p.click("#register");
    await expect(p.locator("#accountTitle")).toHaveText(names[i] ?? "");
    await expect(p.locator("#me")).toContainText("0 en línea");
  }
  await a.fill("#friendName", names[1] ?? "");
  await a.press("#friendName", "Enter");
  await expect(a.locator("#requests")).toContainText("Solicitud enviada");
  await b.locator("#requests button", { hasText: "Aceptar" }).click();
  for (const [p, other] of [
    [a, names[1]],
    [b, names[0]],
  ] as const) {
    const row = p.locator("[data-kind=all] .friend");
    await expect(row).toContainText(other ?? "");
    await expect(row).toContainText("En línea");
    await expect(p.locator("#me")).toContainText("1 en línea");
  }
  await a.screenshot({ path: "test-results/friends.png" });
  // The session survives a reload.
  await b.reload();
  await expect(b.locator("#me")).toContainText(names[1] ?? "");
  await b.click("[data-go=train]");
  await expect(b.locator("#desk")).toBeVisible();
  // With an account the name is already known.
  await a.click("[data-go=online]");
  await expect(a.locator("#homeAlias")).toBeHidden();
  await a.click("#homeCreate");
  const invite = a.locator("#lobbyFriends .friend button");
  await expect(invite).toBeVisible();
  await a.screenshot({ path: "test-results/lobby-friends.png" });
  await invite.click();
  await expect(a.locator("#lobbyNote")).toHaveText("Invitación enviada.");
  // It reaches the friend wherever they are in the game.
  await expect(b.locator("#invited")).toContainText(
    `${names[0]} te invita a jugar`,
  );
  await b.screenshot({ path: "test-results/invited.png" });
  await b.locator("#invited .main").click();
  for (const p of [a, b]) {
    await expect(p.locator("#roster")).toContainText(names[0] ?? "");
    await expect(p.locator("#roster")).toContainText(names[1] ?? "");
    await expect(p.locator("#lobbyFriends")).toBeHidden();
  }
  await expect(b.locator("#invited")).toBeHidden();
  await a.click("#leave");
  await a.click(".ask .main");
  await expect(a.locator("#home")).toBeVisible();
  await a.click("#me");
  await a.click("#signOut");
  await expect(a.locator("#me")).toHaveText("Iniciar sesión");
  expect(errors).toEqual([]);
  for (const p of [a, b]) await p.context().close();
});

test("NET-15 dos invitados buscan partida y se encuentran sin compartir nada", async ({
  browser,
}) => {
  const [a, b] = [await person(browser), await person(browser)];
  await a.click("[data-go=online]");
  await a.selectOption("#searchMode", "carom");
  await a.click("#search");
  await expect(a.locator("#searchNote")).toContainText("Buscando rival");
  await expect(a.locator("#searchMode")).toBeDisabled();
  await a.screenshot({ path: "test-results/search.png" });
  // Calling it off and on again.
  await a.click("#search");
  await expect(a.locator("#search")).toHaveText("Buscar partida");
  await a.click("#search");
  await b.click("[data-go=online]");
  await b.click("#search");
  for (const p of [a, b]) {
    await expect(p.locator("#home")).toBeHidden();
    await expect(p.locator("#score .status")).toContainText("Tiro a banda");
    await expect(p.locator("#view")).toHaveAttribute("data-table", "2");
    await expect(p.locator("#sharing")).toBeHidden();
  }
  await a.click("#enter");
  await a.waitForFunction(() => document.body.classList.contains("locked"));
  await a.evaluate(() => document.exitPointerLock());
  await a.click("#leave");
  await a.click(".ask .main");
  await expect(b.locator("#title")).toHaveText("¡Ganaste!");
  expect(errors).toEqual([]);
  for (const p of [a, b]) await p.context().close();
});
