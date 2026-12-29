// The cue and the 8 ball that take their shot over the buttons. Decoration
// only: they never touch the simulation, and reduced motion skips them.
const size = 46,
  gap = 14;
type Pace = { back: number; hit: number; end: number };
const full: Pace = { back: 230, hit: 310, end: 900 },
  short: Pace = { back: 110, hit: 160, end: 520 };

function piece(name: string) {
  const node = document.createElement("i");
  node.className = name;
  node.ariaHidden = "true";
  return node;
}
// Each letter of a button jumps when the ball reaches it.
export function relabel(button: HTMLElement, text: string) {
  const label = button.querySelector("b");
  if (!label || label.dataset.text === text) return;
  label.dataset.text = text;
  button.ariaLabel = [text, button.querySelector("small")?.textContent]
    .filter(Boolean)
    .join(". ");
  // On a phone they never jump, and whole words can be split in two lines.
  if (document.body.classList.contains("touch")) {
    label.textContent = text;
    return;
  }
  label.replaceChildren(
    ...[...text].map((c) => {
      const span = document.createElement("span");
      span.className = "letter";
      span.textContent = c;
      return span;
    }),
  );
}
export function describe(button: HTMLElement, text: string) {
  const small = button.querySelector("small");
  if (!small || small.textContent === text) return;
  small.textContent = text;
  const title = button.querySelector("b")?.textContent ?? "";
  button.ariaLabel = [title, text].filter(Boolean).join(". ");
}
export function cueShot(knock: (speed: number) => void, calm: () => boolean) {
  const rig = piece("rig"),
    ball = piece("eight"),
    stick = piece("stick"),
    spots = [piece("spot"), piece("spot")];
  for (const s of spots) s.textContent = "8";
  ball.append(...spots);
  rig.append(ball, stick);
  let shooting = 0,
    waiting = false,
    bumped: HTMLElement[] = [],
    // Where the cue waits while nothing is pointed at.
    seat: HTMLElement | undefined;

  // The number travels over the sphere as the ball rolls without slipping.
  function roll(x: number) {
    ball.style.transform = `translateX(${x}px)`;
    for (const [i, spot] of spots.entries()) {
      const a = (2 * x) / size + i * Math.PI;
      spot.style.visibility = Math.cos(a) > 0 ? "visible" : "hidden";
      spot.style.transform = `translateX(${Math.sin(a) * size * 0.4}px) scaleX(${Math.max(0, Math.cos(a))})`;
    }
  }
  function clear() {
    cancelAnimationFrame(shooting);
    shooting = 0;
    waiting = false;
    for (const node of bumped) node.classList.remove("bumped");
    bumped = [];
    rig.remove();
  }
  function address(button: HTMLElement) {
    if (shooting || rig.parentElement === button) return;
    roll(0);
    stick.style.transform = "";
    rig.classList.remove("shot");
    button.append(rig);
  }
  function settle() {
    if (seat) address(seat);
    else rig.remove();
  }
  return {
    clear,
    rest(button?: HTMLElement) {
      seat = button;
      if (!shooting) settle();
    },
    get shooting() {
      return !!shooting;
    },
    // With something to do at the end the shot is awaited. Without it, it
    // only goes with what has already happened, and another may replace it.
    shoot(button: HTMLElement, done?: () => void, pace = done ? full : short) {
      if (waiting) return;
      clear();
      if (calm()) return done?.();
      address(button);
      waiting = !!done;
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
        if (t < pace.back) {
          const k = t / pace.back;
          stick.style.transform = `translateX(${42 * k * (2 - k)}px)`;
        } else {
          const k = Math.min(1, (t - pace.back) / (pace.hit - pace.back));
          stick.style.transform = `translateX(${42 - 52 * k * k}px)`;
        }
        if (t >= pace.hit) {
          if (!struck) knock(done ? 3 : 1.6);
          struck = true;
          const k = Math.min(1, (t - pace.hit) / (pace.end - pace.hit));
          const x = -travel * k * (1.35 - 0.35 * k);
          roll(x);
          for (const letter of letters) {
            if (letter.hit || width + gap + x > letter.x) continue;
            letter.hit = true;
            letter.node.classList.add("bumped");
            bumped.push(letter.node);
          }
        }
        if (t < pace.end) {
          shooting = requestAnimationFrame(frame);
          return;
        }
        clear();
        if (done) done();
        else if (button.matches(":hover, :focus-visible")) address(button);
        else settle();
      };
      shooting = requestAnimationFrame(frame);
    },
    quick: short,
    // The cue waits beside the button under the pointer or with the focus.
    bind(button: HTMLElement) {
      relabel(button, button.querySelector("b")?.textContent ?? "");
      button.onpointerenter = button.onfocus = () => address(button);
      button.onpointerleave = () => {
        if (!shooting && document.activeElement !== button) settle();
      };
    },
  };
}
export type CueShot = ReturnType<typeof cueShot>;
// Arrows go up and down a column of buttons.
export function arrows(e: KeyboardEvent, buttons: readonly HTMLElement[]) {
  const step = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
  const shown = buttons.filter(
    (b) => b.offsetParent && !(b as HTMLButtonElement).disabled,
  );
  const i = shown.indexOf(e.target as HTMLElement);
  if (!step || i < 0) return;
  e.preventDefault();
  shown[(i + step + shown.length) % shown.length]?.focus();
}
