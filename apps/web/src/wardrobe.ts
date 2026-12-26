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
