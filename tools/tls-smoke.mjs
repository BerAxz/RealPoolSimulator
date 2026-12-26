import { chromium } from "@playwright/test";
const browsers = [];
try {
  for (const ip of process.argv.slice(2)) {
    const browser = await chromium.launch({
      args: [`--host-resolver-rules=MAP localhost ${ip}`, "--no-proxy-server"],
    });
    browsers.push(browser);
  }
  const pages = await Promise.all(
    browsers.map((x) =>
      x.newPage({
        ignoreHTTPSErrors: true,
        viewport: { width: 800, height: 600 },
      }),
    ),
  );
  const [a, b] = pages;
  // Last authoritative state received by each browser through WSS.
  const rooms = new Map();
  const until = async (label, check) => {
    const end = Date.now() + 30000;
    while (!check()) {
      if (Date.now() > end) throw Error(`Sin respuesta: ${label}`);
      await new Promise((done) => setTimeout(done, 50));
    }
  };
  const both = (check) =>
    pages.every((p) => rooms.has(p) && check(rooms.get(p)));
  const errors = [];
  for (const p of pages) {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("websocket", (ws) => {
      console.log("socket", ws.url());
      ws.on("framereceived", ({ payload }) => {
        const data = JSON.parse(payload);
        if (data.type === "room.state") rooms.set(p, data);
      });
    });
    p.on("response", async (res) => {
      if (res.url().includes("/api/"))
        console.log(res.status(), await res.serverAddr());
    });
  }
  await a.goto("https://localhost/");
  await a.selectOption("#quality", "Bajo", { force: true });
  await a.click("[data-go=online]");
  await a.click("#homeCreate");
  await a.waitForFunction(() => document.querySelector("#link").value);
  await a.selectOption("#netBreak", { index: 1 });
  await b.goto(await a.inputValue("#link"));
  await b.selectOption("#quality", "Bajo", { force: true });
  await b.click("#joinRoom");
  await until("dos jugadores", () =>
    both((s) => s.players.length === 2 && s.players.every((x) => x.online)),
  );
  await b.click("#ready");
  await until("invitado listo", () => rooms.get(a).players[1].ready);
  await a.click("#ready");
  await until("partida", () => both((s) => s.match));
  const start = rooms.get(a);
  const [shooter, rival] = start.match.turn === 1 ? [a, b] : [b, a];
  // Pointer Lock needs the page in front.
  await shooter.bringToFront();
  if (!(await shooter.evaluate(() => !!document.pointerLockElement)))
    await shooter.click("#enter");
  await shooter.waitForFunction(() => document.pointerLockElement);
  await shooter
    .locator("#instructions", { hasText: "Dejarla ahí" })
    .waitFor({ state: "attached" });
  await shooter.mouse.down();
  await shooter.mouse.up();
  await until("blanca colocada", () =>
    both((s) => s.revision > start.revision),
  );
  await shooter.waitForFunction(
    () => document.body.dataset.mode === "EXPLORING",
  );
  await shooter.keyboard.press("e");
  await shooter.waitForFunction(() => document.body.dataset.mode === "AIMING");
  const tick = Number(await rival.getAttribute("#view", "data-tick"));
  await shooter.mouse.down();
  await shooter.mouse.move(400, 550);
  await shooter.mouse.move(400, 50);
  await shooter.mouse.up();
  await rival.waitForFunction(
    (t) => Number(document.querySelector("#view").dataset.tick) > t,
    tick,
  );
  console.log(
    "Remote shot rendered",
    await rival.getAttribute("#view", "data-tick"),
  );
  await until("fin del tiro", () =>
    both((s) => s.turnId === start.turnId + 1 && !s.moving),
  );
  if (
    JSON.stringify(rooms.get(a).snapshot) !==
    JSON.stringify(rooms.get(b).snapshot)
  )
    throw Error("Los dos navegadores terminan con mesas distintas");
  if (errors.length) throw Error(errors.join("\n"));
  console.log("Same table on both sides, turn", rooms.get(a).turnId);
} finally {
  for (const browser of browsers) await browser.close();
}
