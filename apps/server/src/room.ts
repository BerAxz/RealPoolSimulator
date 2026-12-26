import { randomBytes, randomInt } from "node:crypto";
import { Worker } from "node:worker_threads";
import { type Event, PhysicsWorld, tableOf } from "@rps/physics";
import type {
  Drawing,
  Ink,
  Message,
  Packet,
  Pose,
  Settings,
  Shot,
  State,
  Talk,
  Update,
} from "@rps/protocol";
import { checksum, protocolVersion } from "@rps/protocol";
import {
  abandon,
  adjudicate,
  choose,
  conclude,
  headOptions,
  layout,
  type Match,
  modes,
  place,
  playable,
  type Seat,
  spot,
  start,
  tableFor,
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
const audience = 12,
  drawings = 600,
  remembered = 30;
// All online tables use the engine with flight, spin curves and jumps.
const engine = { dynamic: 1 };
function check(condition: unknown): asserts condition {
  if (!condition) throw Error("invalid");
}
export class Room {
  readonly id = token(16);
  readonly code = token(5).toUpperCase();
  readonly invite = token(24);
  expires = Date.now() + 900000;
  readonly members: Guest[] = [];
  // Another secret: it never gives a seat, and the invitation never expires it.
  readonly watch = token(5).toUpperCase();
  readonly viewers: Guest[] = [];
  private authors = new Map<Guest, number>();
  private ink: (Drawing & { author: number })[] = [];
  private entered = 0;
  private said: { from: Guest; message: Omit<Message, "own"> }[] = [];
  private spoken = 0;
  private ready = new Set<Guest>();
  private settings: Settings = {
    venue: "club",
    mode: "eight",
    aimGuide: "OFF",
    breaker: 1,
  };
  private settingsRevision = 1;
  private revision = 0;
  private matchId: string | null = null;
  private turnId = 0;
  private match: Match | null = null;
  private placed = false;
  private snapshot = new PhysicsWorld(layout(42), engine).snapshot();
  private worker: Worker | null = null;
  private last: Shot | null = null;
  private ids = new Set<string>();
  private leaving = new Set<Seat>();
  private journal: unknown[] = [];
  touched = Date.now();
  closed = false;
  constructor(
    readonly grace: number,
    private seed = () => randomInt(2 ** 32),
    venue: Settings["venue"] = "club",
  ) {
    this.settings.venue = venue;
  }
  get seats() {
    return modes[this.settings.mode].seats;
  }
  get open() {
    return !this.match && this.members.length < this.seats;
  }
  add(p: Guest) {
    check(!p.room && !this.closed && this.open && Date.now() < this.expires);
    this.members.push(p);
    p.room = this;
    p.offline = Date.now();
    this.publish();
  }
  look(p: Guest) {
    check(!p.room && !this.closed && this.viewers.length < audience);
    this.viewers.push(p);
    this.authors.set(p, ++this.entered);
    p.room = this;
    p.offline = Date.now();
  }
  seat(p: Guest): Seat {
    const i = this.members.indexOf(p);
    check(i >= 0);
    return (i + 1) as Seat;
  }
  // Somebody who left keeps a number here but may already be in another room,
  // or back in this one to look on.
  private seated(p: Guest) {
    return p.room === this && !this.viewers.includes(p);
  }
  private get present() {
    return [...this.members.filter((p) => this.seated(p)), ...this.viewers];
  }
  private get names() {
    return this.viewers.filter((v) => v.socket).map((v) => v.name);
  }
  // Those who look on never change the revision: a shot under way must not be
  // refused because somebody came in.
  private audience() {
    for (const p of this.present)
      p.send({ type: "room.viewers", names: this.names });
  }
  connect(p: Guest) {
    if (!this.viewers.includes(p)) {
      this.publish();
      this.recall(p);
      return;
    }
    p.send(this.state(p));
    this.recall(p);
    for (const piece of this.ink) p.send(piece);
    this.audience();
  }
  // Players would get advice from whoever sees the drawings, so they only read
  // each other. Those who look on read everything.
  private hears(p: Guest, watcher: boolean) {
    return !watcher || this.viewers.includes(p);
  }
  // What was said before coming in or back. The client skips what it has.
  private recall(p: Guest) {
    for (const { from, message } of this.said)
      if (this.hears(p, message.watcher))
        p.send({ ...message, own: from === p });
  }
  say(p: Guest, { type, text }: Talk) {
    check(!this.closed && p.room === this);
    const watcher = this.viewers.includes(p);
    const message = { type, text, id: ++this.spoken, name: p.name, watcher };
    this.said.push({ from: p, message });
    if (this.said.length > remembered) this.said.shift();
    if (!watcher) this.touched = Date.now();
    for (const m of this.present)
      if (this.hears(m, watcher)) m.send({ ...message, own: m === p });
  }
  draw(p: Guest, msg: Ink) {
    const author = this.authors.get(p);
    check(!this.closed && this.viewers.includes(p) && author);
    if (msg.type === "ink.clear") {
      this.wipe(author);
      return;
    }
    const piece = { ...msg, author };
    this.ink.push(piece);
    if (this.ink.length > drawings) this.ink.shift();
    for (const v of this.viewers)
      if (v !== p && (v.socket?.bufferedAmount ?? 0) < 65536) v.send(piece);
  }
  private wipe(author: number | null) {
    this.ink = author ? this.ink.filter((d) => d.author !== author) : [];
    for (const v of this.viewers) v.send({ type: "ink.clear", author });
  }
  private drop(p: Guest) {
    const i = this.viewers.indexOf(p);
    if (i >= 0) this.viewers.splice(i, 1);
    this.release(p);
    this.audience();
  }
  private release(p: Guest) {
    p.room = null;
    p.socket?.close(4000, "closed");
    p.socket = null;
    p.offline = Date.now();
  }
  // Whoever left a game of three keeps the number of the seat, nothing else.
  private playing(p: Guest) {
    return !this.match?.gone.includes(this.seat(p));
  }
  state(p: Guest): State {
    return {
      type: "room.state",
      protocolVersion,
      invitation:
        this.open && p === this.members[0]
          ? { token: this.invite, code: this.code }
          : null,
      watch: this.watch,
      seat: this.viewers.includes(p) ? null : this.seat(p),
      viewers: this.names,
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
        online: this.seated(m) && !!m.socket,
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
    for (const p of this.present) p.send(this.state(p));
  }
  disconnect(p: Guest) {
    p.socket = null;
    p.offline = Date.now();
    if (this.viewers.includes(p)) return this.audience();
    this.ready.delete(p);
    this.publish();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    void this.worker?.terminate();
    for (const p of this.present) this.release(p);
  }
  expire(now: number) {
    const late = (p: Guest) =>
      !p.socket && now - p.offline >= this.grace * 1000;
    for (const p of this.viewers.filter(late)) this.drop(p);
    const gone = this.members.find((p) => late(p) && this.playing(p));
    if (this.worker) {
      if (gone) this.leaving.add(this.seat(gone));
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
    check(
      !this.closed &&
        this.members.includes(p) &&
        walkable(pose.x, pose.y, tableOf(this.snapshot.profile)),
    );
    const seat = this.seat(p);
    for (const m of this.present)
      if (m !== p && (m.socket?.bufferedAmount ?? 0) < 65536)
        m.send({ type: "player.pose", seat, pose });
  }
  private resign(seat: Seat) {
    if (this.worker) {
      this.leaving.add(seat);
      return;
    }
    if (this.match && !this.match.winner) {
      const { turn } = this.match;
      this.match = abandon(this.match, seat, this.snapshot.balls);
      if (this.match.turn !== turn) {
        this.turnId++;
        this.placed = false;
      }
      this.journal.push(this.match);
      this.publish();
    }
  }
  private rack(match: Match) {
    this.matchId = token(16);
    const seed = this.seed();
    this.snapshot = new PhysicsWorld(layout(seed, this.settings.mode), {
      ...engine,
      table: tableFor(this.settings.mode).id,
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
    this.leaving.clear();
    this.wipe(null);
  }
  handle(p: Guest, msg: Packet) {
    if (this.viewers.includes(p)) {
      check(!this.closed && msg.roomId === this.id);
      if (msg.action.type === "room.leave") this.drop(p);
      else {
        check(msg.action.type === "match.resume");
        p.send(this.state(p));
      }
      return;
    }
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
      if (m && !m.winner && this.playing(p)) this.resign(seat);
      else if (m && !m.winner) {
        this.release(p);
        this.publish();
      } else this.close();
      return;
    }
    if (a.type === "match.resign") {
      check(m && !m.winner && this.playing(p));
      this.resign(seat);
      return;
    }
    if (!m) {
      if (a.type === "room.settings") {
        const { seats } = modes[a.settings.mode];
        check(
          seat === 1 &&
            this.members.length <= seats &&
            a.settings.breaker <= seats,
        );
        this.settings = a.settings;
        this.settingsRevision++;
        this.ready.clear();
      } else {
        check(a.type === "room.ready");
        if (a.ready) this.ready.add(p);
        else this.ready.delete(p);
        if (
          this.ready.size === this.seats &&
          this.members.every((x) => x.socket)
        ) {
          this.ready.clear();
          this.rack(start(this.settings.breaker, this.settings.mode));
        }
      }
    } else if (m.winner) {
      check(a.type === "match.rematch");
      this.matchId = null;
      this.match = null;
      // Seats of those who left are free again.
      const here = this.members.filter((x) => this.seated(x));
      this.members.splice(0, this.members.length, ...here);
      if (this.open) this.expires = Date.now() + 900000;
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
          this.members.every((x) => x.socket || !this.playing(x)) &&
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
        check(m.hand && playable(m));
        this.snapshot = new PhysicsWorld(
          place(balls, 0, a.x, a.y, m.hand, tableFor(m.mode)),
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
    const table = tableFor(m.mode);
    check(
      white?.id === 0 &&
        walkable(a.body.x, a.body.y, table) &&
        reachable({ ...a.body, yaw }, white.p, yaw, table) &&
        clearStroke(white.p, a.cmd, before, table),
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
        for (const p of this.present)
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
        const after = conclude(adjudicate(m, before, events), snapshot.balls);
        this.match = after.match;
        if (after.balls !== snapshot.balls)
          this.snapshot = new PhysicsWorld(
            after.balls,
            snapshot.profile,
          ).snapshot();
        this.journal.push(this.match);
        this.turnId++;
        this.placed = false;
        const leaving = [...this.leaving];
        this.leaving.clear();
        for (const seat of leaving) this.resign(seat);
        this.publish();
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
