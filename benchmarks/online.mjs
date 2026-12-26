// Measure concurrent room workers and JSON encoding without network or GPU.
import { Guest, Room } from "../apps/server/dist/room.js";
import { envelope } from "@rps/protocol";
import { randomUUID, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import assert from "node:assert/strict";
const {
  seed,
  shots: [{ body, cmd }],
} = JSON.parse(readFileSync("fixtures/online-match.json", "utf8"));
const start = performance.now(),
  hashes = new Set();
let bytes = 0,
  frames = 0,
  peak = 0;
const rooms = await Promise.all(
  Array.from(
    { length: 10 },
    () =>
      new Promise((resolve, reject) => {
        const room = new Room(90, () => seed),
          a = new Guest("A"),
          b = new Guest("B");
        const timer = setTimeout(() => reject(Error("timeout")), 30000);
        for (const p of [a, b]) {
          room.add(p);
          p.socket = {
            readyState: 1,
            bufferedAmount: 0,
            send(raw) {
              bytes += Buffer.byteLength(raw);
              if (p !== a) return;
              const s = JSON.parse(raw);
              if (s.type === "physics.snapshot") {
                frames++;
                peak = Math.max(peak, process.memoryUsage.rss());
              }
              if (s.turnId === 2) {
                clearTimeout(timer);
                hashes.add(
                  createHash("sha256")
                    .update(JSON.stringify(s.snapshot))
                    .digest("hex"),
                );
                resolve(s.snapshot.tick);
              }
            },
          };
        }
        const send = (p, action) =>
          room.handle(p, envelope(room.state(p), action));
        send(a, {
          type: "room.settings",
          settings: { ...room.state(a).settings, breaker: 1 },
        });
        for (const p of [a, b]) send(p, { type: "room.ready", ready: true });
        send(a, { type: "ball.place", x: -0.7, y: 0 });
        send(a, { type: "shot.commit", body, cmd, shotId: randomUUID() });
      }),
  ),
);
assert.equal(hashes.size, 1);
console.log({
  cpu: cpus()[0].model,
  rooms: rooms.length,
  ticks: rooms[0],
  elapsedMs: performance.now() - start,
  bytes,
  frames,
  peak,
  hashes,
});
