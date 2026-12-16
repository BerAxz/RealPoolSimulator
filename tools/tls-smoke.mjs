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
  for (const p of pages) {
    p.on("pageerror", console.error);
    p.on("websocket", (ws) => console.log("socket", ws.url()));
    p.on("response", async (res) => {
      if (res.url().includes("/api/"))
        console.log(res.status(), await res.serverAddr());
    });
  }
  await a.goto("https://localhost/");
  await a.selectOption("#quality", "Bajo", { force: true });
  await a.click("#menu");
  await a.click("#net summary");
  await a.click("#createRoom");
  await a.waitForFunction(() => document.querySelector("#link").value);
  await b.goto(await a.inputValue("#link"));
  await b.selectOption("#quality", "Bajo", { force: true });
  await b.click("#joinRoom");
  await a.waitForFunction(() =>
    document.querySelector("#roster").textContent.includes("J2"),
  );
  await a.click("#ready");
  await b.waitForFunction(() =>
    document.querySelector("#roster").textContent.includes("Listo"),
  );
  await b.click("#ready");
  await a.click("#place");
  await a.waitForFunction(() => document.querySelector("#desk").hidden);
  await a.click("#enter");
  await a.waitForFunction(() => document.pointerLockElement);
  await a.waitForFunction(() => document.body.dataset.mode === "EXPLORING");
  await a.keyboard.press("e");
  await a.waitForFunction(() => document.body.dataset.mode === "AIMING");
  await a.mouse.down();
  await a.mouse.move(400, 550);
  await a.mouse.move(400, 50);
  await a.mouse.up();
  await b.waitForFunction(
    () => Number(document.querySelector("#view").dataset.tick) > 0,
  );
  console.log(
    "Remote shot rendered",
    await b.getAttribute("#view", "data-tick"),
  );
} finally {
  for (const browser of browsers) await browser.close();
}
