import { randomBytes, randomInt } from "node:crypto";
import { Worker } from "node:worker_threads";
import {
  chalkSpent,
  type Event,
  PhysicsWorld,
  tableOf,
  tipFriction,
} from "@rps/physics";
import type {
  Decor,
  Drawing,
  Gesture,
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
import { checksum, protocolVersion, rub } from "@rps/protocol";
import {
  abandon,
  adjudicate,
  choose,
  conclude,
  headOptions,
  lagging,
  layout,
  loser,
  type Match,
  modes,
  opening,
  place,
  playable,
  type Seat,
  spot,
  start,
  tableFor,
} from "@rps/rules";
import { clearStroke, poked, reachable, walkable } from "@rps/shared";
import type { WebSocket } from "ws";
import type { Frame } from "./shot.js";

export const token = (size: number) => randomBytes(size).toString("hex");
export class Guest {
  room: Room | null = null;
  socket: WebSocket | null = null;
  offline = Date.now();
  alive = true;
  constructor(
    readonly name: string,
    // The account it plays with, if any.
    readonly account: number | null = null,
  ) {}
  send(data: Update) {
    const ws = this.socket;
    if (ws?.readyState !== 1) return;
    if (ws.bufferedAmount > 512 * 1024) ws.terminate();
    else ws.send(JSON.stringify(data));
  }
}
const audience = 12,
  // Points of drawings kept for each author and for the whole table.
  penful = 6000,
  boardful = 20000,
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
    balls: "clasicas",
    mode: "eight",
    aimGuide: "OFF",
    pokes: false,
    breaker: 0,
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
  // What only lasts while its owner is here: chalk, place and last thrust.
  private chalk = new Map<Guest, number>();
  private poses = new Map<Guest, Pose>();
  private gestures = new Map<
    Guest,
    { rub: number; poke: number; hurt: number }
  >();
  private journal: unknown[] = [];
  touched = Date.now();
  closed = false;
  constructor(
    readonly grace: number,
    private seed = () => randomInt(2 ** 32),
    { venue, balls }: Decor = {},
    // Mode of a game between players that the server put together.
    private matched?: Settings["mode"] | undefined,
  ) {
    if (venue) this.settings.venue = venue;
    if (balls) this.settings.balls = balls;
    if (matched) this.settings.mode = matched;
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
  // Those who were put together already asked to play: nobody has to confirm.
  private gather() {
    if (
      !this.matched ||
      this.matchId ||
      this.members.length < this.seats ||
      !this.members.every((m) => m.socket)
    )
      return;
    this.matched = undefined;
    this.begin();
  }
  private begin() {
    const { breaker, mode } = this.settings;
    this.ready.clear();
    this.rack(breaker ? start(breaker, mode) : lagging(mode));
  }
  // A seat for a friend, for as long as a new invitation lasts.
  get welcome() {
    if (this.closed || !this.open) return null;
    this.expires = Math.max(this.expires, Date.now() + 900000);
    return { invite: this.invite, mode: this.settings.mode };
  }
  connect(p: Guest) {
    if (!this.viewers.includes(p)) {
      this.gather();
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
    this.keep(piece);
    for (const v of this.viewers)
      if (v !== p && (v.socket?.bufferedAmount ?? 0) < 65536) v.send(piece);
  }
  // The pieces of a line are stored together. Only an author who goes on and on
  // loses lines, and the oldest ones first.
  private keep(piece: Drawing & { author: number }) {
    const { author, stroke, color, points } = piece;
    const line = this.ink.findLast((d) => d.author === author);
    const end = line?.points.at(-1),
      [first] = points;
    if (
      line?.stroke === stroke &&
      line.points.length < 1000 &&
      line.color === color &&
      end &&
      first &&
      end[0] === first[0] &&
      end[1] === first[1]
    )
      line.points.push(...points.slice(1));
    else this.ink.push({ ...piece, points: [...points] });
    const size = (list: Drawing[]) =>
      list.reduce((n, d) => n + d.points.length, 0);
    const own = this.ink.filter((d) => d.author === author);
    if (own.length > 1 && size(own) > penful)
      this.ink.splice(this.ink.indexOf(own[0] as (typeof own)[0]), 1);
    while (this.ink.length > 1 && size(this.ink) > boardful) this.ink.shift();
  }
  // What was drawn stays from one game to the next, unless the table changes
  // or its author has left.
  private tidy(another: boolean) {
    if (another) {
      this.wipe(null);
      return;
    }
    const here = this.viewers.map((v) => this.authors.get(v));
    for (const author of new Set(this.ink.map((d) => d.author)))
      if (!here.includes(author)) this.wipe(author);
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
      chalk: this.members.map((m) => this.tip(m)),
      matched: !!this.matched,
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
      // Whoever was found but never came does not hold up the others.
      (this.matched &&
        this.members.some((m) => !m.socket && now - m.offline > 15000)) ||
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
    this.poses.set(p, pose);
    for (const m of this.present)
      if (m !== p && (m.socket?.bufferedAmount ?? 0) < 65536)
        m.send({ type: "player.pose", seat, pose });
  }
  // Chalk and thrusts, at the pace at which a person makes them.
  gesture(p: Guest, { type }: Gesture, now = Date.now()) {
    check(!this.closed && this.members.includes(p));
    const seat = this.seat(p),
      last = this.gestures.get(p) ?? { rub: 0, poke: 0, hurt: 0 };
    if (type === "cue.chalk") {
      if (now - last.rub < 250) return;
      this.gestures.set(p, { ...last, rub: now });
      const level = Math.min(1, this.tip(p) + rub);
      this.chalk.set(p, level);
      for (const m of this.present) m.send({ type: "cue.chalk", seat, level });
      return;
    }
    const from = this.poses.get(p);
    check(this.settings.pokes && from && !from.aim);
    if (now - last.poke < 900) return;
    this.gestures.set(p, { ...last, poke: now });
    const [hit] = this.members
      .filter(
        (m) =>
          m !== p &&
          m.socket &&
          this.playing(m) &&
          // Time to recover, so that nobody is kept from playing.
          now - (this.gestures.get(m)?.hurt ?? 0) > 3500,
      )
      .flatMap((m) => {
        const at = this.poses.get(m);
        return at && poked(from, at)
          ? [{ m, far: Math.hypot(at.x - from.x, at.y - from.y) }]
          : [];
      })
      .sort((a, b) => a.far - b.far);
    if (!hit) return;
    this.gestures.set(hit.m, {
      ...(this.gestures.get(hit.m) ?? { rub: 0, poke: 0 }),
      hurt: now,
    });
    for (const m of this.present)
      m.send({ type: "player.poked", seat: this.seat(hit.m), by: seat });
  }
  // Nobody arrives with a bare tip.
  private tip(p: Guest) {
    return this.chalk.get(p) ?? 1;
  }
  private resign(seat: Seat) {
    if (this.worker) {
      this.leaving.add(seat);
      return;
    }
    if (this.match && !this.match.winner) {
      const { turn, phase } = this.match;
      this.match = abandon(this.match, seat, this.snapshot.balls);
      // The rest lag again.
      if (phase === "lag" && !this.match.winner) this.rack(this.match);
      else if (this.match.turn !== turn) {
        this.turnId++;
        this.placed = false;
      }
      this.journal.push(this.match);
      this.publish();
    }
  }
  private rack(match: Match) {
    this.matchId = token(16);
    const seed = this.seed(),
      table = tableFor(match.mode).id;
    this.tidy(this.snapshot.profile.table !== table);
    this.snapshot = new PhysicsWorld(opening(match, seed), {
      ...engine,
      table,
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
        )
          this.begin();
      }
    } else if (m.winner) {
      check(a.type === "match.rematch");
      const lost = this.members[loser(m) - 1];
      this.matchId = null;
      this.match = null;
      // Seats of those who left are free again.
      const here = this.members.filter((x) => this.seated(x));
      this.members.splice(0, this.members.length, ...here);
      // Whoever lost breaks. With somebody new, they lag again.
      this.settings = {
        ...this.settings,
        breaker: (this.open || !lost
          ? 0
          : here.indexOf(lost) + 1) as Settings["breaker"],
      };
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
    // How the tip grips is a matter of the server, like the rest.
    const player = this.members[m.turn - 1];
    check(player);
    const level = this.tip(player);
    world.applyCueStrike(
      { ...a.cmd, tipMu: tipFriction(level) },
      m.power,
      m.trace,
    );
    this.chalk.set(
      player,
      Math.max(0, level - chalkSpent(a.cmd, table.radius)),
    );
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
        const after = conclude(
          adjudicate(m, before, events, snapshot.left),
          snapshot.balls,
        );
        this.match = after.match;
        // The lag is over: now the balls of the game.
        if (m.phase === "lag" && after.match.phase === "break")
          this.rack(after.match);
        else {
          if (after.balls !== snapshot.balls)
            this.snapshot = new PhysicsWorld(
              after.balls,
              snapshot.profile,
            ).snapshot();
          this.turnId++;
          this.placed = false;
        }
        this.journal.push(this.match);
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
