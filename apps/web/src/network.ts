import { version } from "@rps/physics";
import {
  checksum,
  envelope,
  type State,
  type Action,
  type Update,
} from "@rps/protocol";
import type { Frame } from "./playback.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const field = (id: string) => el<HTMLInputElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const net = el<HTMLDetailsElement>("net"),
  status = el("network");
async function post(path: string, body: object) {
  const res = await fetch(`/api/v1/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error();
  return res.json() as Promise<{
    roomId: string | null;
    invite?: string;
    code?: string;
  }>;
}
export function network(
  apply: (s: State, send: (a: Action) => void, frame: Frame) => void,
  draw: (frame: Frame) => void,
  stop: () => void,
) {
  let socket: WebSocket | undefined,
    state: State | undefined,
    started = 0,
    frame: Frame | undefined,
    joining = false,
    retries = 0;
  const guide = select("netGuide"),
    physics = field("netPhysics"),
    axis = field("netAxis"),
    camera = field("netCamera"),
    breaker = select("netBreak");
  const send = (action: Action) => {
    if (state && socket?.readyState === 1)
      socket.send(JSON.stringify(envelope(state, action)));
  };
  function display(s: State) {
    const host = s.seat === 1,
      m = s.match;
    if (s.invitation) {
      field("link").value = `${location.origin}/#join=${s.invitation.token}`;
      el("code").textContent = s.invitation.code;
    } else {
      field("link").value = "";
      el("code").textContent = "";
    }
    el("guest").hidden = true;
    el("lobby").hidden = false;
    el("sharing").hidden =
      !host || s.players.length === 2 || !field("link").value;
    el("roster").textContent =
      s.players
        .map(
          (p, i) =>
            `J${i + 1} · ${p.name} · ${!p.online ? "Ausente" : p.ready ? "Listo" : "En línea"}`,
        )
        .join("\n") +
      `\nAusencia de ${s.grace} s durante el juego implica abandono.`;
    el("agreement").hidden = !!m;
    el("again").hidden = !m?.winner;
    el("leave").textContent = m && !m.winner ? "Rendirse" : "Cerrar sala";
    el("ready").textContent = s.players[s.seat - 1]?.ready
      ? "Cancelar listo"
      : "Aceptar y estar listo";
    guide.value = s.settings.aimGuide;
    camera.checked = s.settings.overheadCameraEnabled;
    physics.checked = s.settings.experimental;
    axis.checked = s.settings.manualAxisExtensionEnabled;
    breaker.selectedIndex = s.settings.breaker - 1;
    guide.disabled =
      camera.disabled =
      physics.disabled =
      axis.disabled =
      breaker.disabled =
        !host || !!m;
    status.textContent = `Eres J${s.seat} · ${s.players.length === 1 ? "Esperando rival" : s.players.some((p) => !p.online) ? "Esperando reconexión" : "Conectado"} · r${s.settingsRevision}`;
  }
  function connect() {
    const ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/ws/v1",
    );
    socket = ws;
    ws.onmessage = (e) => {
      const data: Update = JSON.parse(e.data);
      if (data.type === "error") {
        el("feedback").textContent = data.message;
        return;
      }
      const { snapshot } = data;
      if (data.protocolVersion !== 1 || snapshot.version !== version) {
        status.textContent = "Versión incompatible. Actualiza la página.";
        ws.onclose = null;
        ws.close();
        stop();
        return;
      }
      if (checksum(snapshot) !== data.checksum) {
        if (state) send({ type: "match.resume" });
        else ws.close();
        return;
      }
      if (data.type === "physics.snapshot") {
        if (
          !state?.moving ||
          data.matchId !== state.matchId ||
          data.turnId !== state.turnId ||
          data.shotId !== state.shotId ||
          data.revision !== state.revision ||
          !frame ||
          snapshot.tick <= frame.tick
        )
          return;
        const span = snapshot.tick - frame.tick;
        started = performance.now();
        frame = {
          revision: data.revision,
          from: frame.to,
          to: snapshot.balls,
          tick: snapshot.tick,
          alpha: 0,
          rest: false,
          events: data.events,
        };
        duration = (span * 1000) / snapshot.profile.hz;
        draw(frame);
        return;
      }
      if (
        data.protocolVersion !== 1 ||
        (state && data.revision < state.revision)
      )
        return;
      state = data;
      retries = 0;
      display(data);
      frame = {
        revision: data.revision,
        from: snapshot.balls,
        to: snapshot.balls,
        tick: snapshot.tick,
        alpha: 1,
        rest: !data.moving,
        events: snapshot.events,
      };
      apply(data, send, frame);
    };
    ws.onclose = (e) => {
      stop();
      if (e.code === 4000 || ++retries > 40) {
        sessionStorage.removeItem("room");
        location.reload();
        return;
      }
      net.open = true;
      status.textContent =
        e.code === 4001
          ? "Asiento en uso. Cierra la otra pestaña. Reintentando…"
          : "Reconectando…";
      setTimeout(connect, Math.min(2500, 400 * retries));
    };
  }
  let duration = 0;
  function resume(id: string) {
    sessionStorage.setItem("room", id);
    net.open = true;
    el("desk").hidden = false;
    status.textContent = "Conectando…";
    connect();
  }
  async function enter(create: boolean) {
    if (joining) return;
    joining = true;
    try {
      el("modes").hidden = true;
      el<HTMLButtonElement>("lab").disabled = true;
      const old = await post("sessions", { name: field("alias").value });
      if (old.roomId) return resume(old.roomId);
      const input = field("invite").value.trim().split("#join=").at(-1) ?? "";
      const room = create
        ? await post("rooms", {})
        : await post("rooms/join", {
            invite: input.length === 10 ? input.toUpperCase() : input,
          });
      if (room.roomId) resume(room.roomId);
    } catch {
      el("modes").hidden = false;
      el<HTMLButtonElement>("lab").disabled = false;
      joining = false;
      status.textContent =
        "No se pudo entrar. Comprueba el nombre, el código y la disponibilidad.";
    }
  }
  el("createRoom").onclick = () => enter(true);
  el("joinRoom").onclick = () => enter(false);
  el("copyLink").onclick = async () => {
    field("link").select();
    try {
      await navigator.clipboard.writeText(field("link").value);
      status.textContent = "Enlace copiado";
    } catch {
      status.textContent = "Copia el enlace seleccionado";
    }
  };
  el("ready").onclick = () =>
    send({
      type: "room.ready",
      ready: !state?.players[(state?.seat ?? 1) - 1]?.ready,
    });
  el("again").onclick = () => send({ type: "match.rematch" });
  el("leave").onclick = () => {
    if (confirm("¿Rendirse o cerrar la sala para ambos?"))
      send({
        type:
          state?.match && !state.match.winner ? "match.resign" : "room.leave",
      });
  };
  guide.onchange =
    physics.onchange =
    axis.onchange =
    camera.onchange =
    breaker.onchange =
      () =>
        send({
          type: "room.settings",
          settings: {
            experimental: physics.checked,
            aimGuide: guide.value as State["settings"]["aimGuide"],
            manualAxisExtensionEnabled: axis.checked,
            overheadCameraEnabled: camera.checked,
            breaker: breaker.selectedIndex ? 2 : 1,
          },
        });
  const room = sessionStorage.getItem("room");
  if (room) resume(room);
  else if (location.hash.startsWith("#join=")) {
    field("invite").value = location.hash.slice(6);
    history.replaceState(null, "", location.pathname);
    el("desk").hidden = false;
    net.open = true;
  }
  return {
    interpolate(now: number) {
      if (!frame || frame.alpha === 1) return false;
      frame.alpha = Math.max(0, Math.min(1, (now - started) / duration));
      return true;
    },
  };
}
