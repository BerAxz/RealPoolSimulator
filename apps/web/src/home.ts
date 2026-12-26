// Main menu. The shot over the buttons is decoration only: it never touches
// the simulation, and reduced motion skips it.
import type { Level } from "@rps/bot";
import { type Mode, modes, type Seat } from "@rps/rules";
import { type Topic, topics } from "./course.js";
import { ask } from "./dialog.js";
import { bindPreview, type DrawCue } from "./showcase.js";
import { outfits } from "./figure/body.js";
import { preview, sticks } from "./sticks.js";
import { venues } from "./venues.js";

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
};
type Host = {
  preview: DrawCue;
  go: (section: Section, options: Choice) => void;
  lab: () => void;
  knock: (speed: number) => void;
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
const size = 46,
  gap = 14;
const timeline = { back: 230, hit: 310, end: 900 };

function piece(name: string) {
  const node = document.createElement("i");
  node.className = name;
  node.ariaHidden = "true";
  return node;
}
// One cue at a time, with arrows. Every copy follows the list of the settings.
function carousel(box: HTMLElement, select: HTMLSelectElement, draw: DrawCue) {
  const art = document.createElement("canvas"),
    name = document.createElement("output");
  bindPreview(art, select, draw);
  const paint = () => {
    const stick = sticks[select.selectedIndex];
    if (!stick) return;
    name.textContent = stick.name;
  };
  const arrow = (way: number, text: string, label: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.ariaLabel = label;
    b.onclick = () => {
      select.selectedIndex =
        (select.selectedIndex + way + sticks.length) % sticks.length;
      select.dispatchEvent(new Event("change"));
    };
    return b;
  };
  const middle = document.createElement("div");
  middle.append(art, name);
  box.append(
    arrow(-1, "‹", "Taco anterior"),
    middle,
    arrow(1, "›", "Taco siguiente"),
  );
  select.addEventListener("change", paint);
  paint();
}
export function home(host: Host) {
  const root = el("home"),
    card = el("setup");
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-go]")];
  const rig = piece("rig"),
    ball = piece("eight"),
    stick = piece("stick");
  const spots = [piece("spot"), piece("spot")];
  for (const s of spots) s.textContent = "8";
  ball.append(...spots);
  rig.append(ball, stick);
  let shooting = 0,
    current = "";
  const calm = () =>
    el<HTMLInputElement>("reduced").checked ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The number travels over the sphere as the ball rolls without slipping.
  function roll(x: number) {
    ball.style.transform = `translateX(${x}px)`;
    for (const [i, spot] of spots.entries()) {
      const a = (2 * x) / size + i * Math.PI;
      spot.style.visibility = Math.cos(a) > 0 ? "visible" : "hidden";
      spot.style.transform = `translateX(${Math.sin(a) * size * 0.4}px) scaleX(${Math.max(0, Math.cos(a))})`;
    }
  }
  function address(button: HTMLElement) {
    if (shooting || rig.parentElement === button) return;
    roll(0);
    stick.style.transform = "";
    rig.classList.remove("shot");
    button.append(rig);
  }
  function shoot(button: HTMLButtonElement, done: () => void) {
    if (shooting) return;
    if (calm()) return done();
    address(button);
    rig.classList.add("shot");
    const width = button.offsetWidth,
      travel = width + gap + size * 2.2;
    const box = button.getBoundingClientRect();
    const letters = [...button.querySelectorAll<HTMLElement>("b span")].map(
      (node) => ({
        node,
        x: node.getBoundingClientRect().left - box.left,
        hit: false,
      }),
    );
    let last = performance.now(),
      t = 0,
      struck = false;
    const frame = (now: number) => {
      // A slow frame shortens the step, so the shot never plays unseen.
      t += Math.min(80, Math.max(0, now - last));
      last = now;
      if (t < timeline.back) {
        const k = t / timeline.back;
        stick.style.transform = `translateX(${42 * k * (2 - k)}px)`;
      } else {
        const k = Math.min(
          1,
          (t - timeline.back) / (timeline.hit - timeline.back),
        );
        stick.style.transform = `translateX(${42 - 52 * k * k}px)`;
      }
      if (t >= timeline.hit) {
        if (!struck) host.knock(3);
        struck = true;
        const k = Math.min(
          1,
          (t - timeline.hit) / (timeline.end - timeline.hit),
        );
        const x = -travel * k * (1.35 - 0.35 * k);
        roll(x);
        for (const letter of letters) {
          if (letter.hit || width + gap + x > letter.x) continue;
          letter.hit = true;
          letter.node.classList.add("bumped");
        }
      }
      if (t < timeline.end) {
        shooting = requestAnimationFrame(frame);
        return;
      }
      shooting = 0;
      rig.remove();
      for (const { node } of letters) node.classList.remove("bumped");
      done();
    };
    shooting = requestAnimationFrame(frame);
  }
  const pick = (name: string) =>
    root.querySelector<HTMLInputElement>(`[name=${name}]:checked`)?.value ?? "";
  // The goal of the chosen mode and, with three players, a third to break.
  function rules() {
    const mode = pick("mode") as Mode,
      three = modes[mode].seats === 3,
      bot = current === "bot";
    el("modeGoal").textContent = modes[mode].goal;
    el("rivalFirst").textContent = bot
      ? three
        ? "Bot 1"
        : "El bot"
      : "Jugador 2";
    el("thirdFirst").hidden = !three;
    el("thirdName").textContent = bot ? "Bot 2" : "Jugador 3";
    if (!three && pick("first") === "3")
      for (const r of root.querySelectorAll<HTMLInputElement>("[name=first]"))
        r.checked = r.value === "0";
  }
  el("modes").onchange = rules;
  function configure(section: string) {
    current = current === section ? "" : section;
    card.hidden = !current;
    card.dataset.section = current;
    el("ownFirst").textContent = current === "bot" ? "Tú" : "Jugador 1";
    el("setupTitle").textContent =
      current === "bot"
        ? "Contra el bot"
        : current === "online"
          ? "Jugar online"
          : current === "style"
            ? "Tacos y escenarios"
            : current === "tutorial"
              ? "¿Qué quieres aprender?"
              : current === "account"
                ? "Tu cuenta y tus amigos"
                : "En este equipo";
    if (current) {
      if (!el("options").hidden) el("closeOptions").click();
      wardrobe();
    }
    card.scrollTop = 0;
    el("venueNote").textContent =
      current === "online"
        ? "Si creas la sala, se juega aquí y lo ven todos. Si entras en otra, verás el de quien la creó."
        : current === "style"
          ? "Solo cambia el aspecto. La mesa la pone el modo de juego. En una sala, lo elige quien la crea."
          : "";
    rules();
    el("me").ariaExpanded = String(current === "account");
    for (const b of buttons)
      if (b.ariaExpanded !== null)
        b.ariaExpanded = String(b.dataset.go === current);
  }
  // Pictures that choose the same value as the lists in the settings.
  function gallery(
    box: string,
    list: string,
    items: readonly {
      value: string;
      name: string;
      art: HTMLElement;
      about?: string;
    }[],
  ) {
    const select = el<HTMLSelectElement>(list);
    const cards = items.map(({ value, name, art, about }) => {
      const b = document.createElement("button"),
        title = document.createElement("span");
      b.type = "button";
      b.role = "radio";
      b.dataset.value = value;
      title.textContent = name;
      if (about) b.title = about;
      b.append(art, title);
      b.onclick = () => {
        select.value = value;
        select.dispatchEvent(new Event("change"));
      };
      return b;
    });
    const mark = () => {
      for (const b of cards) {
        b.ariaChecked = String(b.dataset.value === select.value);
        b.disabled = select.disabled;
      }
    };
    select.addEventListener("change", mark);
    el(box).replaceChildren(...cards);
    mark();
    return mark;
  }
  el("closeSetup").onclick = () => configure(current);
  const venue = el<HTMLSelectElement>("venue"),
    video = el<HTMLVideoElement>("tour"),
    toggle = el<HTMLButtonElement>("tourToggle");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false,
    paused = false;
  function tour() {
    if (!visible || document.hidden || root.hidden) {
      video.pause();
      return;
    }
    const room = venues.find((v) => v.id === venue.value);
    if (!room) return;
    const file = `/tours/${room.id}`;
    if (video.dataset.room !== room.id) {
      video.pause();
      video.removeAttribute("src");
      video.poster = `${file}.webp`;
      video.dataset.room = room.id;
      video.load();
      el("tourName").textContent = room.name;
    }
    if (paused || calm()) {
      video.pause();
      toggle.hidden = calm();
      return;
    }
    toggle.hidden = false;
    if (!video.hasAttribute("src")) video.src = `${file}.webm`;
    video.muted = true;
    void video.play().catch(() => {});
  }
  const playback = () => {
    toggle.textContent = video.paused ? "▶" : "Ⅱ";
    toggle.ariaLabel = video.paused
      ? "Reproducir recorrido"
      : "Pausar recorrido";
  };
  video.onplay = video.onpause = playback;
  toggle.onclick = () => {
    paused = !video.paused;
    tour();
  };
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    tour();
  }).observe(video);
  document.addEventListener("visibilitychange", tour);
  motion.addEventListener("change", tour);
  el("reduced").addEventListener("change", tour);
  venue.addEventListener("change", tour);
  const picture = (src: string) => {
    const art = document.createElement("img");
    art.alt = "";
    art.loading = "lazy";
    art.src = src;
    return art;
  };
  for (const panel of ["players", "quickPlayer"])
    gallery(
      panel,
      "outfit",
      outfits.map((o, i) => ({
        value: String(i),
        name: o.name,
        art: picture(`/players/${i}.webp`),
      })),
    );
  bindPreview(
    el<HTMLCanvasElement>("optionCue"),
    el<HTMLSelectElement>("stick"),
    host.preview,
  );
  for (const box of document.querySelectorAll<HTMLElement>(".cuePick"))
    carousel(box, el<HTMLSelectElement>("stick"), host.preview);
  let marks: (() => void)[] | undefined;
  // Painted the first time it opens.
  function wardrobe() {
    if (marks) {
      for (const mark of marks) mark();
      return;
    }
    marks = [
      gallery(
        "sticks",
        "stick",
        sticks.map((stick, i) => {
          const art = document.createElement("canvas");
          art.width = 420;
          art.height = 22;
          preview(stick, art);
          return { value: String(i), name: stick.name, art };
        }),
      ),
      gallery(
        "venues",
        "venue",
        venues.map((v) => {
          const art = picture(`/tours/${v.id}.webp`);
          return { value: v.id, name: v.name, art, about: v.table };
        }),
      ),
    ];
  }
  function show() {
    configure(current);
    el("resume").hidden = !host.playing();
    root.hidden = false;
    document.body.classList.add("home");
  }
  function hide() {
    stopSearch?.();
    root.hidden = true;
    document.body.classList.remove("home");
    rig.remove();
  }
  const free = async () =>
    !host.playing() ||
    (await ask("¿Abandonar la partida en curso?", "Abandonar"));
  async function leave(section: Section, topic?: Topic) {
    if (section !== "resume" && !(await free())) return;
    if (!el("options").hidden) el("closeOptions").click();
    hide();
    host.go(section, {
      level: pick("rival") as Level,
      breaker: Number(pick("first")) as Seat | 0,
      mode: pick("mode") as Mode,
      aid: pick("aid"),
      topic,
    });
  }
  for (const button of buttons) {
    const label = button.querySelector("b");
    if (label) {
      const text = label.textContent ?? "";
      button.ariaLabel = `${text}. ${button.querySelector("small")?.textContent ?? ""}`;
      label.replaceChildren(
        ...[...text].map((c) => {
          const span = document.createElement("span");
          span.className = "letter";
          span.textContent = c;
          return span;
        }),
      );
    }
    button.onpointerenter = button.onfocus = () => address(button);
    button.onpointerleave = () => {
      if (!shooting && document.activeElement !== button) rig.remove();
    };
    button.onclick = () =>
      shoot(button, () => {
        const section = button.dataset.go as Section;
        if (section === "settings")
          host.go(section, {
            level: "medium",
            breaker: 1,
            aid: "OFF",
            mode: "eight",
          });
        else if (
          ["online", "bot", "local", "style", "tutorial"].includes(section)
        ) {
          configure(section);
          if (!card.hidden)
            card
              .querySelector<HTMLElement>(".start:not([hidden])")
              ?.focus({ preventScroll: true });
        } else leave(section);
      });
  }
  root.onkeydown = (e) => {
    if (e.key === "Escape" && !card.hidden) configure(current);
    const step = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    const visible = buttons.filter((b) => !b.hidden);
    const i = visible.indexOf(e.target as HTMLButtonElement);
    if (!step || i < 0) return;
    e.preventDefault();
    visible[(i + step + visible.length) % visible.length]?.focus();
  };
  el("begin").onclick = () => leave(current as Section);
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
  };
  el("me").onclick = () => {
    configure("account");
    if (current)
      card
        .querySelector<HTMLElement>(
          "form:not([hidden]) input:not([type=radio])",
        )
        ?.focus();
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
  return {
    show,
    hide,
    // Opens the menu on one of its cards.
    open(section: string) {
      show();
      if (current !== section) configure(section);
    },
    free,
    get shooting() {
      return !!shooting;
    },
    get visible() {
      return !root.hidden;
    },
  };
}
