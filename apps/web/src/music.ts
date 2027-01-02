// What is heard of each venue besides the table: its song, its room and, where
// there are stands, the people. Recordings made by tools/sounds.mjs.
export type Reaction = "applause" | "ovation" | "sigh";
// Length of the loops in seconds, without the margins that tools/sounds.mjs
// adds on each side. They hide the delay of MP3, which each browser treats in
// its own way. below is how far the room stays under the song, in decibels,
// with both volumes alike: all the masters measure -18 LUFS.
export const places: Record<
  string,
  { song: number; room: number; below: number; stands?: true }
> = {
  club: { song: 146.086958, room: 75, below: 15 },
  arena: { song: 147.692313, room: 78, below: 17, stands: true },
  sotano: { song: 151.578938, room: 78, below: 19 },
  azotea: { song: 137.142854, room: 76, below: 18 },
};
export const margin = 0.25;
export const loudest = 0.9;
export const people: Record<Reaction, readonly string[]> = {
  applause: ["aplauso_corto_01", "aplauso_corto_02", "aplauso_corto_03"],
  ovation: ["aplauso_final"],
  sigh: ["lamento_01", "lamento_02", "lamento_03"],
};
export async function recording(name: string, context: BaseAudioContext) {
  const reply = await fetch(`/sounds/${name}.mp3`);
  if (!reply.ok) throw Error(`Sin sonido ${name}`);
  return context.decodeAudioData(await reply.arrayBuffer());
}
const curve = (volume: HTMLInputElement) => (volume.valueAsNumber / 100) ** 1.6;

// One loop at a time. It is only downloaded when it is going to be heard, and
// it goes on from where it was left.
function loop(volume: HTMLInputElement, rate?: number) {
  let ctx: AudioContext | undefined,
    name = "",
    seconds = 0,
    peak = 0,
    wanted = false,
    loading = "",
    buffer: AudioBuffer | undefined,
    playing: { source: AudioBufferSourceNode; gain: GainNode } | undefined,
    since = 0,
    offset = 0;
  function stop() {
    if (!ctx || !playing) return;
    const { source, gain } = playing;
    playing = undefined;
    offset = (offset + ctx.currentTime - since) % seconds;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    source.stop(ctx.currentTime + 1);
  }
  async function load(to: AudioContext) {
    const asked = name;
    loading = asked;
    try {
      // The room has little treble: half the rate takes half the memory.
      const got = await recording(
        asked,
        rate ? new OfflineAudioContext(1, 1, rate) : to,
      );
      if (asked === name) buffer = got;
    } catch {
      /* Without it the game goes on. The next time it is tried again. */
    }
    if (loading === asked) loading = "";
    if (buffer && asked === name) apply();
  }
  function apply() {
    if (!ctx || !name) return;
    const level = wanted && !document.hidden ? peak * curve(volume) : 0;
    if (!level) return stop();
    if (!buffer) {
      if (loading !== name) void load(ctx);
      return;
    }
    if (!playing) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = margin / 2;
      source.loopEnd = margin / 2 + seconds;
      gain.gain.value = 0;
      source.connect(gain).connect(ctx.destination);
      since = ctx.currentTime;
      source.start(0, margin / 2 + ((margin / 2 + offset) % seconds));
      playing = { source, gain };
    }
    playing.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.25);
  }
  document.addEventListener("visibilitychange", apply);
  volume.addEventListener("input", apply);
  return {
    attach(context: AudioContext) {
      ctx = context;
      apply();
    },
    choose(next: string, long: number, loud: number) {
      if (next === name) return;
      stop();
      name = next;
      seconds = long;
      peak = loud;
      buffer = undefined;
      offset = 0;
      apply();
    },
    play(on: boolean) {
      if (on === wanted) return;
      wanted = on;
      apply();
    },
  };
}
export function music(volume: HTMLInputElement, ambience: HTMLInputElement) {
  const song = loop(volume),
    room = loop(ambience, 24000);
  let ctx: AudioContext | undefined,
    stands = false,
    last = "";
  const voices = new Map<string, Promise<AudioBuffer>>();
  function voice(to: AudioContext, name: string) {
    let got = voices.get(name);
    if (!got) {
      got = recording(name, to);
      voices.set(name, got);
      got.catch(() => voices.delete(name));
    }
    return got;
  }
  return {
    // The context appears with the first click on the page.
    attach(context: AudioContext) {
      if (ctx) return;
      ctx = context;
      song.attach(context);
      room.attach(context);
    },
    venue(id: string) {
      const place = places[id];
      if (!place) return;
      stands = !!place.stands;
      song.choose(`${id}_01`, place.song, loudest);
      room.choose(`amb_${id}`, place.room, loudest * 10 ** (-place.below / 20));
    },
    play(on: boolean) {
      song.play(on);
      room.play(on);
    },
    // The stands answer to a shot. Never the same recording twice in a row.
    async react(kind: Reaction) {
      const to = ctx;
      if (!to || !stands || document.hidden || !curve(ambience)) return;
      const options = people[kind].filter(
        (n) => n !== last || kind === "ovation",
      );
      const name = options[Math.floor(Math.random() * options.length)];
      if (!name) return;
      last = name;
      const asked = to.currentTime;
      try {
        const buffer = await voice(to, name);
        // Too late to be an answer.
        if (to.currentTime - asked > 1.5) return;
        const source = to.createBufferSource(),
          gain = to.createGain();
        source.buffer = buffer;
        gain.gain.value = 0.8 * curve(ambience);
        source.connect(gain).connect(to.destination);
        source.start();
      } catch {
        /* The game goes on without the stands. */
      }
    },
  };
}
