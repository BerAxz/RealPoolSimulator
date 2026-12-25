import { version } from "@rps/physics";
import { type Mode, modes, type Seat } from "@rps/rules";
import {
  checksum,
  envelope,
  protocolVersion,
  type Drawing,
  type Ink,
  type Message,
  type Pose,
  type State,
  type VenueId,
  type Action,
  type Update,
} from "@rps/protocol";
import { venues } from "./venues.js";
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
  watch: (pose: Pose, seat: Seat) => void,
  audience: {
    names: (names: string[]) => void;
    draw: (piece: Drawing & { author: number }) => void;
    clear: (author: number | null) => void;
  },
  room: {
    hear: (message: Message) => void;
    refuse: (text: string) => void;
  },
) {
  let socket: WebSocket | undefined,
    state: State | undefined,
    started = 0,
    frame: Frame | undefined,
    joining = false,
    retries = 0,
    again = 0,
    watching = 0;
  const guide = select("netGuide"),
    mode = select("netMode"),
    breaker = select("netBreak"),
    venue = select("netVenue");
  for (const v of venues) venue.add(new Option(v.name, v.id));
  const send = (action: Action) => {
    if (state && socket?.readyState === 1)
      socket.send(JSON.stringify(envelope(state, action)));
  };
  function display(s: State) {
    const host = s.seat === 1,
      m = s.match,
      { seats } = modes[s.settings.mode],
      gone = !!s.seat && !!m?.gone.includes(s.seat);
    field("watchLink").value = `${location.origin}/#watch=${s.watch}`;
    el("watchCode").textContent = s.watch;
    watching = s.viewers.length;
    if (s.invitation) {
      field("link").value = `${location.origin}/#join=${s.invitation.token}`;
      el("code").textContent = s.invitation.code;
    } else {
      field("link").value = "";
      el("code").textContent = "";
    }
    el("guest").hidden = true;
    el("lobby").hidden = false;
    el("sharing").hidden = !host || !field("link").value;
    el("roster").textContent =
      s.players
        .map(
          (p, i) =>
            `${p.name}${i + 1 === s.seat ? " (tú)" : ""} · ${!p.online ? "Ausente" : p.ready ? "Listo" : "Sin confirmar"}`,
        )
        .join("\n") +
      `\nSi alguien se va más de ${s.grace} segundos, pierde la partida.`;
    el("goal").textContent = modes[s.settings.mode].goal;
    el("roster").hidden = !!m;
    el("agreement").hidden = !!m;
    el("again").hidden = !m?.winner;
    el("leave").textContent =
      m && !m.winner && !gone ? "Rendirse" : "Salir de la sala";
    el("ready").textContent = s.players[(s.seat ?? 0) - 1]?.ready
      ? "Cancelar listo"
      : "¡Estoy listo!";
    guide.value = s.settings.aimGuide;
    mode.value = s.settings.mode;
    venue.value = s.settings.venue;
    // Those who look on have no cue.
    el("deskCue").hidden = !s.seat;
    for (const option of mode.options)
      option.disabled = modes[option.value as Mode].seats < s.players.length;
    breaker.replaceChildren(
      ...Array.from(
        { length: seats },
        (_, i) => new Option(s.players[i]?.name ?? `Jugador ${i + 1}`),
      ),
    );
    breaker.selectedIndex = s.settings.breaker - 1;
    for (const list of [guide, mode, breaker, venue])
      list.disabled = !host || !!m;
    status.textContent =
      !m && s.players.length < seats
        ? seats - s.players.length === 1
          ? "Falta un jugador. Comparte el enlace o el código."
          : "Faltan jugadores. Comparte el enlace o el código."
        : s.players.some(
              (p, i) => !p.online && !m?.gone.includes((i + 1) as Seat),
            )
          ? `Un jugador perdió la conexión. Tiene ${s.grace} segundos para volver.`
          : m
            ? ""
            : "Ya están todos. Confirmen para empezar.";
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
      if (data.type === "chat.say") return room.hear(data);
      if (data.type === "error") {
        if (data.code === "CHAT_REJECTED") return room.refuse(data.message);
        el("feedback").textContent = data.message;
        // Ask for the real state so that a refused move can be tried again.
        if (data.code === "ACTION_REJECTED" && performance.now() > again) {
          again = performance.now() + 2000;
          send({ type: "match.resume" });
        }
        return;
      }
      if (data.type === "player.pose") {
        watch(data.pose, data.seat);
        return;
      }
      if (data.type === "room.viewers") {
        watching = data.names.length;
        return audience.names(data.names);
      }
      if (data.type === "ink.draw") return audience.draw(data);
      if (data.type === "ink.clear") return audience.clear(data.author);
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
      audience.names(data.viewers);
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
  async function enter(create: boolean, look = false) {
    if (joining) return;
    joining = true;
    try {
      el<HTMLButtonElement>("lab").disabled = true;
      const old = await post("sessions", { name: field("alias").value });
      if (old.roomId) return resume(old.roomId);
      const input =
        field("invite")
          .value.trim()
          .split(/#(?:join|watch)=/)
          .at(-1) ?? "";
      const room = create
        ? await post("rooms", { venue: select("venue").value })
        : await post("rooms/join", {
            invite: input.length === 10 ? input.toUpperCase() : input,
            ...(look ? { watch: true } : {}),
          });
      if (room.roomId) resume(room.roomId);
    } catch {
      el<HTMLButtonElement>("lab").disabled = false;
      joining = false;
      status.textContent =
        "No se pudo entrar. Revisa el nombre y el código. Si la sala está llena, prueba con «Ver como espectador».";
    }
  }
  el("createRoom").onclick = () => enter(true);
  el("joinRoom").onclick = () => enter(false);
  el("watchRoom").onclick = () => enter(false, true);
  const copy = (id: string) => async () => {
    field(id).select();
    try {
      await navigator.clipboard.writeText(field(id).value);
      status.textContent = "Enlace copiado";
    } catch {
      status.textContent = "Copia el enlace seleccionado";
    }
  };
  el("copyLink").onclick = copy("link");
  el("copyWatch").onclick = copy("watchLink");
  el("ready").onclick = () =>
    send({
      type: "room.ready",
      ready: !state?.players[(state?.seat ?? 1) - 1]?.ready,
    });
  el("again").onclick = () => send({ type: "match.rematch" });
  const playing = () =>
    !!state?.match &&
    !state.match.winner &&
    !!state.seat &&
    !state.match.gone.includes(state.seat);
  el("quit").onclick = () => send({ type: "room.leave" });
  el("leave").onclick = () => {
    if (state?.match?.gone.includes(state.seat ?? 1)) {
      send({ type: "room.leave" });
      return;
    }
    if (
      confirm(
        playing()
          ? "¿Seguro que quieres rendirte?"
          : "¿Salir y cerrar la sala?",
      )
    )
      send({
        type: playing() ? "match.resign" : "room.leave",
      });
  };
  guide.onchange =
    mode.onchange =
    breaker.onchange =
    venue.onchange =
      () =>
        send({
          type: "room.settings",
          settings: {
            venue: venue.value as VenueId,
            aimGuide: guide.value as State["settings"]["aimGuide"],
            mode: mode.value as Mode,
            breaker: Math.min(
              breaker.selectedIndex + 1,
              modes[mode.value as Mode].seats,
            ) as Seat,
          },
        });
  const saved = sessionStorage.getItem("room");
  if (saved) resume(saved);
  else if (/^#(?:join|watch)=/.test(location.hash)) {
    // A link to look on only offers that.
    el("guest").classList.toggle(
      "onlooker",
      location.hash.startsWith("#watch="),
    );
    field("invite").value = location.hash.split("=")[1] ?? "";
    history.replaceState(null, "", location.pathname);
    el("desk").hidden = false;
  }
  let shown = "",
    sent = 0;
  return {
    say(text: string) {
      if (socket?.readyState !== 1) return false;
      socket.send(JSON.stringify({ type: "chat.say", text }));
      return true;
    },
    sketch(piece: Ink) {
      if (socket?.readyState === 1) socket.send(JSON.stringify(piece));
    },
    // The other player sees where this one stands. A still pose is repeated
    // once a second so that it also reaches whoever has just come back.
    pose(now: number, create: () => Pose) {
      if (
        now - sent < 66 ||
        socket?.readyState !== 1 ||
        !state?.seat ||
        state.match?.gone.includes(state.seat) ||
        state.players.filter((p) => p.online).length + watching < 2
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
