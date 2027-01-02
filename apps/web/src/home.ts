// Main menu, and what is chosen before each way to play.
import type { Level } from "@rps/bot";
import type { Lobby } from "@rps/protocol";
import { type Mode, modes, type Seat } from "@rps/rules";
import { type Topic, topics } from "./course.js";
import { ask } from "./dialog.js";
import { orb } from "./orb.js";
import { arrows, type CueShot, describe } from "./rig.js";
import type { Place, Screen } from "./screen.js";
import { repaint } from "./segments.js";

export type Section =
  | "resume"
  | "online"
  | "bot"
  | "local"
  | "train"
  | "style"
  | "tutorial"
  | "settings";
type Choice = {
  level: Level;
  // Nobody: a lag decides it.
  breaker: Seat | 0;
  aid: string;
  mode: Mode;
  topic?: Topic | undefined;
  pokes: boolean;
};
type Host = {
  shot: CueShot;
  knock: (speed: number) => void;
  calm: () => boolean;
  screen: Screen;
  go: (section: Section, options: Choice) => void;
  lab: () => void;
  playing: () => boolean;
  // Looks for a rival among everybody. It tells how it goes and returns how
  // to stop.
  search: (
    mode: Mode | "any",
    tell: (text: string) => void,
    end: (text: string) => void,
  ) => () => void;
};
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

export function home({ shot, screen, ...host }: Host) {
  const root = el("home");
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-go]")];
  const ball = orb(el("choices"), host.knock, host.calm);
  const checked = (name: string) =>
    document.querySelector<HTMLInputElement>(`[name=${name}]:checked`);
  const pick = (name: string) => checked(name)?.value ?? "";
  // The goal of the chosen mode and, with three players, a third to break.
  function rules() {
    const mode = pick("mode") as Mode,
      three = modes[mode].seats === 3,
      bot = screen.place === "bot";
    el("modeGoal").textContent = modes[mode].goal;
    el("ownFirst").textContent = bot ? "Tú" : "Jugador 1";
    el("rivalFirst").textContent = bot
      ? three
        ? "Bot 1"
        : "El bot"
      : "Jugador 2";
    el("thirdFirst").hidden = !three;
    el("thirdName").textContent = bot ? "Bot 2" : "Jugador 3";
    if (!three && pick("first") === "3")
      for (const r of document.querySelectorAll<HTMLInputElement>(
        "[name=first]",
      ))
        r.checked = r.value === "0";
  }
  screen.caption("begin", () => {
    const level = checked("rival")?.nextElementSibling?.textContent;
    return [
      modes[pick("mode") as Mode].name,
      ...(screen.place === "bot" && level ? [level] : []),
    ].join(" · ");
  });
  el("modes").onchange = rules;
  function configure(place: Place, page?: string) {
    screen.open(place, page);
    root.classList.add("inside");
    rules();
    el("me").ariaExpanded = String(place === "account");
    if (place === "account")
      document
        .querySelector<HTMLElement>(
          "#signIn:not([hidden]) input:not([type=radio]), #friendName",
        )
        ?.focus();
    else screen.focus();
  }
  // Back to the list, with the cue on the button that was left.
  function closed(from: Place) {
    root.classList.remove("inside");
    el("me").ariaExpanded = "false";
    if (root.hidden) return;
    buttons.find((b) => b.dataset.go === from)?.focus({ preventScroll: true });
  }
  function show() {
    screen.close();
    closed("pause");
    el("resume").hidden = !host.playing();
    root.hidden = false;
    document.body.classList.add("home");
    const first = buttons.find((b) => !b.hidden);
    if (first) ball.point(first);
  }
  function hide() {
    stopSearch?.();
    screen.close();
    root.classList.remove("inside");
    root.hidden = true;
    document.body.classList.remove("home");
    shot.clear();
    ball.clear();
  }
  const free = async () =>
    !host.playing() ||
    (await ask("¿Abandonar la partida en curso?", "Abandonar"));
  async function leave(section: Section, topic?: Topic) {
    if (section !== "resume" && !(await free())) return;
    hide();
    host.go(section, {
      level: pick("rival") as Level,
      breaker: Number(pick("first")) as Seat | 0,
      mode: pick("mode") as Mode,
      aid: pick("aid"),
      pokes: el<HTMLInputElement>("pokes").checked,
      topic,
    });
  }
  for (const button of buttons) {
    ball.bind(button);
    button.onclick = () =>
      ball.shoot(button, () => {
        const section = button.dataset.go as Section;
        if (section === "resume" || section === "train") leave(section);
        else configure(section);
      });
  }
  root.onkeydown = (e) => arrows(e, buttons);
  el("begin").onclick = () =>
    shot.shoot(
      el("begin"),
      () => leave(screen.place === "bot" ? "bot" : "local"),
      shot.quick,
    );
  const forward = (field: string, target: string) => {
    el<HTMLInputElement>(target).value = el<HTMLInputElement>(field).value;
  };
  for (const [id, target] of [
    ["homeCreate", "createRoom"],
    ["homeJoin", "joinRoom"],
    ["homeWatch", "watchRoom"],
  ] as const)
    el(id).onclick = async () => {
      forward("homeAlias", "alias");
      forward("homeInvite", "invite");
      await leave("online");
      if (root.hidden) el(target).click();
    };
  el("homeInvite").onkeydown = (e) => {
    if (e.key === "Enter") el("homeJoin").click();
  };
  let stopSearch: (() => void) | undefined;
  function ended(text: string) {
    stopSearch = undefined;
    el("search").textContent = "Buscar partida";
    el("searchNote").textContent = text;
    el<HTMLSelectElement>("searchMode").disabled = false;
    screen.refresh();
  }
  el("search").onclick = async () => {
    if (stopSearch) return stopSearch();
    if (!(await free()) || stopSearch) return;
    forward("homeAlias", "alias");
    const mode = el<HTMLSelectElement>("searchMode");
    mode.disabled = true;
    el("search").textContent = "Cancelar la búsqueda";
    stopSearch = host.search(
      mode.value as Mode | "any",
      (text) => {
        el("searchNote").textContent = text;
      },
      ended,
    );
    screen.refresh();
  };
  el("me").onclick = () => {
    if (screen.place === "account") screen.back();
    else configure("account");
  };
  el("learnShot").onclick = () => leave("tutorial");
  el("topics").replaceChildren(
    ...topics.map(({ id, name, about }) => {
      const b = document.createElement("button"),
        title = document.createElement("b"),
        text = document.createElement("small");
      b.type = "button";
      b.dataset.topic = id;
      title.textContent = name;
      text.textContent = about;
      b.append(title, text);
      b.onclick = () => leave("tutorial", id);
      return b;
    }),
  );
  el("homeLab").onclick = () => {
    if (host.playing()) return;
    hide();
    host.lab();
  };
  // Who is around, and how many wait for a rival in each mode.
  const list = el<HTMLSelectElement>("searchMode"),
    names = [...list.options].map((o) => o.text);
  function crowd({ online, searching }: Lobby) {
    const all = Object.values(searching).reduce((sum, n) => sum + n, 0);
    const now = el("online");
    now.hidden = online < 1;
    now.textContent = `${online} en línea`;
    describe(
      el("seeking").closest(".option") as HTMLElement,
      all ? `${all} buscando partida` : "",
    );
    for (const [i, option] of [...list.options].entries()) {
      const n =
        option.value === "any" ? all : (searching[option.value as Mode] ?? 0);
      option.text = [names[i], ...(n ? [`${n} buscando`] : [])].join(" · ");
    }
    repaint();
  }
  return {
    show,
    hide,
    closed,
    crowd,
    configure,
    // Opens the menu on one of its options.
    open(place: Place) {
      show();
      configure(place);
    },
    free,
    get shooting() {
      return ball.shooting;
    },
    get visible() {
      return !root.hidden;
    },
  };
}
