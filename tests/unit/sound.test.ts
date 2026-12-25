import { ball, PhysicsWorld } from "@rps/physics";
import { venueIds } from "@rps/protocol";
import { layout } from "@rps/rules";
import { expect, test } from "vitest";
import {
  clack,
  closing,
  contactTime,
  drop,
  fart,
  hall,
  rumble,
  tap,
  thud,
} from "../../apps/web/src/acoustics.js";
import { compose, songs, type Theme } from "../../apps/web/src/music.js";
import { voice } from "../../apps/web/src/sound.js";
import { venues } from "../../apps/web/src/venues.js";

const rate = 48000;
// Mean frequency weighted by energy.
function centroid(wave: Float32Array) {
  let total = 0,
    sum = 0;
  for (let hz = 40; hz < 16000; hz *= 1.04) {
    let re = 0,
      im = 0;
    for (const [i, v] of wave.entries()) {
      const a = (2 * Math.PI * hz * i) / rate;
      re += v * Math.cos(a);
      im += v * Math.sin(a);
    }
    const energy = (re * re + im * im) * hz;
    total += energy;
    sum += energy * hz;
  }
  return sum / total;
}
const peak = (wave: Float32Array) =>
  wave.reduce((n, v) => Math.max(n, Math.abs(v)), 0);
test("AUD-01 el choque sigue el contacto de Hertz y es un chasquido seco y agudo", () => {
  // Phenolic balls stay together for some tenths of a millisecond.
  expect(contactTime(1)).toBeGreaterThan(0.0002);
  expect(contactTime(1)).toBeLessThan(0.0005);
  expect(contactTime(8) / contactTime(1)).toBeCloseTo(8 ** -0.2);
  const soft = clack(rate, 0.2),
    hard = clack(rate, 6);
  expect(centroid(soft)).toBeGreaterThan(1200);
  expect(centroid(hard)).toBeGreaterThan(centroid(soft));
  expect(centroid(hard)).toBeLessThan(7000);
  // Nothing left after four milliseconds: it does not ring like a bell.
  expect(peak(hard.subarray(rate * 0.004))).toBeLessThan(0.01);
});
test("AUD-01 taco, banda, tronera y rodadura se distinguen y no saturan", () => {
  const waves = [
    clack(rate, 3),
    tap(rate, 3),
    thud(rate),
    drop(rate),
    rumble(rate),
  ];
  for (const wave of waves) {
    expect(wave.every(Number.isFinite)).toBe(true);
    expect(peak(wave)).toBeCloseTo(1);
  }
  const [ballHit, cue, rail] = waves.map(centroid);
  expect(ballHit).toBeGreaterThan(1.2 * (cue ?? Infinity));
  expect(cue).toBeGreaterThan(2 * (rail ?? Infinity));
  expect(rail).toBeLessThan(400);
  const loop = rumble(rate);
  expect(Math.abs((loop[0] ?? 1) - (loop.at(-1) ?? 0))).toBeLessThan(0.1);
  expect(peak(hall(rate, 0).subarray(rate * 0.4))).toBeLessThan(0.01);
});
test("AUD-01 el gesto suena grave, largo y sin saltos, aparte de la mesa", () => {
  const wave = fart(rate, 1);
  expect(wave.every(Number.isFinite)).toBe(true);
  expect(peak(wave)).toBeCloseTo(1);
  expect(wave.length / rate).toBeGreaterThan(0.6);
  expect(centroid(wave)).toBeLessThan(900);
  expect(Math.abs(wave[0] ?? 1)).toBeLessThan(0.02);
  expect(Math.abs(wave.at(-1) ?? 1)).toBeLessThan(0.05);
});
test("AUD-01 la intensidad sale del impulso del motor", () => {
  const hit = (speed: number) => {
    const w = new PhysicsWorld([
      ball(0, -0.3, 0, [speed, 0, 0]),
      ball(1, 0, 0),
    ]);
    w.step(400);
    const e = w.drainEvents().find((e) => e.type === "ball");
    if (!e) throw Error("Sin choque");
    return { e, sound: voice(e) };
  };
  const { e, sound } = hit(2);
  // Friction takes a little speed before the balls meet.
  expect(closing.ball(e.impulseNs)).toBeGreaterThan(1.5);
  expect(closing.ball(e.impulseNs)).toBeLessThan(2.05);
  expect(hit(4).sound?.gain).toBeGreaterThan(1.4 * (sound?.gain ?? Infinity));
  const rack = new PhysicsWorld(layout(4));
  rack.applyCueStrike({ azimuthRad: 0.01, cueSpeedMps: 7 });
  rack.step(480);
  const heard = rack.drainEvents().flatMap((e) => voice(e) ?? []);
  expect(heard.length).toBeGreaterThan(20);
  expect(heard.every((s) => s.gain >= 0 && s.gain <= 1)).toBe(true);
});
test("VIS-11 el servidor y la web conocen los mismos escenarios", () => {
  expect(venues.map((v) => v.id)).toEqual([...venueIds]);
});
test("AUD-03 cada escenario tiene su música, repetible y dentro de registro", () => {
  const themes = Object.keys(songs) as Theme[];
  expect(new Set(venues.map((v) => v.music)).size).toBe(venues.length);
  expect(venues.map((v) => v.music).sort()).toEqual([...themes].sort());
  for (const theme of themes) {
    const bars = Array.from({ length: 48 }, (_, i) => compose(theme, i));
    expect(compose(theme, 17)).toEqual(bars[17]);
    // The harmony returns. Half of the bars rest on the rhythm alone, and no
    // melody comes back.
    expect(new Set(bars.map((b) => JSON.stringify(b))).size).toBeGreaterThan(
      24,
    );
    for (const { at, length, gain, midi, voice } of bars.flat()) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(4);
      expect(length).toBeGreaterThan(0);
      expect(gain).toBeGreaterThan(0);
      expect(gain).toBeLessThanOrEqual(0.5);
      if (!["kick", "snare", "hat", "ride"].includes(voice)) {
        expect(midi).toBeGreaterThan(27);
        expect(midi).toBeLessThan(97);
      }
    }
  }
});
