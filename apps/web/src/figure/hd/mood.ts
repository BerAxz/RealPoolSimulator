// What the face says. Every number goes from 0 to 1 unless it is a direction.
import type { Emote } from "../emotes.js";

export interface Mood {
  smile: number;
  // Corners of the mouth down.
  sad: number;
  // Brows together and low.
  focus: number;
  // Inner end of the brows up.
  worry: number;
  // Brows up, and only one of them.
  surprise: number;
  doubt: number;
  squint: number;
  shut: number;
  open: number;
  // Lips pressed or forward.
  press: number;
  kiss: number;
}
export const calm: Mood = {
  smile: 0.08,
  sad: 0,
  focus: 0.05,
  worry: 0,
  surprise: 0,
  doubt: 0,
  squint: 0.12,
  shut: 0,
  open: 0,
  press: 0,
  kiss: 0,
};
const during = (t: number, a: number, b: number, c: number, d: number) => {
  const s = (x: number) => {
    const k = Math.max(0, Math.min(1, x));
    return k * k * (3 - 2 * k);
  };
  return s((t - a) / (b - a)) * (1 - s((t - c) / (d - c)));
};
// The face of each gesture, by its own clock.
export function acting(name: Emote, t: number): Partial<Mood> {
  switch (name) {
    case "dance": {
      const beat = Math.abs(Math.sin((t * Math.PI * 132) / 60));
      return {
        smile: 0.85,
        surprise: 0.35 + 0.3 * beat,
        open: 0.12 + 0.3 * beat,
        squint: 0.35,
      };
    }
    case "finger":
      return { smile: 0.35, focus: 0.7, doubt: 1, squint: 0.45, press: 0.3 };
    case "trousers":
      return {
        smile: 1,
        surprise: during(t, 1.4, 1.8, 3.2, 3.6),
        open: 0.35 * during(t, 1.5, 1.9, 3, 3.5),
        squint: 0.3,
      };
    case "chalk":
      return {
        focus: 0.35,
        squint: 0.35,
        kiss: 0.6 * during(t, 2.6, 2.8, 3.1, 3.3),
      };
    case "fart": {
      const strain = during(t, 0.4, 0.85, 1.6, 1.95),
        relief = during(t, 1.9, 2.3, 4, 4.4);
      return {
        focus: 0.9 * strain,
        press: 0.9 * strain,
        shut: 0.75 * strain,
        smile: relief,
        surprise: 0.6 * during(t, 1.85, 2.05, 2.4, 2.8),
        squint: 0.3 * relief,
      };
    }
    case "poke":
      return { smile: 0.7, focus: 0.5, squint: 0.4 };
    case "ouch": {
      const pain = during(t, 0, 0.1, 1.9, 2.8);
      return {
        worry: pain,
        shut: 0.92 * during(t, 0.02, 0.12, 1.2, 1.7),
        open: 0.85 * during(t, 0.03, 0.15, 0.8, 1.6),
        sad: 0.8 * pain,
        focus: 0.5 * pain,
      };
    }
  }
}
// Moves towards another mood without jumping.
export function soften(from: Mood, to: Mood, k: number) {
  for (const key of Object.keys(from) as (keyof Mood)[])
    from[key] += (to[key] - from[key]) * k;
}
