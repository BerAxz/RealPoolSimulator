import { expect, test, vi } from "vitest";
import { ball } from "@rps/physics";
import type { Query, Result, Path } from "@rps/prediction";
import { guides } from "../../apps/web/src/guides.js";

test("T-25 descarta respuestas tardías y acota la cola bajo cambios de dirección", () => {
  const sent: Query[] = [];
  let respond: (result: Result) => void = () => {
    throw Error();
  };
  class FakeWorker {
    onmessage?: (e: { data: Result }) => void;
    constructor() {
      respond = (data) => this.onmessage?.({ data });
    }
    postMessage(q: Query) {
      sent.push(q);
    }
    terminate() {}
  }
  vi.stubGlobal("Worker", FakeWorker);
  try {
    let visible: Path[] = [];
    const g = guides((paths) => {
      visible = paths;
    });
    const balls = [ball(0, 0, 0)];
    const update = (t: number) =>
      g.update(t, "BASIC", balls, { cueSpeedMps: 2, azimuthRad: t / 100 });
    for (let t = 0; t < 500; t++) update(t);
    expect(sent).toHaveLength(1);
    const paths: Path[] = [
      {
        id: 0,
        points: [
          [0, 0],
          [0.1, 0],
        ],
      },
    ];
    respond({ revision: sent[0]?.revision ?? -1, paths });
    expect(visible).toEqual([]);
    update(500);
    expect(sent[1]?.cmd.azimuthRad).toBe(5);
    respond({ revision: sent[1]?.revision ?? -1, paths });
    expect(visible).toEqual(paths);
    update(600);
    g.clear();
    respond({ revision: sent[2]?.revision ?? -1, paths });
    expect(visible).toEqual([]);
    g.update(700, "OFF", balls, { cueSpeedMps: 2, azimuthRad: 1 });
    g.update(800, "EXTENDED", balls, undefined);
    expect(sent).toHaveLength(3);
    expect(balls).toEqual([ball(0, 0, 0)]);
    g.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
