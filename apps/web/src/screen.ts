// One screen for every menu but the main one: the ways to play, the settings,
// the account and the pause. The options go on the left, always in the same
// column and with the same cue, and what each one holds goes on the right.
import { arrows, type CueShot, describe } from "./rig.js";
import { repaint } from "./segments.js";

export type Place =
  | "bot"
  | "local"
  | "online"
  | "style"
  | "tutorial"
  | "account"
  | "settings"
  | "pause";
const titles: Record<Exclude<Place, "pause">, string> = {
  bot: "Contra el bot",
  local: "En este equipo",
  online: "Jugar online",
  style: "Estilo",
  tutorial: "Tutorial",
  account: "Tu cuenta",
  settings: "Ajustes",
};
const landing: Record<Exclude<Place, "pause">, string> = {
  bot: "match",
  local: "match",
  online: "quick",
  style: "cues",
  tutorial: "learn",
  account: "people",
  settings: "display",
};
// What each one plays with and where is chosen without leaving the page of the
// match: a row of cards, and under it the one that is open.
const drawers = ["player", "cues", "places", "balls"];
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

export function screen(shot: CueShot, host: { closed: (from: Place) => void }) {
  const root = el("screen"),
    sheet = el("sheet"),
    chat = el("chat"),
    kit = el("kit");
  const pills = [...el("tabs").querySelectorAll<HTMLButtonElement>(".option")];
  const pages = [...sheet.querySelectorAll<HTMLElement>(".page")];
  const street = chat.nextElementSibling;
  let place: Place | undefined,
    page = "",
    drawer = "",
    // Where the pause goes back to when nothing calls for another page.
    last = "display",
    wanted: string | undefined;
  // The value beside every slider, and how much of it is filled.
  const meters = [
    ...sheet.querySelectorAll<HTMLInputElement>("[type=range]"),
  ].map((slider) => {
    const output = sheet.querySelector(`output[for=${slider.id}]`),
      min = Number(slider.min);
    const paint = () => {
      if (output) output.textContent = `${slider.value} %`;
      slider.style.setProperty(
        "--level",
        `${(100 * (slider.valueAsNumber - min)) / (Number(slider.max) - min)}%`,
      );
    };
    slider.addEventListener("input", paint);
    return paint;
  });
  const captions = new Map<string, () => string>();
  const reachable = (b: HTMLButtonElement) =>
    !b.hidden && !b.classList.contains("away");
  const tab = (name: string) => pills.find((b) => b.dataset.page === name);

  // The room only leaves to each one what is theirs.
  const offered = () =>
    place === "bot" ||
    place === "local" ||
    (place === "online" && page === "quick")
      ? drawers
      : place === "pause" && page === "net" && !el("lobby").hidden
        ? drawers.slice(0, 2)
        : [];
  function pull(name: string) {
    const list = offered();
    drawer = list.includes(name) ? name : "";
    kit.hidden = !list.length;
    for (const card of kit.querySelectorAll<HTMLElement>("[data-kit]")) {
      const { kit: id = "" } = card.dataset;
      card.hidden = !list.includes(id);
      const face = card.querySelector(".face");
      if (face) face.ariaExpanded = String(id === drawer);
    }
    for (const p of pages) p.hidden = p.id !== page && p.id !== drawer;
  }
  kit.addEventListener("click", (e) => {
    const face = (e.target as HTMLElement).closest(".face"),
      name = face?.closest<HTMLElement>("[data-kit]")?.dataset.kit;
    if (!name) return;
    pull(name === drawer ? "" : name);
    if (drawer) kit.scrollIntoView({ block: "start" });
  });
  function show(name: string) {
    page = name;
    pull("");
    const active = tab(name);
    for (const b of pills)
      if (b.dataset.page) b.ariaPressed = String(b === active);
    el("sheetTitle").textContent =
      active?.querySelector("b")?.textContent ?? "";
    sheet.scrollTop = 0;
    if (place === "pause" && name !== "net" && name !== "practice") last = name;
    // The chat of the room sits with the rest of the room.
    if (place === "pause" && name === "net") el("company").append(chat);
    else street?.before(chat);
    repaint();
  }
  // Which options there are, what they say, and never a page without its own.
  function refresh() {
    if (!place) return;
    const lab = document.body.classList.contains("laboratory");
    for (const b of pills) {
      const here = (b.dataset.in ?? "").split(" ").includes(place);
      b.classList.toggle(
        "away",
        !here || (lab && !!b.dataset.page && b.dataset.page !== "display"),
      );
      const text = captions.get(b.dataset.page ?? b.id)?.();
      if (text !== undefined) describe(b, text);
    }
    for (const paint of meters) paint();
    root.style.setProperty("--count", String(pills.filter(reachable).length));
    const active = tab(page);
    if (!active || !reachable(active)) {
      const next = pills.find((b) => b.dataset.page && reachable(b));
      if (next?.dataset.page) show(next.dataset.page);
    }
    pull(drawer);
    // The cue waits beside the open page. With a single one, beside its button.
    shot.rest(
      place === "bot" || place === "local"
        ? el<HTMLButtonElement>("begin")
        : tab(page),
    );
    repaint();
  }
  function open(next: Place, prefer?: string) {
    // Already open, it only moves when something new calls for a page.
    const same = place === next && (!prefer || wanted === prefer);
    place = next;
    wanted = prefer;
    root.hidden = false;
    root.dataset.place = next;
    el("setup").hidden = next === "pause";
    if (next !== "pause") el("setupTitle").textContent = titles[next];
    if (!same) show(prefer ?? (next === "pause" ? last : landing[next]));
    refresh();
  }
  function close() {
    if (!place) return;
    place = undefined;
    root.hidden = true;
    shot.rest();
    shot.clear();
    if (chat.parentElement !== street?.parentElement) street?.before(chat);
  }
  function back() {
    const from = place;
    if (!from || from === "pause") return;
    close();
    host.closed(from);
  }
  for (const b of pills) {
    shot.bind(b);
    const name = b.dataset.page;
    if (name)
      b.onclick = () => {
        show(name);
        shot.rest(b);
        shot.shoot(b);
      };
  }
  el("closeSetup").onclick = back;
  root.addEventListener("change", refresh);
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && place !== "pause") {
      e.preventDefault();
      back();
    } else arrows(e, pills);
  });
  return {
    open,
    close,
    back,
    refresh,
    caption(name: string, text: () => string) {
      captions.set(name, text);
    },
    focus() {
      pills
        .find((b) => b.classList.contains("main") && reachable(b))
        ?.focus({ preventScroll: true });
    },
    get place() {
      return place;
    },
  };
}
export type Screen = ReturnType<typeof screen>;
