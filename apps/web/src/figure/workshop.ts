import type { Delivery, Order, Piece } from "../figure.worker.js";
import type { FineMesh } from "./hd/build.js";
import type { Mesh } from "./model.js";

type Fine = Extract<Piece, `fine-${string}`>;
// Figures are sculpted aside, so the game never waits for one. Without them it
// plays the same.
export function workshop() {
  let worker: Worker | undefined,
    failed = false,
    coarse = false;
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
      // Without the detailed figures there are still the simple ones.
      const detailed = [...made].some(
        ([key, mesh]) => !mesh && key.startsWith("fine"),
      );
      if (!detailed || coarse) {
        failed = true;
        return;
      }
      coarse = true;
      for (const [key, mesh] of made) if (!mesh) made.delete(key);
      current.terminate();
      worker = undefined;
    };
    return current;
  }
  function get(piece: Fine, outfit: number): FineMesh | undefined;
  function get(piece: Piece, outfit: number): Mesh | undefined;
  function get(piece: Piece, outfit: number) {
    const key = `${piece}/${outfit}`,
      mesh = made.get(key);
    if (
      mesh === undefined &&
      !failed &&
      !(coarse && piece.startsWith("fine"))
    ) {
      made.set(key, null);
      worker ??= start();
      worker.postMessage({ piece, outfit } satisfies Order);
    }
    return mesh ?? undefined;
  }
  return {
    get failed() {
      return failed;
    },
    // Whether the detailed figures cannot be made here.
    get coarse() {
      return coarse;
    },
    get,
    dispose() {
      worker?.terminate();
    },
  };
}
export type Workshop = ReturnType<typeof workshop>;
