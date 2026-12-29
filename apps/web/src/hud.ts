// Match overlay: both players with their balls, short announcements, choices
// and the discreet key list. Presentation only, it never decides anything.
import type { Group } from "@rps/rules";
import { colorOf, worn } from "./balls.js";
import { bed } from "./bed.js";
import { type Emote, gestures, jokes } from "./figure/emotes.js";

// By value, from the red to the black, and the three of carom.
const plain = [
  ["#c0141e", "#f2c200", "#0b7a43", "#6b3a1e", "#1d5fd0", "#f08cb0", "#15191c"],
  ["#fff5de", "#ffc21a", "#c81a1a"],
] as const;
export const ids = (g: Group) =>
  Array.from({ length: 7 }, (_, i) => i + (g === "lisas" ? 1 : 9));
const make = (tag: string, name = "", text = "") => {
  const node = document.createElement(tag);
  node.className = name;
  node.textContent = text;
  return node;
};
const el = (id: string) => document.getElementById(id) as HTMLElement;

export function chip(id: number) {
  const { id: table } = bed.table;
  if (table) {
    const node = make("i", "chip plain");
    node.style.setProperty(
      "--c",
      (table === 2 ? plain[1][id] : plain[0][Math.max(0, id - 15)]) ?? "",
    );
    node.dataset.id = String(id);
    return node;
  }
  const node = make("i", `chip${id > 8 ? " stripe" : ""}`);
  node.style.setProperty("--c", colorOf(worn.set, id, true));
  node.style.setProperty("--base", worn.set.base);
  node.append(make("span", "", id ? String(id) : ""));
  node.dataset.id = String(id);
  return node;
}
export type SeatView = {
  name: string;
  active: boolean;
  label: string;
  // Balls that belong to the seat, and those already down.
  balls: readonly { id: number; down: boolean }[];
  // Plain counters, when what counts is not a ball of one's own.
  slots?: { filled: number; total: number } | undefined;
};
export type Badge = { icon: string; name: string; text: string };
export type Option = { label: string; run: () => void };
type Toast = { title: string; text?: string; balls?: number[]; kind?: string };
export type Hint = readonly [key: string, label: string];

const digit = (code: string) =>
  Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]);

export function hud() {
  const score = el("score"),
    toast = el("toast"),
    prompt = el("prompt"),
    spell = el("spell"),
    list = el("instructions");
  const queue: Toast[] = [];
  let timer = 0,
    drawn = "",
    keys = "",
    cast = "",
    options: Option[] = [];
  function next() {
    const t = queue.shift();
    toast.hidden = !t;
    timer = 0;
    if (!t) return;
    toast.className = `playerOnly ${t.kind ?? ""}`;
    const row = make("div", "chips");
    row.append(...(t.balls ?? []).map(chip));
    toast.replaceChildren(
      make("b", "", t.title),
      ...(t.balls ? [row] : []),
      ...(t.text ? [make("span", "", t.text)] : []),
    );
    timer = window.setTimeout(next, t.balls ? 3800 : 2300);
  }
  function seat({ name, active, label, balls, slots }: SeatView) {
    const node = make("div", `seat${active ? " active" : ""}`);
    const row = make("div", "chips");
    for (let i = 0; i < (slots?.total ?? 0); i++)
      row.append(
        make("i", `chip ${i < (slots?.filled ?? 0) ? "won" : "empty"}`),
      );
    for (const { id, down } of balls) {
      const ball = chip(id);
      if (down) ball.classList.add("down");
      row.append(ball);
    }
    row.ariaHidden = "true";
    node.append(make("b", "", name), row, make("small", "", label));
    return node;
  }
  return {
    // `aim` are the balls that have to be touched first, when it matters.
    seats(
      data: readonly SeatView[] | undefined,
      status = "",
      aim: readonly number[] = [],
    ) {
      const key = JSON.stringify([data, status, aim, worn.set.id]);
      if (key === drawn) return;
      drawn = key;
      score.hidden = !data;
      if (!data) return;
      const middle = make("div", "status", status);
      if (aim.length) {
        const row = make("div", "chips");
        row.append(...aim.map(chip));
        middle.append(row);
      }
      const [first, ...rest] = data.map(seat);
      score.classList.toggle("three", data.length > 2);
      score.replaceChildren(...(first ? [first] : []), middle, ...rest);
    },
    // The power of the next stroke and what an earlier one left behind.
    power(now: Badge | undefined, left: Badge | undefined) {
      const key = JSON.stringify([now, left]);
      if (key === cast) return;
      cast = key;
      spell.hidden = !now && !left;
      spell.replaceChildren(
        ...[now, left].flatMap((b, i) => {
          if (!b) return [];
          const node = make("div", i ? "badge left" : "badge"),
            text = make("div");
          text.append(make("b", "", b.name), make("small", "", b.text));
          node.append(make("i", "", b.icon), text);
          return [node];
        }),
      );
    },
    say(t: Toast) {
      queue.push(t);
      if (!timer) next();
    },
    quiet() {
      queue.length = 0;
      window.clearTimeout(timer);
      next();
    },
    ask(title: string, list: Option[]) {
      options = list;
      prompt.hidden = !list.length;
      prompt.replaceChildren(
        make("b", "", title),
        ...list.map(({ label, run }, i) => {
          const b = make("button");
          b.append(make("kbd", "", String(i + 1)), label);
          b.onclick = run;
          return b;
        }),
      );
    },
    // The same choices with the mouse captured.
    pick(code: string) {
      const n = digit(code);
      const option = options[n - 1];
      option?.run();
      return !!option;
    },
    hints(items: readonly Hint[]) {
      const key = JSON.stringify(items);
      if (key === keys) return;
      keys = key;
      list.replaceChildren(
        ...items.map(([k, label]) => {
          const row = make("div");
          row.append(make("kbd", "", k), make("span", "", label));
          return row;
        }),
      );
    },
  };
}

// Jokes for the other player. A key opens the list and a number plays one.
export function emoteMenu(play: (name: Emote) => boolean) {
  const box = el("emotes");
  let timer = 0;
  const close = () => {
    window.clearTimeout(timer);
    box.hidden = true;
  };
  const run = (name: Emote) => {
    if (play(name)) close();
  };
  box.replaceChildren(
    ...jokes.map((name, i) => {
      const b = make("button") as HTMLButtonElement;
      b.type = "button";
      b.dataset.emote = name;
      b.append(
        make("kbd", "", String(i + 1)),
        make("i", "", gestures[name].icon),
        gestures[name].label,
      );
      b.onclick = () => run(name);
      return b;
    }),
  );
  return {
    close,
    // Returns whether the key was for the list.
    key(code: string) {
      if (code === "KeyX") {
        if (box.hidden) {
          box.hidden = false;
          timer = window.setTimeout(close, 6000);
        } else close();
        return true;
      }
      const name = box.hidden ? undefined : jokes[digit(code) - 1];
      if (name) run(name);
      return !!name;
    },
  };
}
