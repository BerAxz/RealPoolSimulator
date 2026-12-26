import { selectShot, type Request } from "@rps/bot";
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const end = performance.now() + 1750;
  // A busy computer may not have found any shot by then. It keeps looking for
  // one, and plays it at once.
  self.postMessage(
    selectShot(data, {
      stop: (found) => performance.now() >= end + (found ? 0 : 4000),
    }),
  );
};
