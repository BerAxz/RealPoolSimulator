import type { Drawing, Ink } from "@rps/protocol";
import { bed } from "./bed.js";
import { inks } from "./ink.js";

type Point = [number, number];
type Host = {
  // Shows a piece at once on this screen.
  show: (color: number, points: readonly Point[]) => void;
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
    const piece: Drawing = { type: "ink.draw", stroke, color, points };
    host.show(color, points);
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
