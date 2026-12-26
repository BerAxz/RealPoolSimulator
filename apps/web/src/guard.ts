// Ctrl + W belongs to the browser and a page cannot forbid it in a plain tab.
// In full screen the browsers that know how to lend the keyboard give those
// keys to the game. Everywhere else the browser asks before closing.
import { touch } from "./touch.js";

type Lend = { lock?: (keys?: string[]) => Promise<void> };
const lent = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c) => `Key${c}`);
let leaving = false;
// The game itself is about to reload the page.
export function farewell() {
  leaving = true;
}
export function guard(
  box: HTMLInputElement,
  host: { busy: () => boolean; changed: () => void },
) {
  const keyboard = (navigator as { keyboard?: Lend }).keyboard;
  // Firefox lends the keyboard from this version on and does not say so.
  const firefox =
    Number(/Firefox\/(\d+)/.exec(navigator.userAgent)?.[1]) >= 151;
  let safe = false,
    // Whoever leaves full screen by hand is not taken back to it.
    declined = false,
    leavingFull = false;
  async function enter() {
    if (!box.checked || declined) return;
    try {
      if (!document.fullscreenElement) {
        const root = document.documentElement;
        const options = { navigationUI: "hide", keyboardLock: "browser" };
        try {
          await root.requestFullscreen(options as FullscreenOptions);
        } catch (err) {
          // A browser that knows the option but cannot lend the keyboard.
          if ((err as Error).name !== "NotSupportedError") throw err;
          await root.requestFullscreen();
        }
      }
      if (touch) {
        // The table is wide. Only a page in full screen may turn the phone.
        const { orientation } = screen as unknown as {
          orientation?: { lock?: (to: string) => Promise<void> };
        };
        await orientation?.lock?.("landscape");
      } else if (keyboard?.lock) {
        await keyboard.lock([...lent, "Escape"]);
        safe = true;
      } else safe = firefox;
    } catch {
      // Refused: the game goes on in its window.
      safe = false;
    }
    host.changed();
  }
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) return;
    safe = false;
    if (!leavingFull) declined = true;
    leavingFull = false;
    host.changed();
  });
  box.addEventListener("change", () => {
    declined = false;
    if (box.checked) void enter();
    else if (document.fullscreenElement) void document.exitFullscreen();
  });
  window.addEventListener("beforeunload", (e) => {
    if (leaving || !host.busy()) return;
    e.preventDefault();
    e.returnValue = true;
  });
  return {
    enter,
    toggle() {
      if (document.fullscreenElement) void document.exitFullscreen();
      else {
        declined = false;
        if (box.checked) void enter();
        else void document.documentElement.requestFullscreen().catch(() => {});
      }
    },
    // Whether Ctrl + W reaches the game instead of closing it.
    get safe() {
      return safe;
    },
  };
}
