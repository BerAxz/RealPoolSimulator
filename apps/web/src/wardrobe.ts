// What each one plays with and where: characters, cues and places. Every
// picture chooses the same value as a list, which is the one that is kept.
import { ballSets, portrait } from "./balls.js";
import { outfits } from "./figure/body.js";
import { bindPreview, type DrawCue } from "./showcase.js";
import { preview, sticks } from "./sticks.js";
import { venues } from "./venues.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const chosen = () => new Event("change", { bubbles: true });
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
      select.dispatchEvent(chosen());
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
      select.dispatchEvent(chosen());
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
// The four things around a match, each with its picture, its name and a way to
// the next one. The picture opens all there is under the row.
function cards(
  box: HTMLElement,
  items: readonly {
    page: string;
    label: string;
    list: HTMLSelectElement;
    art: HTMLElement;
    paint: () => void;
  }[],
) {
  const paints = items.map(({ page, label, list, art, paint }) => {
    const card = document.createElement("div"),
      face = document.createElement("button"),
      frame = document.createElement("span"),
      small = document.createElement("small"),
      name = document.createElement("b");
    card.className = "kitCard";
    card.dataset.kit = page;
    face.type = "button";
    face.className = "face";
    face.setAttribute("aria-controls", page);
    face.ariaExpanded = "false";
    frame.className = "art";
    frame.append(art);
    small.textContent = label;
    face.append(frame, small, name);
    const arrow = (way: number, text: string, about: string) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = way < 0 ? "way" : "way next";
      b.textContent = text;
      b.ariaLabel = `${label}: ${about}`;
      b.onclick = () => {
        const n = list.options.length;
        list.selectedIndex = (list.selectedIndex + way + n) % n;
        list.dispatchEvent(chosen());
      };
      return b;
    };
    const ways = [arrow(-1, "‹", "anterior"), arrow(1, "›", "siguiente")];
    card.append(face, ...ways);
    box.append(card);
    let drawn = "";
    const update = () => {
      for (const b of ways) b.disabled = list.disabled;
      name.textContent = list.selectedOptions[0]?.text ?? "";
      if (drawn === list.value) return;
      drawn = list.value;
      paint();
    };
    list.addEventListener("change", update);
    return update;
  });
  // Nothing is painted for a menu that nobody opens.
  unveil(box, paints);
}
const sheet = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};
// Pictures that are drawn when their page is first seen, one for each frame:
// nobody waits for them in the menu.
function unveil(box: HTMLElement, jobs: (() => void)[]) {
  const next = () => {
    const job = jobs.shift();
    if (!job) return;
    job();
    requestAnimationFrame(next);
  };
  const curtain = new IntersectionObserver((entries) => {
    if (!entries.at(-1)?.isIntersecting) return;
    curtain.disconnect();
    next();
  });
  curtain.observe(box);
}
export function wardrobe(draw: DrawCue, calm: () => boolean) {
  const venue = el<HTMLSelectElement>("venue"),
    video = el<HTMLVideoElement>("tour"),
    toggle = el<HTMLButtonElement>("tourToggle");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false,
    paused = false;
  function tour() {
    if (!visible || document.hidden || !video.offsetParent) {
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
    if (src) art.src = src;
    return art;
  };
  // The portraits are of the kind of figures that will be seen.
  const models = el<HTMLSelectElement>("figures"),
    portraits = outfits.map(() => picture(""));
  const sit = () => {
    const kind = models.value === "high" ? "high-" : "";
    for (const [i, art] of portraits.entries())
      art.src = `/players/${kind}${i}.webp`;
  };
  models.addEventListener("change", sit);
  sit();
  const list = (id: string) => el<HTMLSelectElement>(id),
    face = picture(""),
    room = picture(""),
    cueArt = sheet(420, 22),
    ballArt = sheet(336, 212);
  const portrayed = () => {
    const kind = models.value === "high" ? "high-" : "";
    face.src = `/players/${kind}${list("outfit").value}.webp`;
  };
  models.addEventListener("change", portrayed);
  cards(el("kit"), [
    {
      ...{ page: "player", label: "Jugador", list: list("outfit") },
      art: face,
      paint: portrayed,
    },
    {
      ...{ page: "cues", label: "Taco", list: list("stick"), art: cueArt },
      paint() {
        const stick = sticks[list("stick").selectedIndex];
        if (stick) preview(stick, cueArt);
      },
    },
    {
      ...{ page: "places", label: "Escenario", list: venue, art: room },
      paint() {
        room.src = `/tours/${venue.value}.webp`;
      },
    },
    {
      ...{ page: "balls", label: "Bolas", list: list("ballSet"), art: ballArt },
      paint() {
        const set = ballSets.find((s) => s.id === list("ballSet").value);
        if (set) portrait(set, ballArt);
      },
    },
  ]);
  const racks = ballSets.map((set) => ({ set, art: sheet(336, 212) })),
    cues = sticks.map((stick) => ({ stick, art: sheet(420, 22) }));
  const marks = [
    gallery(
      "ballSets",
      "ballSet",
      racks.map(({ set, art }) => ({
        value: set.id,
        name: set.name,
        art,
        about: set.about,
      })),
    ),
    gallery(
      "players",
      "outfit",
      outfits.map((o, i) => ({
        value: String(i),
        name: o.name,
        art: portraits[i] as HTMLElement,
      })),
    ),
    gallery(
      "sticks",
      "stick",
      cues.map(({ stick, art }, i) => ({
        value: String(i),
        name: stick.name,
        art,
      })),
    ),
    gallery(
      "venues",
      "venue",
      venues.map((v) => ({
        value: v.id,
        name: v.name,
        art: picture(`/tours/${v.id}.webp`),
        about: v.table,
      })),
    ),
  ];
  unveil(
    el("ballSets"),
    racks.map(
      ({ set, art }) =>
        () =>
          portrait(set, art),
    ),
  );
  unveil(
    el("sticks"),
    cues.map(
      ({ stick, art }) =>
        () =>
          preview(stick, art),
    ),
  );
  for (const box of document.querySelectorAll<HTMLElement>(".cuePick"))
    carousel(box, el<HTMLSelectElement>("stick"), draw);
  // Lists that are filled in later, or closed by a room, are marked again.
  return () => {
    for (const mark of marks) mark();
  };
}
