// Controls drawn on the screen of a phone: a stick to walk, the cue to pull
// and push, the white to choose where to hit it and a button for each thing
// that can be done now. They only translate fingers. The player decides.
import { held } from "../touch.js";
import { defaults } from "./control.js";
import { clamp, pull, readyDistance } from "./stroke.js";

export type Act = {
  code: string;
  label: string;
  icon: keyof typeof icons;
  main?: boolean;
};
export type Kind = "walk" | "aim" | "rule" | "still";
type Host = {
  // Fingers move over the table: pixels, and the milliseconds they took.
  look: (x: number, y: number, ms: number, t: number) => void;
  drive: (x: number, y: number) => void;
  // The cue: taken, moved by some pixels at an instant, and let go.
  arm: (t: number) => void;
  push: (y: number, t: number) => void;
  release: () => void;
  // Where to hit the white, in radii of the ball.
  spin: (x: number, y: number, from: "here" | "centre") => void;
  raise: (up: number) => void;
  press: (code: string) => void;
  pause: () => void;
};
const icons = {
  aim: '<circle cx="16.5" cy="7.5" r="4"/><path d="M13 11 3 21"/>',
  stand: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  above:
    '<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><path d="M8 12h.01M13 10.5h.01M15.5 13.5h.01"/>',
  back: '<path d="M4 4v6h6M4.6 10A8 8 0 1 1 5 15.5"/>',
  white:
    '<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  rack: '<path d="M12 4 20.5 19h-17ZM12 10h.01M9.7 15h.01M14.3 15h.01"/>',
  rule: '<path d="M3 17 17 3l4 4L7 21ZM8 12l2 2M12 8l2 2"/>',
  line: '<path d="M3 21 9 15M11.5 12.5 13 11"/><circle cx="17" cy="7" r="3.6"/>',
  joke: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5q3.5 3.5 7 0M9 9.5h.01M15 9.5h.01"/>',
  poke: '<path d="M3 21 14 10M16 3l1 4 4 1-4 1.5L16 14l-1.5-4L11 8l3.5-1Z"/>',
  talk: '<path d="M4 5h16v11h-9l-5 4v-4H4Z"/>',
  done: '<path d="m5 12.5 5 5L19.5 7"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
} as const;
// Height of the lane in CSS pixels. With the initial gain the finger moves the
// drawn cue one to one, and the whole lane is the whole stroke.
export const lane = 233;
// Units of the mouse that a pixel of the finger is worth.
export const grain = pull / (lane * defaults.gain);
// Pixels from the centre to the edge of the stick, and what does not count.
const radius = 48,
  dead = 0.14;
// What a finger away from the centre of the stick asks for: right and
// forward, at most one in total.
export function lean(x: number, y: number) {
  const push = Math.hypot(x, y) / radius;
  if (!(push > dead)) return { x: 0, y: 0 };
  const k = (Math.min(1, push) - dead) / (1 - dead) / (push * radius);
  return { x: x * k, y: -y * k };
}

function make<T extends HTMLElement = HTMLElement>(
  tag: string,
  id = "",
  label = "",
) {
  const node = document.createElement(tag) as T;
  if (id) node.id = id;
  if (label) node.ariaLabel = label;
  if (node instanceof HTMLButtonElement) node.type = "button";
  return node;
}
function drawing(name: keyof typeof icons) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.ariaHidden = "true";
  svg.innerHTML = icons[name];
  return svg;
}
// One finger at a time on each control. The others are free for the rest.
function finger(
  node: HTMLElement,
  on: {
    // Whether the finger is for this control.
    down: (e: PointerEvent) => boolean;
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
  },
) {
  let id: number | undefined;
  node.addEventListener("pointerdown", (e) => {
    if (id !== undefined || e.button) return;
    if (!on.down(e)) return;
    e.preventDefault();
    id = e.pointerId;
    node.setPointerCapture(id);
  });
  node.addEventListener("pointermove", (e) => {
    if (e.pointerId === id) on.move(e);
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = undefined;
    on.up(e);
  };
  // The last one comes alone when the control disappears under the finger.
  for (const type of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    node.addEventListener(type, end);
}
// A tap acts at once, also while another finger holds the stick, when the
// browser sends no click. A click without a finger comes from an assistant.
function tap(node: HTMLElement, run: () => void) {
  node.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    e.preventDefault();
    run();
  });
  node.addEventListener("click", (e) => {
    if (!e.detail) run();
  });
}

export function pad(canvas: HTMLCanvasElement, host: Host) {
  const root = make("div", "pad"),
    stick = make("div", "joystick", "Caminar"),
    base = make("i"),
    knob = make("i"),
    cue = make("div", "strike", "Taco. Baja para retirarlo, sube para golpear"),
    drawn = make("i"),
    tilt = make("div", "tilt"),
    acts = make("div", "acts"),
    stop = make("button", "stop", "Pausa");
  base.append(knob);
  stick.append(base);
  const track = make("div");
  track.className = "lane";
  track.style.height = `${lane}px`;
  track.append(drawn);
  cue.append(make("em"), track);
  stop.append(drawing("pause"));
  tap(stop, host.pause);
  root.append(stick, cue, tilt, acts, stop);
  document.getElementById("overlay")?.append(root);

  // Whoever turns the view does it with a finger anywhere over the table.
  let x = 0,
    y = 0,
    t = 0;
  const from = (e: PointerEvent) => {
    x = e.clientX;
    y = e.clientY;
    t = e.timeStamp;
  };
  finger(canvas, {
    down(e) {
      from(e);
      return held();
    },
    move(e) {
      host.look(e.clientX - x, e.clientY - y, e.timeStamp - t, e.timeStamp);
      from(e);
    },
    up() {},
  });

  // The centre of the stick is wherever the finger lands.
  let sx = 0,
    sy = 0;
  function steer(dx: number, dy: number) {
    const k = Math.min(1, radius / Math.max(1e-6, Math.hypot(dx, dy)));
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const { x, y } = lean(dx, dy);
    base.classList.toggle("fast", Math.hypot(x, y) > 0.85);
    host.drive(x, y);
  }
  finger(stick, {
    down(e) {
      const box = stick.getBoundingClientRect(),
        half = base.offsetWidth / 2;
      sx = clamp(e.clientX, box.left + half, box.right - half);
      sy = clamp(e.clientY, box.top + half, box.bottom - half);
      base.style.left = `${sx - box.left - half}px`;
      base.style.top = `${sy - box.top - half}px`;
      base.classList.add("on");
      steer(e.clientX - sx, e.clientY - sy);
      return true;
    },
    move: (e) => steer(e.clientX - sx, e.clientY - sy),
    up() {
      base.classList.remove("on");
      base.removeAttribute("style");
      steer(0, 0);
    },
  });

  // Every position the screen measured, not only one for each frame: the
  // speed of the hand is the speed of the cue.
  let height = 0;
  function push(e: PointerEvent) {
    const all = e.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e]) {
      host.push(p.clientY - height, p.timeStamp);
      height = p.clientY;
    }
  }
  finger(cue, {
    down(e) {
      height = e.clientY;
      host.arm(e.timeStamp);
      return true;
    },
    move: push,
    up(e) {
      if (e.type === "pointerup") push(e);
      host.release();
    },
  });

  // Dragging moves the point little by little and a tap puts it there.
  const white = document.getElementById("white");
  let far = 0;
  if (white)
    finger(white, {
      down(e) {
        far = 0;
        from(e);
        return true;
      },
      move(e) {
        const half = white.offsetWidth / 2,
          dx = e.clientX - x,
          dy = e.clientY - y;
        far += Math.hypot(dx, dy);
        if (far > 5) host.spin((dx * 0.5) / half, (-dy * 0.5) / half, "here");
        from(e);
      },
      up(e) {
        if (e.type !== "pointerup" || far > 5) return;
        const box = white.getBoundingClientRect(),
          half = box.width / 2;
        host.spin(
          (e.clientX - box.left) / half - 1,
          1 - (e.clientY - box.top) / half,
          "centre",
        );
      },
    });

  // Held down it goes on, faster after a while.
  for (const [up, label, text] of [
    [1, "Levantar el taco", "+"],
    [-1, "Bajar el taco", "−"],
  ] as const) {
    const b = make("button", "", label);
    b.textContent = text;
    let timer = 0;
    const again = (n: number) => {
      host.raise(n > 12 ? 4 * up : up);
      timer = window.setTimeout(again, n ? 80 : 350, n + 1);
    };
    finger(b, {
      down() {
        again(0);
        return true;
      },
      move() {},
      up: () => window.clearTimeout(timer),
    });
    b.addEventListener("click", (e) => {
      if (!e.detail) host.raise(up);
    });
    tilt.append(b);
  }
  const caption = make("small");
  tilt.firstElementChild?.after(caption);

  let list: readonly Act[] = [],
    shown = "",
    open = false;
  function button({ label, icon, main }: Act, run: () => void) {
    const b = make("button", "", label);
    if (main) b.className = "main";
    b.dataset.icon = icon;
    const text = make("span");
    text.textContent = label;
    b.append(drawing(icon), text);
    // A phone opens its keyboard only after a whole tap.
    if (icon === "talk") b.addEventListener("click", run);
    else tap(b, run);
    return b;
  }
  function arrange() {
    // More than four and the rest wait behind another button.
    const some = list.filter((a) => !a.main),
      few = open || some.length < 5 ? some : some.slice(0, 3);
    const use = (a: Act) =>
      button(a, () => {
        open = false;
        host.press(a.code);
        arrange();
      });
    acts.classList.toggle("open", open);
    acts.replaceChildren(
      ...list.filter((a) => a.main).map(use),
      ...few.map(use),
      ...(some.length < 5
        ? []
        : [
            button(
              { code: "", label: open ? "Menos" : "Más", icon: "more" },
              () => {
                open = !open;
                arrange();
              },
            ),
          ]),
    );
  }
  return {
    // What can be done now. `back` is how far the tip is from the ball.
    show(kind: Kind, now: readonly Act[], back: number | undefined) {
      root.dataset.kind = kind;
      stick.hidden = kind !== "walk" && kind !== "rule";
      cue.hidden = back === undefined;
      tilt.hidden = kind !== "aim" && kind !== "rule";
      caption.textContent = kind === "rule" ? "Altura" : "Inclinar";
      const place = ((back ?? -readyDistance) / -pull) * lane;
      drawn.style.transform = `translateY(${place}px)`;
      const key = JSON.stringify(now);
      if (key === shown) return;
      shown = key;
      list = now;
      open = false;
      arrange();
    },
  };
}
