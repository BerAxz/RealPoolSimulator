import { type Ball, norm, PhysicsWorld, type Strike } from "@rps/physics";
import { start } from "@rps/rules";
import { outfits } from "./figure/body.js";
import type { FigureView } from "./figure/stance.js";
import { remote } from "./figure/remote.js";
import { game } from "./game.js";
import { guides } from "./guides.js";
import { home } from "./home.js";
import { network } from "./network.js";
import { opponent } from "./opponent.js";
import { type Frame, hz, type Request, scenarios } from "./playback.js";
import { bindPlayer } from "./player/input.js";
import { angles, environment, type Look, type Quality } from "./scene.js";
import { sounds } from "./sound.js";

function find<T extends HTMLElement = HTMLElement>(selector: string) {
  const node = document.querySelector<T>(selector);
  if (!node) throw Error(selector);
  return node;
}
// Along the side of the table, facing whoever breaks.
const aside = { x: 0.85, y: -1.5, yaw: 2.35 };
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
  const renderer = environment(canvas, context);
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
  const metrics = find("#metrics"),
    options = find("#options");
  let frame: Frame | undefined;
  let dirty = true;
  let lab = false,
    seq = 0;
  const enter = find<HTMLButtonElement>("#enter");
  let initial: Ball[] | undefined,
    replay: Strike | undefined,
    paused = false;
  const audio = sounds(find<HTMLInputElement>("#volume"));
  const prediction = guides((paths) => {
    renderer.forecast(paths);
    dirty = true;
  });
  const player = bindPlayer(canvas, {
    command: (code) => session.command(code),
    placing: () => session.placing,
    movable: () => session.movable,
    drop: () => {
      session.drop();
      dirty = true;
    },
    hints: (items) => session.hints(items),
    denied: () => session.panel(true),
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
      session.begin(cmd);
      // Present the exact crossing against the last resting snapshot.
      renderer.draw(frame, false, player.update(performance.now()));
      started = running = true;
      target = frame.tick;
      previous = 0;
      request({ seq: ++seq, cmd });
    },
    restart() {
      reset();
    },
    closePanels() {
      session.panel(false);
      metrics.hidden = options.hidden = true;
      debug.setAttribute("aria-pressed", "false");
      settings.setAttribute("aria-expanded", "false");
      dirty = true;
    },
    redraw() {
      dirty = true;
    },
  });
  const rival = opponent(
    (plan) => session.accept(plan),
    () => session.fail(),
  );
  const guest = remote();
  const session = game({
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
    carry(ball) {
      renderer.carry(ball);
      dirty = true;
    },
    enter: () => player.enter(),
    release: () => player.release(),
    clear: () => prediction.clear(),
  });
  // An invitation or a room in progress goes straight to the table.
  const direct =
    !!sessionStorage.getItem("room") || location.hash.startsWith("#join=");
  let online = false,
    seated = false;
  const connection = network(
    (s, send, data) => {
      if (!online) {
        player.release();
        player.reset();
      }
      online = true;
      revision++;
      busy = false;
      running = false;
      replay = undefined;
      rival.cancel();
      frame = data;
      notice.hidden = true;
      player.current.policy = {
        manualAxisExtensionEnabled: s.settings.manualAxisExtensionEnabled,
        overheadCameraEnabled: s.settings.overheadCameraEnabled,
      };
      session.online(s, send);
      if (!s.players.every((p) => p.online)) guest.clear();
      // Whoever does not break waits beside the table, not on the same spot.
      if (s.match && !seated && s.match.turn !== s.seat)
        Object.assign(player.current.body, aside);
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
      audio.play(data);
      dirty = true;
    },
    () => {
      busy = true;
      player.release();
      player.current.observe();
      session.panel(true);
      audio.silent();
      prediction.clear();
      guest.clear();
      dirty = true;
    },
    (pose) => {
      guest.receive(pose, performance.now());
      dirty = true;
    },
  );
  const menu = home({
    playing: () => session.playing,
    knock: (speed) => audio.knock(speed),
    lab: () => find("#lab").click(),
    go(section, { level, breaker, aid }) {
      if (section === "settings") {
        if (options.hidden) panels(options);
        return;
      }
      renderer.view(0);
      dirty = true;
      if (section === "online") return session.lobby();
      if (section !== "resume") {
        const versus = section === "bot" || section === "local";
        if (versus) select("#guide").value = aid;
        else select("#exercise").selectedIndex = 0;
        session.setup({
          match: versus ? start(breaker) : undefined,
          tutorial: section === "tutorial",
          level: section === "bot" ? level : undefined,
        });
        if (section === "bot") {
          rival.stand(
            breaker === 2 ? { x: -1.74, y: 0.8, yaw: -0.5 } : { ...aside },
          );
          if (breaker === 2) Object.assign(player.current.body, aside);
        }
      }
      // The panel stays open if the browser refuses the mouse.
      session.panel(true);
      if (section !== "train") player.enter();
    },
  });
  if (direct) menu.hide();
  else menu.show();
  find("#exit").onclick = () => {
    session.panel(false);
    metrics.hidden = options.hidden = true;
    menu.show();
  };
  document.addEventListener("pointerlockchange", () => {
    if (lab) return;
    paused = !!running && !session.botTurn && !document.pointerLockElement;
    previous = 0;
    if (!document.pointerLockElement) {
      prediction.clear();
      audio.silent();
      if (!menu.open) session.panel(true);
    }
  });
  find("#lab").onclick = () => {
    session.panel(false);
    lab = !lab;
    document.body.classList.toggle("laboratory", lab);
    find("#lab span").textContent = lab ? "Volver" : "Laboratorio";
    if (!options.hidden) panels(options);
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
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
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
  worker.onmessage = ({ data }: MessageEvent<Frame>) => {
    if (lost || data.revision !== revision) return;
    busy = false;
    if (!frame)
      for (const b of data.to)
        subject.add(new Option(b.id ? String(b.id) : "Blanca", String(b.id)));
    frame = data;
    audio.play(data);
    if (!lab) session.events(data.events);
    enter.disabled = !lab && session.blocked;
    if (!lab) player.acknowledge(frame.rest);
    dirty = true;
    notice.hidden = true;
    play.disabled = false;
    if (frame.rest) {
      running = false;
      audio.silent();
      if (!lab) {
        session.finish(frame.to);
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
        ball: "Choque",
        strike: "Taco",
        rail: "Banda",
        jaw: "Mandíbula",
        liner: "Fondo",
        fall: "Caída",
        lip: "Borde",
        pocket: "Embocada",
        rest: "Reposo",
      };
      if (event.type === "rest" && event.id !== frame.to[0]?.id) continue;
      history.unshift(
        `${event.tick} · ${types[event.type]} · ${event.id}${event.other === null ? "" : ` / ${event.other}`}`,
      );
    }
    history = history.slice(0, 5);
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
  function render(now: number) {
    if (online && connection.interpolate(now)) dirty = true;
    if (running && !paused && !document.hidden) {
      if (previous) target += ((now - previous) * hz * rate) / 1000;
      previous = now;
      request();
    }
    const search = menu.open || session.paused ? undefined : session.search;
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
    const view = lab ? undefined : player.update(now);
    // The own figure is only seen while it jokes.
    const own =
      view?.emote && !menu.open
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
    let other: FigureView | undefined;
    if (!lab && !menu.open && frame) {
      if (guest.walking) dirty = true;
      if (online) other = guest.view(now, frame.to);
      else if (session.versus)
        other = rival.figure(
          now,
          (player.current.settings.outfit + 1) % outfits.length,
          view?.emote,
        );
      const key = JSON.stringify(other);
      if (key !== seen) dirty = true;
      seen = key;
    }
    if (menu.open && !view && !document.hidden) {
      const reduced = player.current.settings.reduced || calm.matches;
      // Slow machines keep a still table so the menu itself stays fluid.
      if (turned && now - turned > 40) strained++;
      if (!reduced && !menu.shooting && strained < 6) {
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
          ? { ...player.current.aim, cueSpeedMps: session.reference }
          : undefined,
        session.dynamic,
      );
    }
    if (!lost && frame && dirty && (step?.contact || !renderer.late)) {
      if (drawn && !menu.open) renderer.pace(now - drawn);
      drawn = now;
      const visible = renderer.draw(frame, !metrics.hidden, view, other, own);
      canvas.dataset.emote = own?.emote?.name ?? "";
      canvas.dataset.figure = other ? (other.cue ? "aiming" : "standing") : "";
      canvas.dataset.opponent = step
        ? "preparing"
        : session.botTurn
          ? running
            ? "moving"
            : "thinking"
          : "idle";
      if (step?.contact && !busy && !running) {
        session.begin(step.cmd);
        started = running = true;
        target = frame.tick;
        previous = 0;
        request({ seq: ++seq, cmd: step.cmd });
      }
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
  function panels(show: HTMLElement) {
    const open = show.hidden;
    metrics.hidden = !(open && show === metrics);
    options.hidden = !(open && show === options);
    debug.setAttribute("aria-pressed", String(!metrics.hidden));
    settings.setAttribute("aria-expanded", String(!options.hidden));
    dirty = true;
  }
  debug.onclick = () => panels(metrics);
  settings.onclick = () => panels(options);
  // Presentation choices survive a reload. They never reach the engine.
  const visual = "rps-visual-v1";
  const look = select("#look"),
    quality = select("#quality"),
    homeLook = select("#homeLook");
  function restyle() {
    homeLook.value = look.value;
    renderer.style(look.value as Look);
    dirty = true;
  }
  function remember() {
    try {
      localStorage.setItem(
        visual,
        JSON.stringify({ look: look.value, quality: quality.value }),
      );
    } catch {
      /* Local storage may be disabled. */
    }
  }
  quality.onchange = () => {
    renderer.graphics(quality.value as Quality);
    dirty = true;
    remember();
  };
  look.onchange = () => {
    restyle();
    remember();
  };
  homeLook.onchange = () => {
    look.value = homeLook.value;
    restyle();
    remember();
  };
  try {
    const saved = JSON.parse(localStorage.getItem(visual) ?? "{}") ?? {};
    for (const [box, value] of [
      [look, saved.look],
      [quality, saved.quality],
    ] as const)
      if ([...box.options].some((o) => o.value === value)) box.value = value;
  } catch {
    /* Use the defaults. */
  }
  if (quality.value !== "Auto") renderer.graphics(quality.value as Quality);
  if (look.value !== "Realista") restyle();
  select("#rate").onchange = () => {
    rate = Number(select("#rate").value);
  };
  find("#full").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  };
  const pointer = (e: PointerEvent) =>
    renderer.cloth(
      e.clientX / canvas.clientWidth,
      e.clientY / canvas.clientHeight,
    );
  canvas.onpointerdown = (e) => {
    if (!lab && !player.captured) session.grab(pointer(e));
    if (lab) canvas.setPointerCapture(e.pointerId);
    if (!options.hidden) panels(options);
  };
  canvas.onpointermove = (e) => {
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
    if (player.captured || e.target instanceof HTMLInputElement) return;
    if (
      e.target instanceof HTMLSelectElement ||
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.code === "KeyD" && lab) panels(metrics);
    if (!lab && !menu.open) session.command(e.code);
    if (e.code === "KeyR" && lab) reset();
    if (e.code === "Escape" && (!metrics.hidden || !options.hidden))
      panels(metrics.hidden ? options : metrics);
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
    dirty = true;
  };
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
