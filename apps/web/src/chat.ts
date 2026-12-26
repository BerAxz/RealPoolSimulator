import type { Message } from "@rps/protocol";
import { by, held } from "./touch.js";

const kept = 60;
// Messages of the room. The text is always written as text, never as markup.
export function chat(send: (text: string) => boolean) {
  const el = <T extends HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const root = el("chat"),
    list = el("messages"),
    form = el<HTMLFormElement>("talk"),
    input = el<HTMLInputElement>("say");
  let last = 0;
  input.placeholder = by("Intro para escribir", "Escribe un mensaje");
  function add(name: string, text: string, kind = "") {
    const row = document.createElement("p"),
      who = document.createElement("b");
    row.className = kind;
    who.className = "who";
    who.textContent = name;
    row.append(who, text);
    list.append(row);
    while (list.children.length > kept) list.firstElementChild?.remove();
    list.scrollTop = list.scrollHeight;
  }
  const close = () => input.blur();
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text && !send(text)) {
      add("", "Sin conexión. El mensaje sigue aquí.", "note");
      return;
    }
    input.value = "";
    // Back to the game, or ready for another one with the mouse free.
    if (!text || held()) close();
  };
  input.onkeydown = (e) => {
    if (e.key === "Escape") close();
  };
  return {
    get open() {
      return document.activeElement === input;
    },
    get online() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
    },
    close,
    focus() {
      if (root.hidden) return false;
      input.focus();
      return true;
    },
    receive({ id, name, text, own, watcher }: Message) {
      // Coming back repeats what was said.
      if (id <= last) return;
      last = id;
      add(`${own ? "Tú" : name}${watcher ? " 👁" : ""}`, text, own ? "own" : "");
    },
    warn: (text: string) => add("", text, "note"),
  };
}
