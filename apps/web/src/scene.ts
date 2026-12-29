import { showcase, type DrawCue } from "./showcase.js";
import type { Path } from "@rps/prediction";
import { avatar, ownHand } from "./avatar.js";
import { workshop } from "./figure/workshop.js";
import type { FigureView } from "./figure/stance.js";
import { backdrop } from "./backdrop.js";
import * as T from "three";
import { type Ball, pool, type Trace } from "@rps/physics";
import { worn } from "./balls.js";
import { bed, count, twin } from "./bed.js";
import { palette, ballSkin, reflections, shared } from "./materials.js";
import { type Venue, venueAt } from "./venues.js";
import { bridge, table, cue } from "./table.js";
import { Shapes } from "./shapes.js";
import { mergeStatic } from "./merge.js";
import { glow } from "./glow.js";
import { type Traffic, traffic } from "./city.js";
import { cartoon } from "./cartoon.js";
import type { PlayerView } from "./player/control.js";
import { interpolate, position } from "./transform.js";
import { diagnostics } from "./diagnostics.js";
import type { Frame } from "./playback.js";
import { dodger, supportPose } from "./figure/stance.js";
import { queue } from "./queue.js";
import { drawings } from "./ink.js";
import { flights } from "./flight.js";
import { touch } from "./touch.js";
import type { Emote } from "./figure/emotes.js";
import type { Show, Speak } from "./powers/show.js";

// Height of a ball let go from the lamps, with two small bounces.
function fallen(t: number) {
  if (t < 0) return 1.1;
  let left = 1.1 - 4.9 * t * t;
  if (left > 0) return left;
  let at = t - Math.sqrt(1.1 / 4.9);
  for (const up of [1.5, 0.6]) {
    left = up * at - 4.9 * at * at;
    if (left > 0) return left;
    at -= up / 4.9;
  }
  return 0;
}
const presets = {
  Bajo: [0.75, 0, 20],
  Medio: [1, 1024, 32],
  Alto: [1.5, 2048, 48],
  Ultra: [2, 4096, 64],
} as const;
export type Quality = keyof typeof presets | "Auto";
export type Look = "Realista" | "Cartoon";
export const angles = ["General", "Cenital", "Saque", "Tronera"] as const;
export function environment(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  hooks: {
    noise: (name: Emote, x: number, y: number) => void;
    // Somebody was hit by a ball that left the table: one of the others by
    // its place in the list, or -1 for the player.
    struck: (who: number, x: number, y: number) => void;
  },
) {
  const gpu = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    powerPreference: "high-performance",
  });
  gpu.shadowMap.type = T.PCFShadowMap;
  gpu.toneMapping = T.ACESFilmicToneMapping;
  gpu.toneMappingExposure = 1.05;
  const work = queue(context);
  const scene = new T.Scene();
  scene.background = new T.Color(0x101616);
  const studio = reflections();
  let display: ReturnType<typeof showcase> | undefined;
  scene.environment = studio;
  scene.environmentIntensity = 0.52;
  const camera = new T.PerspectiveCamera(38, 1, 0.025, 260);
  const root = new T.Group();
  root.rotation.x = -Math.PI / 2;
  scene.add(root);
  const moving = new T.Group();
  const shadowRoot = new T.Group();
  shadowRoot.rotation.x = -Math.PI / 2;
  moving.add(shadowRoot);
  scene.add(moving);
  const cache = backdrop(gpu);
  // What moves keeps its materials. The room and the table have their own.
  const m = palette();
  const comic = cartoon(m);
  let look: Look = "Realista";
  let place: Venue = venueAt("club"),
    lamps = new T.Group(),
    board = new T.Group(),
    sconces: T.Object3D[] = [],
    cars: Traffic | undefined;
  // The reliefs taken off in Bajo.
  const relief = new WeakMap<
    T.Material,
    Pick<T.MeshStandardMaterial, "bumpMap" | "roughnessMap">
  >();
  function clear() {
    const used = new Set<T.Material | T.BufferGeometry>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Line)) return;
      used.add(o.geometry);
      used.add(comic.source(o));
    });
    root.clear();
    for (const item of used) {
      if (item instanceof T.Material) {
        comic.forget(item);
        const { map, bumpMap } = item as T.MeshStandardMaterial;
        for (const t of [map, relief.get(item)?.bumpMap ?? bumpMap])
          if (t && !shared(t)) t.dispose();
      }
      item.dispose();
    }
  }
  function furnish(venue: Venue) {
    clear();
    place = venue;
    // Snooker is played on green, where its blue ball stands out anywhere.
    const own = palette(
      bed.table.id === 1
        ? { ...venue.colors, felt: 0x0a6a3c, rubber: 0x0a5a34 }
        : venue.colors,
    );
    if (venue.id !== "club") comic.learn(own);
    else comic.match(own);
    // The cloth never moves: the room goes down when the table is higher.
    const room = new T.Group(),
      k = bed.scale;
    room.position.z = bed.floor + pool.height;
    root.add(room);
    lamps = venue.build(new Shapes(room, own));
    lamps.scale.setScalar(k);
    lamps.position.z = 1.24 * (1 - k) - room.position.z;
    // On its own, because there is a power that lifts it.
    board = new T.Group();
    root.add(board);
    table(new Shapes(board, own), venue.design);
    mergeStatic(board);
    mergeStatic(room);
    mergeStatic(lamps);
    // The cloth keeps only the light of its lamps.
    const lighten = glow(
      venue.lamps,
      room,
      venue.size,
      () => quality === "Bajo" || software,
    );
    root.traverse((o) => {
      if (
        o instanceof T.Mesh &&
        o.material !== own.felt &&
        o.material !== own.rubber
      )
        lighten(o.material);
    });
    if (venue.streets && !cars) {
      cars = traffic();
      shadowRoot.add(cars.group);
    }
    if (cars) {
      cars.group.visible = !!venue.streets;
      cars.group.position.z = room.position.z;
    }
    sconces = room.children.filter((o) => o instanceof T.PointLight);
    comic.apply(root, look === "Cartoon");
  }
  // Without a graphics card everything is drawn by the processor.
  const info = context.getExtension("WEBGL_debug_renderer_info"),
    software =
      !!info &&
      /swiftshader|llvmpipe|softpipe|basic render|software/i.test(
        String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)),
      );
  furnish(place);
  const displayCue = cue(new Shapes(shadowRoot, m), (group) => dress(group));
  const rest = bridge(new Shapes(shadowRoot, m));
  const guide = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0xffe6ac }),
  );
  guide.frustumCulled = false;
  moving.add(guide);
  const paths = Array.from({ length: 3 }, (_, i) => {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(3 * 180), 3),
    );
    const line = new T.Line(
      g,
      new T.LineBasicMaterial({
        color: i === 2 ? 0xffca72 : 0xeaffff,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    );
    line.frustumCulled = false;
    line.visible = false;
    moving.add(line);
    return line;
  });
  const marker = new T.Mesh(
    new T.RingGeometry(0.036, 0.043, 48),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.85 }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  moving.add(marker);
  const ink = drawings(moving);
  let carried: { id: number; x: number; y: number } | undefined;
  function forecast(lines: Path[]) {
    for (const [i, line] of paths.entries()) {
      const path = lines[i];
      line.visible = !!path;
      if (!path) continue;
      const attr = line.geometry.getAttribute("position");
      for (const [j, [x, y, z]] of path.points.entries())
        attr.setXYZ(
          j,
          x,
          Math.max(0.001, z === undefined ? 0 : z - bed.table.radius + 0.001),
          -y,
        );
      attr.needsUpdate = true;
      line.geometry.setDrawRange(0, path.points.length);
    }
    canvas.dataset.guides = String(lines.length);
  }
  let previousView: PlayerView | undefined,
    still = 0;
  function playerCamera(view: PlayerView) {
    const { eye, yaw, pitch, fov, overhead } = view;
    if (
      !previousView ||
      previousView.overhead !== overhead ||
      previousView.fov !== fov ||
      Math.abs(previousView.pitch - pitch) > 1e-7 ||
      Math.abs(previousView.yaw - yaw) > 1e-7 ||
      previousView.eye.some((n, i) => Math.abs(n - (eye[i] ?? 0)) > 1e-7)
    ) {
      cache.invalidate();
      still = 0;
    }
    camera.near = closest;
    camera.up.set(0, overhead ? 0 : 1, overhead ? -1 : 0);
    if (overhead) {
      camera.fov =
        (2 * Math.atan(Math.max(0.34, 0.53 / camera.aspect)) * 180) / Math.PI;
      camera.position.set(0, 3.25 * bed.scale, 0);
      camera.lookAt(0, 0, 0);
    } else {
      // Held upright a phone would only see a strip of the table.
      const wide = (2 * Math.atan(0.42 / camera.aspect) * 180) / Math.PI;
      camera.fov = Math.max(fov, Math.min(82, wide));
      position(eye, camera.position);
      camera.lookAt(
        eye[0] + Math.cos(yaw) * Math.cos(pitch),
        eye[2] + Math.sin(pitch),
        -eye[1] - Math.sin(yaw) * Math.cos(pitch),
      );
    }
    camera.updateProjectionMatrix();
    lamps.visible = !overhead;
  }
  const debug = diagnostics(moving);
  const geometry = new Map<string, T.SphereGeometry>();
  const sphere = (steps: number) => {
    const { radius } = bed.table,
      key = `${radius}/${steps}`;
    let g = geometry.get(key);
    if (!g) {
      g = new T.SphereGeometry(radius, steps, steps / 2).rotateX(-0.52);
      geometry.set(key, g);
    }
    return g;
  };
  // Every table has its own set, made the first time it is needed.
  function set() {
    const skins: T.Material[] = [];
    for (let i = 0; i < count(); i++) {
      const same = bed.table.id ? i : twin(i);
      skins.push(skins[same] ?? ballSkin(i, bed.table.id, worn.set));
    }
    const balls = Array.from({ length: count() }, (_, i) => {
      const mesh = new T.Mesh(sphere(32), skins[i]);
      mesh.name = `ball-${i}`;
      mesh.castShadow = true;
      moving.add(mesh);
      return mesh;
    });
    const rims = balls.map((ball) => {
      const mesh = new T.Mesh(ball.geometry, comic.outline);
      mesh.scale.setScalar(1.07);
      mesh.visible = false;
      ball.add(mesh);
      return mesh;
    });
    return { balls, rims };
  }
  let { balls, rims } = set();
  const sets = new Map([[0, { balls, rims }]]);
  // In carom the cue balls change numbers with the turn, but not colours.
  let swapped = false;
  const meshOf = (id: number) => balls[swapped && id < 2 ? 1 - id : id];
  // The contour of the cartoon look.
  function outlined() {
    for (const mesh of rims) {
      mesh.material = comic.outline;
      mesh.visible = look === "Cartoon";
    }
  }
  const contact = new T.MeshBasicMaterial({
    map: m.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.87,
    // The stored depth has one value per pixel. Without this margin parts of a
    // shadow lying on the cloth came and went.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
  const flat = new Shapes(shadowRoot, m);
  const shadows = Array.from({ length: 29 }, () =>
    flat.plane(contact, 0, 0, 0.00012, 0.112, 0.112),
  );
  const dress = (group: T.Object3D) => comic.apply(group, look === "Cartoon");
  const shop = workshop();
  // One for each player in sight, made when it is first needed.
  const figures: ReturnType<typeof avatar>[] = [];
  const gone = flights(),
    dodge = dodger();
  let detailed = false;
  const wanted = () => detailed;
  const person = () =>
    avatar(
      new Shapes(shadowRoot, m),
      shop,
      contact,
      dress,
      hooks.noise,
      wanted,
    );
  const self = person(),
    palm = ownHand(shadowRoot, shop, dress, wanted);
  let clock = 0,
    animating = false;
  // Effects of the powers, in a file of their own that is asked for once.
  let show: Show | undefined,
    asked = false;
  const rain = new Map<number, number>();
  let traces: Trace[] = [];
  const spoken: { speak?: Speak; calm?: () => boolean } = {};
  const hemi = new T.HemisphereLight(0xffe6ce, 0x9592a9, 0.5);
  scene.add(hemi);
  const sun = new T.SpotLight(0xfff4df, 10, 3.4, 0.96, 0.82, 2);
  sun.position.set(-0.28, 1.78, 0.24);
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.001;
  sun.shadow.camera.near = 0.2;
  sun.shadow.camera.far = 4;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const fill = new T.PointLight(0xe3ffff, 3.4, 3.7);
  fill.position.set(0.98, 1.34, -0.26);
  scene.add(fill);
  let aspect = 1,
    angle = 0,
    yaw = -0.32,
    pitch = 0.62,
    zoom = 1,
    // Pixels the picture moves to the left, to leave room on the right.
    aside = 0,
    quality: Quality = "Auto";
  // Auto lowers only the internal resolution until frames fit in 60 Hz.
  let detail = 1,
    average = 16,
    paced = 0;
  // Bajo, Auto and Cartoon keep one shadow map of the room. The balls use
  // their contact shadow, so nothing changes when the camera stops.
  let baked = false,
    shadowKey = "";
  sun.shadow.autoUpdate = false;
  // The relief of walls and floors costs in each pixel: without a GPU, or in
  // Bajo, only their pictures are left.
  function emboss() {
    const flat = quality === "Bajo" || software;
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = comic.source(o);
      if (!(m instanceof T.MeshStandardMaterial)) return;
      const { bumpMap, roughnessMap } = m;
      if (!relief.has(m) && bumpMap) relief.set(m, { bumpMap, roughnessMap });
      const own = relief.get(m);
      if (!own || flat === !bumpMap) return;
      m.bumpMap = flat ? null : own.bumpMap;
      m.roughnessMap = flat ? null : own.roughnessMap;
      m.needsUpdate = true;
    });
  }
  emboss();
  const light = () =>
    quality === "Bajo" || quality === "Auto" || look === "Cartoon";
  function atmosphere() {
    const flat = look === "Cartoon",
      { background, sun: day, hemi: sky, fill: side } = place;
    scene.background = new T.Color(
      flat && place.id === "club" ? 0x352c66 : background,
    );
    hemi.color.set(flat ? 0xffffff : sky[0]);
    hemi.groundColor.set(flat ? 0x9592a9 : sky[1]);
    hemi.intensity = flat ? 2.1 : sky[2];
    sun.color.set(flat ? 0xfff4df : day[0]);
    sun.intensity = flat ? 5 : day[1];
    fill.color.set(side[0]);
    fill.intensity = side[1];
    fill.visible = !flat;
    // Farther from a larger table and stronger, so that it is lit the same.
    const k = bed.scale;
    sun.position.set(-0.28 * k, 1.78 * k, 0.24 * k);
    sun.distance = 3.4 * k;
    sun.intensity *= k * k;
    sun.shadow.camera.far = 4 * k;
    fill.position.set(0.98 * k, 1.34 * k, -0.26 * k);
    fill.distance = 3.7 * k;
    fill.intensity *= k * k;
  }
  const closest = camera.near;
  function cameraPose() {
    still = 0;
    cache.invalidate();
    const overhead = angle === 1;
    // From beside the walls, a leaf or a stool would cover the table.
    camera.near = angle ? closest : 1.2;
    camera.up.set(0, overhead ? 0 : 1, overhead ? -1 : 0);
    // The walls limit how far back it can go. A larger table then needs a
    // wider lens.
    const room = 3.12 / Math.abs(Math.cos(yaw) * Math.cos(pitch)),
      d = Math.min(3.86 * bed.scale, room);
    const wide = angle ? 1 : (bed.scale * Math.min(3.86, room)) / d;
    camera.fov =
      (2 *
        Math.atan(
          (Math.max(overhead ? 0.33 : 0.304, 0.525 / aspect) * wide) / zoom,
        ) *
        180) /
      Math.PI;
    if (overhead) {
      camera.position.set(0, 3.25 * bed.scale, 0);
      camera.lookAt(0, 0, 0);
    } else if (angle === 2) {
      camera.position.set(-bed.table.halfLength - 0.47, 0.36, 0.18);
      camera.lookAt(0, 0.03, 0);
    } else if (angle === 3) {
      camera.position.set(-0.12, 0.41, -0.02);
      camera.lookAt(0, 0, -0.59);
    } else {
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * d,
        Math.sin(pitch) * d,
        Math.cos(yaw) * Math.cos(pitch) * d,
      );
      camera.lookAt(0, -0.085, 0);
    }
    lamps.visible = angle === 2 || angle === 3 || (pitch < 0.26 && angle === 0);
    const { clientWidth: w, clientHeight: h } = canvas;
    if (aside) camera.setViewOffset(w, h, aside, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.aspect = aspect = w / h;
    const [cap, size, steps] =
      presets[
        quality === "Auto" ? (w < 800 && !touch ? "Medio" : "Alto") : quality
      ];
    gpu.setPixelRatio(
      Math.min(cap, window.devicePixelRatio) *
        (quality === "Auto" ? detail : 1),
    );
    gpu.setSize(w, h, false);
    sun.castShadow = gpu.shadowMap.enabled = size > 0 && look !== "Cartoon";
    baked = false;
    shadowKey = "";
    for (const lamp of sconces)
      lamp.visible = quality === "Ultra" && look !== "Cartoon";
    if (size && size !== sun.shadow.mapSize.width) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
    }
    for (const mesh of balls) mesh.geometry = sphere(steps);
    for (const mesh of rims) mesh.geometry = sphere(steps);
    cameraPose();
  }
  resize();

  // The table and what is on it, all as one piece.
  let leant = false;
  function lean(s: Show["slant"]) {
    if (!s && !leant) return;
    leant = !!s;
    if (!s) {
      board.position.z = 0;
      board.quaternion.identity();
      return;
    }
    const turn = new T.Quaternion().setFromAxisAngle(s.axis, s.angle);
    board.quaternion.copy(turn);
    board.position.z = s.lift;
    for (const shadow of shadows) {
      shadow.position.applyQuaternion(turn).z += s.lift;
      shadow.quaternion.copy(turn);
    }
    // The balls are drawn with Y up.
    const { x, y } = s.axis;
    turn.setFromAxisAngle(new T.Vector3(x, 0, -y), s.angle);
    for (const mesh of balls) {
      if (!mesh.visible) continue;
      mesh.position.applyQuaternion(turn).y += s.lift;
      mesh.quaternion.premultiply(turn);
    }
  }
  function draw(
    frame: Frame,
    inspect: boolean,
    player?: PlayerView,
    others: readonly FigureView[] = [],
    own?: FigureView,
    body?: { x: number; y: number },
  ) {
    if (player) playerCamera(player);
    else if (previousView) cameraPose();
    previousView = player;
    guide.visible = !!player?.line;
    if (player?.line) {
      const attr = guide.geometry.getAttribute("position");
      for (const [i, [x, y, z]] of player.line.entries())
        attr.setXYZ(i, x, z, -y);
      attr.needsUpdate = true;
    }
    for (const mesh of balls) mesh.visible = false;
    for (const shadow of shadows) shadow.visible = false;
    for (const [i, b] of frame.to.entries()) {
      const mesh = meshOf(b.id),
        shadow = shadows[b.id],
        prev = frame.from[i];
      if (!mesh || !shadow || !prev) continue;
      interpolate(mesh, prev, b, frame.alpha);
      const k = (prev.k ?? 1) + ((b.k ?? 1) - (prev.k ?? 1)) * frame.alpha;
      mesh.scale.setScalar(k);
      shadow.scale.setScalar((k * bed.table.radius) / pool.radius);
      shadow.position.set(mesh.position.x, -mesh.position.z, 0.00012);
      shadow.quaternion.identity();
      shadow.visible =
        mesh.visible && b.state !== "FALLING" && b.state !== "POCKETED";
    }
    // Balls that fall to fill the table are already at rest for the engine.
    const time = performance.now();
    for (const [id, since] of rain) {
      const mesh = meshOf(id),
        t = (time - since) / 1000;
      if (!mesh?.visible || t > 1.4) {
        rain.delete(id);
        continue;
      }
      mesh.position.y += fallen(t);
      mesh.visible = t > 0;
      const shadow = shadows[id];
      if (shadow) shadow.visible = t > 0.25;
    }
    // A ball held by the player is only drawn. The engine gets it once left.
    if (carried) {
      const { id, x, y } = carried,
        mesh = meshOf(id),
        shadow = shadows[id];
      if (mesh && shadow) {
        mesh.position.set(x, bed.table.radius + 0.0165, -y);
        shadow.position.set(x, y, 0.00012);
        mesh.visible = shadow.visible = true;
      }
    }
    const now = performance.now(),
      seconds = Math.min(0.1, (now - clock) / 1000);
    clock = now;
    const eye = player && !player.overhead ? player.eye : undefined;
    show?.traces(traces);
    const magic = show?.update(frame, seconds, meshOf, !!eye) ?? false;
    lean(show?.slant);
    gone.watch(frame.alpha < 1 ? frame.from : frame.to);
    gone.step(seconds, [body, ...others], (who) => {
      const at = who ? others[who - 1] : body;
      if (at) hooks.struck(who - 1, at.x, at.y);
    });
    for (const { id, p, v } of gone.balls) {
      const mesh = meshOf(id);
      if (!mesh) continue;
      position(p, mesh.position);
      const speed = Math.hypot(...v);
      if (speed > 0.02)
        mesh.rotateOnWorldAxis(
          new T.Vector3(v[1], 0, v[0]).normalize(),
          (-seconds * Math.hypot(v[0], v[1])) / bed.table.radius,
        );
      mesh.visible = true;
    }
    while (figures.length < others.length) figures.push(person());
    let walking = false;
    for (const [i, figure] of figures.entries())
      walking = figure.update(others[i], seconds, eye, frame.to) || walking;
    const joking = self.update(own, seconds, eye, frame.to);
    const line = dodge(player?.cue, !!player?.bridge, frame.to, seconds);
    if (player && line) player = { ...player, cue: line };
    const base =
      player?.bridge && player.cue
        ? supportPose(
            player.cue,
            player.stroke ?? 0,
            player.left ? -1 : 1,
            frame.to,
          )
        : undefined;
    rest(base);
    const posing = palm(player, seconds, frame.to, base);
    // Down in the street nobody waits for the players.
    const passing = !!cars?.group.visible && lamps.visible;
    if (passing) cars?.update(seconds);
    animating =
      passing ||
      posing ||
      walking ||
      joking ||
      gone.active ||
      magic ||
      rain.size > 0;
    // The own body is made in time for the first gesture.
    if (detailed && player && !posing && !own) self.prepare(player.outfit);
    displayCue(
      player ? undefined : frame.to[0],
      player ? undefined : frame.strike,
      player?.cue,
      player?.stick,
    );
    debug(inspect, frame.to, balls);
    if (sun.castShadow) {
      if (light()) {
        if (!baked) {
          moving.visible = false;
          sun.shadow.needsUpdate = true;
          gpu.render(scene, camera);
          moving.visible = true;
          baked = true;
        }
      } else {
        const pose = JSON.stringify([player?.cue, player?.grip, others, own]);
        const key = `${frame.tick}/${frame.alpha}/${pose}`;
        if (key !== shadowKey || animating) sun.shadow.needsUpdate = true;
        shadowKey = key;
      }
    }
    // A fixed camera reuses the room. A moving one is cheaper drawn directly.
    if (magic) {
      cache.invalidate();
      still = 0;
      gpu.render(scene, camera);
      show?.restore();
    } else if (light() && ++still > 2) cache.draw(scene, camera, root, moving);
    else gpu.render(scene, camera);

    work.push(now);
    return balls.reduce((total, mesh) => total + Number(mesh.visible), 0);
  }
  function dispose() {
    const resources = new Set<T.Material | T.BufferGeometry | T.Texture>();
    for (const g of geometry.values()) resources.add(g);
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) {
        resources.add(o.geometry);
        for (const mat of Array.isArray(o.material)
          ? o.material
          : [o.material]) {
          if (mat.map) resources.add(mat.map);
          resources.add(mat);
        }
      }
    });
    for (const obj of resources) obj.dispose();
    show?.dispose();
    shop.dispose();
    studio.dispose();
    comic.dispose();
    sun.shadow.dispose();
    cache.dispose();
    display?.dispose();
    gpu.dispose();
  }
  function arm() {
    if (asked) return;
    asked = true;
    void import("./powers/show.js").then(
      ({ show: build }) => {
        show = build({
          gpu,
          scene,
          camera,
          sun,
          hemi,
          skin: (id) => comic.source(meshOf(id) as T.Mesh),
          speak: (...args) => spoken.speak?.(...args),
          calm: () => spoken.calm?.() ?? false,
          ready: () => {
            canvas.dataset.show = "ready";
          },
        });
      },
      () => {
        // The mode is played the same without them.
        asked = false;
      },
    );
  }
  const preview: DrawCue = (...args) => {
    display ??= showcase(gpu, m, studio);
    display.draw(...args);
  };
  return {
    preview,
    draw,
    // Every state of the table, drawn or not.
    follow: (balls: readonly Ball[]) => gone.follow(balls),
    // The GPU is still busy with earlier frames.
    get late() {
      return work.full(performance.now());
    },
    // A step or a change of hand is still under way.
    get animating() {
      return animating;
    },
    forecast,
    arm,
    rain(ids: number[]) {
      const now = performance.now();
      for (const [i, id] of ids.entries()) rain.set(id, now + 60 * i);
      for (const i of ids.keys()) spoken.speak?.("land", 0.45 + 0.06 * i, 0, 0);
    },
    // What earlier powers left, for this frame.
    traces(list: readonly (Trace | null | undefined)[]) {
      traces = list.filter((t): t is Trace => !!t);
    },
    witness: (frame: Frame) => show?.witness(frame),
    set speak(fn: Speak) {
      spoken.speak = fn;
    },
    set calm(fn: () => boolean) {
      spoken.calm = fn;
    },
    carry(ball?: { id: number; x: number; y: number; ok: boolean }) {
      carried = ball;
      marker.visible = !!ball;
      if (!ball) return;
      marker.position.set(ball.x, 0.002, -ball.y);
      marker.material.color.set(ball.ok ? 0x71efd0 : 0xff5a4d);
    },
    cloth(x: number, y: number) {
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera);
      const point = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0),
        new T.Vector3(),
      );
      return point && ray.ray.direction.y < -0.02
        ? ([point.x, -point.z] as const)
        : null;
    },
    ink,
    dispose,
    resize,
    view(index: number, near = 1, left = 0) {
      angle = index;
      zoom = near;
      aside = left;
      yaw = -0.32;
      pitch = 0.62;
      cameraPose();
    },
    orbit(x: number, y: number) {
      angle = 0;
      yaw -= x * 0.005;
      pitch = T.MathUtils.clamp(pitch + y * 0.005, 0.18, 1.49);
      cameraPose();
    },
    magnify(delta: number) {
      zoom = T.MathUtils.clamp(zoom * Math.exp(-delta * 0.001), 0.82, 4);
      cameraPose();
    },
    get modest() {
      return software;
    },
    // Detailed figures or the simple ones.
    figures(high: boolean) {
      detailed = high;
      canvas.dataset.figures = high ? "high" : "low";
    },
    graphics(value: Quality) {
      if ((value === "Bajo") !== (quality === "Bajo"))
        root.traverse((o) => {
          if (o instanceof T.Mesh)
            for (const one of [o.material].flat()) one.needsUpdate = true;
        });
      quality = value;
      emboss();
      detail = 1;
      paced = 0;
      resize();
    },
    // The table of another game, with its own balls.
    table() {
      const { id, radius } = bed.table;
      for (const mesh of balls) mesh.visible = false;
      const next = sets.get(id) ?? set();
      sets.set(id, next);
      ({ balls, rims } = next);
      swapped = false;
      for (const mesh of balls) comic.apply(mesh, look === "Cartoon");
      outlined();
      const size = radius / pool.radius;
      for (const shadow of shadows) shadow.scale.setScalar(size);
      marker.scale.setScalar(size);
      ink.clear(null);
      furnish(place);
      emboss();
      atmosphere();
      resize();
    },
    // Another set over the pool balls. Snooker and carom have their own.
    dress() {
      const skins: T.Material[] = [];
      for (const [i, mesh] of (sets.get(0)?.balls ?? []).entries()) {
        const old = comic.source(mesh) as T.MeshPhysicalMaterial,
          first = skins[twin(i)];
        const next = first ?? ballSkin(i, 0, worn.set);
        skins.push(next);
        comic.wear(mesh, next, look === "Cartoon");
        if (first) continue;
        comic.forget(old);
        old.map?.dispose();
        old.dispose();
      }
    },
    // Whether whoever plays has the yellow ball.
    exchange(on: boolean) {
      swapped = on;
    },
    // Another room with another table around the same balls.
    venue(id: string) {
      const next = venueAt(id);
      if (next === place) return;
      furnish(next);
      emboss();
      atmosphere();
      resize();
    },
    style(value: Look) {
      look = value;
      const flat = look === "Cartoon";
      // The effects have their own light in both looks.
      show?.aside(true);
      comic.apply(scene, flat);
      show?.aside(false);
      outlined();
      scene.environment = flat ? null : studio;
      gpu.toneMapping = flat ? T.NoToneMapping : T.ACESFilmicToneMapping;
      atmosphere();
      detail = 1;
      paced = 0;
      resize();
    },
    // Interval between two consecutive drawn frames, in milliseconds.
    pace(ms: number) {
      if (quality !== "Auto" || ms > 250) return;
      average += (Math.min(ms, 50) - average) * 0.05;
      if (++paced < 75 || average < 18.8 || detail <= 0.6) return;
      detail = Math.max(0.6, detail * 0.88);
      average = 16;
      paced = 0;
      resize();
    },
  };
}
