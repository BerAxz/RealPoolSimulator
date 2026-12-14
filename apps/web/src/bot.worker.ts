import { selectShot, type Request } from "@rps/bot";
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const end = performance.now() + 1750;
  self.postMessage(selectShot(data, { stop: () => performance.now() >= end }));
};
