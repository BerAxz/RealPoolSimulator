import type { Event, Vec } from "@rps/physics";
import { norm, standard } from "@rps/physics";
import {
  clack,
  closing,
  drop,
  fart,
  hall,
  rumble,
  tap,
  thud,
} from "./acoustics.js";
import { bed } from "./bed.js";
import { recording } from "./music.js";
import type { Frame } from "./playback.js";
import { speak, type Voice, voices } from "./powers/voice.js";

type Kind = "clack" | "tap" | "thud" | "drop" | "fart";
type Sound = { kind: Kind; speed: number; gain: number };
// Loudest contacts of one delivery. The rest would not be told apart.
const most = 24;
const loud = (speed: number, full: number) => Math.min(1, speed / full) ** 0.85;

// Which wave each contact makes and how loud, from what the engine measured.
export function voice(e: Event): Sound | undefined {
  // As if the balls weighed what those of pool do.
  const j = (e.impulseNs * standard.mass) / bed.mass;
  switch (e.type) {
    case "ball": {
      const speed = closing.ball(j);
      return { kind: "clack", speed, gain: 0.95 * loud(speed, 6) };
    }
    case "strike": {
      const speed = closing.strike(j);
      return { kind: "tap", speed, gain: 0.6 * loud(speed, 6) };
    }
    case "rail":
    case "jaw": {
      const speed = closing.rail(j);
      return { kind: "thud", speed: 1, gain: 0.5 * loud(speed, 5) };
    }
    case "bed":
    case "lip":
    case "liner":
      return { kind: "thud", speed: 1, gain: 0.35 * loud(j / 0.17, 3) };
    case "pocket":
      return { kind: "drop", speed: 1, gain: 0.35 + 0.3 * loud(e.speedMps, 4) };
    // The tip skids over the ball, dry.
    case "miscue":
      return { kind: "tap", speed: 6, gain: 0.7 };
    case "swat":
      return { kind: "thud", speed: 1, gain: 0.8 };
    case "off":
      return { kind: "drop", speed: 1, gain: 0.8 };
  }
}
export function sounds(
  volume: HTMLInputElement,
  ready?: (context: AudioContext) => void,
) {
  let context: AudioContext | undefined,
    out: AudioNode | undefined,
    roll: GainNode | undefined;
  let ear: { eye: Vec; yaw: number } | undefined;
  const made = new Map<string, AudioBuffer>();
  function wrap(ctx: AudioContext, ...sides: Float32Array<ArrayBuffer>[]) {
    const [first] = sides;
    const buffer = ctx.createBuffer(
      sides.length,
      first?.length ?? 1,
      ctx.sampleRate,
    );
    for (const [i, side] of sides.entries()) buffer.copyToChannel(side, i);
    return buffer;
  }
  function open() {
    const ctx = new AudioContext(),
      rate = ctx.sampleRate;
    // A full rack adds up. Peaks are held back instead of being cut.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.ratio.value = 12;
    limit.attack.value = 0.001;
    limit.release.value = 0.12;
    limit.connect(ctx.destination);
    const echo = ctx.createConvolver(),
      wet = ctx.createGain(),
      dry = ctx.createGain();
    echo.normalize = false;
    echo.buffer = wrap(ctx, hall(rate, 0), hall(rate, 1));
    wet.gain.value = 0.4;
    dry.connect(limit);
    dry.connect(echo).connect(wet).connect(limit);
    out = dry;
    roll = ctx.createGain();
    roll.gain.value = 0;
    const rolling = ctx.createBufferSource();
    rolling.buffer = wrap(ctx, rumble(rate));
    rolling.loop = true;
    rolling.connect(roll).connect(dry);
    rolling.start();
    return ctx;
  }
  document.addEventListener("click", () => {
    if (!window.AudioContext) return;
    if (!context) {
      context = open();
      void pick(context);
      ready?.(context);
    }
    if (context.state === "suspended") void context.resume();
  });
  // Cubes of chalk, recorded. Until they arrive it sounds as calculated.
  const cubes: AudioBuffer[] = [];
  let rubbed = 0,
    turn = 0;
  async function pick(to: AudioContext) {
    for (const n of [1, 2, 3])
      try {
        cubes.push(await recording(`tiza_0${n}`, to));
      } catch {
        /* The others are enough. */
      }
  }
  const silent = () => {
    if (context && roll)
      roll.gain.setTargetAtTime(0, context.currentTime, 0.025);
  };
  window.addEventListener("blur", silent);
  // Speeds share a wave in steps of a quarter, too close to be told apart.
  function wave(ctx: AudioContext, kind: Kind, speed: number) {
    const step = Math.max(
      -12,
      Math.min(
        10,
        Math.round(Math.log(Math.max(1e-3, speed)) / Math.log(1.25)),
      ),
    );
    const key = `${kind}/${step}`;
    let buffer = made.get(key);
    if (!buffer) {
      const rate = ctx.sampleRate,
        v = 1.25 ** step;
      buffer = wrap(
        ctx,
        kind === "clack"
          ? clack(rate, v)
          : kind === "tap"
            ? tap(rate, v)
            : kind === "thud"
              ? thud(rate)
              : kind === "fart"
                ? fart(rate, v)
                : drop(rate),
      );
      made.set(key, buffer);
    }
    return buffer;
  }
  // Nearer contacts are louder and come from their side.
  function place(x?: number, y?: number) {
    if (!ear || x === undefined || y === undefined) return { near: 1, pan: 0 };
    const [ex, ey, ez] = ear.eye;
    const d = Math.hypot(x - ex, y - ey, ez);
    const side =
      ((x - ex) * Math.sin(ear.yaw) - (y - ey) * Math.cos(ear.yaw)) /
      Math.max(0.3, d);
    return { near: Math.min(1.5, 1.8 / (0.8 + d)), pan: 0.7 * side };
  }
  function emit(
    { kind, speed, gain }: Sound,
    wait = 0,
    x?: number,
    y?: number,
  ) {
    const level = volume.valueAsNumber / 100;
    if (!context || !out || !(level * gain > 1e-4)) return;
    const { near, pan } = place(x, y);
    const source = context.createBufferSource(),
      fade = context.createGain(),
      side = context.createStereoPanner();
    source.buffer = wave(context, kind, speed);
    fade.gain.value = level * gain * near * 1.6;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(fade).connect(side).connect(out);
    source.start(context.currentTime + wait);
  }
  let maker: Worker | undefined;
  function voiced(to: AudioContext, name: Voice) {
    const key = `power/${name}`;
    let buffer = made.get(key);
    if (!buffer) {
      buffer = wrap(to, speak(to.sampleRate, name));
      made.set(key, buffer);
    }
    return buffer;
  }
  const level: Record<Voice, number> = {
    charge: 0.4,
    swell: 0.5,
    slam: 1,
    grind: 0.34,
    roar: 1,
    ignite: 0.55,
    swipe: 0.4,
    shatter: 0.7,
    land: 0.3,
    award: 0.45,
    blaze: 0.55,
    burn: 0.45,
    vanish: 0.45,
    tap: 0.7,
    deep: 0.8,
    slosh: 0.45,
    grip: 0.4,
    drone: 0.55,
    implode: 0.95,
    gulp: 0.6,
    freeze: 0.5,
    crack: 0.65,
    rumble: 0.6,
    thunder: 0.95,
    zap: 0.35,
    squeak: 0.4,
    rub: 0.16,
    fans: 0.6,
    gust: 0.4,
    creak: 0.6,
    heave: 0.8,
    engine: 0.32,
    cannon: 0.95,
    boom: 0.9,
  };
  return {
    silent,
    // Away from the thread that draws. What is needed before it is ready is
    // worked out on the spot.
    prepare() {
      const ctx = context;
      if (!ctx || maker) return;
      let left = voices.length;
      maker = new Worker(new URL("./powers/voice.worker.ts", import.meta.url), {
        type: "module",
      });
      maker.onmessage = ({
        data,
      }: MessageEvent<{ name: Voice; wave: Float32Array<ArrayBuffer> }>) => {
        const key = `power/${data.name}`;
        if (!made.has(key)) made.set(key, wrap(ctx, data.wave));
        if (!--left) maker?.terminate();
      };
      for (const name of voices)
        maker.postMessage({ rate: ctx.sampleRate, name });
    },
    power(name: Voice, wait = 0, x?: number, y?: number) {
      const loud = (volume.valueAsNumber / 100) * level[name];
      if (!context || !out || !(loud > 1e-4)) return;
      const buffer = voiced(context, name);
      const { near, pan } = place(x, y);
      const source = context.createBufferSource(),
        fade = context.createGain(),
        side = context.createStereoPanner();
      source.buffer = buffer;
      fade.gain.value = loud * near;
      side.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(fade).connect(side).connect(out);
      source.start(context.currentTime + wait);
    },
    // One recording lasts several passes of the cube.
    chalk(x: number, y: number) {
      if (!cubes.length) return this.power("rub", 0, x, y);
      const buffer = cubes[turn % cubes.length];
      if (!context || !out || !buffer || context.currentTime < rubbed) return;
      turn++;
      rubbed = context.currentTime + buffer.duration - 0.1;
      const source = context.createBufferSource(),
        fade = context.createGain();
      source.buffer = buffer;
      fade.gain.value = 0.5 * (volume.valueAsNumber / 100) * place(x, y).near;
      source.connect(fade).connect(out);
      source.start();
    },
    // Where the head is. Without one everything sounds in front.
    listen(view: { eye: Vec; yaw: number; overhead: boolean } | undefined) {
      ear = view && !view.overhead ? view : undefined;
    },
    // Same click as a ball collision, for the menu.
    knock(speed: number) {
      emit({ kind: "tap", speed, gain: 0.3 });
      emit({ kind: "clack", speed, gain: 0.45 }, 0.02);
    },
    // Not from the table: whoever jokes and whoever is hit by a ball.
    fart(x: number, y: number) {
      const speed = 0.8 + 0.6 * Math.random();
      emit({ kind: "fart", speed, gain: 0.5 }, 0, x, y);
    },
    blow(x: number, y: number) {
      emit({ kind: "thud", speed: 1, gain: 0.8 }, 0, x, y);
    },
    play(frame: Frame) {
      if (!context || !roll) return;
      const level = volume.valueAsNumber / 100;
      const speed = frame.to.reduce(
        (n, b) =>
          b.state === "ROLLING" || b.state === "SLIDING"
            ? Math.max(n, norm(b.v))
            : n,
        0,
      );
      roll.gain.setTargetAtTime(
        0.09 * loud(speed, 5) * level,
        context.currentTime,
        0.04,
      );
      const heard = frame.events
        .map((e) => ({ e, sound: voice(e) }))
        .filter((v): v is { e: Event; sound: Sound } => !!v.sound)
        .sort((a, b) => b.sound.gain - a.sound.gain)
        .slice(0, most);
      // The order inside a delivery is kept: a break is a burst, not a chord.
      const first = Math.min(...heard.map(({ e }) => e.tick));
      for (const { e, sound } of heard)
        emit(sound, Math.min(0.25, (e.tick - first) / standard.hz), e.x, e.y);
    },
  };
}
