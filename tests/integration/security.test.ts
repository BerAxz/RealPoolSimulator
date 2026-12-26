import type { SocialUpdate } from "@rps/protocol";
import { expect, onTestFinished, test } from "vitest";
import type { WebSocket } from "ws";
import { Accounts, guessable } from "../../apps/server/src/accounts.js";
import { createServer, network } from "../../apps/server/src/app.js";

const origin = "http://127.0.0.1:5173",
  password = "bola-ocho-8";
async function serve() {
  const accounts = new Accounts();
  const app = createServer(origin, () => 38, 90, accounts);
  onTestFinished(async () => {
    await app.close();
  });
  await app.ready();
  const post = (
    path: string,
    payload: object | string,
    headers: Record<string, string> = {},
  ) =>
    app.inject({
      method: "POST",
      url: `/api/v1/${path}`,
      payload,
      headers: { origin, "content-type": "application/json", ...headers },
    });
  const cookies = (res: Awaited<ReturnType<typeof post>>) =>
    [res.headers["set-cookie"] ?? []]
      .flat()
      .map((c) => c.split(";")[0])
      .join("; ");
  return { app, accounts, post, cookies };
}

test("RNF-05 el texto de fuera nunca llega a la base como instrucciones", async () => {
  const { accounts, post } = await serve();
  await post("accounts", { name: "Ana", password });
  for (const name of [
    "' OR '1'='1",
    "Ana'--",
    "x'; DROP TABLE accounts;--",
    'Ana" OR ""="',
    "<img src=x onerror=alert(1)>",
    "Ana\u0000",
    "Ana\u202e",
    "An\u200ba",
  ]) {
    expect((await post("accounts", { name, password })).statusCode).toBe(400);
    expect((await post("accounts/login", { name, password })).statusCode).toBe(
      401,
    );
    // Straight to the base too, past the check of the format.
    expect(accounts.find(name)).toBeUndefined();
    expect(await accounts.check(name, password)).toBeUndefined();
  }
  for (const token of ["' OR 1=1--", "", "0".repeat(64), "%"])
    expect(accounts.who(token)).toBeUndefined();
  // A password may have anything in it and is only a password.
  const odd = "'; DROP TABLE logins;--";
  expect(
    (await post("accounts", { name: "Leo", password: odd })).statusCode,
  ).toBe(200);
  expect(
    (await post("accounts/login", { name: "Leo", password: odd })).statusCode,
  ).toBe(200);
  expect(accounts.find("Ana")).toBeTruthy();
}, 20000);

test("RNF-05 nadie se da permisos ni actúa por otra persona", async () => {
  const { app, accounts, post, cookies } = await serve();
  const ana = cookies(await post("accounts", { name: "Ana", password })),
    leo = await accounts.create("Leo", password),
    sol = await accounts.create("Sol", password);
  if (!leo || !sol) throw Error();
  for (const extra of [
    { admin: true },
    { id: leo.id },
    { role: "admin" },
    { account: leo.id },
  ])
    expect(
      (await post("accounts", { name: "Eva", password, ...extra })).statusCode,
    ).toBe(400);
  const polluted = `{"name":"Eva","password":"${password}","__proto__":{"admin":true}}`;
  expect((await post("accounts", polluted)).statusCode).toBe(400);
  expect(({} as { admin?: boolean }).admin).toBeUndefined();
  // Another page cannot use the cookies of this one.
  for (const from of ["https://malo.example", "null", ""])
    expect(
      (
        await post(
          "accounts/delete",
          { password },
          {
            origin: from,
            cookie: ana,
          },
        )
      ).statusCode,
    ).toBe(403);
  // A friendship between two others cannot be accepted, broken or used.
  accounts.ask(leo.id, sol.id);
  const seen: SocialUpdate[] = [];
  const ws: WebSocket = await app.injectWS(
    "/ws/v1/social",
    { headers: { origin, cookie: ana } },
    {
      onInit: (s) => s.on("message", (raw) => seen.push(JSON.parse(`${raw}`))),
    },
  );
  const say = (data: object) => ws.send(JSON.stringify(data));
  say({ type: "friend.answer", id: leo.id, accept: true });
  say({ type: "friend.answer", id: sol.id, accept: true });
  say({ type: "friend.invite", id: leo.id });
  await expect
    .poll(() => JSON.stringify(seen))
    .toContain("Solo puedes invitar a amigos");
  expect(accounts.friendly(leo.id, sol.id)).toBe(false);
  accounts.answer(leo.id, sol.id, true);
  say({ type: "friend.remove", id: leo.id });
  say({ type: "friend.remove", id: sol.id });
  say({ type: "friend.add", name: "Nadie" });
  await expect.poll(() => JSON.stringify(seen)).toContain("No hay nadie");
  expect(accounts.friendly(leo.id, sol.id)).toBe(true);
  // Asking on behalf of somebody else is not even a message.
  const closed = new Promise((done) => ws.once("close", done));
  say({ type: "friend.remove", id: leo.id, as: sol.id });
  await closed;
  expect(accounts.friendly(leo.id, sol.id)).toBe(true);
}, 20000);

test("RNF-05 una sesión vieja no sirve y la de juego sale con la cuenta", async () => {
  const { app, accounts, post, cookies } = await serve();
  const first = cookies(await post("accounts", { name: "Ana", password }));
  const play = cookies(
    await post("sessions", { name: "Ana" }, { cookie: first }),
  );
  const account = async (cookie: string) =>
    (await app.inject({ url: "/api/v1/account", headers: { cookie } })).json()
      .name;
  // Entering again from the same browser retires what it had.
  const second = cookies(
    await post("accounts/login", { name: "Ana", password }, { cookie: first }),
  );
  expect(second).not.toBe(first);
  expect([await account(first), await account(second)]).toEqual([null, "Ana"]);
  const both = `${second}; ${play}`;
  await post("accounts/logout", {}, { cookie: both });
  expect(await account(second)).toBeNull();
  // Without the account, its name cannot open a room any more.
  expect((await post("rooms", {}, { cookie: both })).statusCode).toBe(403);
  const id = accounts.find("Ana")?.id ?? 0;
  const tokens = Array.from({ length: 12 }, () => accounts.login(id));
  expect(tokens.filter((t) => accounts.who(t)).length).toBe(10);
  expect(accounts.who(tokens[11] ?? "")).toBeTruthy();
}, 20000);

test("RNF-05 nombres que imitan, contraseñas fáciles y avalanchas", async () => {
  const { accounts, post } = await serve();
  // The first letter is Cyrillic.
  expect(
    (await post("accounts", { name: "\u0410na", password })).statusCode,
  ).toBe(400);
  // Full width letters are the plain ones.
  const wide = await post("accounts", { name: "\uff21na", password });
  expect(wide.json()).toEqual({ name: "Ana" });
  for (const name of ["Иван", "Ñandú_7"])
    expect((await post("accounts", { name, password })).statusCode).toBe(200);
  for (const easy of [
    "12345678",
    "aaaaaaaa",
    "password1",
    "Contraseña1",
    "Eva_Marina1",
  ])
    expect(guessable("Eva_Marina", easy)).toBe(true);
  expect(guessable("Ana", "banana-larga")).toBe(false);
  expect(
    (await post("accounts", { name: "Eva", password: "12345678" })).statusCode,
  ).toBe(422);
  // Two at once and twenty waiting. The rest are refused at once.
  const many = await Promise.allSettled(
    Array.from({ length: 30 }, () => accounts.check("Nadie", password)),
  );
  expect(many.filter((r) => r.status === "rejected").length).toBe(8);
  expect(await accounts.check("Ana", password)).toBeTruthy();
}, 20000);

test("RNF-05 los fallos no cuentan nada y una red IPv6 es una sola persona", async () => {
  const { app, accounts, post } = await serve();
  accounts.find = () => {
    throw Error("SELECT secreto FROM /data/realpool.db");
  };
  const log = console.error;
  console.error = () => {};
  const res = await post("accounts/login", { name: "Ana", password });
  console.error = log;
  expect([res.statusCode, res.body]).toEqual([500, ""]);
  const bad = await post("accounts/login", "{no es json");
  expect([bad.statusCode, bad.body]).toEqual([400, ""]);
  const lost = await app.inject({ url: "/api/v1/../../etc/passwd" });
  expect([lost.statusCode, lost.body]).toEqual([404, ""]);
  expect(network("2001:db8:0:1::5")).toBe(network("2001:db8:0:1:ffff:1:2:3"));
  expect(network("2001:db8:0:1::5")).not.toBe(network("2001:db8:0:2::5"));
  expect(network("::ffff:10.0.0.1")).toBe("::ffff:10.0.0.1");
  expect(network("203.0.113.9")).toBe("203.0.113.9");
});
