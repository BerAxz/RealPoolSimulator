import type { Event, Snapshot, Strike } from "@rps/physics";
import type { Match, Mode, Seat } from "@rps/rules";
import { z } from "zod";

export const protocolVersion = 15;
const n = z.number(),
  index = z.int().nonnegative();
export const guest = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .regex(/^[\p{L}\p{N} ._-]+$/u),
});
export const join = z.strictObject({
  invite: z.string().regex(/^(?:[A-F0-9]{10}|[a-f0-9]{48})$/),
  // Asks for a place to look on instead of a seat.
  watch: z.boolean().optional(),
});
// Every online table allows jumps and curves, the cue as a ruler and the view
// from above. Only what the players still agree on travels.
// Where the match is played. Everybody in the room sees the same place.
export const venueIds = ["club", "arena", "sotano", "azotea"] as const;
const venue = z.enum(venueIds);
export type VenueId = z.infer<typeof venue>;
// The set of balls of the match, also the same for everybody. Only drawn.
export const ballsIds = [
  "clasicas",
  "television",
  "campeonato",
  "salon",
  "marmol",
  "granito",
  "galaxia",
  "dragon",
] as const;
const balls = z.enum(ballsIds);
export type BallsId = z.infer<typeof balls>;
export const create = z.strictObject({
  venue: venue.optional(),
  balls: balls.optional(),
});
export type Decor = z.infer<typeof create>;
const mode = z.enum([
  "eight",
  "nine",
  "colors",
  "numbers",
  "cutthroat",
  "snooker",
  "carom",
  "powers",
] satisfies Mode[]);
const settings = z.strictObject({
  venue,
  balls,
  mode,
  aimGuide: z.enum(["OFF", "BASIC", "EXTENDED"]),
  // Whether the players may bother each other with the cue.
  pokes: z.boolean(),
  // Without a seat the break is decided by a lag, like in a tournament.
  breaker: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
});
export type Settings = z.infer<typeof settings>;
const shot = z.strictObject({
  type: z.literal("shot.commit"),
  shotId: z.uuid(),
  body: z.strictObject({ x: n, y: n }),
  cmd: z
    .strictObject({
      azimuthRad: n.min(-Math.PI).max(Math.PI),
      cueSpeedMps: n.min(0.05).max(8),
      tipOffsetXMeter: n.optional(),
      tipOffsetZMeter: n.optional(),
      elevationRad: n.optional(),
      contactModel: z.enum(["supported", "dynamic"]).optional(),
    })
    .transform((c) => c as Strike),
});
export type Shot = z.infer<typeof shot>;
const action = z.discriminatedUnion("type", [
  shot,
  z.strictObject({ type: z.literal("room.settings"), settings }),
  z.strictObject({ type: z.literal("room.ready"), ready: z.boolean() }),
  z.strictObject({ type: z.literal("ball.place"), x: n, y: n }),
  z.strictObject({ type: z.literal("ball.spot"), id: index }),
  z.strictObject({
    type: z.literal("match.choose"),
    choice: z.enum(["head", "accept", "again", "pass"]),
  }),
  z.strictObject({
    type: z.enum([
      "match.rematch",
      "match.resign",
      "match.resume",
      "room.leave",
    ]),
  }),
]);
export const packet = z.strictObject({
  protocolVersion: z.literal(protocolVersion),
  roomId: z.string().regex(/^[0-9a-f]{32}$/),
  matchId: z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .nullable(),
  revision: index,
  settingsRevision: index,
  turnId: index,
  action,
});
// Where a player stands and how they hold the cue. It is only drawn: it has no
// revision, is never stored and cannot reach a ball or a decision.
const turn = n.min(-Math.PI).max(Math.PI);
// Jokes of the figure. `take` tells a repeated one from the same one.
// The last two are not chosen: a thrust of the cue, and what plays on whoever
// is hit by it or by a ball.
export const emotes = [
  "dance",
  "finger",
  "trousers",
  "chalk",
  "fart",
  "poke",
  "ouch",
] as const;
export type Emote = (typeof emotes)[number];
export const presence = z.strictObject({
  type: z.literal("player.pose"),
  pose: z.strictObject({
    x: n.min(-4.1).max(4.1),
    y: n.min(-3.1).max(3.1),
    yaw: turn,
    pitch: n.min(-1.6).max(1.6),
    crouch: n.min(0).max(1),
    aim: z
      .strictObject({
        azimuthRad: turn,
        elevationRad: n.min(0).max(1.5),
        tipOffsetXMeter: n.min(-0.03).max(0.03),
        tipOffsetZMeter: n.min(-0.03).max(0.03),
        stroke: n.min(-0.6).max(0.1),
        rest: z.boolean(),
      })
      .nullable(),
    // The cue held over the table as a ruler: its tip, where it points, and how
    // far from the tip and how high the hand is.
    rule: z
      .strictObject({
        x: n.min(-5.6).max(5.6),
        y: n.min(-4.6).max(4.6),
        yaw: turn,
        height: n.min(0).max(0.5),
        held: n.min(0.3).max(1.47),
        hand: n.min(0).max(0.9),
      })
      .nullable(),
    grip: z.enum(["open", "closed"]),
    left: z.boolean(),
    outfit: z.int().min(0).max(15),
    stick: z.int().min(0).max(31),
    emote: z
      .strictObject({ name: z.enum(emotes), take: z.int().min(0).max(999) })
      .nullable(),
  }),
});
export type Presence = z.infer<typeof presence>;
export type Pose = Presence["pose"];
// One rub of the chalk over the tip, or a thrust of the cue at somebody. The
// server decides what comes of it. Neither changes the revision, so that a
// shot under way is not refused.
export const gesture = z.strictObject({
  type: z.enum(["cue.chalk", "player.poke"]),
});
export type Gesture = z.infer<typeof gesture>;
// What each rub leaves on the tip.
export const rub = 0.25;
// Drawings over the cloth. Only those who look on send and receive them.
export const ink = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("ink.draw"),
    // Pieces of one line share its number.
    stroke: z.int().min(0).max(1e6),
    color: z.int().min(0).max(5),
    points: z
      .array(z.tuple([n.min(-1.79).max(1.79), n.min(-0.89).max(0.89)]))
      .min(1)
      .max(48),
  }),
  z.strictObject({ type: z.literal("ink.clear") }),
]);
export type Ink = z.infer<typeof ink>;
// Written in the room. It has no revision and never reaches the match. Control
// characters and those that reorder the text are refused.
export const talk = z.strictObject({
  type: z.literal("chat.say"),
  text: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .regex(/^[^\p{Cc}\u2028-\u202e\u2066-\u2069]+$/u),
});
export type Talk = z.infer<typeof talk>;
export type Message = Talk & {
  // Grows with every message of the room.
  id: number;
  name: string;
  own: boolean;
  // Written by somebody who looks on. Only others like them receive it.
  watcher: boolean;
};
export type Drawing = Extract<Ink, { type: "ink.draw" }>;
export type Packet = z.infer<typeof packet>;
export type Action = Packet["action"];
export interface State extends Omit<Packet, "action"> {
  type: "room.state";
  invitation: { token: string; code: string } | null;
  // Code to look on, valid while the room is open.
  watch: string;
  // Nobody's seat for those who look on.
  seat: Seat | null;
  viewers: string[];
  // The server put these players together. It starts without confirming.
  matched: boolean;
  players: { name: string; online: boolean; ready: boolean }[];
  settings: Settings;
  // Chalk on the tip of each player, from 0 to 1.
  chalk: number[];
  match: Match | null;
  snapshot: Snapshot;
  checksum: string;
  placed: boolean;
  shotId: string | null;
  moving: boolean;
  grace: number;
}
export type Update =
  | State
  | (Presence & { seat: Seat })
  | Message
  | { type: "cue.chalk"; seat: Seat; level: number }
  | { type: "player.poked"; seat: Seat; by: Seat }
  | { type: "room.viewers"; names: string[] }
  | (Drawing & { author: number })
  // Without an author the whole table is clean again.
  | { type: "ink.clear"; author: number | null }
  | {
      type: "error";
      code: "INVALID_MESSAGE" | "ACTION_REJECTED" | "CHAT_REJECTED";
      message: string;
    }
  | {
      type: "physics.snapshot";
      protocolVersion: typeof protocolVersion;
      matchId: string | null;
      turnId: number;
      shotId: string;
      checksum: string;
      revision: number;
      snapshot: Snapshot;
      events: Event[];
    };
export function envelope(
  { roomId, matchId, revision, settingsRevision, turnId }: State,
  action: Action,
): Packet {
  return {
    protocolVersion,
    roomId,
    matchId,
    revision,
    settingsRevision,
    turnId,
    action,
  };
}

// Accounts. They are optional: a guest plays everything except with friends.
export const accountName = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N}._-]{3,20}$/u);
export const credentials = z.strictObject({
  name: accountName,
  password: z.string().min(8).max(128),
});
// A new name is written with one alphabet, so that nobody passes for somebody
// else with letters that look the same.
export const register = credentials.extend({
  name: z
    .string()
    .normalize("NFKC")
    .pipe(accountName)
    .refine(
      (s) =>
        !/\p{Script=Latin}/u.test(s) || !/[^\p{Script=Latin}\p{N}._-]/u.test(s),
    ),
});
export const farewell = z.strictObject({ password: z.string().max(128) });
// Public search. Repeated every couple of seconds while it lasts.
export const search = z.strictObject({
  mode: z.union([mode, z.literal("any")]),
  venue: venue.optional(),
  balls: balls.optional(),
});
export type Search = z.infer<typeof search>;
export type Found = { roomId: string | null; waiting: number };
// How many people have the game open and what they are looking for. The page
// makes up its own number, new every time: it says nothing about anybody.
export const visit = z.strictObject({ page: z.uuid() });
export type Lobby = {
  online: number;
  searching: Partial<Record<Search["mode"], number>>;
};
const person = z.int().positive();
export const social = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("friend.add"), name: accountName }),
  z.strictObject({
    type: z.literal("friend.answer"),
    id: person,
    accept: z.boolean(),
  }),
  z.strictObject({ type: z.literal("friend.remove"), id: person }),
  // To the room in which whoever asks is sitting.
  z.strictObject({ type: z.literal("friend.invite"), id: person }),
]);
export type Social = z.infer<typeof social>;
export type Person = { id: number; name: string };
export type Friend = Person & { status: "online" | "playing" | "offline" };
export type SocialUpdate =
  | {
      type: "social.state";
      name: string;
      friends: Friend[];
      incoming: Person[];
      outgoing: Person[];
    }
  | { type: "social.invite"; name: string; mode: Mode; invite: string }
  | { type: "social.notice"; text: string };

// FNV-1a over the ordered ASCII wire snapshot. Integrity diagnostic only.
export function checksum(snapshot: Snapshot) {
  const data = JSON.stringify(snapshot);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++)
    hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}
