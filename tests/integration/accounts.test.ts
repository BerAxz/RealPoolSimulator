import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SocialUpdate, State, Update } from "@rps/protocol";
import { expect, onTestFinished, test, vi } from "vitest";
import type { WebSocket } from "ws";
import { Accounts } from "../../apps/server/src/accounts.js";
import { createServer } from "../../apps/server/src/app.js";
import { Queue } from "../../apps/server/src/queue.js";
import { Guest } from "../../apps/server/src/room.js";

const origin = "http://127.0.0.1:5173";
async function serve(accounts = new Accounts()) {
  const app = createServer(origin, () => 38, 90, accounts);
  onTestFinished(async () => {
    await app.close();
  });
  await app.ready();
  // A browser: it keeps its cookies.
  const browser = () => {
    const jar = new Map<string, string>();
    const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const call = async (path: string, payload?: object) => {
      const res = await app.inject({
        method: payload ? "POST" : "GET",
        url: `/api/v1/${path}`,
        ...(payload ? { payload } : {}),
        headers: { origin, cookie: cookie() },
      });
      for (const c of [res.headers["set-cookie"] ?? []].flat()) {
        const [name = "", value = ""] = c.split(";")[0]?.split("=") ?? [];
        if (value) jar.set(name, value);
        else jar.delete(name);
      }
      return res;
    };
    async function open<T>(path: string) {
      const seen: T[] = [];
      const ws: WebSocket = await app.injectWS(
        path,
        { headers: { origin, cookie: cookie() } },
        {
          onInit: (ws) =>
            ws.on("message", (raw) => seen.push(JSON.parse(raw.toString()))),
        },
      );
      return { ws, seen };
    }
    return {
      call,
      jar,
      social: () => open<SocialUpdate>("/ws/v1/social"),
      room: () => open<Update>("/ws/v1"),
    };
  };
  return { app, browser };
}
const password = "bola-ocho-8";
const states = (seen: SocialUpdate[]) =>
  seen.flatMap((m) => (m.type === "social.state" ? [m] : []));
const notices = (seen: SocialUpdate[]) =>
  seen.flatMap((m) => (m.type === "social.notice" ? [m.text] : []));

test("NET-13 crear cuenta, entrar, salir y borrarla", async () => {
  const { browser } = await serve();
  const a = browser(),
    b = browser();
  for (const bad of [
    { name: "ab", password },
    { name: "con espacio", password },
    { name: "Ana", password: "corta" },
    { name: "Ana", password, admin: true },
  ])
    expect((await a.call("accounts", bad)).statusCode).toBe(400);
  const made = await a.call("accounts", { name: "Ana", password });
  expect(made.json()).toEqual({ name: "Ana" });
  expect(String(made.headers["set-cookie"])).toMatch(
    /HttpOnly; SameSite=Strict; Max-Age=2592000$/,
  );
  expect((await a.call("account")).json()).toEqual({ name: "Ana" });
  // The same name with other capitals is the same account.
  expect((await b.call("accounts", { name: "ANA", password })).statusCode).toBe(
    409,
  );
  for (const wrong of [
    { name: "Ana", password: "otra-clave-1" },
    { name: "Nadie", password },
  ]) {
    const res = await b.call("accounts/login", wrong);
    expect([res.statusCode, res.body]).toEqual([401, ""]);
  }
  expect((await b.call("account")).json()).toEqual({ name: null });
  expect(
    (await b.call("accounts/login", { name: "ana", password })).json(),
  ).toEqual({ name: "Ana" });
  // The name of the account is the one the others see, whatever is asked for.
  await b.call("sessions", { name: "Otra persona" });
  const { roomId } = (await b.call("rooms", {})).json();
  expect((await b.call(`rooms/${roomId}`)).json().players[0].name).toBe("Ana");
  // Leaving on one browser does not close the other.
  const old = b.jar.get("rps-account") ?? "";
  await b.call("accounts/logout", {});
  b.jar.set("rps-account", old);
  expect((await b.call("account")).json()).toEqual({ name: null });
  expect((await a.call("account")).json()).toEqual({ name: "Ana" });
  expect(
    (await a.call("accounts/delete", { password: "otra-clave-1" })).statusCode,
  ).toBe(401);
  expect((await a.call("accounts/delete", { password })).statusCode).toBe(200);
  expect(
    (await b.call("accounts/login", { name: "Ana", password })).statusCode,
  ).toBe(401);
}, 20000);

test("NET-13 el servidor frena a quien prueba contraseñas", async () => {
  const { browser } = await serve();
  const a = browser();
  const codes: number[] = [];
  for (let i = 0; i < 11; i++)
    codes.push(
      (
        await a.call("accounts/login", {
          name: "Ana",
          password: `clave-${i}xx`,
        })
      ).statusCode,
    );
  expect(codes).toEqual([...Array(10).fill(401), 429]);
}, 20000);

test("NET-13 el archivo conserva las cuentas y no la contraseña ni la sesión", async () => {
  const folder = mkdtempSync(join(tmpdir(), "rps-"));
  onTestFinished(() => rmSync(folder, { recursive: true }));
  const path = join(folder, "datos", "pool.db");
  const first = new Accounts(path);
  const ana = await first.create("Ana", password),
    leo = await first.create("Leo", password);
  if (!ana || !leo) throw Error();
  first.ask(ana.id, leo.id);
  expect(first.friendly(ana.id, leo.id)).toBe(false);
  // Only whoever received it can accept.
  expect(first.answer(leo.id, ana.id, true)).toBe(false);
  expect(first.answer(ana.id, leo.id, true)).toBe(true);
  const token = first.login(ana.id);
  first.close();
  const raw = readFileSync(path).toString("latin1");
  expect(raw).toContain("Ana");
  expect(raw).not.toContain(password);
  expect(raw).not.toContain(token);
  const second = new Accounts(path);
  expect(second.who(token)).toMatchObject(ana);
  expect(second.friends(leo.id)).toMatchObject([ana]);
  second.prune(Date.now() + 31 * 86400000);
  expect(second.who(token)).toBeUndefined();
  second.remove(ana.id);
  expect(second.friends(leo.id)).toEqual([]);
  second.close();
}, 20000);

test("NET-14 solicitudes, amigos en línea e invitación a la sala", async () => {
  const { app, browser } = await serve();
  const a = browser(),
    b = browser(),
    c = browser();
  await expect(a.social()).rejects.toThrow();
  await Promise.all(
    [a, b, c].map((p, i) =>
      p.call("accounts", { name: ["Ana", "Leo", "Sol"][i], password }),
    ),
  );
  const ana = await a.social(),
    leo = await b.social();
  const say = (who: typeof ana, data: object) =>
    who.ws.send(JSON.stringify(data));
  say(ana, { type: "friend.add", name: "Nadie" });
  say(ana, { type: "friend.add", name: "ana" });
  say(ana, { type: "friend.add", name: "leo" });
  await vi.waitFor(() =>
    expect(notices(ana.seen)).toEqual([
      "No hay nadie con el nombre Nadie.",
      "Ese eres tú.",
      "Solicitud enviada a Leo.",
    ]),
  );
  await vi.waitFor(() =>
    expect(states(leo.seen).at(-1)?.incoming).toMatchObject([{ name: "Ana" }]),
  );
  const id = states(leo.seen).at(-1)?.incoming[0]?.id ?? 0;
  // Before accepting there is neither presence nor invitations.
  expect(states(leo.seen).at(-1)?.friends).toEqual([]);
  say(leo, { type: "friend.invite", id });
  await vi.waitFor(() =>
    expect(notices(leo.seen)).toEqual(["Solo puedes invitar a amigos."]),
  );
  say(leo, { type: "friend.answer", id, accept: true });
  for (const [who, name] of [
    [ana, "Leo"],
    [leo, "Ana"],
  ] as const)
    await vi.waitFor(() =>
      expect(states(who.seen).at(-1)?.friends).toMatchObject([
        { name, status: "online" },
      ]),
    );
  const friend = states(ana.seen).at(-1)?.friends[0]?.id ?? 0;
  say(ana, { type: "friend.invite", id: friend });
  await vi.waitFor(() =>
    expect(notices(ana.seen).at(-1)).toContain("La sala está llena"),
  );
  await a.call("sessions", { name: "x" });
  await a.call("rooms", {});
  const seat = await a.room();
  await vi.waitFor(() =>
    expect(states(leo.seen).at(-1)?.friends[0]?.status).toBe("playing"),
  );
  say(ana, { type: "friend.invite", id: friend });
  await vi.waitFor(() =>
    expect(leo.seen.at(-1)).toMatchObject({
      type: "social.invite",
      name: "Ana",
      mode: "eight",
    }),
  );
  const last = leo.seen.at(-1);
  if (last?.type !== "social.invite") throw Error();
  await b.call("sessions", { name: "x" });
  expect((await b.call("rooms/join", { invite: last.invite })).statusCode).toBe(
    200,
  );
  const other = await b.room();
  await vi.waitFor(() =>
    expect(
      (seat.seen.at(-1) as State | undefined)?.players?.map((p) => p.name),
    ).toEqual(["Ana", "Leo"]),
  );
  say(ana, { type: "friend.remove", id: friend });
  await vi.waitFor(() => expect(states(leo.seen).at(-1)?.friends).toEqual([]));
  // Somebody without an account changes nothing, and garbage closes the door.
  const closed = vi.fn();
  leo.ws.on("close", closed);
  say(leo, { type: "friend.add", name: "Ana", id: 1 });
  await vi.waitFor(() => expect(closed).toHaveBeenCalled());
  await expect(
    app.injectWS("/ws/v1/social", {
      headers: { origin: "https://otro.example", cookie: "" },
    }),
  ).rejects.toThrow();
  for (const w of [ana.ws, seat.ws, other.ws]) w.terminate();
}, 20000);

test("NET-15 la búsqueda junta a dos desconocidos y la partida empieza sola", async () => {
  const { browser } = await serve();
  const a = browser(),
    b = browser(),
    c = browser();
  expect((await a.call("match", { mode: "any" })).statusCode).toBe(403);
  for (const p of [a, b, c]) await p.call("sessions", { name: "Invitado" });
  expect((await a.call("match", { mode: "golf" })).statusCode).toBe(400);
  expect((await a.call("match", { mode: "nine" })).json()).toEqual({
    roomId: null,
    waiting: 0,
  });
  // Somebody who changes their mind is not found.
  await c.call("match", { mode: "snooker" });
  await c.call("match/stop", {});
  expect((await b.call("match", { mode: "any" })).json()).toEqual({
    roomId: expect.stringMatching(/^[0-9a-f]{32}$/),
    waiting: 0,
  });
  const one = await a.room();
  await vi.waitFor(() =>
    expect(one.seen.at(-1)).toMatchObject({ matched: true, match: null }),
  );
  const two = await b.room();
  for (const { seen } of [one, two])
    await vi.waitFor(() =>
      expect(seen.at(-1)).toMatchObject({
        settings: { mode: "nine" },
        match: { mode: "nine", phase: "lag", turn: 1 },
      }),
    );
  one.ws.terminate();
  two.ws.terminate();
});

test("NET-15 la cola respeta el orden, el modo, la cuenta y a quien ya se fue", () => {
  const queue = new Queue();
  const guest = (account: number | null = null) => new Guest("X", account);
  const [a, b, c, d] = [guest(1), guest(1), guest(2), guest()];
  if (!a || !b || !c || !d) throw Error();
  queue.put(a, { mode: "eight" }, 0);
  queue.put(b, { mode: "eight" }, 0);
  // Two browsers of the same person do not play each other.
  expect(queue.take(0)).toBeUndefined();
  queue.put(d, { mode: "nine" }, 0);
  expect(queue.take(0)).toBeUndefined();
  expect(queue.waiting(a, 0)).toBe(2);
  expect(queue.tally(0)).toEqual({ eight: 2, nine: 1 });
  queue.put(c, { mode: "any" }, 1000);
  expect(queue.take(1000)).toEqual({
    guests: [a, c],
    mode: "eight",
    decor: {},
  });
  // Three for cutthroat, and silence leaves the queue.
  const e = guest(),
    f = guest();
  queue.remove(b);
  queue.put(d, { mode: "cutthroat" }, 2000);
  queue.put(e, { mode: "any" }, 2000);
  expect(queue.take(2000)).toBeUndefined();
  queue.put(f, { mode: "cutthroat", venue: "arena" }, 8000);
  expect(queue.take(8500)?.guests).toEqual([d, e, f]);
  // The place and the balls of whoever has waited the longest.
  queue.put(d, { mode: "eight", venue: "arena", balls: "marmol" }, 8600);
  queue.put(e, { mode: "eight", balls: "dragon" }, 8700);
  expect(queue.take(8800)?.decor).toEqual({ venue: "arena", balls: "marmol" });
  queue.put(d, { mode: "eight" }, 9000);
  queue.put(e, { mode: "eight" }, 20000);
  expect(queue.take(20000)).toBeUndefined();
  expect(queue.waiting(e, 20000)).toBe(0);
});
