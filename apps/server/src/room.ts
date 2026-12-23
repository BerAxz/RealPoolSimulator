import { randomBytes, randomInt } from "node:crypto";
import { Worker } from "node:worker_threads";
import { type Event, inactive, PhysicsWorld } from "@rps/physics";
import type {
  Packet,
  Pose,
  Settings,
  Shot,
  State,
  Update,
} from "@rps/protocol";
import { checksum, protocolVersion } from "@rps/protocol";
import {
  adjudicate,
  choose,
  headOptions,
  layout,
  type Match,
  other,
  place,
  playable,
  type Seat,
  spot,
  start,
} from "@rps/rules";
import { clearStroke, reachable, walkable } from "@rps/shared";
import type { WebSocket } from "ws";
import type { Frame } from "./shot.js";

export const token = (size: number) => randomBytes(size).toString("hex");
export class Guest {
  room: Room | null = null;
  socket: WebSocket | null = null;
  offline = Date.now();
  alive = true;
  constructor(readonly name: string) {}
  send(data: Update) {
    const ws = this.socket;
    if (ws?.readyState !== 1) return;
    if (ws.bufferedAmount > 512 * 1024) ws.terminate();
    else ws.send(JSON.stringify(data));
  }
}
function check(condition: unknown): asserts condition {
  if (!condition) throw Error("invalid");
}
export class Room {
  readonly id = token(16);
  readonly code = token(5).toUpperCase();
  readonly invite = token(24);
  readonly expires = Date.now() + 900000;
  readonly members: Guest[] = [];
  private ready = new Set<Guest>();
  private settings: Settings = {
    experimental: false,
    aimGuide: "OFF",
    breaker: 1,
    manualAxisExtensionEnabled: false,
    overheadCameraEnabled: false,
  };
  private settingsRevision = 1;
  private revision = 0;
  private matchId: string | null = null;
  private turnId = 0;
  private match: Match | null = null;
  private placed = false;
  private snapshot = new PhysicsWorld(layout(42)).snapshot();
  private worker: Worker | null = null;
  private last: Shot | null = null;
  private ids = new Set<string>();
  private leaving: Seat | null = null;
  private journal: unknown[] = [];
  touched = Date.now();
  closed = false;
  constructor(
    readonly grace: number,
    private seed = () => randomInt(2 ** 32),
  ) {}
  add(p: Guest) {
    check(
      !p.room &&
        !this.closed &&
        this.members.length < 2 &&
        Date.now() < this.expires,
    );
    this.members.push(p);
    p.room = this;
    p.offline = Date.now();
    this.publish();
  }
  seat(p: Guest): Seat {
    check(this.members.includes(p));
    return this.members[0] === p ? 1 : 2;
  }
  state(p: Guest): State {
    return {
      type: "room.state",
      protocolVersion,
      invitation:
        this.members.length === 1 && p === this.members[0]
          ? { token: this.invite, code: this.code }
          : null,
      seat: this.seat(p),
      roomId: this.id,
      matchId: this.matchId,
      checksum: checksum(this.snapshot),
      revision: this.revision,
      turnId: this.turnId,
      settingsRevision: this.settingsRevision,
      settings: this.settings,
      match: this.match,
      placed: this.placed,
      snapshot: this.snapshot,
      players: this.members.map((m) => ({
        name: m.name,
        online: !!m.socket,
        ready: this.ready.has(m),
      })),
      moving: !!this.worker,
      shotId: this.last?.shotId ?? null,
      grace: this.grace,
    };
  }
  publish() {
    this.revision++;
    this.touched = Date.now();
    for (const p of this.members) p.send(this.state(p));
  }
  disconnect(p: Guest) {
    p.socket = null;
    p.offline = Date.now();
    this.ready.delete(p);
    this.publish();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    void this.worker?.terminate();
    for (const p of this.members) {
      p.room = null;
      p.socket?.close(4000, "closed");
      p.socket = null;
      p.offline = Date.now();
    }
  }
  expire(now: number) {
    const gone = this.members.find(
      (p) => !p.socket && now - p.offline >= this.grace * 1000,
    );
    if (this.worker) {
      if (gone) this.leaving ??= this.seat(gone);
      return;
    }
    if (gone && this.match && !this.match.winner) this.resign(this.seat(gone));
    else if (
      (gone && !this.match) ||
      (!this.match && this.members.length === 1 && now >= this.expires) ||
      now - this.touched > (this.match?.winner ? 300000 : 3600000)
    )
      this.close();
  }
  // Shown to the other player as it arrives. The match never reads it.
  pose(p: Guest, pose: Pose) {
    check(!this.closed && this.members.includes(p) && walkable(pose.x, pose.y));
    for (const m of this.members)
      if (m !== p && (m.socket?.bufferedAmount ?? 0) < 65536)
        m.send({ type: "player.pose", pose });
  }
  private resign(seat: Seat) {
    if (this.worker) {
      this.leaving ??= seat;
      return;
    }
    if (this.match && !this.match.winner) {
      this.match = {
        ...this.match,
        winner: other(seat),
        phase: "ended",
        message: "Abandono",
        choices: [],
        hand: null,
      };
      this.journal.push(this.match);
      this.publish();
    }
  }
  private rack(match: Match) {
    this.matchId = token(16);
    const seed = this.seed();
    this.snapshot = new PhysicsWorld(layout(seed), {
      dynamic: Number(this.settings.experimental),
    }).snapshot();
    this.journal.push({
      seed,
      matchId: this.matchId,
      settings: this.settings,
      version: this.snapshot.version,
      profile: this.snapshot.profile,
    });
    this.match = match;
    this.turnId++;
    this.placed = false;
    this.last = null;
    this.leaving = null;
  }
  handle(p: Guest, msg: Packet) {
    const seat = this.seat(p),
      a = msg.action,
      m = this.match;
    check(!this.closed && msg.roomId === this.id);
    if (a.type === "match.resume") {
      p.send(this.state(p));
      return;
    }
    check(
      msg.matchId === this.matchId &&
        msg.revision === this.revision &&
        msg.turnId === this.turnId &&
        msg.settingsRevision === this.settingsRevision,
    );
    if (a.type === "room.leave") {
      if (m && !m.winner) this.resign(seat);
      else this.close();
      return;
    }
    if (a.type === "match.resign") {
      check(m && !m.winner);
      this.resign(seat);
      return;
    }
    if (!m) {
      if (a.type === "room.settings") {
        check(seat === 1);
        this.settings = a.settings;
        this.settingsRevision++;
        this.ready.clear();
      } else {
        check(a.type === "room.ready");
        if (a.ready) this.ready.add(p);
        else this.ready.delete(p);
        if (this.ready.size === 2 && this.members.every((x) => x.socket)) {
          this.ready.clear();
          this.rack(start(this.settings.breaker));
        }
      }
    } else if (m.winner) {
      check(a.type === "match.rematch");
      this.matchId = null;
      this.match = null;
      this.ready.clear();
      this.settingsRevision++;
      this.last = null;
      this.placed = false;
      this.ids.clear();
      this.journal = [];
    } else {
      check(
        !this.worker &&
          seat === m.turn &&
          this.members.every((x) => x.socket) &&
          this.journal.length < 4096,
      );
      const balls = this.snapshot.balls;
      if (a.type === "match.choose") {
        const next = choose(m, a.choice);
        if (next.phase === "break") this.rack(next);
        else this.match = next;
      } else if (a.type === "ball.spot") {
        check(!this.placed && headOptions(m, balls).includes(a.id));
        this.snapshot = new PhysicsWorld(
          spot(balls, a.id),
          this.snapshot.profile,
        ).snapshot();
      } else if (a.type === "ball.place") {
        check(m.hand);
        this.snapshot = new PhysicsWorld(
          place(balls, 0, a.x, a.y, m.hand),
          this.snapshot.profile,
        ).snapshot();
        this.placed = true;
      } else {
        check(
          a.type === "shot.commit" &&
            (!m.hand || this.placed) &&
            !this.ids.has(a.shotId) &&
            playable(m),
        );
        this.launch(m, a);
      }
      this.journal.push(msg);
    }
    this.publish();
  }
  private launch(m: Match, a: Shot) {
    const before = this.snapshot.balls,
      white = before[0],
      yaw = a.cmd.azimuthRad;
    check(
      white?.id === 0 &&
        walkable(a.body.x, a.body.y) &&
        reachable({ ...a.body, yaw }, white.p, yaw) &&
        clearStroke(white.p, a.cmd, before),
    );
    const world = new PhysicsWorld(before, this.snapshot.profile);
    world.applyCueStrike(a.cmd);
    const initial = world.snapshot();
    const worker = new Worker(new URL("./shot.js", import.meta.url), {
      workerData: initial,
      resourceLimits: { maxOldGenerationSizeMb: 64 },
    });
    this.worker = worker;
    this.last = a;
    this.ids.add(a.shotId);
    this.snapshot = initial;
    const events: Event[] = [];
    worker.on("message", ({ snapshot, events: batch, rest }: Frame) => {
      if (this.closed) return;
      try {
        check(
          events.length + batch.length <= 65536 && snapshot.tick <= 480 * 120,
        );
        events.push(...batch);
        this.snapshot = snapshot;
        const digest = checksum(snapshot);
        for (const p of this.members)
          p.send({
            type: "physics.snapshot",
            protocolVersion,
            turnId: this.turnId,
            shotId: a.shotId,
            matchId: this.matchId,
            checksum: digest,
            revision: this.revision,
            snapshot,
            events: batch,
          });
        if (!rest) return;
        this.worker = null;
        this.match = adjudicate(m, before, events);
        if (
          m.phase === "break" &&
          snapshot.balls.some((b) => b.id === 8 && inactive(b))
        )
          this.snapshot = new PhysicsWorld(
            spot(snapshot.balls, 8),
            snapshot.profile,
          ).snapshot();
        this.journal.push(this.match);
        this.turnId++;
        this.placed = false;
        if (this.leaving && !this.match.winner) this.resign(this.leaving);
        else this.publish();
      } catch {
        this.close();
      }
    });
    worker.on("error", () => this.close());
    worker.on("exit", () => {
      if (this.worker === worker) this.close();
    });
  }
}
