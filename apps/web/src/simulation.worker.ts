import { type Request, simulation } from "./playback.js";
let revision = -1;
let run: ReturnType<typeof simulation>;
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.revision < revision) return;
  if (data.revision !== revision) {
    revision = data.revision;
    run = simulation(data.scenario, data.initial, data.dynamic, data.table);
  }
  self.postMessage(run(data));
};
