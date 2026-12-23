import { test, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer } from "../../apps/server/src/app.js";
import { Guest, Room } from "../../apps/server/src/room.js";
import { packet, envelope, type Action, type Shot } from "@rps/protocol";
import type { WebSocket } from "ws";

test("T-15 origen, cookie HTTPS, acceso ajeno, aforo y abuso de código", async ({
  onTestFinished,
}) => {
  const origin = "https://pool.example",
    app = createServer(origin);
  onTestFinished(async () => {
    await app.close();
  });
  const post = (path: string, payload: object, cookie = "", from = origin) =>
    app.inject({
      method: "POST",
      url: `/api/v1/${path}`,
      payload,
      headers: { origin: from, cookie },
    });
  expect(
    (await post("sessions", { name: "A" }, "", "https://other.example"))
      .statusCode,
  ).toBe(403);
  const login = async (name: string) => {
    const res = await post("sessions", { name });
    const header = String(res.headers["set-cookie"]);
    expect(header).toContain("HttpOnly; SameSite=Strict; Secure");
    return header.split(";")[0] ?? "";
  };
  const a = await login("A"),
    b = await login("B"),
    c = await login("C");
  const { roomId, code, invite } = (await post("rooms", {}, a)).json();
  const url = `/api/v1/rooms/${roomId}`;
  expect((await app.inject({ url, headers: { cookie: c } })).statusCode).toBe(
    403,
  );
  expect((await app.inject({ url, headers: { cookie: a } })).statusCode).toBe(
    200,
  );
  expect((await post("rooms/join", { invite: code }, b)).statusCode).toBe(200);
  for (let i = 0; i < 7; i++)
    expect((await post("rooms/join", { invite }, c)).statusCode).toBe(
      i === 6 ? 429 : 404,
    );
});
test("T-15/19 revisión, identidad, turno, límites, posición y expiración", () => {
  const room = new Room(90),
    a = new Guest("A"),
    b = new Guest("B");
  for (const p of [a, b]) {
    room.add(p);
    p.socket = { readyState: 1, send: () => {} } as unknown as WebSocket;
  }
  const send = (p: Guest, action: Action) =>
    room.handle(p, envelope(room.state(p), action));
  const ready = { type: "room.ready", ready: true } as const;
  const stale = envelope(room.state(a), ready);
  send(b, ready);
  const settings = {
    type: "room.settings",
    settings: { ...room.state(a).settings, aimGuide: "BASIC" },
  } as const;
  expect(() => send(b, settings)).toThrow();
  send(a, settings);
  expect(() => room.handle(a, stale)).toThrow();
  expect(() => room.handle(new Guest("A"), stale)).toThrow();
  send(a, ready);
  send(b, ready);
  expect(() => send(a, settings)).toThrow();
  const place = { type: "ball.place", x: -0.7, y: 0 } as const;
  expect(() => send(b, place)).toThrow();
  expect(() => send(a, { ...place, x: 0 })).toThrow();
  send(a, place);
  // Ball in hand can be moved again until the shot.
  send(a, { ...place, y: 0.1 });
  expect(room.state(a).snapshot.balls[0]?.p[1]).toBe(0.1);
  send(a, place);
  const state = room.state(a);
  const shot: Shot = {
    type: "shot.commit",
    body: { x: -1.74, y: 0 },
    shotId: randomUUID(),
    cmd: {
      cueSpeedMps: 5,
      azimuthRad: 0,
      elevationRad: 0.12,
      contactModel: "supported",
    },
  };
  const valid = envelope(state, shot);
  expect(packet.safeParse(valid).success).toBe(true);
  for (const change of [
    { cueSpeedMps: 9 },
    { cueSpeedMps: -1 },
    { azimuthRad: NaN },
    { azimuthRad: Infinity },
    { winner: 1 },
    { azimuthRad: 9 },
  ]) {
    expect(
      packet.safeParse(
        envelope(state, { ...shot, cmd: { ...shot.cmd, ...change } }),
      ).success,
    ).toBe(false);
  }
  expect(packet.safeParse({ ...valid, protocolVersion: 1 }).success).toBe(
    false,
  );
  expect(() => room.handle(a, { ...valid, turnId: 0 })).toThrow();
  expect(() => room.handle(b, valid)).toThrow();
  expect(() => send(a, { ...shot, body: { x: 0, y: 0 } })).toThrow();
  for (const change of [
    { tipOffsetXMeter: 0.02 },
    { elevationRad: 1 },
    { elevationRad: 0 },
  ]) {
    expect(() =>
      send(a, { ...shot, cmd: { ...shot.cmd, ...change } }),
    ).toThrow();
  }
  expect(room.state(a)).toEqual(state);
  room.disconnect(b);
  room.expire(b.offline + 89999);
  expect(room.state(a).match?.winner).toBeNull();
  room.expire(b.offline + 90000);
  expect(room.state(a).match?.winner).toBe(1);
  const lobby = new Room(90);
  lobby.add(new Guest("A"));
  lobby.expire(lobby.expires);
  expect(lobby.closed).toBe(true);
});
