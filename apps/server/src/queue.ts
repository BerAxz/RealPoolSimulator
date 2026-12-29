import type { Decor, Search } from "@rps/protocol";
import { type Mode, modes } from "@rps/rules";
import type { Guest } from "./room.js";

type Entry = {
  guest: Guest;
  mode: Search["mode"];
  decor: Decor;
  seen: number;
};
export type Group = { guests: Guest[]; mode: Mode; decor: Decor };
// Whoever stops asking for this long is no longer waiting.
const patience = 7000;

// Public search, first come first served. Those who accept any mode complete
// the games of the others.
export class Queue {
  private entries: Entry[] = [];
  put(guest: Guest, { mode, ...decor }: Search, now = Date.now()) {
    const old = this.entries.find((e) => e.guest === guest);
    if (old) Object.assign(old, { mode, decor, seen: now });
    else this.entries.push({ guest, mode, decor, seen: now });
  }
  remove(guest: Guest) {
    this.entries = this.entries.filter((e) => e.guest !== guest);
  }
  private current(now: number) {
    this.entries = this.entries.filter(
      (e) => !e.guest.room && now - e.seen < patience,
    );
    return this.entries;
  }
  // The others who are looking for a game right now.
  waiting(guest: Guest, now = Date.now()) {
    return this.current(now).filter((e) => e.guest !== guest).length;
  }
  // How many look for each mode.
  tally(now = Date.now()) {
    const all: Partial<Record<Search["mode"], number>> = {};
    for (const { mode } of this.current(now)) all[mode] = (all[mode] ?? 0) + 1;
    return all;
  }
  take(now = Date.now()): Group | undefined {
    for (const first of this.current(now)) {
      const mode = first.mode === "any" ? "eight" : first.mode;
      const group: Entry[] = [first];
      for (const e of this.entries) {
        if (group.length === modes[mode].seats) break;
        const { account } = e.guest;
        if (
          e === first ||
          (e.mode !== mode && e.mode !== "any") ||
          // The same person from two browsers.
          (account !== null && group.some((g) => g.guest.account === account))
        )
          continue;
        group.push(e);
      }
      if (group.length < modes[mode].seats) continue;
      this.entries = this.entries.filter((e) => !group.includes(e));
      return { guests: group.map((e) => e.guest), mode, decor: first.decor };
    }
  }
}
