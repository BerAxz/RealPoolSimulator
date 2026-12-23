import { version } from "@rps/physics";
import {
  checksum,
  envelope,
  protocolVersion,
  type Pose,
  type State,
  type Action,
  type Update,
} from "@rps/protocol";
import type { Frame } from "./playback.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const field = (id: string) => el<HTMLInputElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const status = el("network");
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
  watch: (pose: Pose) => void,
) {
  let socket: WebSocket | undefined,
    state: State | undefined,
    started = 0,
    frame: Frame | undefined,
    joining = false,
    retries = 0,
    again = 0;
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
            `${p.name}${i + 1 === s.seat ? " (tú)" : ""} · ${!p.online ? "Ausente" : p.ready ? "Listo" : "Sin confirmar"}`,
        )
        .join("\n") +
      `\nSi alguien se va más de ${s.grace} segundos, pierde la partida.`;
    el("roster").hidden = !!m;
    el("agreement").hidden = !!m;
    el("again").hidden = !m?.winner;
    el("leave").textContent = m && !m.winner ? "Rendirse" : "Salir de la sala";
    el("ready").textContent = s.players[s.seat - 1]?.ready
      ? "Cancelar listo"
      : "¡Estoy listo!";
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
    status.textContent =
      s.players.length === 1
        ? "Esperando a tu rival. Comparte el enlace o el código."
        : s.players.some((p) => !p.online)
          ? `Tu rival perdió la conexión. Tiene ${s.grace} segundos para volver.`
          : m
            ? ""
            : "Ya están los dos. Confirmen para empezar.";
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
        // Ask for the real state so that a refused move can be tried again.
        if (data.code === "ACTION_REJECTED" && performance.now() > again) {
          again = performance.now() + 2000;
          send({ type: "match.resume" });
        }
        return;
      }
      if (data.type === "player.pose") {
        watch(data.pose);
        return;
      }
      const { snapshot } = data;
      if (
        data.protocolVersion !== protocolVersion ||
        snapshot.version !== version
      ) {
        status.textContent =
          "Hay una versión nueva del juego. Actualiza la página.";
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
        data.protocolVersion !== protocolVersion ||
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
      status.textContent =
        e.code === 4001
          ? "Ya tienes la partida abierta en otra pestaña. Ciérrala para seguir aquí."
          : "Reconectando…";
      setTimeout(connect, Math.min(2500, 400 * retries));
    };
  }
  let duration = 0;
  function resume(id: string) {
    sessionStorage.setItem("room", id);
    el("desk").hidden = false;
    status.textContent = "Conectando…";
    connect();
  }
  async function enter(create: boolean) {
    if (joining) return;
    joining = true;
    try {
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
    if (
      confirm(
        state?.match && !state.match.winner
          ? "¿Seguro que quieres rendirte?"
          : "¿Salir y cerrar la sala?",
      )
    )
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
  }
  let shown = "",
    sent = 0;
  return {
    // The other player sees where this one stands. A still pose is repeated
    // once a second so that it also reaches whoever has just come back.
    pose(now: number, create: () => Pose) {
      if (
        now - sent < 66 ||
        socket?.readyState !== 1 ||
        !state?.players.every((p) => p.online) ||
        state.players.length < 2
      )
        return;
      const data = JSON.stringify({ type: "player.pose", pose: create() });
      if (data === shown && now - sent < 1000) return;
      shown = data;
      sent = now;
      socket.send(data);
    },
    interpolate(now: number) {
      if (!frame || frame.alpha === 1) return false;
      frame.alpha = Math.max(0, Math.min(1, (now - started) / duration));
      return true;
    },
  };
}
