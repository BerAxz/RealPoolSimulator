import { radius, standard } from "@rps/physics";

// Pressure waves of each contact, computed from its mechanics instead of being
// recorded. Pure functions: no audio device and nothing random between runs.

const air = 343;
// Phenolic resin: Young modulus over two (1 - nu^2) for two equal balls.
const stiffness = 5.84e9 / (2 * (1 - 0.34 ** 2));

// Hertz: how long two balls stay in touch at a closing speed, in seconds.
export function contactTime(speed: number) {
  const m = standard.mass / 2,
    r = radius / 2;
  return 2.87 * (m ** 2 / (r * stiffness ** 2 * speed)) ** 0.2;
}
// Closing speed of a contact from the impulse that the engine reports.
export const closing = {
  ball: (impulse: number) =>
    impulse / ((standard.mass / 2) * (1 + standard.ballE)),
  rail: (impulse: number) => impulse / (standard.mass * (1 + standard.railE)),
  strike: (impulse: number) => {
    const m =
      (standard.mass * standard.cueMass) / (standard.mass + standard.cueMass);
    return impulse / (m * (1 + standard.cueE));
  },
};

function noise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}
function normalize(out: Float32Array<ArrayBuffer>) {
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak) for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) / peak;
  return out;
}
const samples = (rate: number, seconds: number) =>
  new Float32Array(Math.ceil(rate * seconds));

// Sound of a rigid sphere pushed by a force that lasts `time`. A ball rings
// above what can be heard, so what is heard is the air it moves: the far field
// of an accelerated sphere, a / (2 + 2 t s + t^2 s^2) with t = radius / c.
function push(out: Float32Array, rate: number, time: number, gain: number) {
  const fine = 8,
    dt = 1 / (rate * fine),
    t = radius / air;
  const force = (at: number) =>
    at > 0 && at < time ? Math.sin((Math.PI * at) / time) ** 1.5 : 0;
  let y = 0,
    v = 0;
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = 0; k < fine; k++) {
      const at = (i * fine + k) * dt;
      const slope = (force(at + dt) - force(at)) / dt;
      v += ((slope * time - 2 * t * v - 2 * y) / t ** 2) * dt;
      y += v * dt;
      sum += y;
    }
    out[i] = (out[i] ?? 0) + (gain * sum) / fine;
  }
}
// Decaying resonances of wood and frame, started by a soft push.
function ring(
  out: Float32Array,
  rate: number,
  modes: readonly (readonly [hz: number, decay: number, gain: number])[],
  attack: number,
  from = 0,
) {
  for (let i = Math.round(from * rate); i < out.length; i++) {
    const at = i / rate - from;
    const rise = at < attack ? Math.sin((Math.PI * at) / (2 * attack)) ** 2 : 1;
    let sum = 0;
    for (const [hz, decay, gain] of modes)
      sum += gain * Math.exp(-at / decay) * Math.sin(2 * Math.PI * hz * at);
    out[i] = (out[i] ?? 0) + rise * sum;
  }
}

// Ball against ball: one dry click, brighter the harder the hit.
export function clack(rate: number, speed: number) {
  const out = samples(rate, 0.012);
  push(out, rate, contactTime(speed), 1);
  return normalize(out);
}
// Leather tip on the ball: a longer push and the shaft vibrating lengthwise.
export function tap(rate: number, speed: number) {
  const out = samples(rate, 0.09);
  push(out, rate, 0.0013 * Math.max(0.3, speed) ** -0.12, 1);
  normalize(out);
  // Maple, 1.47 m, free at both ends: c / 2L and its multiples.
  ring(
    out,
    rate,
    [
      [420, 0.012, 0.32],
      [1530, 0.011, 0.16],
      [3060, 0.006, 0.09],
      [4590, 0.003, 0.05],
    ],
    0.0006,
  );
  return normalize(out);
}
// Rubber cushion: about a hundredth of a second in touch, almost all of it in
// the wood of the rail.
export function thud(rate: number) {
  const out = samples(rate, 0.22);
  const next = noise(7);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    low += (next() - low) * Math.min(1, (2 * Math.PI * 420) / rate);
    out[i] = 0.5 * low * Math.exp(-i / rate / 0.012);
  }
  ring(
    out,
    rate,
    [
      [86, 0.045, 0.8],
      [142, 0.035, 0.7],
      [233, 0.02, 0.4],
      [370, 0.01, 0.2],
    ],
    0.004,
  );
  return normalize(out);
}
// Into the pocket: the leather back, then the bottom and a last small bounce.
export function drop(rate: number) {
  const out = samples(rate, 0.5);
  for (const [from, gain] of [
    [0, 0.55],
    [0.07, 1],
    [0.19, 0.3],
  ] as const)
    ring(
      out,
      rate,
      [
        [74, 0.05, gain],
        [128, 0.045, 0.8 * gain],
        [215, 0.025, 0.5 * gain],
        [390, 0.012, 0.3 * gain],
        [820, 0.005, 0.14 * gain],
      ],
      0.0025,
      from,
    );
  return normalize(out);
}
// Air through something that flaps: pulses of uneven pitch that end in sighs.
export function fart(rate: number, pitch: number) {
  const out = samples(rate, 0.95),
    next = noise(97);
  let phase = 0,
    wander = 0,
    low = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i / rate,
      k = at / 0.95;
    wander += (next() - wander * 0.6) * (18 / rate);
    const hz = pitch * (104 - 46 * k + 9 * Math.sin(at * 31)) * (1 + wander);
    phase += hz / rate;
    const f = phase - Math.floor(phase);
    // Shut most of each turn, then a sudden burst.
    const flap = f < 0.38 ? Math.sin((Math.PI * f) / 0.38) ** 2 : -0.12;
    const flow =
      Math.min(1, at / 0.03) *
      (1 - k) ** 0.45 *
      (0.72 + 0.28 * Math.sin(at * 43 + 2 * Math.sin(at * 9)));
    const air = flap * (1 + 0.45 * next());
    low += (air - low) * Math.min(1, (2 * Math.PI * 1300) / rate);
    out[i] = low * flow;
  }
  return normalize(out);
}
// A ball rolling on cloth: two seconds of low noise that can be repeated.
export function rumble(rate: number) {
  const size = Math.ceil(rate * 2),
    blend = Math.ceil(rate * 0.1);
  const raw = new Float32Array(size + blend),
    next = noise(11);
  let a = 0,
    b = 0;
  for (let i = 0; i < raw.length; i++) {
    a += (next() - a) * ((2 * Math.PI * 330) / rate);
    b += (a - b) * ((2 * Math.PI * 70) / rate);
    raw[i] = a - b;
  }
  const out = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const w = Math.min(1, i / blend);
    out[i] =
      (raw[i] ?? 0) * Math.sqrt(w) +
      (i < blend ? (raw[size + i] ?? 0) * Math.sqrt(1 - w) : 0);
  }
  return normalize(out);
}
// Echo of the room: 8 by 6 metres with wood, cloth and people. Two different
// sides so that it surrounds the listener.
export function hall(rate: number, side: number) {
  const out = samples(rate, 0.55),
    next = noise(31 + side);
  for (const [ms, gain] of [
    [9 + side, 0.55],
    [15 - side, 0.42],
    [21 + 2 * side, 0.3],
    [29 - side, 0.24],
  ] as const)
    out[Math.round((ms * rate) / 1000)] = gain;
  let low = 0;
  const start = Math.round(0.012 * rate);
  for (let i = start; i < out.length; i++) {
    const at = i / rate;
    // High tones die first.
    const cut = 5200 * Math.exp(-at / 0.14) + 500;
    low += (next() - low) * Math.min(1, (2 * Math.PI * cut) / rate);
    out[i] = (out[i] ?? 0) + 0.2 * low * Math.exp(-at / 0.075);
  }
  return out;
}
