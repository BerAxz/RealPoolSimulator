import type { Friend, Person, Social, SocialUpdate } from "@rps/protocol";
import { modes } from "@rps/rules";
import { by } from "./touch.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const field = (id: string) => el<HTMLInputElement>(id);
const make = (tag: string, name = "", text = "") => {
  const node = document.createElement(tag);
  node.className = name;
  node.textContent = text;
  return node;
};
const says = {
  online: "En línea",
  playing: "Jugando",
  offline: "Desconectado",
};
const order = { online: 0, playing: 1, offline: 2 };
type Host = {
  // Goes to the room of a friend. False if the player stays where they are.
  join: (invite: string) => Promise<boolean>;
  // Opens a room of their own to receive a friend.
  open: () => Promise<boolean>;
  // The name of the account, or none for a guest.
  known: (name: string | null) => void;
  // The list changed: how many friends could play now.
  changed: (text: string) => void;
};
async function call(path: string, body?: object) {
  const res = await fetch(`/api/v1/${path}`, {
    method: body ? "POST" : "GET",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  return {
    status: res.status,
    name: res.ok
      ? ((await res.json()) as { name: string | null }).name
      : undefined,
  };
}

// The account of this browser, its friends and their invitations. A guest
// never opens the connection.
export function friends(host: Host) {
  const note = el("accountNote"),
    box = el("invited");
  let name: string | null = null,
    socket: WebSocket | undefined,
    retries = 0,
    closing = 0,
    seating = false;
  let list: Friend[] = [];
  const say = (text: string) => {
    note.textContent = text;
    el("lobbyNote").textContent = text;
  };
  const send = (msg: Social) => {
    if (socket?.readyState === 1) socket.send(JSON.stringify(msg));
    else say("Sin conexión. Prueba de nuevo en unos segundos.");
  };
  function button(text: string, run: () => void, label = text) {
    const b = make("button", "", text) as HTMLButtonElement;
    b.type = "button";
    b.ariaLabel = label;
    b.onclick = run;
    return b;
  }
  // From the menu there is no room yet.
  async function bring(id: number) {
    if (seating || (await host.open())) send({ type: "friend.invite", id });
  }
  function people() {
    for (const place of document.querySelectorAll<HTMLElement>(".friendList")) {
      const { kind } = place.dataset;
      const shown =
        kind === "all" ? list : list.filter((f) => order[f.status] < 2);
      place.replaceChildren(
        ...shown.map((f) => {
          const row = make("div", `friend ${f.status}`);
          row.append(make("i"), make("b", "", f.name));
          row.append(make("small", "", says[f.status]));
          if (f.status === "online")
            row.append(
              button("Invitar", () => bring(f.id), `Invitar a ${f.name}`),
            );
          if (kind === "all")
            row.append(
              button(
                "✕",
                () => send({ type: "friend.remove", id: f.id }),
                `Quitar a ${f.name}`,
              ),
            );
          return row;
        }),
      );
      if (!shown.length)
        place.append(
          make(
            "p",
            "note",
            !name
              ? "Inicia sesión para ver a tus amigos e invitarlos."
              : list.length
                ? "Ningún amigo en línea."
                : "Todavía no tienes amigos agregados.",
          ),
        );
    }
    const here = list.filter((f) => f.status !== "offline").length;
    el("me").textContent = name
      ? `${name} · ${here} en línea`
      : "Entrar o crear cuenta";
    el("lobbyFriends").hidden = !seating;
    host.changed(name ? `${here} en línea` : "Crea tu cuenta o entra");
  }
  function requests(incoming: Person[], outgoing: Person[]) {
    el("requests").replaceChildren(
      ...incoming.map((p) => {
        const row = make("div", "friend asking");
        row.append(
          make("b", "", p.name),
          make("small", "", "Quiere ser tu amigo"),
          button(
            "Aceptar",
            () => send({ type: "friend.answer", id: p.id, accept: true }),
            `Aceptar a ${p.name}`,
          ),
          button(
            "✕",
            () => send({ type: "friend.answer", id: p.id, accept: false }),
            `Rechazar a ${p.name}`,
          ),
        );
        return row;
      }),
      ...outgoing.map((p) => {
        const row = make("div", "friend waiting");
        row.append(
          make("b", "", p.name),
          make("small", "", "Solicitud enviada"),
          button(
            "✕",
            () => send({ type: "friend.remove", id: p.id }),
            `Cancelar la solicitud a ${p.name}`,
          ),
        );
        return row;
      }),
    );
  }
  function dismiss() {
    window.clearTimeout(closing);
    box.hidden = true;
  }
  function invited(data: Extract<SocialUpdate, { type: "social.invite" }>) {
    window.clearTimeout(closing);
    closing = window.setTimeout(dismiss, 90000);
    const row = make("div", "row");
    const accept = button("Jugar", async () => {
      if (await host.join(data.invite)) dismiss();
    });
    accept.classList.add("main");
    row.append(button("Ahora no", dismiss), accept);
    box.replaceChildren(
      make("b", "", `${data.name} te invita a jugar`),
      make("span", "", modes[data.mode].name),
      make(
        "small",
        "",
        by("Con el ratón capturado, pulsa Esc para responder", ""),
      ),
      row,
    );
    box.hidden = false;
  }
  function connect() {
    const ws = new WebSocket(
      `${location.protocol === "https:" ? "wss://" : "ws://"}${location.host}/ws/v1/social`,
    );
    socket = ws;
    ws.onmessage = (e) => {
      if (socket !== ws) return;
      const data: SocialUpdate = JSON.parse(e.data);
      if (data.type === "social.notice") return say(data.text);
      if (data.type === "social.invite") return invited(data);
      retries = 0;
      list = data.friends.sort((a, b) => order[a.status] - order[b.status]);
      requests(data.incoming, data.outgoing);
      people();
    };
    ws.onclose = () => {
      if (socket !== ws || !name) return;
      list = [];
      people();
      // The session may have ended in the meantime.
      window.setTimeout(
        () => {
          if (socket === ws) void check();
        },
        Math.min(30000, 1000 * 2 ** retries++),
      );
    };
  }
  function become(next: string | null) {
    name = next;
    const old = socket;
    socket = undefined;
    old?.close();
    list = [];
    requests([], []);
    el("signIn").hidden = el("accountAbout").hidden = !!name;
    el("signedIn").hidden = el("social").hidden = !name;
    el("accountTitle").textContent = name ?? "";
    host.known(name);
    if (name) connect();
    else dismiss();
    people();
  }
  async function check() {
    try {
      const res = await call("account");
      if (res.name === undefined) throw Error();
      become(res.name);
    } catch {
      // Without a server the game goes on for one or two at the same table.
      if (name)
        window.setTimeout(check, Math.min(30000, 1000 * 2 ** retries++));
    }
  }
  let busy = false;
  // One form for both, but never both at once: it always says what it will do.
  const creating = () =>
    !!document.querySelector("#accountMode [value=create]:checked");
  function choose(create: boolean) {
    const option = document.querySelector<HTMLInputElement>(
      `#accountMode [value=${create ? "create" : "login"}]`,
    );
    if (option) option.checked = true;
    const again = field("accountAgain");
    for (const label of again.labels ?? []) label.hidden = !create;
    again.value = "";
    field("accountPassword").autocomplete = create
      ? "new-password"
      : "current-password";
    el("accountEnter").textContent = create ? "Crear cuenta" : "Iniciar sesión";
  }
  // Whoever already entered from here comes back to enter, not to register.
  const visited = "rps-account-v1";
  const returning = () => {
    try {
      return !!localStorage.getItem(visited);
    } catch {
      return false;
    }
  };
  function refused(status: number, create: boolean) {
    if (status === 409)
      return "Ese nombre ya está en uso. Elige otro o, si es tuyo, pulsa Ya tengo cuenta.";
    if (status === 401)
      return "El nombre o la contraseña no coinciden. Si todavía no tienes cuenta, pulsa Crear cuenta.";
    if (status === 422)
      return "Esa contraseña es muy fácil de adivinar. Prueba con otra.";
    if (status === 429) return "Demasiados intentos. Espera un poco.";
    if (status === 400)
      return "El nombre no vale. Usa letras de un solo alfabeto, números, punto o guion.";
    return create
      ? "No se pudo crear la cuenta. Prueba de nuevo."
      : "No se pudo iniciar sesión. Prueba de nuevo.";
  }
  async function enter() {
    if (busy) return;
    const create = creating(),
      user = field("accountName").value.trim(),
      password = field("accountPassword").value;
    if (!/^[\p{L}\p{N}._-]{3,20}$/u.test(user))
      return say("El nombre lleva de 3 a 20 letras o números, sin espacios.");
    if (password.length < 8)
      return say("La contraseña necesita al menos 8 caracteres.");
    if (create && password !== field("accountAgain").value)
      return say("Las dos contraseñas no son iguales.");
    busy = true;
    say("Un momento…");
    try {
      const res = await call(create ? "accounts" : "accounts/login", {
        name: user,
        password,
      });
      // What was typed stays: a refused name should not cost the password.
      if (typeof res.name !== "string") return say(refused(res.status, create));
      try {
        localStorage.setItem(visited, "1");
      } catch {
        /* Local storage may be disabled. */
      }
      choose(false);
      field("accountPassword").value = "";
      say(create ? "¡Cuenta creada!" : "");
      become(res.name);
    } catch {
      say("No hay conexión con el servidor.");
    } finally {
      busy = false;
    }
  }
  choose(!returning());
  el("accountMode").onchange = () => {
    choose(creating());
    say("");
  };
  el("signIn").onsubmit = (e) => {
    e.preventDefault();
    void enter();
  };
  el("befriend").onsubmit = (e) => {
    e.preventDefault();
    const box = field("friendName"),
      wanted = box.value.trim();
    if (!/^[\p{L}\p{N}._-]{3,20}$/u.test(wanted))
      return say("Escribe el nombre exacto de su cuenta.");
    send({ type: "friend.add", name: wanted });
    box.value = "";
  };
  async function leave(path: string, body: object) {
    try {
      const res = await call(path, body);
      if (res.name === undefined) {
        say("La contraseña no coincide.");
        return;
      }
      say("");
      become(null);
    } catch {
      say("No hay conexión con el servidor.");
    }
  }
  el("signOut").onclick = () => leave("accounts/logout", {});
  el("eraseAccount").onsubmit = (e) => {
    e.preventDefault();
    const box = field("erasePassword");
    void leave("accounts/delete", { password: box.value });
    box.value = "";
  };
  people();
  void check();
  return {
    // Whether there is a free seat in the room to invite somebody.
    seats(free: boolean) {
      if (free === seating) return;
      seating = free;
      say("");
      people();
    },
  };
}
