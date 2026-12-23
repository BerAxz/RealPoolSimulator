import type { Delivery, Order, Piece } from "../figure.worker.js";
import type { Mesh } from "./model.js";

// Figures are sculpted aside, so the game never waits for one. Without them it
// plays the same.
export function workshop() {
  let worker: Worker | undefined,
    failed = false;
  const made = new Map<string, Mesh | null>();
  function start() {
    const current = new Worker(
      new URL("../figure.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );
    current.onmessage = ({ data }: MessageEvent<Delivery>) =>
      made.set(`${data.piece}/${data.outfit}`, data.mesh);
    current.onerror = () => {
      failed = true;
    };
    return current;
  }
  return {
    get failed() {
      return failed;
    },
    get(piece: Piece, outfit: number) {
      const key = `${piece}/${outfit}`,
        mesh = made.get(key);
      if (mesh === undefined && !failed) {
        made.set(key, null);
        worker ??= start();
        worker.postMessage({ piece, outfit } satisfies Order);
      }
      return mesh ?? undefined;
    },
    dispose() {
      worker?.terminate();
    },
  };
}
export type Workshop = ReturnType<typeof workshop>;
