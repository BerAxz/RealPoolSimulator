import { readdirSync, statSync } from "node:fs";
import { ball, PhysicsWorld } from "@rps/physics";
import { venueIds } from "@rps/protocol";
import { layout, type Match, start } from "@rps/rules";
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
import { margin, people, places } from "../../apps/web/src/music.js";
import { reaction } from "../../apps/web/src/reaction.js";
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
test("AUD-02 AUD-03 cada escenario tiene su canción y su ambiente, con sitio para repetirse", () => {
  const files = readdirSync("apps/web/public/sounds");
  expect(Object.keys(places).sort()).toEqual(venues.map((v) => v.id).sort());
  const long = (name: string, rate: number) =>
    (statSync(`apps/web/public/sounds/${name}.mp3`).size * 8) / rate;
  for (const [id, { song, room }] of Object.entries(places)) {
    // The file holds the whole loop and both margins, and little else.
    for (const [name, seconds, rate] of [
      [`${id}_01`, song, 160000],
      [`amb_${id}`, room, 96000],
    ] as const) {
      const extra = long(name, rate) - seconds;
      expect(extra).toBeGreaterThan(2 * margin - 0.01);
      expect(extra).toBeLessThan(2 * margin + 0.15);
    }
  }
  for (const name of Object.values(people).flat())
    expect(files).toContain(`${name}.mp3`);
  for (const n of [1, 2, 3]) expect(files).toContain(`tiza_0${n}.mp3`);
});
test("AUD-02 el público celebra las rachas y el final y lamenta las faltas", () => {
  const before = { ...start(), phase: "play" } as Match;
  const same = { ...before, message: "Sigue" };
  expect(reaction(undefined, same, 0)).toEqual({ streak: 0 });
  // One ball is not applauded. The second in a row is.
  expect(reaction(before, same, 0)).toEqual({ streak: 1 });
  expect(reaction(before, same, 1)).toEqual({ streak: 2, heard: "applause" });
  const miss = { ...before, turn: 2, message: "Cambio de turno" } as Match;
  expect(reaction(before, miss, 3)).toEqual({ streak: 0 });
  const foul = { ...miss, message: "Falta · Blanca dentro" };
  expect(reaction(before, foul, 3)).toEqual({ streak: 0, heard: "sigh" });
  // The reason of a weak break comes before its foul.
  const weak = {
    ...foul,
    phase: "choice",
    message: "Saque flojo · menos de cuatro bolas a banda · Falta · Nada",
  } as Match;
  expect(reaction({ ...before, phase: "break" }, weak, 0).heard).toBe("sigh");
  const won = { ...before, winner: 1, phase: "ended" } as Match;
  expect(reaction(before, won, 3)).toEqual({ streak: 0, heard: "ovation" });
  expect(reaction(won, same, 0)).toEqual({ streak: 0 });
  const chosen = { ...before, phase: "choice" } as Match;
  expect(reaction(chosen, foul, 0)).toEqual({ streak: 0 });
});
