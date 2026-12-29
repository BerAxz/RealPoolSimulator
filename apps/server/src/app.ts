import websocket from "@fastify/websocket";
import {
  create,
  credentials,
  type Found,
  farewell,
  gesture,
  guest,
  ink,
  join,
  type Lobby,
  type Person,
  packet,
  presence,
  register,
  type Social,
  type SocialUpdate,
  search,
  social,
  talk,
  visit,
} from "@rps/protocol";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import { Accounts, Busy, guessable, keyOf } from "./accounts.js";
import { Queue } from "./queue.js";
import { Guest, Room, token } from "./room.js";

// An open page of somebody with an account.
type Link = {
  person: Person;
  login: string;
  socket: WebSocket;
  alive: boolean;
  shown: string;
};
// Whoever has an IPv6 address has a whole network of them: they count as one.
// A connection already cut has none.
export function network(ip = "") {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head = "", tail] = ip.split("::"),
    parts = head.split(":").filter(Boolean);
  const rest = tail?.split(":").filter(Boolean) ?? [];
  while (tail !== undefined && parts.length + rest.length < 8) parts.push("0");
  return [...parts, ...rest]
    .slice(0, 4)
    .map((p) => Number.parseInt(p, 16).toString(16))
    .join(":");
}
export function createServer(
  origin = process.env.ORIGIN ?? "http://127.0.0.1:5173",
  seed?: () => number,
  grace = Number(process.env.GRACE_SECONDS ?? 90),
  accounts = new Accounts(process.env.DATABASE || ":memory:"),
) {
  const url = new URL(origin);
  const secure = url.protocol === "https:";
  if (
    url.origin !== origin ||
    (!secure &&
      !(
        url.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(url.hostname)
      )) ||
    !Number.isInteger(grace) ||
    grace < 1 ||
    grace > 600
  )
    throw Error("Invalid origin or timeout");
  const cookie = secure ? "__Host-rps" : "rps";
  const app = Fastify({
    bodyLimit: 1024,
    trustProxy:
      process.env.PROXY === "1"
        ? (_ip: string, hop: number) => hop === 0
        : false,
  });
  const rooms = new Map<string, Room>(),
    sessions = new Map<string, Guest>();
  const limits = new Map<string, { end: number; count: number }>();
  const hour = 3600000;
  function allow(key: string, max: number, span = 60000) {
    let slot = limits.get(key);
    if (!slot || slot.end <= Date.now()) {
      if (limits.size >= 10000) return false;
      slot = { end: Date.now() + span, count: 0 };
      limits.set(key, slot);
    }
    return ++slot.count <= max;
  }
  const member = `${cookie}-account`;
  function key(req: FastifyRequest, name = cookie) {
    return (
      req.headers.cookie
        ?.split(/; */)
        .find((c) => c.startsWith(`${name}=`))
        ?.slice(name.length + 1) ?? ""
    );
  }
  const bake = (name: string, value: string, seconds?: number) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Strict` +
    (seconds === undefined ? "" : `; Max-Age=${seconds}`) +
    (secure ? "; Secure" : "");
  const session = (req: FastifyRequest) => sessions.get(key(req));
  const login = (req: FastifyRequest) => key(req, member);
  const queue = new Queue();
  // Pages open right now, by the number that each one made up.
  const pages = new Map<string, number>(),
    present = 50000;
  const links = new Set<Link>();
  const guestOf = (id: number) =>
    [...sessions.values()].filter((p) => p.account === id);
  function status(id: number) {
    if (guestOf(id).some((p) => p.room && p.socket)) return "playing";
    return [...links].some((l) => l.person.id === id) ? "online" : "offline";
  }
  const tell = (link: Link, data: SocialUpdate) => {
    if (link.socket.readyState === 1) link.socket.send(JSON.stringify(data));
  };
  const reach = (id: number, data: SocialUpdate) => {
    for (const l of links) if (l.person.id === id) tell(l, data);
  };
  // Friends and what they are doing, sent only when something changed.
  function refresh() {
    for (const link of links) {
      const { id, name } = link.person;
      const data: SocialUpdate = {
        type: "social.state",
        name,
        friends: accounts
          .friends(id)
          .map((f) => ({ ...f, status: status(f.id) })),
        incoming: accounts.incoming(id),
        outgoing: accounts.outgoing(id),
      };
      const text = JSON.stringify(data);
      if (text === link.shown) continue;
      link.shown = text;
      tell(link, data);
    }
  }
  // What happens between friends. The answer is a notice, never an error.
  function befriend({ id, name }: Person, msg: Social): string {
    if (msg.type === "friend.add") {
      const other = accounts.find(msg.name);
      if (!other) return `No hay nadie con el nombre ${msg.name}.`;
      if (other.id === id) return "Ese eres tú.";
      if (accounts.friendly(id, other.id))
        return `${other.name} ya es tu amigo.`;
      if (
        accounts.friends(id).length >= 200 ||
        accounts.outgoing(id).length >= 50 ||
        accounts.incoming(other.id).length >= 200
      )
        return "Hay demasiadas solicitudes pendientes.";
      accounts.ask(id, other.id);
      return accounts.friendly(id, other.id)
        ? `${other.name} y tú ya son amigos.`
        : `Solicitud enviada a ${other.name}.`;
    }
    if (msg.type === "friend.answer") {
      accounts.answer(msg.id, id, msg.accept);
      return "";
    }
    if (msg.type === "friend.remove") {
      accounts.part(id, msg.id);
      return "";
    }
    if (!accounts.friendly(id, msg.id)) return "Solo puedes invitar a amigos.";
    const room = guestOf(id)
      .map((p) => p.room)
      .find((r) => r?.members.some((m) => m.account === id) && r.open);
    const door = room?.welcome;
    if (!door) return "La sala está llena o ya empezó la partida.";
    const now = status(msg.id);
    if (now !== "online")
      return now === "playing"
        ? "Tu amigo está en otra partida."
        : "Tu amigo no está en línea.";
    reach(msg.id, { type: "social.invite", name, ...door });
    return "Invitación enviada.";
  }
  // Puts together those who are looking for a game while there is room.
  function pair() {
    while (rooms.size < 10) {
      const group = queue.take();
      if (!group) return;
      const r = new Room(grace, seed, group.decor, group.mode);
      rooms.set(r.id, r);
      for (const p of group.guests) r.add(p);
    }
  }
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [id, r] of rooms) {
      r.expire(now);
      if (r.closed) rooms.delete(id);
    }
    for (const [k, p] of sessions)
      if (!p.room && now - p.offline > 900000) sessions.delete(k);
    for (const [k, v] of limits) if (v.end <= now) limits.delete(k);
    for (const [k, seen] of pages) if (now - seen > present) pages.delete(k);
    refresh();
  }, 1000);
  const prune = setInterval(() => accounts.prune(), 3600000);
  const ping = setInterval(() => {
    for (const p of sessions.values())
      if (p.socket) {
        if (!p.alive) p.socket.terminate();
        else {
          p.alive = false;
          p.socket.ping();
        }
      }
    for (const l of links) {
      if (!l.alive || !accounts.who(l.login)) l.socket.terminate();
      else {
        l.alive = false;
        l.socket.ping();
      }
    }
  }, 10000);
  app.addHook("onClose", async () => {
    clearInterval(sweep);
    clearInterval(ping);
    clearInterval(prune);
    for (const r of rooms.values()) r.close();
    for (const l of links) l.socket.terminate();
    accounts.close();
  });
  // What fails inside stays inside.
  app.setErrorHandler<Error & { statusCode?: number }>((err, _req, reply) => {
    if (err instanceof Busy) return reply.code(503).send();
    const code = err.statusCode ?? 500;
    if (code >= 500) console.error("Error interno", err.name, err.stack);
    return reply.code(code).send();
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send());
  app.get("/health/live", async () => ({ status: "ok" }));
  // The deployment waits for open rooms and checks which version is running.
  app.get("/health/ready", async () => ({
    status: "ok",
    version: process.env.VERSION ?? "local",
    rooms: rooms.size,
  }));
  app.register(websocket, {
    options: { maxPayload: 2048, perMessageDeflate: false },
  });
  app.register(async (api) => {
    api.addHook("onRequest", async (req, reply) => {
      reply.header("Cache-Control", "no-store");
      if (!allow(network(req.ip), 180)) return reply.code(429).send();
      if (
        (req.method !== "GET" || req.headers.upgrade || req.headers.origin) &&
        req.headers.origin !== origin
      )
        return reply.code(403).send();
      if (
        req.method === "POST" &&
        !req.headers["content-type"]?.startsWith("application/json")
      )
        return reply.code(415).send();
    });
    api.post("/api/v1/sessions", async (req, reply) => {
      const data = guest.safeParse(req.body);
      if (!data.success) return reply.code(400).send();
      const old = session(req);
      if (old?.room) return { roomId: old.room.id };
      const person = accounts.who(login(req)),
        name = person?.name ?? data.data.name,
        account = person?.id ?? null;
      if (old && old.name === name && old.account === account)
        return { roomId: null };
      if (sessions.size >= 2048 || !allow(`new${network(req.ip)}`, 30))
        return reply.code(429).send();
      const id = token(32);
      if (old) {
        queue.remove(old);
        sessions.delete(key(req));
      }
      sessions.set(id, new Guest(name, account));
      reply.header("Set-Cookie", bake(cookie, id));
      return { roomId: null };
    });
    api.get("/api/v1/account", async (req) => ({
      name: accounts.who(login(req))?.name ?? null,
    }));
    const enter = (
      person: Person,
      req: FastifyRequest,
      reply: FastifyReply,
    ) => {
      // What this browser had before is worth nothing from now on.
      accounts.logout(login(req));
      reply.header(
        "Set-Cookie",
        bake(member, accounts.login(person.id), 30 * 86400),
      );
      return { name: person.name };
    };
    api.post("/api/v1/accounts", async (req, reply) => {
      const data = register.safeParse(req.body);
      if (!data.success) return reply.code(400).send();
      const { name, password } = data.data;
      if (guessable(name, password)) return reply.code(422).send();
      const from = network(req.ip);
      if (!allow(`register${from}`, 5) || !allow(`registers${from}`, 20, hour))
        return reply.code(429).send();
      const person = await accounts.create(name, password);
      return person ? enter(person, req, reply) : reply.code(409).send();
    });
    api.post("/api/v1/accounts/login", async (req, reply) => {
      const data = credentials.safeParse(req.body);
      // Counted before looking at anything, also for each name.
      if (
        !allow(`login${network(req.ip)}`, 10) ||
        !allow(`logins${network(req.ip)}`, 60, hour) ||
        (data.success && !allow(`login:${keyOf(data.data.name)}`, 30))
      )
        return reply.code(429).send();
      if (!data.success) return reply.code(401).send();
      const { name, password } = data.data;
      const person = await accounts.check(name, password);
      return person ? enter(person, req, reply) : reply.code(401).send();
    });
    // The identity of play goes with the account, except in a game under way.
    const forget = (guest?: Guest) => {
      if (!guest?.account || guest.room) return;
      queue.remove(guest);
      for (const [k, p] of sessions) if (p === guest) sessions.delete(k);
    };
    const leave = (gone: (l: Link) => boolean, reply: FastifyReply) => {
      for (const l of links) if (gone(l)) l.socket.close(4000, "closed");
      reply.header("Set-Cookie", bake(member, "", 0));
      return { name: null };
    };
    api.post("/api/v1/accounts/logout", async (req, reply) => {
      const mine = login(req);
      accounts.logout(mine);
      forget(session(req));
      return leave((l) => l.login === mine, reply);
    });
    api.post("/api/v1/accounts/delete", async (req, reply) => {
      const person = accounts.who(login(req)),
        data = farewell.safeParse(req.body);
      if (!person || !data.success) return reply.code(401).send();
      if (!allow(`login:${keyOf(person.name)}`, 10))
        return reply.code(429).send();
      if (!(await accounts.check(person.name, data.data.password)))
        return reply.code(401).send();
      accounts.remove(person.id);
      for (const p of guestOf(person.id)) forget(p);
      return leave((l) => l.person.id === person.id, reply);
    });
    // Asked again and again while somebody waits. Silence leaves the queue.
    api.post("/api/v1/match", async (req, reply) => {
      const p = session(req),
        data = search.safeParse(req.body);
      if (!p) return reply.code(403).send();
      if (!data.success) return reply.code(400).send();
      if (!p.room) {
        queue.put(p, data.data);
        pair();
      }
      return {
        roomId: p.room?.id ?? null,
        waiting: queue.waiting(p),
      } satisfies Found;
    });
    // How many people there are. Nothing about who they are is kept.
    api.post("/api/v1/lobby", async (req, reply) => {
      const data = visit.safeParse(req.body);
      if (!data.success) return reply.code(400).send();
      const { page } = data.data;
      if (pages.has(page) || pages.size < 5000) pages.set(page, Date.now());
      return {
        online: pages.size,
        searching: queue.tally(),
      } satisfies Lobby;
    });
    api.post("/api/v1/match/stop", async (req, reply) => {
      const p = session(req);
      if (!p) return reply.code(403).send();
      queue.remove(p);
      // The game may have been found just before.
      return { roomId: p.room?.id ?? null, waiting: 0 } satisfies Found;
    });
    api.get(
      "/ws/v1/social",
      {
        websocket: true,
        preValidation: async (req, reply) => {
          if (!accounts.who(login(req)) || req.headers.origin !== origin)
            return reply.code(403).send();
        },
      },
      (ws, req) => {
        const mine = login(req),
          person = accounts.who(mine);
        if (
          !person ||
          [...links].filter((l) => l.person.id === person.id).length >= 8
        ) {
          ws.close(4001);
          return;
        }
        const link: Link = {
          ...{ person, login: mine, socket: ws, alive: true, shown: "" },
        };
        links.add(link);
        ws.on("pong", () => {
          link.alive = true;
        });
        ws.on("close", () => {
          links.delete(link);
          refresh();
        });
        ws.on("message", (raw, binary) => {
          if (binary || !allow(`social${person.id}`, 60)) {
            ws.terminate();
            return;
          }
          let data: unknown;
          try {
            data = JSON.parse(raw.toString());
          } catch {
            /* Refused below. */
          }
          const msg = social.safeParse(data);
          // The account may have been closed from another page.
          if (!msg.success || !accounts.who(mine)) {
            ws.terminate();
            return;
          }
          const slow =
            /^friend\.(add|invite)$/.test(msg.data.type) &&
            !allow(`friends${person.id}`, 20);
          const text = slow
            ? "Vas muy rápido. Espera un momento."
            : befriend(person, msg.data);
          if (text) tell(link, { type: "social.notice", text });
          refresh();
        });
        refresh();
      },
    );
    api.post("/api/v1/rooms", async (req, reply) => {
      const p = session(req);
      if (!p || p.room) return reply.code(403).send();
      const data = create.safeParse(req.body ?? {});
      if (!data.success) return reply.code(400).send();
      if (rooms.size >= 10) return reply.code(503).send();
      const r = new Room(grace, seed, data.data);
      if ([...rooms.values()].some((x) => x.code === r.code))
        return reply.code(503).send();
      rooms.set(r.id, r);
      queue.remove(p);
      r.add(p);
      return { roomId: r.id, invite: r.invite, code: r.code };
    });
    api.post("/api/v1/rooms/join", async (req, reply) => {
      const p = session(req),
        data = join.safeParse(req.body);
      if (!p || p.room) return reply.code(403).send();
      if (!allow(`join${network(req.ip)}`, 12) || !allow(`guest${key(req)}`, 6))
        return reply.code(429).send();
      if (!data.success) return reply.code(400).send();
      const { invite, watch } = data.data;
      const r = [...rooms.values()].find((x) =>
        [x.invite, x.code, x.watch].includes(invite),
      );
      if (!r || r.closed) return reply.code(404).send();
      if (watch || invite === r.watch) {
        try {
          r.look(p);
        } catch {
          return reply.code(503).send();
        }
        return { roomId: r.id };
      }
      if (!r.open || Date.now() >= r.expires) return reply.code(404).send();
      r.add(p);
      return { roomId: r.id };
    });
    api.get("/api/v1/rooms/:id", async (req, reply) => {
      const p = session(req);
      if (!p?.room || p.room.id !== (req.params as { id: string }).id)
        return reply.code(403).send();
      return p.room.state(p);
    });
    api.get(
      "/ws/v1",
      {
        websocket: true,
        preValidation: async (req, reply) => {
          if (!session(req)?.room || req.headers.origin !== origin)
            return reply.code(403).send();
        },
      },
      (ws, req) => {
        const p = session(req),
          r = p?.room;
        if (!p || !r || p.socket) {
          ws.close(4001);
          return;
        }
        p.socket = ws;
        p.alive = true;
        ws.on("pong", () => {
          p.alive = true;
        });
        ws.on("close", () => {
          if (p.socket === ws) r.disconnect(p);
        });
        ws.on("message", (raw, binary) => {
          if (p.socket !== ws || ws.readyState !== 1) return;
          if (binary || !allow(`raw${key(req)}`, 2400)) {
            ws.terminate();
            return;
          }
          let data: unknown;
          try {
            data = JSON.parse(raw.toString());
          } catch {
            /* Answered below as an invalid message. */
          }
          // Poses have their own quota. The excess is dropped, never queued.
          const seen = presence.safeParse(data);
          if (seen.success) {
            if (
              allow(`pose${key(req)}`, 1200) &&
              allow(`poses${network(req.ip)}`, 4800) &&
              !r.closed
            )
              try {
                r.pose(p, seen.data.pose);
              } catch {
                /* An impossible place is not shown. */
              }
            return;
          }
          const moved = gesture.safeParse(data);
          if (moved.success) {
            if (allow(`gesture${key(req)}`, 240) && !r.closed)
              try {
                r.gesture(p, moved.data);
              } catch {
                /* Thrusts are off, or whoever looks on tried one. */
              }
            return;
          }
          const drawn = ink.safeParse(data);
          if (drawn.success) {
            if (
              allow(`ink${key(req)}`, 900) &&
              allow(`inks${network(req.ip)}`, 3600) &&
              !r.closed
            )
              try {
                r.draw(p, drawn.data);
              } catch {
                /* Players neither draw nor learn about drawings. */
              }
            return;
          }
          const said = talk.safeParse(data);
          if (said.success) {
            if (
              allow(`chat${key(req)}`, 30) &&
              allow(`chats${network(req.ip)}`, 120) &&
              !r.closed
            )
              try {
                r.say(p, said.data);
              } catch {
                /* Somebody who has just left. */
              }
            else
              p.send({
                type: "error",
                code: "CHAT_REJECTED",
                message: "Vas muy rápido. Espera un momento para escribir.",
              });
            return;
          }
          if (
            !allow(`ws${key(req)}`, 180) ||
            !allow(`frames${network(req.ip)}`, 720)
          ) {
            ws.terminate();
            return;
          }
          let parsed = false;
          try {
            const msg = packet.parse(data);
            parsed = true;
            r.handle(p, msg);
          } catch {
            p.send({
              type: "error",
              code: parsed ? "ACTION_REJECTED" : "INVALID_MESSAGE",
              message:
                "Acción rechazada. Revisa turno, postura y configuración.",
            });
            if (!r.closed && p.room === r) p.send(r.state(p));
          }
        });
        r.connect(p);
      },
    );
  });
  return app;
}
