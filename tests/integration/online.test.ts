import { test, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer } from "../../apps/server/src/app.js";
import { Guest, Room } from "../../apps/server/src/room.js";
import {
  packet,
  envelope,
  ink,
  talk,
  type Action,
  type Ink,
  type Pose,
  type Shot,
  type State,
  type Update,
} from "@rps/protocol";
import { WebSocket } from "ws";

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
  for (const wrong of [{ venue: "luna" }, { balls: "luna" }])
    expect((await post("rooms", wrong, a)).statusCode).toBe(400);
  const { roomId, code, invite } = (
    await post("rooms", { venue: "sotano", balls: "granito" }, a)
  ).json();
  const url = `/api/v1/rooms/${roomId}`;
  expect(
    (await app.inject({ url, headers: { cookie: a } })).json().settings,
  ).toMatchObject({ venue: "sotano", balls: "granito" });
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
    settings: { ...room.state(a).settings, aimGuide: "BASIC", breaker: 1 },
  } as const;
  expect(() => send(b, settings)).toThrow();
  send(a, settings);
  // VIS-11 and VIS-14: whoever creates the room chooses the place and the balls
  // for both.
  const move = {
    type: "room.settings",
    settings: { ...room.state(a).settings, venue: "arena", balls: "salon" },
  } as const;
  const seen = () => {
    const { venue, balls } = room.state(b).settings;
    return [venue, balls];
  };
  expect(seen()).toEqual(["club", "clasicas"]);
  expect(() => send(b, move)).toThrow();
  send(a, move);
  expect(seen()).toEqual(["arena", "salon"]);
  expect(() => room.handle(a, stale)).toThrow();
  expect(() => room.handle(new Guest("A"), stale)).toThrow();
  send(a, ready);
  send(b, ready);
  expect(() => send(a, settings)).toThrow();
  expect(() => send(a, move)).toThrow();
  expect(seen()).toEqual(["arena", "salon"]);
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
test("NET-08 la postura llega solo al rival y no toca la partida", async ({
  onTestFinished,
}) => {
  const origin = "http://127.0.0.1:5173",
    app = createServer(origin);
  onTestFinished(async () => {
    await app.close();
  });
  await app.ready();
  const post = (path: string, payload: object, cookie = "") =>
    app.inject({
      method: "POST",
      url: `/api/v1/${path}`,
      payload,
      headers: { origin, cookie },
    });
  const seen: Update[][] = [[], []],
    sockets: WebSocket[] = [];
  let invite = "";
  for (const [i, name] of ["A", "B"].entries()) {
    const res = await post("sessions", { name });
    const cookie = String(res.headers["set-cookie"]).split(";")[0] ?? "";
    if (i) await post("rooms/join", { invite }, cookie);
    else invite = (await post("rooms", {}, cookie)).json().invite;
    const ws = await app.injectWS("/ws/v1", { headers: { origin, cookie } });
    ws.on("message", (raw) => seen[i]?.push(JSON.parse(raw.toString())));
    sockets.push(ws);
  }
  const [a, b] = sockets;
  if (!a || !b) throw Error();
  const pose: Pose = {
    x: -1.7,
    y: 0.2,
    yaw: 0.1,
    pitch: -0.3,
    crouch: 0,
    aim: null,
    rule: null,
    emote: { name: "dance", take: 1 },
    grip: "closed",
    left: false,
    outfit: 1,
    stick: 1,
  };
  const say = (change: object) =>
    a.send(
      JSON.stringify({ type: "player.pose", pose: { ...pose, ...change } }),
    );
  const poses = (i: number) =>
    (seen[i] ?? []).filter((m) => m.type === "player.pose");
  await vi.waitFor(() =>
    expect(seen[0]?.at(-1)).toMatchObject({ players: [{}, { online: true }] }),
  );
  const revision = (seen[0]?.at(-1) as State | undefined)?.revision ?? NaN;
  // Inside the table, then a good one. Order is kept, so one arrival is enough.
  say({ x: 0, y: 0 });
  say({});
  await vi.waitFor(() => expect(poses(1)).toHaveLength(1));
  expect(poses(1)[0]).toEqual({ type: "player.pose", seat: 1, pose });
  expect(poses(0)).toHaveLength(0);
  // A malformed pose is refused like any other invalid message.
  say({ winner: 1 });
  await vi.waitFor(() =>
    expect(seen[0]?.some((m) => m.type === "error")).toBe(true),
  );
  expect(seen[0]?.at(-1)).toMatchObject({ revision });
  // The excess is dropped without closing the connection or using its quota.
  for (let i = 0; i < 1300; i++) say({ y: i / 2000 });
  a.send(
    JSON.stringify(
      envelope(seen[0]?.at(-1) as State, { type: "room.ready", ready: true }),
    ),
  );
  await vi.waitFor(
    () =>
      expect(seen[1]?.at(-1)).toMatchObject({
        revision: revision + 1,
        players: [{ ready: true }, {}],
      }),
    { timeout: 5000 },
  );
  expect(poses(1).length).toBeLessThanOrEqual(1200);
  expect(a.readyState).toBe(1);
  b.terminate();
});

// A room without network. Everything each person received is kept.
// The worker of a shot only exists in the compiled server.
const pose = {
  x: -1.7,
  y: 0,
  yaw: 0,
  pitch: 0,
  crouch: 0,
  aim: null,
  rule: null,
  emote: null,
  grip: "open",
  left: false,
  outfit: 0,
  stick: 0,
} as const;
function table(names: string[], server = { Guest, Room }) {
  const room = new server.Room(90, () => 38);
  const sent = new Map<Guest, Update[]>();
  const enter = (name: string, watch = false) => {
    const p = new server.Guest(name);
    if (watch) room.look(p);
    else room.add(p);
    const log: Update[] = [];
    sent.set(p, log);
    p.socket = {
      readyState: 1,
      bufferedAmount: 0,
      close: () => {},
      send: (raw: string) => log.push(JSON.parse(raw)),
    } as unknown as WebSocket;
    room.connect(p);
    return p;
  };
  const send = (p: Guest, action: Action) =>
    room.handle(p, envelope(room.state(p), action));
  return {
    room,
    enter,
    send,
    people: names.map((n) => enter(n)),
    log: (p: Guest) => sent.get(p) ?? [],
  };
}
const ready = { type: "room.ready", ready: true } as const;
// Without a lag, the first seat breaks.
const breaks = (room: Room, host: Guest) =>
  room.handle(
    host,
    envelope(room.state(host), {
      type: "room.settings",
      settings: { ...room.state(host).settings, breaker: 1 },
    }),
  );
test("NET-09 los espectadores ven la partida, no juegan y no la interrumpen", async () => {
  const built = await import("../../apps/server/dist/room.js");
  const { room, people, enter, send, log } = table(
    ["A", "B"],
    built as unknown as { Guest: typeof Guest; Room: typeof Room },
  );
  const [a, b] = people;
  if (!a || !b) throw Error();
  breaks(room, a);
  send(a, ready);
  send(b, ready);
  send(a, { type: "ball.place", x: -0.7, y: 0 });
  // A shot prepared before somebody comes in is still accepted.
  const packet = envelope(room.state(a), {
    type: "shot.commit",
    shotId: randomUUID(),
    body: { x: -1.74, y: 0 },
    cmd: {
      cueSpeedMps: 5,
      azimuthRad: 0,
      elevationRad: 0.12,
      contactModel: "supported",
    },
  });
  const v = enter("V", true);
  expect(room.state(v)).toMatchObject({ seat: null, viewers: ["V"] });
  expect(log(a).at(-1)).toEqual({ type: "room.viewers", names: ["V"] });
  for (const action of [
    ready,
    { type: "match.resign" },
    { type: "ball.place", x: -0.8, y: 0 },
  ] as Action[])
    expect(() => send(v, action)).toThrow();
  expect(() => room.pose(v, pose)).toThrow();
  room.pose(b, pose);
  expect(log(v).at(-1)).toMatchObject({ type: "player.pose", seat: 2 });
  room.handle(a, packet);
  await vi.waitFor(() => expect(room.state(a).turnId).toBe(2), {
    timeout: 15000,
  });
  expect(room.state(v).snapshot).toEqual(room.state(a).snapshot);
  expect(log(v).some((m) => m.type === "physics.snapshot")).toBe(true);
  send(v, { type: "room.leave" });
  expect(v.room).toBeNull();
  expect(room.closed).toBe(false);
  room.close();
}, 30000);
test("NET-10 los rayados solo llegan a los espectadores", () => {
  const { room, people, enter, send, log } = table(["A", "B"]);
  const [a, b] = people;
  if (!a || !b) throw Error();
  const v = enter("V", true),
    w = enter("W", true);
  const line = {
    type: "ink.draw",
    stroke: 1,
    color: 2,
    points: [
      [0, 0],
      [0.1, 0.2],
    ],
  } as const satisfies Ink;
  expect(ink.safeParse(line).success).toBe(true);
  for (const bad of [
    { ...line, points: [[2, 0]] },
    { ...line, points: [] },
    { ...line, points: Array(49).fill([0, 0]) },
    { ...line, author: 1 },
  ])
    expect(ink.safeParse(bad).success).toBe(false);
  room.draw(v, { ...line, points: [...line.points] });
  expect(log(w).at(-1)).toMatchObject({ type: "ink.draw", stroke: 1 });
  expect(() => room.draw(a, { ...line, points: [...line.points] })).toThrow();
  // Whoever comes later sees what is already on the cloth.
  const late = enter("X", true);
  expect(log(late).filter((m) => m.type === "ink.draw")).toHaveLength(1);
  // Each one erases only their own lines.
  room.draw(w, { type: "ink.clear" });
  expect(
    log(enter("Y", true)).filter((m) => m.type === "ink.draw"),
  ).toHaveLength(1);
  // Drawings survive the lag, the rack and the next game.
  const drawings = (name: string) =>
    log(enter(name, true)).filter((m) => m.type === "ink.draw").length;
  send(a, ready);
  send(b, ready);
  send(b, { type: "match.resign" });
  send(a, { type: "match.rematch" });
  send(a, ready);
  send(b, ready);
  expect(log(v).some((m) => m.type === "ink.clear" && !m.author)).toBe(false);
  expect(drawings("Z")).toBe(1);
  // A long line arrives in pieces and is kept as one, whole.
  for (let i = 0; i < 50; i++)
    room.draw(v, {
      ...line,
      stroke: 2,
      points: [
        [i / 100, 0],
        [(i + 1) / 100, 0],
      ],
    });
  const whole = log(enter("L", true)).filter((m) => m.type === "ink.draw");
  expect(whole).toHaveLength(2);
  expect(whole.at(-1)).toMatchObject({ stroke: 2 });
  expect(whole.at(-1)?.points).toHaveLength(51);
  // On another table they would be out of place.
  send(b, { type: "match.resign" });
  send(a, { type: "match.rematch" });
  send(a, {
    type: "room.settings",
    settings: { ...room.state(a).settings, mode: "carom" },
  });
  send(a, ready);
  send(b, ready);
  expect(log(v).findLast((m) => m.type === "ink.clear")).toMatchObject({
    author: null,
  });
  expect(drawings("N")).toBe(0);
  expect(
    [...log(a), ...log(b)].filter((m) => m.type.startsWith("ink")),
  ).toEqual([]);
  room.close();
});
test("NET-11 cutthroat admite tres, sigue con dos si uno se va y libera su sitio", () => {
  const { room, people, enter, send } = table(["A", "B"]);
  const [a, b] = people;
  if (!a || !b) throw Error();
  expect(() => enter("C")).toThrow();
  const settings = (mode: "cutthroat" | "nine", breaker: 1 | 2 | 3 = 1) =>
    ({
      type: "room.settings",
      settings: {
        venue: "club",
        balls: "clasicas",
        aimGuide: "OFF",
        pokes: false,
        mode,
        breaker,
      },
    }) as const;
  expect(() => send(a, settings("nine", 3))).toThrow();
  send(a, settings("cutthroat", 3));
  send(a, ready);
  send(b, ready);
  expect(room.state(a).match).toBeNull();
  const c = enter("C");
  expect(() => send(a, settings("nine"))).toThrow();
  for (const p of [a, b, c]) if (!room.state(a).match) send(p, ready);
  for (const p of [a, b, c])
    if (!room.state(a).match && !room.state(a).players[room.seat(p) - 1]?.ready)
      send(p, ready);
  expect(room.state(c)).toMatchObject({
    seat: 3,
    match: { mode: "cutthroat", turn: 3 },
  });
  expect(room.state(a).snapshot.profile.dynamic).toBe(1);
  send(c, { type: "match.resign" });
  expect(room.state(a).match).toMatchObject({ gone: [3], turn: 1 });
  send(c, { type: "room.leave" });
  expect(c.room).toBeNull();
  // Whoever left hears nothing more of this table, not even from another one.
  const elsewhere = new Room(90);
  const heard: unknown[] = [];
  elsewhere.add(c);
  c.send = (data) => heard.push(data);
  c.socket = { close: () => {} } as unknown as WebSocket;
  room.publish();
  room.pose(a, pose);
  expect(heard).toEqual([]);
  expect(room.state(a).players[2]).toMatchObject({ online: false });
  elsewhere.close();
  // Back to look on, the seat is not taken again after the game.
  c.socket = null;
  room.look(c);
  room.connect(c);
  heard.length = 0;
  room.publish();
  expect(heard).toMatchObject([{ type: "room.state", seat: null }]);
  // The two that stay are not held back by the empty seat.
  send(a, { type: "ball.place", x: -0.7, y: 0 });
  room.expire(Date.now() + 200000);
  expect(room.state(a).match?.winner).toBeNull();
  send(b, { type: "match.resign" });
  expect(room.state(a).match).toMatchObject({ winner: 1 });
  send(a, { type: "match.rematch" });
  expect(room.state(a)).toMatchObject({ match: null });
  expect(room.state(a).players).toHaveLength(2);
  expect(room.state(a).invitation).not.toBeNull();
  room.close();
});

test("NET-11 snooker y carambolas ponen su mesa y validan con sus medidas", async () => {
  const built = (await import("../../apps/server/dist/room.js")) as unknown as {
    Guest: typeof Guest;
    Room: typeof Room;
  };
  for (const [mode, id, count] of [
    ["snooker", 1, 22],
    ["carom", 2, 3],
  ] as const) {
    const { room, people, send } = table(["A", "B"], built);
    const [a, b] = people;
    if (!a || !b) throw Error();
    send(a, {
      type: "room.settings",
      settings: {
        venue: "club",
        balls: "clasicas",
        aimGuide: "OFF",
        pokes: false,
        mode,
        breaker: 1,
      },
    });
    send(a, ready);
    send(b, ready);
    const s = room.state(b);
    expect(s.snapshot.profile.table).toBe(id);
    expect(s.snapshot.balls).toHaveLength(count);
    expect(s.match).toMatchObject({ mode, turn: 1, scores: [0, 0] });
    const place = (x: number, y: number) =>
      send(a, { type: "ball.place", x, y });
    if (mode === "snooker") {
      // Behind the line but outside the D, and then inside it.
      expect(() => place(-1.2, 0.5)).toThrow();
      place(-1.2, 0.1);
    } else expect(() => place(-0.7, 0)).toThrow();
    const white = room.state(a).snapshot.balls[0]?.p;
    if (!white) throw Error();
    const yaw = Math.atan2(
      -white[1],
      (mode === "snooker" ? 1.1 : 0.71) - white[0],
    );
    const shot = (x: number): Action => ({
      type: "shot.commit",
      shotId: randomUUID(),
      body: { x, y: white[1] },
      cmd: {
        azimuthRad: yaw,
        elevationRad: 0.09,
        tipOffsetXMeter: 0,
        tipOffsetZMeter: 0,
        cueSpeedMps: 1.5,
        contactModel: "dynamic",
      },
    });
    // A place that is free beside the pool table is inside the snooker one.
    if (mode === "snooker") expect(() => send(a, shot(-1.74))).toThrow();
    send(a, shot(mode === "snooker" ? -2.25 : -1.9));
    await vi.waitFor(() => expect(room.state(a).moving).toBe(false), 20000);
    const after = room.state(a);
    expect(after.match?.phase).not.toBe("break");
    expect(after.snapshot.balls).toHaveLength(count);
    if (mode === "carom") {
      // The turn passed, so the ball that was struck is now number 1.
      expect(after.match).toMatchObject({ turn: 2, phase: "play" });
      expect(after.snapshot.balls[0]?.p.slice(0, 2)).toEqual([-0.71, 0]);
    }
    room.close();
  }
}, 45000);
test("REG-15 FIS-16 el servidor juega el poder ganado y lo envía con cada estado", async () => {
  const built = (await import("../../apps/server/dist/room.js")) as unknown as {
    Guest: typeof Guest;
    Room: typeof Room;
  };
  const { room, people, send, log } = table(["A", "B"], built);
  const [a, b] = people;
  if (!a || !b) throw Error();
  send(a, {
    type: "room.settings",
    settings: {
      venue: "club",
      balls: "clasicas",
      aimGuide: "OFF",
      pokes: false,
      mode: "powers",
      breaker: 1,
    },
  });
  send(a, ready);
  send(b, ready);
  const { snapshot, match } = room.state(b);
  expect(snapshot.balls).toHaveLength(29);
  expect(match).toMatchObject({ mode: "powers", power: null, turn: 1 });
  // As if it had been won: which one comes out depends on the shot.
  (room as unknown as { match: { power: string } }).match.power = "tiger";
  const white = snapshot.balls[0]?.p;
  if (!white) throw Error();
  send(a, { type: "ball.place", x: white[0], y: white[1] });
  send(a, {
    type: "shot.commit",
    shotId: randomUUID(),
    body: { x: -1.74, y: white[1] },
    cmd: {
      azimuthRad: 0,
      elevationRad: 0.09,
      tipOffsetXMeter: 0,
      tipOffsetZMeter: 0,
      cueSpeedMps: 3,
      contactModel: "dynamic",
    },
  });
  await vi.waitFor(() => expect(room.state(a).moving).toBe(false), 40000);
  const seen = log(b).flatMap((m) =>
    m.type === "physics.snapshot" ? [m.snapshot.power?.kind] : [],
  );
  expect(seen).toContain("tiger");
  const after = room.state(b);
  expect(after.match).toMatchObject({ turn: 2, power: null });
  expect(after.match?.scores[0]).toBeGreaterThan(0);
  expect(after.snapshot.power).toBeUndefined();
  room.close();
}, 45000);
test("NET-12 el chat llega a quien debe, se recupera y no toca la partida", () => {
  const { room, people, enter, log } = table(["A", "B"]);
  const [a, b] = people;
  if (!a || !b) throw Error();
  const v = enter("V", true),
    w = enter("W", true);
  const said = (p: Guest) =>
    log(p).flatMap((m) => (m.type === "chat.say" ? [m] : []));
  for (const text of ["hola", " ¡Buen tiro! 👏 ", "<b>x</b>", "👨‍👩‍👧"])
    expect(talk.safeParse({ type: "chat.say", text }).success).toBe(true);
  for (const text of ["", "   ", "a".repeat(141), "a\nb", "a\u202eb", "a\0", 3])
    expect(talk.safeParse({ type: "chat.say", text }).success).toBe(false);
  expect(
    talk.safeParse({ type: "chat.say", text: "x", name: "Otro" }).success,
  ).toBe(false);
  const before = room.state(a);
  room.say(a, { type: "chat.say", text: "suerte" });
  room.say(v, { type: "chat.say", text: "mira la banda" });
  expect(said(a)).toMatchObject([
    { name: "A", text: "suerte", own: true, watcher: false },
  ]);
  expect(said(b)).toMatchObject([{ name: "A", text: "suerte", own: false }]);
  for (const p of [v, w])
    expect(said(p).map((m) => m.text)).toEqual(["suerte", "mira la banda"]);
  expect(room.state(a)).toEqual(before);
  // Coming back recovers only what each one could read.
  for (let i = 0; i < 40; i++)
    room.say(b, { type: "chat.say", text: `mensaje ${i}` });
  const count = said(a).length;
  room.connect(a);
  const again = said(a).slice(count);
  expect(again).toHaveLength(30);
  expect(again.at(-1)?.text).toBe("mensaje 39");
  expect(again.every((m) => !m.watcher)).toBe(true);
  expect(() =>
    room.say(new Guest("X"), { type: "chat.say", text: "hola" }),
  ).toThrow();
  room.close();
  expect(() => room.say(a, { type: "chat.say", text: "hola" })).toThrow();
});
test("NET-12 el servidor frena a quien escribe demasiado rápido", async ({
  onTestFinished,
}) => {
  const origin = "http://127.0.0.1:5173",
    app = createServer(origin);
  onTestFinished(async () => {
    await app.close();
  });
  const url = await app.listen({ host: "127.0.0.1", port: 0 });
  const post = (path: string, payload: object, cookie = "") =>
    app.inject({
      method: "POST",
      url: `/api/v1/${path}`,
      payload,
      headers: { origin, cookie, "content-type": "application/json" },
    });
  const cookie =
    String((await post("sessions", { name: "A" })).headers["set-cookie"]).split(
      ";",
    )[0] ?? "";
  await post("rooms", {}, cookie);
  const ws = new WebSocket(`${url.replace("http", "ws")}/ws/v1`, {
    headers: { origin, cookie },
  });
  const heard: Update[] = [];
  ws.on("message", (raw) => heard.push(JSON.parse(raw.toString())));
  await vi.waitFor(() => expect(heard.length).toBeGreaterThan(0));
  for (let i = 0; i < 32; i++)
    ws.send(JSON.stringify({ type: "chat.say", text: `n ${i}` }));
  await vi.waitFor(() =>
    expect(heard.filter((m) => m.type === "error").map((m) => m.code)).toEqual([
      "CHAT_REJECTED",
      "CHAT_REJECTED",
    ]),
  );
  expect(heard.filter((m) => m.type === "chat.say")).toHaveLength(30);
  expect(ws.readyState).toBe(WebSocket.OPEN);
  ws.close();
});

// The table inside the compiled server, where the worker of a shot exists.
const compiled = async () =>
  (await import("../../apps/server/dist/room.js")) as unknown as {
    Guest: typeof Guest;
    Room: typeof Room;
  };
const lagShot = (y: number, cueSpeedMps: number): Action => ({
  type: "shot.commit",
  shotId: randomUUID(),
  body: { x: -1.74, y },
  cmd: {
    cueSpeedMps,
    azimuthRad: 0,
    elevationRad: 0.12,
    contactModel: "dynamic",
  },
});
test("REG-13/14 la sala sortea el saque con el tiro a banda y en la revancha saca quien perdió", async () => {
  const { room, people, send } = table(["A", "B"], await compiled());
  const [a, b] = people;
  if (!a || !b) throw Error();
  expect(room.state(a).settings.breaker).toBe(0);
  send(a, ready);
  send(b, ready);
  expect(room.state(a).match).toMatchObject({ phase: "lag", turn: 1 });
  expect(room.state(a).snapshot.balls).toHaveLength(1);
  const id = room.state(a).matchId;
  const shoot = async (p: Guest, y: number, speed: number) => {
    const { turnId } = room.state(p);
    send(p, lagShot(y, speed));
    await vi.waitFor(() => expect(room.state(p).turnId).toBe(turnId + 1), {
      timeout: 15000,
    });
  };
  // Only whoever has the turn. Too soft for the foot rail: it does not count.
  expect(() => send(b, lagShot(-0.3175, 2))).toThrow();
  await shoot(a, -0.3175, 0.6);
  expect(room.state(a).match).toMatchObject({
    phase: "lag",
    turn: 2,
    lag: [-1, null],
  });
  await shoot(b, 0.3175, 2);
  const after = room.state(a);
  expect(after.match).toMatchObject({ phase: "break", turn: 2, breaker: 2 });
  expect(after.match?.lag[1]).toBeGreaterThan(0);
  expect(after.snapshot.balls).toHaveLength(16);
  expect(after.matchId).not.toBe(id);
  // The winner of the lag lost the game, and then the other way round.
  for (const [loser, seat] of [
    [a, 1],
    [b, 2],
    [b, 2],
  ] as const) {
    send(loser, { type: "match.resign" });
    send(a, { type: "match.rematch" });
    expect(room.state(a).settings.breaker).toBe(seat);
    send(a, ready);
    send(b, ready);
    expect(room.state(a).match).toMatchObject({ phase: "break", turn: seat });
  }
  room.close();
}, 45000);
test("REG-13 retirarse durante el tiro a banda", () => {
  const { room, people, enter, send } = table(["A", "B"]);
  const [a, b] = people;
  if (!a || !b) throw Error();
  send(a, {
    type: "room.settings",
    settings: { ...room.state(a).settings, mode: "cutthroat" },
  });
  const c = enter("C");
  for (const p of [a, b, c]) send(p, ready);
  expect(room.state(a).match).toMatchObject({ phase: "lag", turn: 1 });
  // The two that stay lag again. When one more leaves, the last one wins.
  send(a, { type: "match.resign" });
  expect(room.state(b).match).toMatchObject({
    phase: "lag",
    turn: 2,
    gone: [1],
    lag: [null, null, null],
  });
  send(b, { type: "match.resign" });
  expect(room.state(c).match).toMatchObject({ winner: 3 });
  room.close();
});

test("NET-17 FIS-18 la tiza se frota con su ritmo y los toques solo donde se permiten", () => {
  const { room, people, send, log } = table(["A", "B"]);
  const [a, b] = people;
  if (!a || !b) throw Error();
  const heard = (type: string) => log(b).filter((m) => m.type === type);
  room.gesture(a, { type: "cue.chalk" }, 10000);
  room.gesture(a, { type: "cue.chalk" }, 10100);
  expect(heard("cue.chalk")).toEqual([
    { type: "cue.chalk", seat: 1, level: 1 },
  ]);
  const near = { ...pose, x: -1.9, y: 0.6, yaw: -Math.PI / 2 };
  room.pose(a, near);
  room.pose(b, { ...pose, x: -1.9, y: -0.7 });
  // Off until the host allows it.
  expect(() => room.gesture(a, { type: "player.poke" }, 20000)).toThrow();
  send(a, {
    type: "room.settings",
    settings: { ...room.state(a).settings, pokes: true, breaker: 1 },
  });
  send(b, ready);
  send(a, ready);
  room.gesture(a, { type: "player.poke" }, 30000);
  // Neither twice in a row nor while the other recovers.
  room.gesture(a, { type: "player.poke" }, 30100);
  room.gesture(a, { type: "player.poke" }, 32000);
  expect(heard("player.poked")).toEqual([
    { type: "player.poked", seat: 2, by: 1 },
  ]);
  // Nobody is reached from the other side of the table or facing away.
  room.pose(a, { ...near, yaw: Math.PI / 2 });
  room.gesture(a, { type: "player.poke" }, 40000);
  room.pose(a, { ...near, x: 1.9, yaw: Math.PI });
  room.gesture(a, { type: "player.poke" }, 50000);
  expect(heard("player.poked")).toHaveLength(1);
});
