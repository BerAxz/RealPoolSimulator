import type { Match } from "@rps/rules";
import type { Reaction } from "./music.js";

// What the stands make of the last shot. One ball alone is not applauded, only
// whoever goes on without missing.
export function reaction(
  before: Match | undefined,
  after: Match,
  streak: number,
): { streak: number; heard?: Reaction } {
  if (!before || before.winner) return { streak: 0 };
  if (after.winner) return { streak: 0, heard: "ovation" };
  if (before.phase !== "play" && before.phase !== "break") return { streak: 0 };
  if (/\b(Falta|Pillo)\b/.test(after.message))
    return { streak: 0, heard: "sigh" };
  if (after.phase !== "play" || after.turn !== before.turn)
    return { streak: 0 };
  return streak
    ? { streak: streak + 1, heard: "applause" }
    : { streak: streak + 1 };
}
