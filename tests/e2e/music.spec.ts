import { expect, test } from "@playwright/test";

type Heard = { seconds: number; loop: boolean; level: number; seam: number };
test("AUD-02 AUD-03 cada escenario suena con su grabación, en bucle sin salto, y calla en silencio", async ({
  page,
}) => {
  const errors: string[] = [],
    asked: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const name = /\/sounds\/(.+)\.mp3$/.exec(r.url())?.[1];
    if (name) asked.push(name);
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("rps-visual-v1"))
      localStorage.setItem(
        "rps-visual-v1",
        JSON.stringify({ quality: "Bajo", venue: "arena", ambience: "40" }),
      );
    const heard: unknown[] = [],
      levels: number[] = [];
    Object.assign(window, { heard, levels });
    const aim = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (...to) {
      // Only the loops rise in a quarter of a second.
      if (to[2] === 0.25) levels.push(to[0]);
      return aim.apply(this, to);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      const b = this.buffer;
      if (b && this.loop && b.duration > 60) {
        // What follows the end of the loop has to be what follows its start.
        const wave = b.getChannelData(0),
          from = Math.round(this.loopStart * b.sampleRate),
          to = Math.round(this.loopEnd * b.sampleRate);
        let same = 0,
          one = 0,
          two = 0,
          power = 0;
        // Wide enough to hold the first notes. In the quiet tail there is only
        // noise, which MP3 never writes twice in the same way.
        const near = Math.round(0.06 * b.sampleRate),
          far = Math.round(0.3 * b.sampleRate);
        for (let i = -near; i < far; i++) {
          const x = wave[from + i] ?? 0,
            y = wave[to + i] ?? 0;
          same += x * y;
          one += x * x;
          two += y * y;
        }
        for (let i = 0; i < wave.length; i += 7) power += (wave[i] ?? 0) ** 2;
        heard.push({
          seconds: this.loopEnd - this.loopStart,
          loop: this.loop,
          level: Math.sqrt((7 * power) / wave.length),
          seam: same / Math.sqrt(one * two || 1),
        });
      }
      return start.apply(this, when);
    };
  });
  const heard = () =>
    page.evaluate(() => (window as unknown as { heard: Heard[] }).heard);
  await page.goto("/");
  await expect(page.locator("#ambience")).toHaveValue("40");
  // Nothing is downloaded for the menu.
  expect(asked.filter((n) => !n.startsWith("tiza"))).toEqual([]);
  await page.click("[data-go=train]");
  await expect.poll(async () => (await heard()).length).toBe(2);
  const both = (await heard()).sort((a, b) => a.seconds - b.seconds);
  expect(both[0]?.seconds).toBeCloseTo(78, 3);
  expect(both[1]?.seconds).toBeCloseTo(147.692313, 3);
  for (const { level, seam } of both) {
    expect(level).toBeGreaterThan(0.03);
    expect(seam).toBeGreaterThan(0.95);
  }
  // The room stays 17 dB under the song, here with its volume a little higher.
  const levels = await page.evaluate(() =>
    [...new Set((window as unknown as { levels: number[] }).levels)].sort(
      (a, b) => a - b,
    ),
  );
  expect(levels).toHaveLength(2);
  const alike = (levels[0] ?? 0) * (35 / 40) ** 1.6;
  expect(20 * Math.log10((levels[1] ?? 0) / alike)).toBeCloseTo(17, 2);
  expect(asked).toContain("arena_01");
  expect(asked).toContain("amb_arena");
  expect(asked).not.toContain("club_01");
  // Another place brings its own.
  const choose = (id: string) =>
    page.evaluate((id) => {
      const list = document.querySelector("#venue") as HTMLSelectElement;
      list.value = id;
      list.dispatchEvent(new Event("change"));
    }, id);
  for (const [i, id] of ["club", "sotano", "azotea"].entries()) {
    await choose(id);
    await expect.poll(async () => (await heard()).length).toBe(4 + 2 * i);
    expect(asked).toContain(`${id}_01`);
  }
  for (const { seam } of await heard()) expect(seam).toBeGreaterThan(0.95);
  // In silence neither is asked for.
  await page.evaluate(() => {
    for (const id of ["#music", "#ambience"]) {
      const slider = document.querySelector(id) as HTMLInputElement;
      slider.value = "0";
      slider.dispatchEvent(new Event("input"));
    }
  });
  await choose("club");
  await page.waitForTimeout(1500);
  expect(await heard()).toHaveLength(8);
  expect(errors).toEqual([]);
});
test("AUD-02 el público de la gran final lamenta una falta del bot", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "rps-visual-v1",
      JSON.stringify({ quality: "Bajo", venue: "arena" }),
    );
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      // The recordings of the stands are the only short ones in stereo.
      const b = this.buffer;
      if (b && !this.loop && b.numberOfChannels === 2 && b.duration > 1.2)
        heard.push(b.duration);
      return start.apply(this, when);
    };
    // The break of the bot stays short and touches nothing.
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (
      this: Worker,
      data: { shot?: { cmd: { cueSpeedMps: number } } },
      ...rest: never[]
    ) {
      if (data?.shot) data.shot.cmd.cueSpeedMps = 0.2;
      return post.call(this, data, ...rest);
    } as typeof post;
  });
  await page.goto("/");
  await page.click("[data-go=bot]");
  for (const label of ["Difícil", "El bot", "Larga"])
    await page.locator("#sheet .segment label", { hasText: label }).click();
  await page.click("#begin");
  const heard = () =>
    page.evaluate(() => (window as unknown as { heard: number[] }).heard);
  await expect
    .poll(async () => (await heard()).length, { timeout: 60000 })
    .toBeGreaterThan(0);
  // One answer, and it is one of the three sighs.
  const [first] = await heard();
  expect(first).toBeGreaterThan(1.25);
  expect(first).toBeLessThan(1.95);
});
