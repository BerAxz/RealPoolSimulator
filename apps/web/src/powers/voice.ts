// Sounds of the powers, computed like the rest of the game: nothing recorded.
// Pure functions: the same wave every time.
type Wave = Float32Array<ArrayBuffer>;
export const voices = [
  "charge",
  "swell",
  "slam",
  "grind",
  "roar",
  "ignite",
  "swipe",
  "shatter",
  "land",
  "award",
] as const;
export type Voice = (typeof voices)[number];

function noise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}
// Two-pole resonator, the piece from which a throat is made.
function resonator(rate: number) {
  let a = 0,
    b = 0;
  return (x: number, hz: number, width: number) => {
    const r = Math.exp((-Math.PI * width) / rate),
      y =
        (1 - r) * x +
        2 * r * Math.cos((2 * Math.PI * hz) / rate) * a -
        r * r * b;
    b = a;
    a = y;
    return y;
  };
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const drive = (x: number, k: number) => Math.tanh(k * x);

// A big cat: folds that open unevenly, two rough octaves below a voice, and a
// long throat that opens with the jaw and closes at the end.
function roar(rate: number, t: number, s: State) {
  const k = t / 2;
  const open = smooth(0.04, 0.3, k) * (1 - smooth(0.62, 1, k));
  s.wander += (s.next() - s.wander) * (30 / rate);
  const hz = (46 + 52 * open) * (1 + 1.6 * s.wander);
  s.phase += hz / rate;
  const f = s.phase % 1,
    half = (s.phase / 2) % 1;
  const fold =
    (f < 0.42 ? Math.sin((Math.PI * f) / 0.42) ** 3 : -0.18) *
    (half < 0.5 ? 1 : 0.55);
  const breath = s.next() * (0.3 + 0.7 * Math.max(0, fold));
  const x = 0.85 * fold + 0.55 * breath * (0.4 + open);
  const throat =
    3.4 * s.ring(0, x, 210 + 230 * open, 90) +
    2.6 * s.ring(1, x, 620 + 420 * open, 160) +
    1.5 * s.ring(2, x, 1500 + 500 * open, 320) +
    0.8 * s.ring(3, x, 2700, 600);
  const flutter = 1 + 0.35 * Math.sin(2 * Math.PI * (19 + 6 * open) * t);
  return (
    drive(throat * flutter, 2.6) *
    smooth(0, 0.05, k) *
    (1 - smooth(0.72, 1, k)) *
    (0.45 + 0.55 * open)
  );
}
type State = {
  next: () => number;
  phase: number;
  wander: number;
  low: number;
  slow: number;
  ring: (n: number, x: number, hz: number, width: number) => number;
};
const seconds: Record<Voice, number> = {
  charge: 1.05,
  swell: 0.55,
  slam: 1.3,
  grind: 1.2,
  roar: 2,
  ignite: 0.8,
  swipe: 0.38,
  shatter: 0.7,
  land: 0.16,
  award: 1.1,
};
export function speak(rate: number, name: Voice): Wave {
  const long = seconds[name],
    out = new Float32Array(Math.ceil(rate * long));
  const tubes = Array.from({ length: 4 }, () => resonator(rate));
  const s: State = {
    next: noise(41 + voices.indexOf(name) * 97),
    phase: 0,
    wander: 0,
    low: 0,
    slow: 0,
    ring: (n, x, hz, width) => tubes[n]?.(x, hz, width) ?? 0,
  };
  const pass = (x: number, hz: number) => {
    s.low += (x - s.low) * Math.min(1, (2 * Math.PI * hz) / rate);
    return s.low;
  };
  const sine = (hz: number) => {
    s.phase += hz / rate;
    return Math.sin(2 * Math.PI * s.phase);
  };
  // Pieces of resin that hit cloth and wood, each with its own pitch.
  const grains = Array.from({ length: 26 }, (_, i) => ({
    from: 0.5 * Math.abs(s.next()) ** 2 * (i ? 1 : 0),
    hz: 1900 + 5200 * Math.abs(s.next()),
    gain: 0.25 + 0.75 * Math.abs(s.next()),
  }));
  for (let i = 0; i < out.length; i++) {
    const t = i / rate,
      k = t / long;
    let y = 0;
    switch (name) {
      case "charge":
        y =
          (0.5 + 0.5 * k) * sine(52 + 150 * k ** 2) +
          0.5 * k * s.ring(0, s.next(), 300 + 2100 * k, 160) * 3;
        y *=
          smooth(0, 0.15, k) *
          (0.6 + 0.4 * Math.sin(2 * Math.PI * (7 + 20 * k) * t));
        break;
      case "swell":
        y =
          0.8 * sine(92 + 260 * k ** 1.5) +
          1.4 * s.ring(0, s.next(), 420 + 900 * k, 200);
        y *= smooth(0, 0.1, k) * (1 - smooth(0.9, 1, k)) * (0.4 + 0.6 * k);
        break;
      case "slam":
        y =
          1.3 * sine(38 + 74 * Math.exp(-t / 0.05)) * Math.exp(-t / 0.34) +
          1.5 *
            pass(s.next(), 900 * Math.exp(-t / 0.12) + 90) *
            Math.exp(-t / 0.2);
        y = drive(y, 2);
        break;
      case "grind":
        s.slow += (s.next() - s.slow) * (24 / rate);
        y =
          1.6 * pass(s.next(), 170) * (1 + 6 * Math.abs(s.slow)) +
          0.4 * sine(41 + 30 * s.slow);
        y *= smooth(0, 0.25, k) * (1 - smooth(0.55, 1, k));
        break;
      case "roar":
        y = roar(rate, t, s);
        break;
      case "ignite":
        y =
          2.2 * pass(s.next(), 240 + 1500 * smooth(0, 0.25, k) * (1 - k)) +
          0.4 * sine(66 - 20 * k);
        y *= smooth(0, 0.12, k) * (1 - k) ** 1.4;
        break;
      case "swipe":
        y =
          3 * s.ring(0, s.next(), 700 + 3600 * Math.sin(Math.PI * k) ** 2, 700);
        y *= Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 2;
        break;
      case "shatter":
        y = 0.9 * s.next() * Math.exp(-t / 0.012);
        for (const { from, hz, gain } of grains)
          if (t > from)
            y +=
              0.3 *
              gain *
              Math.sin(2 * Math.PI * hz * (t - from)) *
              Math.exp(-(t - from) / 0.014);
        y += 0.8 * Math.sin(2 * Math.PI * 170 * t) * Math.exp(-t / 0.03);
        break;
      case "land":
        y =
          Math.sin(2 * Math.PI * 118 * t) * Math.exp(-t / 0.03) +
          0.3 * pass(s.next(), 700) * Math.exp(-t / 0.012);
        break;
      case "award": {
        // Three rising notes over a drum.
        for (const [n, hz] of [294, 440, 587].entries()) {
          const from = 0.13 * n;
          if (t < from) continue;
          const a = t - from;
          for (const [m, g] of [
            [1, 0.6],
            [2, 0.3],
            [3, 0.16],
            [4.2, 0.06],
          ] as const)
            y +=
              g * Math.sin(2 * Math.PI * hz * m * a) * Math.exp((-a * m) / 0.3);
        }
        y += 0.9 * Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t / 0.12);
        y *= 1 - smooth(0.8, 1, k);
        break;
      }
    }
    out[i] = y;
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  // The last hundredth fades so that no sound ends in a click.
  const tail = Math.round(rate * 0.01);
  for (let i = 0; i < out.length; i++)
    out[i] =
      ((out[i] ?? 0) / (peak || 1)) * Math.min(1, (out.length - 1 - i) / tail);
  return out;
}
