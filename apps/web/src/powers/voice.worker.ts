import { speak, type Voice } from "./voice.js";

// The sounds of the powers are worked out here, so that the drawing never
// waits for them.
self.onmessage = ({ data }: MessageEvent<{ rate: number; name: Voice }>) => {
  const wave = speak(data.rate, data.name);
  self.postMessage({ name: data.name, wave }, { transfer: [wave.buffer] });
};
