import { PhysicsWorld, type Strike, type Ball, type Trace } from "@rps/physics";
import { bed } from "./bed.js";
import type { Guide, Path, Query, Result } from "@rps/prediction";

// At most one in flight and one latest intent. Invalidating is synchronous.
export function guides(draw: (paths: Path[]) => void) {
  const worker = new Worker(new URL("./guide.worker.ts", import.meta.url), {
    type: "module",
  });
  let revision = 0,
    pending = false,
    last = -Infinity,
    key = "",
    sent = -1;
  worker.onmessage = ({ data }: MessageEvent<Result>) => {
    pending = false;
    if (data.revision === revision) draw(data.paths);
  };
  worker.onerror = () => {
    draw([]);
  };
  function change(next: string) {
    if (next === key) return;
    key = next;
    revision++;
    draw([]);
  }
  return {
    clear: () => change(""),
    dispose: () => worker.terminate(),
    update(
      now: number,
      level: Guide,
      balls: Ball[],
      cmd: Strike | undefined,
      dynamic = false,
      trace: Trace | null = null,
    ) {
      change(
        cmd && level !== "OFF"
          ? JSON.stringify([cmd, level, dynamic, trace])
          : "",
      );
      if (!key || !cmd || pending || sent === revision || now - last < 60)
        return;
      pending = true;
      sent = revision;
      last = now;
      worker.postMessage({
        revision,
        level,
        cmd,
        trace,
        state: new PhysicsWorld(balls, {
          dynamic: Number(dynamic),
          table: bed.table.id,
        }).snapshot(),
      } satisfies Query);
    },
  };
}
