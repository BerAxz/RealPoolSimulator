// Match overlay: both players with their balls, short announcements, choices
// and the discreet key list. Presentation only, it never decides anything.
import type { Group } from "@rps/rules";
import { type Emote, emotes, gestures } from "./figure/emotes.js";

const colors = [
  "#fff5de",
  "#ffbc04",
  "#2458dc",
  "#d62019",
  "#7a45b5",
  "#f7610a",
  "#0b9a5b",
  "#8c1f2d",
  "#15191c",
];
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
  const node = make("i", `chip${id > 8 ? " stripe" : ""}`);
  node.style.setProperty("--c", colors[id > 8 ? id - 8 : id] ?? "");
  node.append(make("span", "", String(id)));
  node.dataset.id = String(id);
  return node;
}
export type SeatView = {
  name: string;
  active: boolean;
  group: Group | null;
  // Numbers still on the table.
  left: readonly number[];
  onEight: boolean;
};
export type Option = { label: string; run: () => void };
type Toast = { title: string; text?: string; balls?: number[]; kind?: string };
export type Hint = readonly [key: string, label: string];

const digit = (code: string) =>
  Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]);

export function hud() {
  const score = el("score"),
    toast = el("toast"),
    prompt = el("prompt"),
    list = el("instructions");
  const queue: Toast[] = [];
  let timer = 0,
    drawn = "",
    keys = "",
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
  function seat({ name, active, group, left, onEight }: SeatView) {
    const node = make("div", `seat${active ? " active" : ""}`);
    const row = make("div", "chips");
    const own = group ? ids(group) : [];
    const rest = own.filter((id) => left.includes(id)).length;
    if (!group) for (let i = 0; i < 7; i++) row.append(make("i", "chip empty"));
    for (const id of own) {
      const ball = chip(id);
      if (!left.includes(id)) ball.classList.add("down");
      row.append(ball);
    }
    if (onEight) row.append(chip(8));
    row.ariaHidden = "true";
    const label = !group
      ? "Mesa abierta"
      : onEight
        ? "¡Va por la 8!"
        : `${group === "lisas" ? "Lisas" : "Rayadas"} · ${rest === 1 ? "queda 1" : `quedan ${rest}`}`;
    node.append(make("b", "", name), row, make("small", "", label));
    return node;
  }
  return {
    seats(data: [SeatView, SeatView] | undefined, status = "") {
      const key = JSON.stringify([data, status]);
      if (key === drawn) return;
      drawn = key;
      score.hidden = !data;
      if (data)
        score.replaceChildren(
          seat(data[0]),
          make("div", "status", status),
          seat(data[1]),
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
    ...emotes.map((name, i) => {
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
      const name = box.hidden ? undefined : emotes[digit(code) - 1];
      if (name) run(name);
      return !!name;
    },
  };
}
