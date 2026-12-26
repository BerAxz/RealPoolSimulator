import type { Drawing, Ink } from "@rps/protocol";
import { bed } from "./bed.js";
import { inks } from "./ink.js";

type Point = [number, number];
type Host = {
  // Shows a piece at once on this screen.
  show: (color: number, points: readonly Point[], stroke: number) => void;
  clear: () => void;
  send: (piece: Ink) => void;
};
const clamp = (v: number, most: number) =>
  Math.round(Math.max(-most, Math.min(most, v)) * 1e4) / 1e4;
const onCloth = (p: readonly [number, number]): Point => [
  clamp(p[0], bed.table.halfLength),
  clamp(p[1], bed.table.halfWidth),
];
const longest = 48,
  every = 80;
// Points that a straight stretch does not need. What is stored on the server
// is measured in points, so a lighter line lets more of them stay.
export function thin(path: readonly Point[], tolerance = 0.0008): Point[] {
  const [a] = path,
    b = path.at(-1);
  if (!a || !b || path.length < 3) return [...path];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0,
    most = tolerance;
  for (const [i, p] of path.entries()) {
    const x = p[0] - a[0],
      y = p[1] - a[1];
    // Beyond the ends counts as well: a line may double back on itself.
    const t = length
      ? Math.max(
          0,
          Math.min(
            1,
            (x * (b[0] - a[0]) + y * (b[1] - a[1])) / (length * length),
          ),
        )
      : 0;
    const d = Math.hypot(x - t * (b[0] - a[0]), y - t * (b[1] - a[1]));
    if (d > most) {
      most = d;
      far = i;
    }
  }
  if (!far) return [a, b];
  return [
    ...thin(path.slice(0, far + 1), tolerance).slice(0, -1),
    ...thin(path.slice(far), tolerance),
  ];
}

// The pencil of whoever looks on. A line travels in pieces while it is drawn,
// each starting where the last one ended.
export function sketch(host: Host) {
  const row = document.getElementById("inks") as HTMLElement,
    erase = document.getElementById("erase") as HTMLElement;
  let color = 1,
    stroke = 0,
    points: Point[] | undefined,
    sent = 0;
  const buttons = inks.map((ink, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.setProperty("--c", ink);
    b.ariaLabel = `Color ${i + 1}`;
    b.onclick = () => choose(i);
    return b;
  });
  row.replaceChildren(...buttons);
  function choose(i: number) {
    color = i;
    for (const [n, b] of buttons.entries()) b.ariaPressed = String(n === i);
  }
  choose(color);
  erase.onclick = () => {
    host.send({ type: "ink.clear" });
    host.clear();
  };
  function flush(now: number) {
    if (!points?.length) return;
    points = thin(points);
    const piece: Drawing = { type: "ink.draw", stroke, color, points };
    host.show(color, points, stroke);
    host.send(piece);
    points = points.slice(-1);
    sent = now;
  }
  return {
    begin(p: readonly [number, number] | null, now: number) {
      if (!p) return;
      stroke++;
      sent = now;
      points = [onCloth(p)];
    },
    move(p: readonly [number, number] | null, now: number) {
      if (!points || !p) return;
      const next: Point = onCloth(p);
      const last = points.at(-1);
      if (last && Math.hypot(next[0] - last[0], next[1] - last[1]) < 0.003)
        return;
      points.push(next);
      if (points.length === longest || now - sent > every) flush(now);
    },
    end(now: number) {
      flush(now);
      points = undefined;
    },
  };
}
