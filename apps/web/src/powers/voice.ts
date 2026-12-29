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
  "blaze",
  "burn",
  "vanish",
  "tap",
  "deep",
  "slosh",
  "grip",
  "drone",
  "implode",
  "gulp",
  "freeze",
  "crack",
  "rumble",
  "thunder",
  "zap",
  "squeak",
  "rub",
  "fans",
  "gust",
  "creak",
  "heave",
  "engine",
  "cannon",
  "boom",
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
  blaze: 1.4,
  burn: 0.65,
  vanish: 0.45,
  tap: 0.2,
  deep: 2.3,
  slosh: 0.95,
  grip: 0.42,
  drone: 2.6,
  implode: 1.25,
  gulp: 0.36,
  freeze: 1.5,
  crack: 0.75,
  rumble: 1.8,
  thunder: 1.9,
  zap: 0.3,
  squeak: 0.24,
  rub: 0.34,
  fans: 4.6,
  gust: 0.7,
  creak: 1.5,
  heave: 0.9,
  engine: 5.2,
  cannon: 1.65,
  boom: 1.35,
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
      case "blaze":
        // A torch swung through the air.
        s.slow += (s.next() - s.slow) * (38 / rate);
        y =
          2.4 *
            pass(s.next(), 260 + 1700 * Math.sin(Math.PI * k ** 0.6) ** 2) *
            (1 + 5 * Math.abs(s.slow)) +
          0.35 * sine(58);
        y *= smooth(0, 0.07, k) * (1 - k) ** 1.2;
        break;
      case "burn":
        y =
          0.7 * (s.next() - pass(s.next(), 2600)) * (0.3 + Math.abs(s.next())) +
          0.9 * s.ring(0, s.next(), 420, 200);
        for (const { from, hz, gain } of grains)
          if (t > from)
            y +=
              0.4 *
              gain *
              Math.sin(2 * Math.PI * hz * 0.4 * (t - from)) *
              Math.exp(-(t - from) / 0.006);
        y *= smooth(0, 0.03, k) * (1 - k) ** 1.6;
        break;
      case "vanish":
        y =
          1.3 * sine(210 * Math.exp(-t / 0.05) + 46) * Math.exp(-t / 0.05) +
          2 * pass(s.next(), 2400 * Math.exp(-t / 0.09) + 260);
        y *= smooth(0, 0.012, k) * (1 - k) ** 1.8;
        break;
      case "tap":
        // Leather on resin.
        y =
          Math.sin(2 * Math.PI * 1280 * t) * Math.exp(-t / 0.007) +
          0.8 * Math.sin(2 * Math.PI * 340 * t) * Math.exp(-t / 0.016) +
          0.4 * s.next() * Math.exp(-t / 0.003);
        break;
      case "deep": {
        // Something enormous, a long way down.
        const open = Math.sin(Math.PI * k ** 0.7);
        s.slow += (s.next() - s.slow) * (12 / rate);
        const f = (27 + 13 * open) * (1 + 1.5 * s.slow);
        s.phase += f / rate;
        const fold = ((s.phase % 1) * 2 - 1) ** 3;
        y =
          3.2 * s.ring(0, fold + 0.15 * s.next(), 120 + 90 * open, 45) +
          2 * s.ring(1, fold, 300 + 180 * open, 70) +
          0.8 * s.ring(2, fold + 0.3 * s.next(), 720, 140);
        y = drive(y, 1.8) * smooth(0, 0.16, k) * (1 - smooth(0.7, 1, k));
        break;
      }
      case "slosh":
        s.slow += (s.next() - s.slow) * (16 / rate);
        y =
          2 * pass(s.next(), 500 + 1500 * Math.exp(-t / 0.12)) +
          1.6 * s.ring(0, s.next(), 480 + 5200 * Math.abs(s.slow), 90);
        for (const { from, hz, gain } of grains)
          if (t > from * 1.4)
            y +=
              0.35 *
              gain *
              Math.sin(
                2 *
                  Math.PI *
                  (hz * 0.16 + 2600 * (t - from * 1.4)) *
                  (t - from * 1.4),
              ) *
              Math.exp(-(t - from * 1.4) / 0.022);
        y *= smooth(0, 0.03, k) * (1 - k) ** 1.5;
        break;
      case "grip":
        // Wet leather that tightens.
        y =
          1.8 *
            s.ring(0, s.next(), 260 + 520 * k, 80) *
            (0.4 + 0.6 * Math.abs(Math.sin(2 * Math.PI * 17 * t))) +
          0.8 * Math.sin(2 * Math.PI * 88 * t) * Math.exp(-t / 0.06);
        y *= smooth(0, 0.05, k) * (1 - k);
        break;
      case "drone":
        // Two low voices that beat, and a wind that never arrives.
        s.phase += (44 - 14 * k) / rate;
        y =
          Math.sin(2 * Math.PI * s.phase) +
          0.8 * Math.sin(2 * Math.PI * s.phase * 1.505) +
          0.4 * Math.sin(2 * Math.PI * s.phase * 3.02) +
          1.8 *
            s.ring(
              0,
              s.next(),
              340 + 260 * Math.sin(2 * Math.PI * 0.7 * t),
              60,
            );
        y = drive(y, 0.9) * smooth(0, 0.12, k) * (1 - smooth(0.82, 1, k));
        break;
      case "implode":
        // Everything goes in, a hole of silence, and the blow.
        y =
          t < 0.16
            ? 1.4 * s.ring(0, s.next(), 300 + 17000 * t, 300) * (t / 0.16) ** 2
            : 1.5 *
                sine(30 + 90 * Math.exp(-(t - 0.2) / 0.05)) *
                smooth(0.19, 0.2, t) *
                Math.exp(-Math.max(0, t - 0.2) / 0.32) +
              pass(s.next(), 700) *
                smooth(0.19, 0.2, t) *
                Math.exp(-Math.max(0, t - 0.2) / 0.16);
        y = drive(y, 1.7);
        break;
      case "gulp":
        y =
          sine(420 * Math.exp(-t / 0.08) + 38) * (1 - k) +
          0.7 * s.ring(0, s.next(), 900 * (1 - k) + 90, 120) * (1 - k);
        break;
      case "freeze":
        // Breath, and ice that tightens in small clicks.
        y =
          0.55 * (s.next() - pass(s.next(), 1700)) * Math.sin(Math.PI * k) ** 2;
        for (const [n, { from, hz, gain }] of grains.entries()) {
          const a = t - from * 1.6 - 0.03 * n;
          if (a > 0)
            y +=
              0.5 *
              gain *
              Math.sin(2 * Math.PI * (hz * 0.75 + 900 * a) * a) *
              Math.exp(-a / 0.03);
        }
        break;
      case "crack":
        // A pane that gives way, with a glassy tail.
        y = 1.1 * s.next() * Math.exp(-t / 0.009);
        for (const [n, { from, hz, gain }] of grains.entries())
          if (t > from)
            y +=
              0.34 *
              gain *
              Math.sin(2 * Math.PI * hz * (t - from)) *
              Math.exp(-(t - from) / (0.03 + 0.05 * ((n % 5) / 5)));
        y += 0.9 * Math.sin(2 * Math.PI * 128 * t) * Math.exp(-t / 0.04);
        break;
      case "rumble":
        s.slow += (s.next() - s.slow) * (7 / rate);
        y = pass(s.next(), 95) * (1 + 14 * Math.abs(s.slow));
        y *= smooth(0, 0.3, k) * (1 - smooth(0.6, 1, k));
        break;
      case "thunder":
        // The tear of the air close by and its echo round the room.
        s.slow += (s.next() - s.slow) * (11 / rate);
        y =
          2.2 * s.next() * Math.exp(-t / 0.02) +
          1.5 * s.next() * Math.exp(-(((t - 0.05) / 0.012) ** 2)) +
          3 *
            pass(s.next(), 2200 * Math.exp(-t / 0.09) + 110) *
            (Math.exp(-t / 0.2) +
              0.55 * Math.exp(-t / 0.6) * (1 + 9 * Math.abs(s.slow))) +
          0.8 * sine(36 + 50 * Math.exp(-t / 0.06)) * Math.exp(-t / 0.4);
        y = drive(y, 1.9) * (1 - smooth(0.75, 1, k));
        break;
      case "zap":
        s.phase += 118 / rate;
        y =
          (s.phase % 1 < 0.5 ? 1 : -1) * 0.5 * Math.abs(s.next()) +
          0.6 * (s.next() - pass(s.next(), 3000));
        y *= (1 - k) ** 1.5;
        break;
      case "squeak":
        // Bare leather that skids over the resin.
        s.phase += (1500 + 2100 * k + 260 * Math.sin(190 * t)) / rate;
        y =
          Math.sin(2 * Math.PI * s.phase) * (0.6 + 0.4 * s.next()) +
          0.5 * s.next() * Math.exp(-t / 0.01);
        y *= smooth(0, 0.04, k) * (1 - k) ** 1.6;
        break;
      case "rub":
        // The cube goes round the tip.
        y =
          (s.next() - pass(s.next(), 2300)) *
          (0.35 + 0.65 * Math.abs(Math.sin(2 * Math.PI * 9 * t)));
        y *= smooth(0, 0.2, k) * (1 - smooth(0.6, 1, k));
        break;
      case "fans": {
        // Six turbines that start, howl and stop: blades, motor and air.
        const run = smooth(0, 0.24, k) * (1 - smooth(0.82, 1, k));
        const hz = 22 + 96 * run;
        s.phase += hz / rate;
        const blade = Math.max(0, Math.sin(2 * Math.PI * s.phase)) ** 3;
        y =
          1.6 * pass(s.next(), 260 + 1900 * run) * (0.55 + 0.75 * blade) +
          0.32 * Math.sin(2 * Math.PI * s.phase * 7) * run +
          0.18 * Math.sin(2 * Math.PI * s.phase * 11.02) * run +
          0.3 * Math.sin(2 * Math.PI * s.phase) * run;
        y = drive(y, 1.4) * (0.15 + 0.85 * run) * (1 - smooth(0.95, 1, k));
        break;
      }
      case "gust":
        // Something passes between the blades and is gone.
        y =
          2.4 * s.ring(0, s.next(), 380 + 2600 * k, 420) +
          0.9 * Math.sin(2 * Math.PI * (120 - 60 * k) * t) * Math.exp(-t / 0.1);
        y *= smooth(0, 0.08, k) * (1 - k) ** 1.3;
        break;
      case "creak":
        // Slate and old wood lifted off the floor.
        s.slow += (s.next() - s.slow) * (9 / rate);
        s.phase += (19 + 26 * k + 90 * s.slow) / rate;
        y =
          (s.phase % 1 < 0.12 ? 1 : 0) *
          (2.2 * s.ring(0, s.next(), 420 + 260 * k, 60) +
            1.4 * s.ring(1, s.next(), 980, 110));
        y += 0.7 * pass(s.next(), 90);
        y *= smooth(0, 0.12, k) * (1 - smooth(0.75, 1, k));
        break;
      case "heave":
        // The table comes back to the floor.
        y =
          1.4 * sine(34 + 60 * Math.exp(-t / 0.04)) * Math.exp(-t / 0.22) +
          0.9 *
            pass(s.next(), 600 * Math.exp(-t / 0.08) + 80) *
            Math.exp(-t / 0.13) +
          0.4 * Math.sin(2 * Math.PI * 310 * t) * Math.exp(-t / 0.05);
        y = drive(y, 1.8);
        break;
      case "engine": {
        // A diesel that starts, idles and pulls: twelve blows in each turn.
        const run = smooth(0.24, 0.3, k) * (1 - smooth(0.9, 1, k));
        const pull = smooth(0.3, 0.36, k) * (1 - smooth(0.44, 0.52, k));
        s.slow += (s.next() - s.slow) * (10 / rate);
        s.phase += ((15 + 13 * pull) * (1 + 1.2 * s.slow)) / rate;
        const blow = (s.phase * 6) % 1,
          uneven = 0.7 + 0.3 * Math.sin(2 * Math.PI * s.phase);
        y =
          1.5 * pass(s.next(), 190 + 260 * pull) +
          1.3 * Math.exp(-blow * 5) * Math.sin(2 * Math.PI * blow) * uneven +
          0.5 *
            s.ring(0, s.next(), 760 + 500 * pull, 90) *
            (blow < 0.2 ? 1 : 0.2) +
          // The links of the tracks as it turns.
          1.6 *
            pull *
            s.ring(1, s.next(), 2300, 240) *
            ((t * 21) % 1 < 0.16 ? 1 : 0);
        y = drive(y, 1.3) * run * (0.6 + 0.4 * pull);
        break;
      }
      case "cannon":
        // The crack at the mouth, the blow in the chest and the room after.
        s.slow += (s.next() - s.slow) * (14 / rate);
        y =
          2.6 * s.next() * Math.exp(-t / 0.011) +
          2.4 *
            pass(s.next(), 3000 * Math.exp(-t / 0.05) + 130) *
            (Math.exp(-t / 0.11) + 0.35 * Math.exp(-t / 0.5)) +
          1.9 * sine(33 + 130 * Math.exp(-t / 0.03)) * Math.exp(-t / 0.26) +
          0.25 * s.ring(0, s.next(), 1150, 20) * Math.exp(-t / 0.2);
        y = drive(y, 2.4) * (1 - smooth(0.7, 1, k));
        break;
      case "boom":
        y =
          1.7 * sine(28 + 88 * Math.exp(-t / 0.06)) * Math.exp(-t / 0.3) +
          2.6 *
            pass(s.next(), 1500 * Math.exp(-t / 0.1) + 100) *
            (Math.exp(-t / 0.16) + 0.4 * Math.exp(-t / 0.45));
        for (const { from, hz, gain } of grains)
          if (t > from * 1.5 + 0.08 && t < from * 1.5 + 0.16)
            y +=
              0.16 *
              gain *
              Math.sin(2 * Math.PI * hz * 0.5 * (t - from * 1.5)) *
              Math.exp(-(t - from * 1.5 - 0.08) / 0.012);
        y = drive(y, 2.1) * (1 - smooth(0.75, 1, k));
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
