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
test("NET-13 una persona nueva crea su cuenta, se equivoca y vuelve a entrar", async ({
  browser,
}) => {
  const p = await person(browser);
  const name = `Eva_${Date.now().toString(36)}`,
    note = p.locator("#accountNote"),
    submit = p.locator("#accountEnter"),
    secret = p.locator("#accountPassword");
  await p.click("#me");
  // The first time it offers to register, also with the Enter key.
  await expect(submit).toHaveText("Crear cuenta");
  await expect(p.locator("#accountName")).toBeFocused();
  await p.fill("#accountName", name);
  await secret.fill("bola-ocho-8");
  await p.fill("#accountAgain", "bola-ocho-9");
  await p.press("#accountAgain", "Enter");
  await expect(note).toContainText("no son iguales");
  await expect(secret).toHaveValue("bola-ocho-8");
  await p.screenshot({ path: "test-results/register.png" });
  // Trying to enter without an account says what to do and loses nothing.
  await p.locator("#accountMode label", { hasText: "Ya tengo" }).click();
  await expect(p.locator("#accountAgain")).toBeHidden();
  await p.press("#accountPassword", "Enter");
  await expect(note).toContainText("pulsa Crear cuenta");
  await expect(secret).toHaveValue("bola-ocho-8");
  await p.locator("#accountMode label", { hasText: "Crear" }).click();
  await p.fill("#accountAgain", "bola-ocho-8");
  await p.press("#accountAgain", "Enter");
  await expect(p.locator("#accountTitle")).toHaveText(name);
  await p.click("#signOut");
  // Whoever has been here before comes back to enter.
  await p.reload();
  await p.click("#me");
  await expect(submit).toHaveText("Iniciar sesión");
  await p.fill("#accountName", name.toUpperCase());
  await secret.fill("bola-ocho-8");
  await submit.click();
  await expect(p.locator("#accountTitle")).toHaveText(name);
  // The name is taken for everybody else, who keep what they typed.
  const q = await person(browser);
  await q.click("#me");
  await q.fill("#accountName", name);
  await q.fill("#accountPassword", "otra-clave-7");
  await q.fill("#accountAgain", "otra-clave-7");
  await q.click("#accountEnter");
  await expect(q.locator("#accountNote")).toContainText("ya está en uso");
  await expect(q.locator("#accountPassword")).toHaveValue("otra-clave-7");
  expect(errors).toEqual([]);
  for (const x of [p, q]) await x.context().close();
});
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
    await p.press("#accountPassword", "Enter");
    await expect(p.locator("#accountNote")).toContainText("8 caracteres");
    await p.fill("#accountPassword", "bola-ocho-8");
    await p.fill("#accountAgain", "bola-ocho-8");
    await p.click("#accountEnter");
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
  await a.click("#closeSetup");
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
  await expect(a.locator("#me")).toHaveText("Entrar o crear cuenta");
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
