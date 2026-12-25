import Fastify, { type FastifyRequest } from "fastify";
import websocket from "@fastify/websocket";
import {
  create,
  packet,
  guest,
  ink,
  join,
  presence,
  talk,
} from "@rps/protocol";
import { Guest, Room, token } from "./room.js";
export function createServer(
  origin = process.env.ORIGIN ?? "http://127.0.0.1:5173",
  seed?: () => number,
  grace = Number(process.env.GRACE_SECONDS ?? 90),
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
  function allow(key: string, max: number) {
    let slot = limits.get(key);
    if (!slot || slot.end <= Date.now()) {
      if (limits.size >= 10000) return false;
      slot = { end: Date.now() + 60000, count: 0 };
      limits.set(key, slot);
    }
    return ++slot.count <= max;
  }
  function key(req: FastifyRequest) {
    return (
      req.headers.cookie
        ?.split(/; */)
        .find((c) => c.startsWith(`${cookie}=`))
        ?.slice(cookie.length + 1) ?? ""
    );
  }
  const session = (req: FastifyRequest) => sessions.get(key(req));
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [id, r] of rooms) {
      r.expire(now);
      if (r.closed) rooms.delete(id);
    }
    for (const [k, p] of sessions)
      if (!p.room && now - p.offline > 900000) sessions.delete(k);
    for (const [k, v] of limits) if (v.end <= now) limits.delete(k);
  }, 1000);
  const ping = setInterval(() => {
    for (const p of sessions.values())
      if (p.socket) {
        if (!p.alive) p.socket.terminate();
        else {
          p.alive = false;
          p.socket.ping();
        }
      }
  }, 10000);
  app.addHook("onClose", async () => {
    clearInterval(sweep);
    clearInterval(ping);
    for (const r of rooms.values()) r.close();
  });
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
      if (!allow(req.ip, 180)) return reply.code(429).send();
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
      if (sessions.size >= 2048 || !allow(`new${req.ip}`, 30))
        return reply.code(429).send();
      const id = token(32);
      sessions.set(id, new Guest(data.data.name));
      reply.header(
        "Set-Cookie",
        cookie +
          "=" +
          id +
          "; Path=/; HttpOnly; SameSite=Strict" +
          (secure ? "; Secure" : ""),
      );
      return { roomId: null };
    });
    api.post("/api/v1/rooms", async (req, reply) => {
      const p = session(req);
      if (!p || p.room) return reply.code(403).send();
      const data = create.safeParse(req.body ?? {});
      if (!data.success) return reply.code(400).send();
      if (rooms.size >= 10) return reply.code(503).send();
      const r = new Room(grace, seed, data.data.venue);
      if ([...rooms.values()].some((x) => x.code === r.code))
        return reply.code(503).send();
      rooms.set(r.id, r);
      r.add(p);
      return { roomId: r.id, invite: r.invite, code: r.code };
    });
    api.post("/api/v1/rooms/join", async (req, reply) => {
      const p = session(req),
        data = join.safeParse(req.body);
      if (!p || p.room) return reply.code(403).send();
      if (!allow(`join${req.ip}`, 12) || !allow(`guest${key(req)}`, 6))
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
              allow(`poses${req.ip}`, 4800) &&
              !r.closed
            )
              try {
                r.pose(p, seen.data.pose);
              } catch {
                /* An impossible place is not shown. */
              }
            return;
          }
          const drawn = ink.safeParse(data);
          if (drawn.success) {
            if (
              allow(`ink${key(req)}`, 900) &&
              allow(`inks${req.ip}`, 3600) &&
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
              allow(`chats${req.ip}`, 120) &&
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
          if (!allow(`ws${key(req)}`, 180) || !allow(`frames${req.ip}`, 720)) {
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
