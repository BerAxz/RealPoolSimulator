import type { Frame } from "./playback.js";
import { norm } from "@rps/physics";
// Short synthesized transients and continuous rolling rumble.
export function sounds(volume: HTMLInputElement) {
  let context: AudioContext | undefined, roll: GainNode | undefined;
  document.addEventListener("click", () => {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      roll = context.createGain();
      roll.gain.value = 0;
      const tone = context.createOscillator();
      tone.frequency.value = 63;
      tone.type = "triangle";
      tone.connect(roll).connect(context.destination);
      tone.start();
    }
    if (context.state === "suspended") void context.resume();
  });
  const silent = () => {
    if (context && roll)
      roll.gain.setTargetAtTime(0, context.currentTime, 0.025);
  };
  window.addEventListener("blur", silent);
  return {
    silent,
    // Same transient as a ball collision, for the menu.
    knock(speed: number) {
      const level = volume.valueAsNumber / 100;
      if (!context || !level) return;
      const t = context.currentTime;
      for (const [hz, gain] of [
        [620, 0.12],
        [1570 + speed * 10, 0.18],
      ] as const) {
        const tone = context.createOscillator(),
          fade = context.createGain();
        tone.frequency.value = hz;
        tone.type = "triangle";
        fade.gain.setValueAtTime(level * gain, t);
        fade.gain.exponentialRampToValueAtTime(0.00001, t + 0.07);
        tone.connect(fade).connect(context.destination);
        tone.start();
        tone.stop(t + 0.1);
      }
    },
    play(frame: Frame) {
      if (!context || !roll) return;
      const t = context.currentTime,
        level = volume.valueAsNumber / 100;
      const speed = Math.max(
        0,
        ...frame.to.map((b) =>
          b.state === "AIRBORNE" || b.state === "FALLING" ? 0 : norm(b.v),
        ),
      );
      roll.gain.setTargetAtTime(Math.min(0.06, speed * 0.012) * level, t, 0.04);
      for (const e of frame.events.slice(0, 10)) {
        const hz =
          e.type === "strike"
            ? 620
            : e.type === "ball"
              ? 1570
              : e.type === "rail" || e.type === "jaw"
                ? 205
                : e.type === "bed"
                  ? 135
                  : e.type === "off"
                    ? 80
                    : e.type === "lip" || e.type === "liner"
                      ? 160
                      : e.type === "pocket"
                        ? 105
                        : 0;
        if (!hz || !level) continue;
        const tone = context.createOscillator(),
          gain = context.createGain();
        tone.frequency.value = hz + Math.min(60, e.speedMps * 10);
        tone.type = "triangle";
        gain.gain.setValueAtTime(
          level *
            Math.min(0.25, 0.025 + e.impulseNs * 0.26 + e.speedMps * 0.012),
          t,
        );
        gain.gain.exponentialRampToValueAtTime(
          0.00001,
          t + (hz > 500 ? 0.055 : 0.19),
        );
        tone.connect(gain).connect(context.destination);
        tone.start();
        tone.stop(t + 0.2);
      }
    },
  };
}
