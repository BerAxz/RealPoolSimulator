// Background music of each venue, composed bar after bar. Nothing is recorded
// or borrowed: the harmony is written here and the melody improvised over it.
export type Theme = "swing" | "groove" | "lofi" | "night";
export type Voice =
  "keys" | "bass" | "vibes" | "pad" | "kick" | "snare" | "hat" | "ride";
export type Note = {
  voice: Voice;
  // In beats from the start of the bar.
  at: number;
  length: number;
  midi: number;
  gain: number;
};
type Chord = { root: number; tones: readonly number[] };
type Song = {
  tempo: number;
  chords: readonly Chord[];
  // Notes the melody may use.
  scale: readonly number[];
  level: number;
  bar: (chord: Chord, next: Chord, n: number, rand: () => number) => Note[];
};
const chord = (root: number, ...tones: number[]): Chord => ({ root, tones });
const note = (
  voice: Voice,
  at: number,
  length: number,
  midi: number,
  gain: number,
): Note => ({ voice, at, length, midi, gain });
const stack = (
  voice: Voice,
  { tones }: Chord,
  at: number,
  length: number,
  gain: number,
) => tones.map((midi, i) => note(voice, at + i * 0.012, length, midi, gain));

export const songs: Record<Theme, Song> = {
  // Two bars of each chord of a slow ii-V-I, with a walking bass.
  swing: {
    tempo: 92,
    level: 0.75,
    scale: [58, 60, 62, 63, 65, 67, 69, 70, 72, 74, 75, 77],
    chords: [
      chord(36, 58, 62, 63, 67),
      chord(41, 57, 60, 63, 67),
      chord(34, 57, 60, 62, 65),
      chord(43, 59, 62, 65, 68),
      chord(36, 58, 62, 63, 67),
      chord(41, 57, 60, 63, 67),
      chord(34, 57, 60, 62, 69),
      chord(34, 56, 60, 62, 65),
    ],
    bar(now, next, n, rand) {
      const way = next.root > now.root ? -1 : 1;
      const walk = [
        now.root,
        now.root + 7 - 12 * Number(now.root > 40),
        now.root + (rand() < 0.5 ? 12 : 4) * (now.root > 42 ? 0 : 1),
        next.root + way,
      ];
      return [
        ...walk.map((midi, i) => note("bass", i, 0.92, midi, 0.5)),
        ...stack("keys", now, n % 2 ? 0.66 : 0, 1.3, 0.13),
        ...(rand() < 0.6 ? stack("keys", now, 2.66, 0.6, 0.1) : []),
        ...[0, 1, 1.66, 2, 3, 3.66].map((at) =>
          note("ride", at, 0.4, 0, at % 1 ? 0.05 : 0.08),
        ),
        note("hat", 1, 0.1, 0, 0.09),
        note("hat", 3, 0.1, 0, 0.09),
      ];
    },
  },
  groove: {
    tempo: 104,
    level: 0.8,
    scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79],
    chords: [
      chord(33, 55, 60, 64, 67),
      chord(38, 54, 60, 64, 69),
      chord(41, 57, 60, 64, 67),
      chord(40, 56, 62, 64, 71),
    ],
    bar(now, _, n, rand) {
      return [
        ...[0, 1, 2, 3].map((at) => note("kick", at, 0.3, 0, 0.42)),
        note("snare", 1, 0.2, 0, 0.16),
        note("snare", 3, 0.2, 0, 0.16),
        ...[0.5, 1.5, 2.5, 3.5].map((at) => note("hat", at, 0.1, 0, 0.12)),
        ...[0, 0.75, 1.5, 2.75, 3.5].map((at, i) =>
          note(
            "bass",
            at,
            i ? 0.35 : 0.6,
            now.root + (i === 2 || i === 4 ? 12 : i === 3 ? 7 : 0),
            0.44,
          ),
        ),
        ...stack("pad", now, 0, 4, 0.05),
        ...stack("keys", now, 0.5, 0.35, 0.1),
        ...stack("keys", now, n % 2 || rand() < 0.4 ? 2.25 : 2.5, 0.3, 0.09),
      ];
    },
  },
  lofi: {
    tempo: 76,
    level: 0.85,
    scale: [57, 60, 62, 64, 65, 67, 69, 72, 74, 76],
    chords: [
      chord(41, 57, 60, 64, 67),
      chord(40, 55, 59, 62, 66),
      chord(45, 55, 60, 61, 64),
      chord(38, 57, 60, 65, 69),
      chord(43, 57, 59, 65, 69),
      chord(36, 55, 59, 64, 67),
      chord(41, 57, 60, 64, 67),
      chord(43, 55, 60, 62, 65),
    ],
    bar(now, _, n, rand) {
      return [
        note("kick", 0, 0.3, 0, 0.4),
        note("kick", n % 2 ? 2.25 : 2.5, 0.3, 0, 0.34),
        ...(rand() < 0.35 ? [note("kick", 1.75, 0.3, 0, 0.22)] : []),
        note("snare", 1.02, 0.2, 0, 0.2),
        note("snare", 3.02, 0.2, 0, 0.2),
        ...Array.from({ length: 8 }, (_, i) =>
          note("hat", i / 2 + (i % 2) * 0.07, 0.08, 0, i % 2 ? 0.05 : 0.085),
        ),
        note("bass", 0, 1.4, now.root, 0.5),
        note("bass", 2.5, 1.1, now.root + (rand() < 0.5 ? 7 : 0), 0.4),
        ...stack("keys", now, 0.04, 2.2, 0.15),
        ...stack("keys", now, 2.55, 1.2, 0.09),
      ];
    },
  },
  night: {
    tempo: 98,
    level: 0.95,
    scale: [61, 63, 66, 68, 70, 73, 75, 78, 80],
    chords: [
      chord(37, 56, 60, 65, 68),
      chord(37, 56, 60, 65, 68),
      chord(46, 56, 61, 65, 68),
      chord(46, 56, 61, 65, 68),
      chord(42, 58, 61, 65, 68),
      chord(42, 58, 61, 65, 68),
      chord(44, 58, 61, 63, 66),
      chord(44, 56, 60, 63, 66),
    ],
    bar(now, _, n, rand) {
      const pluck = [0, 0.75, 1.5, 2, 2.75, 3.5];
      return [
        ...stack("pad", now, 0, 4.1, 0.075),
        ...[0, 1, 2, 3].map((at) => note("kick", at, 0.3, 0, 0.26)),
        ...[0.5, 1.5, 2.5, 3.5].map((at) => note("hat", at, 0.12, 0, 0.07)),
        note("bass", 0, 1.6, now.root, 0.42),
        note("bass", 2.5, 1.2, now.root + (n % 2 ? 12 : 0), 0.32),
        ...pluck.map((at, i) =>
          note(
            "vibes",
            at,
            0.5,
            (now.tones[(i + n) % now.tones.length] ?? 60) + 12,
            0.05 + 0.03 * rand(),
          ),
        ),
      ];
    },
  },
};
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// One bar with its melody. The same bar number always sounds the same.
export function compose(theme: Theme, n: number): Note[] {
  const { chords, scale, bar } = songs[theme];
  const rand = seeded(n * 7919 + theme.length * 104729);
  for (let i = 0; i < 4; i++) rand();
  const now = chords[n % chords.length] as Chord,
    next = chords[(n + 1) % chords.length] as Chord;
  const notes = bar(now, next, n, rand);
  // The melody plays phrases of three bars and rests on the fourth, and
  // leaves whole rounds to the rhythm so that it does not tire.
  const quiet = n % 4 === 3 || Math.floor(n / 8) % 3 === 2;
  if (quiet || theme === "night") return notes;
  let step = Math.floor(rand() * scale.length);
  for (let at = rand() < 0.5 ? 0 : 0.5; at < 3.6; ) {
    const length = [0.5, 0.5, 1, 1.5][Math.floor(rand() * 4)] ?? 1;
    if (rand() < 0.62) {
      // Strong beats settle on the chord.
      const near = now.tones.map((t) => t + 12);
      let midi = scale[step] ?? 67;
      if (at % 2 === 0)
        midi = near.reduce((a, b) =>
          Math.abs(b - midi) < Math.abs(a - midi) ? b : a,
        );
      const swung = theme === "swing" && at % 1 ? 0.16 : 0;
      notes.push(note("vibes", at + swung, length, midi, 0.09 + 0.05 * rand()));
    }
    step = Math.max(
      0,
      Math.min(scale.length - 1, step + Math.floor(rand() * 5) - 2),
    );
    at += length;
  }
  return notes;
}

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
// Plays notes on any context, so that it can also be rendered and measured.
export function band(ctx: BaseAudioContext, out: AudioNode) {
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    data = hiss.getChannelData(0),
    rand = seeded(9);
  for (let i = 0; i < data.length; i++) data[i] = 2 * rand() - 1;
  function tone(
    type: OscillatorType,
    f: number,
    at: number,
    {
      peak,
      attack,
      hold,
      fade,
    }: Record<string, number> & {
      peak: number;
      attack: number;
      hold: number;
      fade: number;
    },
    into: AudioNode,
    detune = 0,
  ) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      end = at + attack + hold;
    osc.type = type;
    osc.frequency.value = f;
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(0, end, fade);
    osc.connect(gain).connect(into);
    osc.start(at);
    osc.stop(end + fade * 6);
    return osc;
  }
  function soft(type: BiquadFilterType, f: number, q = 0.7) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    filter.Q.value = q;
    filter.connect(out);
    return filter;
  }
  const mellow = soft("lowpass", 1700),
    low = soft("lowpass", 420),
    warm = soft("lowpass", 850),
    crisp = soft("highpass", 7000),
    shimmer = soft("bandpass", 6200, 0.8),
    rattle = soft("bandpass", 1900, 0.6);
  function noise(at: number, peak: number, fade: number, into: AudioNode) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = hiss;
    gain.gain.setValueAtTime(peak, at);
    gain.gain.setTargetAtTime(0, at + 0.004, fade);
    source.connect(gain).connect(into);
    source.start(at, (at * 0.37) % 0.5, fade * 7);
  }
  return ({ voice, midi, gain }: Note, at: number, seconds: number) => {
    const f = hertz(midi);
    if (voice === "keys") {
      // Struck like the tines of an electric piano.
      const body = { peak: gain, attack: 0.006, hold: 0.02, fade: seconds / 2 };
      tone("sine", f, at, body, mellow);
      tone("triangle", f, at, { ...body, peak: gain * 0.35 }, mellow, 4);
      tone(
        "sine",
        2 * f,
        at,
        { ...body, peak: gain * 0.2, fade: 0.12 },
        mellow,
      );
    } else if (voice === "bass") {
      const body = {
        peak: gain,
        attack: 0.012,
        hold: seconds * 0.5,
        fade: 0.09,
      };
      tone("triangle", f, at, body, low);
      tone("sine", f, at, { ...body, peak: gain * 0.5 }, low);
    } else if (voice === "vibes") {
      const body = { peak: gain, attack: 0.003, hold: 0, fade: 0.38 };
      tone("sine", f, at, body, out);
      tone("sine", 4 * f, at, { ...body, peak: gain * 0.16, fade: 0.07 }, out);
    } else if (voice === "pad") {
      const body = {
        peak: gain,
        attack: Math.min(0.5, seconds / 3),
        hold: seconds * 0.6,
        fade: 0.3,
      };
      tone("sawtooth", f, at, body, warm, -7);
      tone("sawtooth", f, at, body, warm, 7);
    } else if (voice === "kick") {
      const drum = tone(
        "sine",
        120,
        at,
        { peak: gain, attack: 0.003, hold: 0.03, fade: 0.07 },
        out,
      );
      drum.frequency.setValueAtTime(120, at);
      drum.frequency.exponentialRampToValueAtTime(46, at + 0.09);
    } else if (voice === "snare") noise(at, gain, 0.05, rattle);
    else if (voice === "hat") noise(at, gain, 0.018, crisp);
    else noise(at, gain, 0.12, shimmer);
  };
}
// Schedules a little ahead of the clock. Silence costs nothing.
export function music(volume: HTMLInputElement) {
  let ctx: AudioContext | undefined,
    out: GainNode | undefined,
    play: ReturnType<typeof band> | undefined;
  let theme: Theme = "swing",
    wanted = false,
    bar = 0,
    next = 0,
    timer = 0;
  const level = () =>
    wanted && !document.hidden
      ? 0.62 * (volume.valueAsNumber / 100) ** 1.6 * songs[theme].level
      : 0;
  function schedule() {
    if (!ctx || !play || !level()) return;
    const beat = 60 / songs[theme].tempo;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.12;
    while (next < ctx.currentTime + 1.6) {
      for (const n of compose(theme, bar))
        play(n, next + n.at * beat, n.length * beat);
      next += 4 * beat;
      bar++;
    }
  }
  function apply() {
    if (!ctx || !out) return;
    out.gain.setTargetAtTime(level(), ctx.currentTime, 0.25);
    window.clearInterval(timer);
    if (level()) {
      schedule();
      timer = window.setInterval(schedule, 400);
    }
  }
  document.addEventListener("visibilitychange", apply);
  volume.addEventListener("input", apply);
  function restart() {
    if (!ctx) return;
    // What was already scheduled for the old theme fades away with its band.
    const old = out;
    old?.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    if (old) window.setTimeout(() => old.disconnect(), 4000);
    out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    play = band(ctx, out);
    next = 0;
    // Another place of the song each time.
    bar = 8 * Math.floor(Math.random() * 6);
    apply();
  }
  return {
    // The context appears with the first click on the page.
    attach(context: AudioContext) {
      if (ctx) return;
      ctx = context;
      restart();
    },
    theme(value: Theme) {
      if (value === theme) return;
      theme = value;
      restart();
    },
    play(on: boolean) {
      if (on === wanted) return;
      wanted = on;
      apply();
    },
  };
}
