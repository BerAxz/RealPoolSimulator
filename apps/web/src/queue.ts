// Frames the GPU has not finished yet. A browser accepts far more than it can
// draw and then stops for a tenth of a second or longer to catch up. Waiting
// for the previous ones keeps an even pace and a short delay of the mouse.
export function queue(gl: WebGL2RenderingContext, most = 2) {
  const pending: { sync: WebGLSync; since: number }[] = [];
  const settle = (now: number) => {
    for (;;) {
      const first = pending[0];
      if (!first) return;
      const done =
        gl.getSyncParameter(first.sync, gl.SYNC_STATUS) === gl.SIGNALED;
      // A lost context never signals. Do not freeze the picture for it.
      if (!done && now - first.since < 1000) return;
      gl.deleteSync(first.sync);
      pending.shift();
    }
  };
  return {
    full(now: number) {
      settle(now);
      return pending.length >= most;
    },
    push(now: number) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) return;
      gl.flush();
      pending.push({ sync, since: now });
    },
  };
}
