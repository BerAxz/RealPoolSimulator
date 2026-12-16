import { z } from "zod";
import type { Match, Seat, Call } from "@rps/rules";
import type { Snapshot, Event, Strike } from "@rps/physics";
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
});
const settings = z.strictObject({
  experimental: z.boolean(),
  aimGuide: z.enum(["OFF", "BASIC", "EXTENDED"]),
  manualAxisExtensionEnabled: z.boolean(),
  overheadCameraEnabled: z.boolean(),
  breaker: z.union([z.literal(1), z.literal(2)]),
});
export type Settings = z.infer<typeof settings>;
const shot = z.strictObject({
  type: z.literal("shot.commit"),
  shotId: z.uuid(),
  body: z.strictObject({ x: n, y: n }),
  call: z.union([
    z.null(),
    z.literal("safety"),
    z.strictObject({ ball: index, pocket: index }),
  ]),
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
  protocolVersion: z.literal(1),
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
export type Packet = z.infer<typeof packet>;
export type Action = Packet["action"];
export interface State extends Omit<Packet, "action"> {
  type: "room.state";
  invitation: { token: string; code: string } | null;
  seat: Seat;
  players: { name: string; online: boolean; ready: boolean }[];
  settings: Settings;
  match: Match | null;
  snapshot: Snapshot;
  checksum: string;
  placed: boolean;
  shotId: string | null;
  call: Call;
  moving: boolean;
  grace: number;
}
export type Update =
  | State
  | {
      type: "error";
      code: "INVALID_MESSAGE" | "ACTION_REJECTED";
      message: string;
    }
  | {
      type: "physics.snapshot";
      protocolVersion: 1;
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
    protocolVersion: 1,
    roomId,
    matchId,
    revision,
    settingsRevision,
    turnId,
    action,
  };
}

// FNV-1a over the ordered ASCII wire snapshot. Integrity diagnostic only.
export function checksum(snapshot: Snapshot) {
  const data = JSON.stringify(snapshot);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++)
    hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}
