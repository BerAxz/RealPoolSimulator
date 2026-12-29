// Every choice of a list in sight at once. The list itself stays underneath
// and keeps the value, the keyboard and what a screen reader says.
const painters: (() => void)[] = [];
export function repaint() {
  for (const paint of painters) paint();
}
export function segments(select: HTMLSelectElement) {
  const box = document.createElement("div"),
    row = document.createElement("div");
  box.className = "pick";
  row.className = "segment";
  row.ariaHidden = "true";
  select.before(box);
  box.append(select, row);
  let drawn = "";
  const paint = () => {
    const options = [...select.options];
    const key = JSON.stringify([
      select.selectedIndex,
      select.disabled,
      options.map((o) => [o.text, o.disabled]),
    ]);
    if (key === drawn) return;
    drawn = key;
    box.classList.toggle("many", options.length > 4);
    row.replaceChildren(
      ...options.map((option, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.tabIndex = -1;
        b.disabled = select.disabled || option.disabled;
        b.classList.toggle("on", option.selected);
        // What follows the dot is small print.
        const [name = "", ...rest] = option.text.split(" · ");
        b.append(name);
        if (rest.length) {
          const small = document.createElement("small");
          small.textContent = rest.join(" · ");
          b.append(small);
        }
        b.onclick = () => {
          if (select.selectedIndex === i) return;
          select.selectedIndex = i;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        };
        return b;
      }),
    );
  };
  select.addEventListener("change", paint);
  painters.push(paint);
  paint();
}
// The same choice in two places.
export function mirror(from: HTMLSelectElement, to: HTMLSelectElement) {
  if (!to.options.length)
    for (const o of from.options) to.add(new Option(o.text, o.value));
  const copy = () => {
    to.value = from.value;
    repaint();
  };
  from.addEventListener("change", copy);
  to.addEventListener("change", () => {
    if (from.value === to.value) return;
    from.value = to.value;
    from.dispatchEvent(new Event("change", { bubbles: true }));
  });
  copy();
  return copy;
}
