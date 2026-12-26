// A question of the game itself. The one of the browser takes the focus away
// from the page, and with it the mouse that the next match is about to ask for.
export function ask(text: string, yes: string, no = "Cancelar") {
  return new Promise<boolean>((answer) => {
    const box = document.createElement("dialog");
    box.className = "ask";
    const message = document.createElement("p"),
      row = document.createElement("div");
    message.textContent = text;
    row.className = "row";
    for (const [label, value] of [
      [no, ""],
      [yes, "yes"],
    ] as const) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (value) b.className = "main";
      b.onclick = () => box.close(value);
      row.append(b);
    }
    box.append(message, row);
    box.onclose = () => {
      box.remove();
      answer(box.returnValue === "yes");
    };
    // Its keys are not those of the menu or the match.
    box.onkeydown = (e) => e.stopPropagation();
    document.body.append(box);
    box.showModal();
  });
}
