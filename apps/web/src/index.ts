import {
  type Ball,
  norm,
  PhysicsWorld,
  type Strike,
  tipFriction,
} from "@rps/physics";
import { rub } from "@rps/protocol";
import { lagging, modes, type Seat, start } from "@rps/rules";
import { poked } from "@rps/shared";
import { ballSetAt, ballSets, worn } from "./balls.js";
import { bed, lay, places } from "./bed.js";
import { chat } from "./chat.js";
import { outfits } from "./figure/body.js";
import { remote } from "./figure/remote.js";
import type { FigureView } from "./figure/stance.js";
import { friends } from "./friends.js";
import { game } from "./game.js";
import { guides } from "./guides.js";
import { home } from "./home.js";
import { keyboard } from "./keys.js";
import { lobby } from "./lobby.js";
import { music } from "./music.js";
import { network } from "./network.js";
import { opponent } from "./opponent.js";
import { type Frame, hz, type Request, scenarios } from "./playback.js";
import { bindPlayer } from "./player/input.js";
import { cueShot } from "./rig.js";
import { angles, environment, type Look, type Quality } from "./scene.js";
import { screen as shell } from "./screen.js";
import { mirror, segments } from "./segments.js";
import { sketch } from "./sketch.js";
import { sounds } from "./sound.js";
import { sticks } from "./sticks.js";
import { touch } from "./touch.js";
import { venueAt, venues } from "./venues.js";
import { wardrobe } from "./wardrobe.js";

function find<T extends HTMLElement = HTMLElement>(selector: string) {
  const node = document.querySelector<T>(selector);
  if (!node) throw Error(selector);
  return node;
}
const select = (id: string) => find<HTMLSelectElement>(id);
const canvas = find<HTMLCanvasElement>("#view");
const notice = find("#notice");
function error(text: string) {
  document.body.classList.remove("home");
  find("#home").hidden = true;
  notice.textContent = text;
  notice.hidden = false;
  find<HTMLButtonElement>("#play").disabled = true;
}
const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
if (context) mount(context);
else
  error(
    "Se necesita WebGL 2. Activa la aceleración gráfica o utiliza un navegador compatible.",
  );

function mount(context: WebGL2RenderingContext) {
  // Development tools stay out of the game. Open the page with ?lab for them.
  document.body.classList.toggle(
    "tools",
    new URLSearchParams(location.search).has("lab"),
  );
  document.body.classList.toggle("touch", touch);
  // Safari on the iPhone has no full screen for a page.
  document.body.classList.toggle("windowed", !document.fullscreenEnabled);
  if (touch) {
    const pill = find("#tabs [data-page=keys]");
    pill.dataset.about = "Lo que hace cada dedo sobre la mesa";
    find("#tabs [data-page=keys] b").textContent = "Controles táctiles";
    find("#tabs [data-page=practice]").dataset.about =
      "Si fallas, Repetir deja las bolas y a ti como antes del tiro";
  }
  const renderer = environment(canvas, context, {
    noise: (name, x, y) => {
      if (name === "fart") audio.fart(x, y);
    },
    struck(who, x, y) {
      audio.blow(x, y);
      session.blow(who < 0);
      // Online, each one tells the others about their own pain.
      if (who < 0) player.current.emote("ouch");
      else if (session.versus) rival.hurt(performance.now());
      dirty = true;
    },
  });
  const worker = new Worker(
    new URL("./simulation.worker.ts", import.meta.url),
    { type: "module" },
  );
  const scenario = select("#scenario"),
    camera = select("#camera"),
    subject = select("#subject");
  const play = find<HTMLButtonElement>("#play"),
    debug = find("#debug"),
    settings = find("#settings");
  const metrics = find("#metrics");
  let frame: Frame | undefined;
  let dirty = true;
  let lab = false,
    seq = 0;
  const enter = find<HTMLButtonElement>("#enter");
  let initial: Ball[] | undefined,
    replay: Strike | undefined,
    paused = false;
  const tune = music(
    find<HTMLInputElement>("#music"),
    find<HTMLInputElement>("#ambience"),
  );
  const audio = sounds(find<HTMLInputElement>("#volume"), (context) =>
    tune.attach(context),
  );
  const talk = chat((text) => connection.say(text));
  const prediction = guides((paths) => {
    renderer.forecast(paths);
    dirty = true;
  });
  const player = bindPlayer(canvas, {
    command: (code) => session.command(code),
    placing: () => session.placing,
    movable: () => session.movable,
    practising: () => session.practising,
    playing: () => session.playing,
    returnable: () => session.returnable,
    talk: () => talk.focus(),
    typing: () => talk.open,
    hush: () => talk.close(),
    online: () => talk.online,
    drop: () => {
      session.drop();
      dirty = true;
    },
    hints: (items) => session.hints(items),
    denied: panel,
    pokes: () => session.pokes,
    poke() {
      const { body } = player.current;
      audio.power("swipe", 0.1, body.x, body.y);
      if (online) return connection.gesture("player.poke");
      const at = rival.body;
      if (!at || !poked(body, at)) return;
      // When the tip arrives.
      setTimeout(() => {
        rival.hurt(performance.now());
        audio.blow(at.x, at.y);
        session.poked(undefined, undefined);
        dirty = true;
      }, 260);
    },
    rub(times) {
      const { x, y } = player.current.body;
      audio.chalk(x, y);
      if (online) connection.gesture("cue.chalk");
      else session.rub(times * rub);
    },
    observeGesture: (p) => session.tutorial(p),
    canShoot: () => !busy && !running && session.canShoot(),
    balls: () => frame?.to ?? initial ?? [],
    fire(cmd) {
      if (lab || !frame || busy || running) return;
      if (session.commit(cmd, player.current.body)) {
        busy = true;
        prediction.clear();
        return;
      }
      const trace = session.trace,
        power = session.power;
      cmd = session.grip(cmd);
      session.begin(cmd);
      // Present the exact crossing against the last resting snapshot.
      renderer.draw(frame, false, player.update(performance.now()));
      started = running = true;
      target = frame.tick;
      previous = 0;
      request({ seq: ++seq, cmd, power, trace });
    },
    restart() {
      reset();
    },
    closePanels() {
      session.panel(false);
      screen.close();
      metrics.hidden = true;
      debug.setAttribute("aria-pressed", "false");
      dirty = true;
    },
    redraw() {
      dirty = true;
    },
    switched() {
      if (lab) return;
      paused = !!running && !session.botTurn && !player.captured;
      previous = 0;
      if (player.captured) return;
      prediction.clear();
      audio.silent();
      panel();
    },
  });
  // What there is to choose from when nobody has the controls. The stroke can
  // be calibrated from the main menu too, and then it goes back there.
  function panel() {
    if (!menu.visible) session.panel(true);
    else if (!screen.place) menu.configure("settings", "control");
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => player.current.settings.reduced || calm.matches;
  renderer.calm = still;
  renderer.speak = (name, wait, x, y) => audio.power(name, wait, x, y);
  const shot = cueShot(
    (speed) => audio.knock(speed),
    // On a phone there is no room for the cue beside a button.
    () => touch || still(),
  );
  const screen = shell(shot, {
    closed(from) {
      menu.closed(from);
      settings.setAttribute("aria-expanded", "false");
    },
  });
  const rival = opponent(
    (plan) => session.accept(plan),
    () => session.fail(),
  );
  const guests = new Map<Seat, ReturnType<typeof remote>>();
  function guest(seat: Seat) {
    let g = guests.get(seat);
    if (!g) {
      g = remote();
      guests.set(seat, g);
    }
    return g;
  }
  const pencil = sketch({
    show(color, points, stroke) {
      renderer.ink.add(0, color, points, stroke);
      dirty = true;
    },
    clear() {
      renderer.ink.clear(0);
      dirty = true;
    },
    send: (piece) => connection.sketch(piece),
  });
  function furnish(table: number) {
    if (bed.table.id === table) return false;
    lay(table);
    renderer.table();
    dirty = true;
    return true;
  }
  const session = game({
    rain: (ids) => {
      renderer.rain(ids);
      dirty = true;
    },
    arm: () => {
      renderer.arm();
      audio.prepare();
    },
    award: () => audio.power("award"),
    react: (kind) => void tune.react(kind),
    furnish,
    cancelBot: () => {
      rival.cancel();
      dirty = true;
    },
    balls: () => frame?.to ?? initial ?? [],
    load(balls, cmd, fresh) {
      initial = balls;
      replay = cmd;
      // Between shots the player stays where they are standing.
      if (fresh) player.reset();
      else reset();
    },
    body: () => {
      const { x, y, yaw, pitch } = player.current.body;
      return { x, y, yaw, pitch };
    },
    stand: (body) => player.current.back(body),
    carry(ball) {
      renderer.carry(ball);
      dirty = true;
    },
    enter: () => player.enter(),
    release: () => player.release(),
    clear: () => prediction.clear(),
    learn: () => menu.open("tutorial"),
    pause(open, page) {
      if (open) screen.open("pause", page);
      else if (screen.place === "pause") screen.close();
    },
  });
  // An invitation or a room in progress goes straight to the table.
  const direct =
    !!sessionStorage.getItem("room") || /^#(?:join|watch)=/.test(location.hash);
  let place: string | undefined, rack: string | undefined;
  let online = false,
    seated = false;
  const connection = network(
    (s, send, data) => {
      const other = furnish(s.snapshot.profile.table ?? 0);
      if (other) seated = false;
      if (!online || other) {
        // Balls of the previous table may not fit on this one.
        initial = data.to;
        player.release();
        player.reset();
      }
      online = true;
      people.seats(
        !!s.seat &&
          !s.match &&
          !s.matched &&
          s.players.length < modes[s.settings.mode].seats,
      );
      if (place !== s.settings.venue) {
        place = s.settings.venue;
        venue.disabled = true;
        for (const label of venue.labels) label.hidden = true;
        decorate();
      }
      if (rack !== s.settings.balls) {
        rack = s.settings.balls;
        ballSet.disabled = true;
        for (const label of ballSet.labels) label.hidden = true;
        dress();
      }
      talk.show();
      revision++;
      busy = false;
      running = false;
      replay = undefined;
      rival.cancel();
      frame = data;
      renderer.follow(data.to);
      notice.hidden = true;
      player.current.policy = {
        manualAxisExtensionEnabled: true,
        overheadCameraEnabled: true,
      };
      session.online(s, send);
      for (const [i, p] of s.players.entries()) {
        const seat = (i + 1) as Seat;
        if (!p.online || s.match?.gone.includes(seat))
          guests.get(seat)?.clear();
      }
      for (const [seat, g] of guests) if (seat > s.players.length) g.clear();
      // Whoever does not break waits beside the table, not on the same spot.
      if (s.match && !seated && s.match.turn !== s.seat)
        Object.assign(
          player.current.body,
          !s.seat
            ? places().foot
            : (s.seat - s.match.turn + 3) % 3 === 1 || s.players.length < 3
              ? places().aside
              : places().across,
        );
      seated = !!s.match;
      player.current.dynamic = session.dynamic;
      if (session.watching) player.current.observe();
      else player.acknowledge(true);
      dirty = true;
      enter.disabled = session.blocked;
      if (data.rest) audio.silent();
    },
    (data) => {
      frame = data;
      renderer.follow(data.to);
      renderer.witness(data);
      audio.play(data);
      slipped(data);
      dirty = true;
    },
    () => {
      busy = true;
      player.release();
      player.current.observe();
      session.panel(true);
      audio.silent();
      prediction.clear();
      for (const g of guests.values()) g.clear();
      // The server repeats the drawings on coming back.
      renderer.ink.clear(null);
      dirty = true;
    },
    (pose, seat) => {
      guest(seat).receive(pose, performance.now());
      dirty = true;
    },
    {
      names(names) {
        const crowd = find("#crowd");
        crowd.hidden = !names.length;
        crowd.textContent = `👁 ${names.length}`;
        crowd.title = `Miran la partida: ${names.join(", ")}`;
      },
      draw(piece) {
        renderer.ink.add(piece.author, piece.color, piece.points, piece.stroke);
        dirty = true;
      },
      clear(author) {
        renderer.ink.clear(author);
        dirty = true;
      },
    },
    {
      hear: talk.receive,
      refuse: talk.warn,
      poked(seat, by) {
        const own = seat === session.seat,
          at = own ? player.current.body : guest(seat).body;
        if (at) audio.blow(at.x, at.y);
        if (own) player.current.jolt((Math.random() < 0.5 ? -1 : 1) * 0.045);
        session.poked(seat, by);
        dirty = true;
      },
    },
  );
  const menu = home({
    shot,
    knock: (speed) => audio.knock(speed),
    calm: still,
    screen,
    playing: () => session.playing,
    lab: () => find("#lab").click(),
    search: (mode, tell, end) =>
      connection.search(mode, tell, end, () => {
        menu.hide();
        session.lobby();
      }),
    go(section, { level, breaker, aid, mode, topic, pokes }) {
      renderer.view(0);
      dirty = true;
      if (section === "online") return session.lobby();
      if (section !== "resume") {
        const versus = section === "bot" || section === "local";
        if (versus) select("#guide").value = aid;
        else select("#exercise").selectedIndex = 0;
        session.setup({
          match: !versus
            ? undefined
            : breaker
              ? start(breaker, mode)
              : lagging(mode),
          topic,
          tutorial: section === "tutorial" && !topic,
          level: section === "bot" ? level : undefined,
          pokes,
        });
        if (section === "bot") {
          // The lag starts with whoever sits here.
          rival.stand(breaker > 1 ? places().breaker : places().aside);
          if (breaker > 1) Object.assign(player.current.body, places().aside);
        }
      }
      // The panel stays open if the browser refuses the mouse.
      session.panel(true);
      if (section !== "train") player.enter();
    },
  });
  let social = "";
  const people = friends({
    known(name) {
      for (const id of ["homeAlias", "alias"]) {
        const box = find<HTMLInputElement>(`#${id}`);
        for (const label of box.labels ?? []) label.hidden = !!name;
      }
    },
    changed(text) {
      social = text;
      screen.refresh();
    },
    async open() {
      if (online || !(await menu.free())) return false;
      menu.hide();
      session.lobby();
      return connection.enter();
    },
    async join(invite) {
      if (online || !(await menu.free())) return false;
      player.release();
      menu.hide();
      session.lobby();
      return connection.join(invite);
    },
  });
  if (direct) menu.hide();
  else menu.show();
  find("#exit").onclick = () => {
    session.panel(false);
    metrics.hidden = true;
    menu.show();
  };
  find("#lab").onclick = () => {
    session.panel(false);
    lab = !lab;
    furnish(0);
    document.body.classList.toggle("laboratory", lab);
    find("#lab span").textContent = lab ? "Volver" : "Laboratorio";
    screen.close();
    rate = lab ? Number(select("#rate").value) : 1;
    renderer.view(0);
    camera.selectedIndex = 0;
    find("#angle").textContent = camera.value;
    if (lab) player.reset();
    else {
      session.setup();
      session.panel(true);
    }
  };
  let revision = 0,
    busy = false,
    running = false,
    started = false;
  let target = 0,
    previous = 0,
    rate = 1,
    lastStat = 0,
    count = 0,
    fps = 0,
    id = 0;
  let history: string[] = [];
  let lost = false,
    drawn = 0,
    turned = 0,
    seen: string | undefined,
    strained = 0;
  for (const [name] of scenarios) scenario.add(new Option(name));
  for (const [i, name] of angles.entries())
    camera.add(new Option(i ? name : "Vista general"));
  function buttons() {
    find("#play span").textContent = running
      ? "Pausar"
      : frame?.rest
        ? "Repetir tiro"
        : started
          ? "Continuar"
          : "Ejecutar tiro";
    find("#symbol").setAttribute(
      "d",
      running ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3v18l15-9Z",
    );
    find<HTMLButtonElement>("#step").disabled =
      running || busy || !!frame?.rest;
  }
  function request(shot?: Request["shot"]) {
    if (busy) return;
    busy = true;
    worker.postMessage({
      revision,
      ...(!lab && !frame && initial ? { initial } : {}),
      dynamic: session.dynamic,
      table: bed.table.id,
      scenario: lab ? scenario.selectedIndex : -1,
      ...(shot ? { shot } : {}),
      target,
      start: started,
    } satisfies Request);
  }
  function reset(launch = false) {
    player.current.dynamic = session.dynamic;
    prediction.clear();
    audio.silent();
    paused = false;
    revision++;
    seq = 0;
    enter.disabled = true;
    target = 0;
    frame = undefined;
    running = started = launch;
    previous = 0;
    busy = false;
    history = [];
    play.disabled = true;
    subject.replaceChildren();
    buttons();
    request();
  }
  function toggle() {
    if (frame?.rest) {
      reset(true);
      return;
    }
    started = true;
    running = !running;
    previous = 0;
    buttons();
    request();
  }
  function slipped(data: Frame) {
    if (!data.events.some((e) => e.type === "miscue")) return;
    audio.power("squeak");
    session.slipped();
  }
  worker.onmessage = ({ data }: MessageEvent<Frame>) => {
    if (lost || data.revision !== revision) return;
    busy = false;
    if (!frame)
      for (const b of data.to)
        subject.add(new Option(b.id ? String(b.id) : "Blanca", String(b.id)));
    frame = data;
    renderer.follow(data.to);
    renderer.witness(data);
    audio.play(data);
    if (!lab) {
      session.events(data.events);
      slipped(data);
    }
    enter.disabled = !lab && session.blocked;
    if (!lab) player.acknowledge(frame.rest);
    dirty = true;
    notice.hidden = true;
    play.disabled = false;
    if (frame.rest) {
      running = false;
      audio.silent();
      if (!lab) {
        session.finish(frame.to, frame.left);
        if (data.revision !== revision) return;
        enter.disabled = session.blocked;
      }
    }
    if (!lab && replay) {
      const cmd = replay;
      replay = undefined;
      session.begin(cmd);
      started = running = true;
      player.current.observe();
      request({ seq: ++seq, cmd });
    }
    if (!running) target = frame.tick;
    for (const event of frame.events) {
      const types = {
        bed: "Paño",
        jump: "Salto",
        off: "Fuera de mesa",
        burst: "Rota",
        ball: "Choque",
        strike: "Taco",
        rail: "Banda",
        jaw: "Mandíbula",
        liner: "Fondo",
        fall: "Caída",
        lip: "Borde",
        pocket: "Embocada",
        rest: "Reposo",
        miscue: "Pifia",
        swat: "Tentáculo",
        thaw: "Hielo roto",
        mine: "Mina",
      };
      if (event.type === "rest" && event.id !== frame.to[0]?.id) continue;
      history.unshift(
        `${event.tick} · ${types[event.type]} · ${event.id}${event.other === null ? "" : ` / ${event.other}`}`,
      );
    }
    history = history.slice(0, 12);
    buttons();
  };
  worker.onerror = () => {
    running = false;
    error("Error de simulación. Reinicia el escenario.");
  };
  function info(data: Frame) {
    const b = data.to.find((b) => String(b.id) === subject.value);
    if (!b) return;
    find("#stats").textContent = `${fps} FPS · ${hz} Hz · Tick ${data.tick}`;
    const xyz = (v: number[]) => v.map((n) => n.toFixed(3)).join(" ");
    find("#data").textContent =
      `${b.state} · ${norm(b.v).toFixed(3)} m/s\np (m)     ${xyz(b.p)}\nv (m/s)   ${xyz(b.v)}\nω (rad/s) ${xyz(b.w)}\nq ${xyz(b.q)}`;
    find("#events").textContent = history.join("\n") || "Sin eventos";
  }
  // Seen from above with the mouse free: to draw while looking on, or to
  // arrange the balls of the practice table.
  let board = "";
  function overhead() {
    const next =
      lab || menu.visible || player.captured
        ? ""
        : session.viewing
          ? "ink"
          : session.arranging
            ? "balls"
            : "";
    if (next) {
      const text =
        next === "ink"
          ? session.news
          : "Arrastra las bolas donde quieras. Toca una abajo para ponerla o quitarla.";
      const hint = find("#boardHint");
      if (hint.textContent !== text) hint.textContent = text;
    }
    if (next === board) return !!board;
    board = next;
    const bar = find("#board");
    bar.hidden = !board;
    bar.dataset.kind = board;
    pencil.end(performance.now());
    frameBoard();
    return !!board;
  }
  // Room for the score and the bar, which a phone held sideways has beside
  // the table instead of under it.
  function frameBoard() {
    const beside = touch && innerWidth > innerHeight && innerHeight <= 560;
    renderer.view(
      board ? 1 : 0,
      !board ? 1 : beside ? 0.92 : touch ? 1 : 0.82,
      board && beside ? 82 : 0,
    );
    dirty = true;
  }
  function render(now: number) {
    tune.play(!lab && !menu.visible);
    if (online && connection.interpolate(now)) dirty = true;
    if (running && !paused && !document.hidden) {
      if (previous) target += ((now - previous) * hz * rate) / 1000;
      previous = now;
      request();
    }
    const search = menu.visible || session.paused ? undefined : session.search;
    if (
      !lab &&
      !lost &&
      frame &&
      !busy &&
      !running &&
      search &&
      !rival.waiting
    ) {
      rival.start({
        ...search,
        state: new PhysicsWorld(frame.to, {
          dynamic: Number(session.dynamic),
          table: bed.table.id,
        }).snapshot(),
      });
    }
    if ((session.botTurn || session.watching) && !player.current.moving)
      player.current.observe();
    const cue = frame?.to.find((b) => !b.id);
    const step =
      cue && search && !lost && !document.hidden
        ? rival.update(now, cue.p)
        : undefined;
    if (step) dirty = true;
    const above = overhead();
    player.current.chalk = session.chalk;
    const view = lab || above ? undefined : player.update(now);
    audio.listen(view);
    // The own figure is only seen while it jokes.
    const own =
      view?.emote && !menu.visible
        ? ({
            ...player.current.pose([]),
            cue: undefined,
            stroke: 0,
            rest: false,
          } satisfies FigureView)
        : undefined;
    if (own) dirty = true;
    if (online && !document.hidden)
      connection.pose(now, () => player.current.pose(frame?.to ?? []));
    // The other player, or the bot during its match. Never on the menu table.
    const others: FigureView[] = [];
    if (!lab && !menu.visible && frame) {
      if (online)
        for (const g of guests.values()) {
          if (g.walking) dirty = true;
          const figure = g.view(now, frame.to);
          if (figure) others.push(figure);
        }
      else if (session.versus) {
        const figure = rival.figure(
          now,
          (player.current.settings.outfit + 1) % outfits.length,
          (player.current.settings.stick + 3) % sticks.length,
          view?.emote,
        );
        if (figure) others.push(figure);
      }
      const key = JSON.stringify(others);
      if (key !== seen) dirty = true;
      seen = key;
    }
    if (menu.visible && !view && !document.hidden) {
      // Slow machines keep a still table so the menu itself stays fluid.
      if (turned && now - turned > 40) strained++;
      if (!still() && !shot.shooting && !menu.shooting && strained < 6) {
        renderer.orbit(Math.min(50, now - turned) * 0.012, 0);
        dirty = true;
      }
    }
    turned = now;
    if (session.placing && player.captured)
      session.hover(renderer.cloth(0.5, 0.5));
    if (!lab && frame) {
      session.tutorial(player.current);
      enter.disabled = lost || session.blocked;
      prediction.update(
        now,
        session.level(),
        frame.to,
        player.aiming && view?.cue && !running && session.canShoot()
          ? {
              ...player.current.aim,
              cueSpeedMps: session.reference,
              tipMu: tipFriction(session.chalk),
            }
          : undefined,
        session.dynamic,
        session.trace,
      );
    }
    if (!lost && frame && dirty && (step?.contact || !renderer.late)) {
      if (drawn && !menu.visible) renderer.pace(now - drawn);
      drawn = now;
      renderer.exchange(session.yellow);
      const resting = !running && !session.rolling;
      renderer.traces(
        menu.visible || lab
          ? []
          : resting
            ? [session.trace]
            : [frame.trace, frame.left],
      );
      const visible = renderer.draw(
        frame,
        !metrics.hidden,
        view,
        others,
        own,
        // Whoever waits for their turn is there too. Only the audience is not.
        view && !menu.visible && !session.viewing
          ? player.current.body
          : undefined,
      );
      canvas.dataset.emote = own?.emote?.name ?? "";
      const { body, manual, aiming } = player.current;
      canvas.dataset.reach = String(
        session.pokes &&
          !aiming &&
          !manual &&
          !!rival.body &&
          poked(body, rival.body),
      );
      canvas.dataset.figure = !others.length
        ? ""
        : others.some((o) => o.cue)
          ? "aiming"
          : "standing";
      canvas.dataset.ink = String(renderer.ink.count);
      canvas.dataset.opponent = step
        ? "preparing"
        : session.botTurn
          ? running
            ? "moving"
            : "thinking"
          : "idle";
      if (step?.contact && !busy && !running) {
        const trace = session.trace;
        session.begin(step.cmd);
        started = running = true;
        target = frame.tick;
        previous = 0;
        request({
          seq: ++seq,
          cmd: step.cmd,
          power: session.power,
          trace,
        });
      }
      canvas.dataset.table = String(bed.table.id);
      canvas.dataset.tick = String(frame.tick);
      canvas.dataset.balls = String(visible);
      dirty = renderer.animating;
      count++;
      if (now - lastStat > 600) {
        fps = Math.round((count * 1000) / (now - lastStat));
        count = 0;
        lastStat = now;
      }
      canvas.dataset.rest = String(frame.rest);
      if (!metrics.hidden) info(frame);
    } else if (frame && !running && !metrics.hidden && now - lastStat > 600) {
      fps = 0;
      count = 0;
      lastStat = now;
      info(frame);
    }
    // A frame that waits for the GPU counts as slow, an idle table does not.
    if (drawn !== now && !dirty) drawn = 0;
    id = requestAnimationFrame(render);
  }
  subject.onchange = () => {
    if (frame) info(frame);
  };
  play.onclick = () => {
    if (lab) toggle();
  };
  find("#step").onclick = () => {
    if (!lab) return;
    started = true;
    target = (frame?.tick ?? 0) + 1;
    request();
    buttons();
  };
  find("#reset").onclick = () => reset();
  scenario.onchange = () => {
    find("#name").textContent = scenario.value;
    reset();
  };
  camera.onchange = () => {
    renderer.view(camera.selectedIndex);
    find("#angle").textContent = camera.value;
    dirty = true;
  };
  function measure(open: boolean) {
    metrics.hidden = !open;
    if (open) screen.close();
    debug.setAttribute("aria-pressed", String(open));
    dirty = true;
  }
  debug.onclick = () => measure(!!metrics.hidden);
  settings.onclick = () => {
    if (screen.place === "settings") return screen.back();
    measure(false);
    if (menu.visible) menu.configure("settings");
    else screen.open("settings");
    settings.setAttribute("aria-expanded", "true");
  };
  // Presentation choices survive a reload. They never reach the engine.
  const visual = "rps-visual-v1";
  const look = select("#look"),
    quality = select("#quality"),
    models = select("#figures"),
    venue = select("#venue"),
    ballSet = select("#ballSet");
  for (const v of venues) venue.add(new Option(v.name, v.id));
  for (const s of ballSets) ballSet.add(new Option(s.name, s.id));
  const levels = [
    find<HTMLInputElement>("#volume"),
    find<HTMLInputElement>("#music"),
    find<HTMLInputElement>("#ambience"),
  ] as const;
  // In a room the place and the balls belong to the match, not to this screen.
  function decorate() {
    const id = place ?? venue.value;
    renderer.venue(id);
    tune.venue(venueAt(id).id);
    canvas.dataset.venue = id;
    dirty = true;
  }
  function dress() {
    const next = ballSetAt(rack ?? ballSet.value);
    canvas.dataset.set = next.id;
    if (next === worn.set) return;
    worn.set = next;
    renderer.dress();
    session.redraw();
    dirty = true;
  }
  function restyle() {
    renderer.style(look.value as Look);
    dirty = true;
  }
  function remember() {
    try {
      localStorage.setItem(
        visual,
        JSON.stringify({
          look: look.value,
          quality: quality.value,
          figures: models.value,
          venue: venue.value,
          balls: ballSet.value,
          volume: levels[0].value,
          music: levels[1].value,
          ambience: levels[2].value,
        }),
      );
    } catch {
      /* Local storage may be disabled. */
    }
  }
  venue.onchange = () => {
    decorate();
    remember();
  };
  ballSet.onchange = () => {
    dress();
    remember();
  };
  for (const slider of levels) slider.onchange = remember;
  quality.onchange = () => {
    renderer.graphics(quality.value as Quality);
    dirty = true;
    remember();
  };
  function cast() {
    renderer.figures(models.value === "high");
    dirty = true;
  }
  models.onchange = () => {
    cast();
    remember();
  };
  look.onchange = () => {
    restyle();
    remember();
  };
  // The detailed figures are too much for a processor drawing on its own, and
  // for the battery of a phone unless they are asked for.
  if (renderer.modest || touch) models.value = "low";
  try {
    const saved = JSON.parse(localStorage.getItem(visual) ?? "{}") ?? {};
    for (const [box, value] of [
      [look, saved.look],
      [quality, saved.quality],
      [models, saved.figures],
      [venue, saved.venue],
      [ballSet, saved.balls],
    ] as const)
      if ([...box.options].some((o) => o.value === value)) box.value = value;
    for (const [slider, value] of [
      [levels[0], saved.volume],
      [levels[1], saved.music],
      [levels[2], saved.ambience],
    ] as const)
      if (/^\d{1,3}$/.test(value)) slider.value = value;
  } catch {
    /* Use the defaults. */
  }
  if (quality.value !== "Auto") renderer.graphics(quality.value as Quality);
  if (look.value !== "Realista") restyle();
  cast();
  decorate();
  dress();
  wardrobe(renderer.preview, still);
  keyboard(find("#keys"));
  mirror(models, select("#figuresToo"));
  for (const list of document.querySelectorAll<HTMLSelectElement>(
    "#sheet select:not(.ghost)",
  ))
    segments(list);
  const text = (id: string) => select(id).selectedOptions[0]?.text ?? "";
  lobby((now) => menu.crowd(now));
  screen.caption("display", () => `${text("#look")} · ${text("#quality")}`);
  screen.caption(
    "control",
    () => `Mirada ${find("#sensitivityValue").textContent}`,
  );
  screen.caption("player", () => text("#outfit"));
  screen.caption("cues", () => text("#stick"));
  screen.caption("places", () => text("#venue"));
  screen.caption("balls", () => text("#ballSet"));
  screen.caption("practice", () => text("#exercise"));
  screen.caption("people", () => social);
  select("#rate").onchange = () => {
    rate = Number(select("#rate").value);
  };
  find("#full").onclick = () => player.shield.toggle();
  const pointer = (e: PointerEvent) =>
    renderer.cloth(
      e.clientX / canvas.clientWidth,
      e.clientY / canvas.clientHeight,
    );
  find("#walk").onclick = () => player.enter();
  canvas.onpointerdown = (e) => {
    if (e.button) return;
    if (board === "ink") pencil.begin(pointer(e), e.timeStamp);
    else if (board === "balls") session.press(pointer(e));
    else if (!lab && !player.captured) {
      // Nothing to click and no mouse: a way back into the game.
      if (!menu.visible && !session.paused) player.enter();
    }
    if (lab || board) canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointerup = (e) => {
    if (board === "ink") pencil.end(e.timeStamp);
    if (board === "balls") session.release(pointer(e));
  };
  canvas.onpointercancel = (e) => {
    pencil.end(e.timeStamp);
    if (board === "balls") session.release([NaN, NaN]);
  };
  canvas.onpointermove = (e) => {
    if (board === "ink") {
      pencil.move(pointer(e), e.timeStamp);
      return;
    }
    if (!lab && !player.captured) session.hover(pointer(e));
    if (!lab || !canvas.hasPointerCapture(e.pointerId)) return;
    renderer.orbit(e.movementX, e.movementY);
    camera.selectedIndex = -1;
    find("#angle").textContent = "Vista libre";
    dirty = true;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (!lab) return;
    renderer.magnify(e.deltaY);
    dirty = true;
  };
  window.onkeydown = (e) => {
    // A key the captured player already used may also have freed the mouse.
    if (
      e.defaultPrevented ||
      player.captured ||
      e.target instanceof HTMLInputElement
    )
      return;
    if (
      e.target instanceof HTMLSelectElement ||
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.code === "KeyD" && lab) measure(!!metrics.hidden);
    if (e.code === "Escape" && session.arranging) {
      session.arrange(false);
      return;
    }
    if (e.code === "Enter" && e.target === document.body && talk.focus()) {
      e.preventDefault();
      return;
    }
    if (e.code === "Escape" && !lab && !menu.visible && !session.viewing) {
      // With the keyboard lent the same key opens the pause and closes it.
      if (session.paused && player.shield.safe && !session.blocked)
        player.enter();
      else session.panel(true);
      return;
    }
    if (!lab && !menu.visible) session.command(e.code);
    if (e.code === "KeyR" && lab) reset();
    if (e.code === "Escape" && !metrics.hidden) measure(false);
    if (
      lab &&
      e.code === "Space" &&
      !(e.target instanceof HTMLButtonElement) &&
      !play.disabled
    ) {
      e.preventDefault();
      toggle();
    }
  };
  window.onresize = () => {
    renderer.resize();
    if (board) frameBoard();
    dirty = true;
  };
  // Something of the place that came later.
  document.addEventListener("furnished", () => {
    dirty = true;
  });
  document.onvisibilitychange = () => {
    previous = 0;
    dirty = true;
  };
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    running = false;
    lost = true;
    rival.cancel();
    player.release();
    enter.disabled = true;
    error("Se perdió el contexto WebGL. Recarga la página.");
  });
  window.onpagehide = (e) => {
    if (!e.persisted) {
      cancelAnimationFrame(id);
      rival.cancel();
      prediction.dispose();
      worker.terminate();
      renderer.dispose();
    }
  };
  if (direct) session.lobby();
  else reset();
  id = requestAnimationFrame(render);
}
