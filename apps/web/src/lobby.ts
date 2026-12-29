import type { Lobby } from "@rps/protocol";

// Tells the server that this page is open, under a name that says nothing and
// lasts as long as the page, and hears who else is around.
export function lobby(tell: (now: Lobby) => void) {
  const page = globalThis.crypto.randomUUID?.();
  if (!page) return;
  const visit = async () => {
    try {
      const reply = await fetch("/api/v1/lobby", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page }),
      });
      if (reply.ok) tell(await reply.json());
      else tell({ online: 0, searching: {} });
    } catch {
      tell({ online: 0, searching: {} });
    }
  };
  void visit();
  setInterval(visit, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void visit();
  });
}
