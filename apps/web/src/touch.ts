// A phone or a tablet has no mouse to capture and no keys to press. Desktop
// computers with a touch screen keep the mouse, which is what they point with.
export function handheld(
  device: { maxTouchPoints?: number; userAgent?: string } | undefined,
  coarse: boolean,
) {
  return (
    (device?.maxTouchPoints ?? 0) > 0 &&
    (coarse || /Android|iPhone|iPad|iPod|Mobile/i.test(device?.userAgent ?? ""))
  );
}
// Looked at once, when the page opens.
export const touch = handheld(
  globalThis.navigator,
  !!globalThis.matchMedia?.("(pointer: coarse)").matches,
);
// The same advice for whoever has keys and for whoever only has fingers.
export const by = (keys: string, fingers: string) => (touch ? fingers : keys);
// Whether the game has the controls: the mouse captured, or the ones on screen.
export const held = () => document.body.classList.contains("locked");
