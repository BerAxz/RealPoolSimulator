import { backdrop } from "./backdrop.js";
import * as T from "three";
import { radius, halfLength } from "@rps/physics";
import { palette, ballSkin, reflections } from "./materials.js";
import { room } from "./room.js";
import { table, cue } from "./table.js";
import { Shapes } from "./shapes.js";
import { interpolate } from "./transform.js";
import { diagnostics } from "./diagnostics.js";
import type { Frame } from "./playback.js";

const presets = {
  Bajo: [0.75, 0, 20],
  Medio: [1, 1024, 32],
  Alto: [1.5, 2048, 48],
  Ultra: [2, 4096, 64],
} as const;
export type Quality = keyof typeof presets | "Auto";
export const angles = ["General", "Cenital", "Saque", "Tronera"] as const;
export function environment(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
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
  const scene = new T.Scene();
  scene.background = new T.Color(0x101616);
  scene.environment = reflections();
  scene.environmentIntensity = 0.52;
  const camera = new T.PerspectiveCamera(38, 1, 0.025, 22);
  const root = new T.Group();
  root.rotation.x = -Math.PI / 2;
  scene.add(root);
  const moving = new T.Group();
  const shadowRoot = new T.Group();
  shadowRoot.rotation.x = -Math.PI / 2;
  moving.add(shadowRoot);
  scene.add(moving);
  const cache = backdrop(gpu);
  const m = palette(),
    s = new Shapes(root, m);
  const lamps = room(s);
  table(s);
  const displayCue = cue(s);
  const debug = diagnostics(moving);
  const geometry = new Map<number, T.SphereGeometry>();
  const sphere = (steps: number) => {
    let g = geometry.get(steps);
    if (!g) {
      g = new T.SphereGeometry(radius, steps, steps / 2).rotateX(-0.52);
      geometry.set(steps, g);
    }
    return g;
  };
  const balls = Array.from({ length: 16 }, (_, i) => {
    const mesh = new T.Mesh(sphere(32), ballSkin(i));
    mesh.name = `ball-${i}`;
    mesh.castShadow = true;
    moving.add(mesh);
    return mesh;
  });
  const contact = new T.MeshBasicMaterial({
    map: m.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.87,
  });
  const shadows = balls.map(() =>
    s.plane(contact, 0, 0, 0.00012, 0.112, 0.112),
  );
  shadowRoot.add(...shadows);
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
    quality: Quality = "Auto";
  function cameraPose() {
    cache.invalidate();
    const overhead = angle === 1;
    camera.up.set(0, overhead ? 0 : 1, overhead ? -1 : 0);
    camera.fov =
      (2 *
        Math.atan(Math.max(overhead ? 0.33 : 0.304, 0.525 / aspect) / zoom) *
        180) /
      Math.PI;
    if (overhead) {
      camera.position.set(0, 3.25, 0);
      camera.lookAt(0, 0, 0);
    } else if (angle === 2) {
      camera.position.set(-halfLength - 0.47, 0.36, 0.18);
      camera.lookAt(0, 0.03, 0);
    } else if (angle === 3) {
      camera.position.set(-0.12, 0.41, -0.02);
      camera.lookAt(0, 0, -0.59);
    } else {
      const d = Math.min(
        3.86,
        3.12 / Math.abs(Math.cos(yaw) * Math.cos(pitch)),
      );
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * d,
        Math.sin(pitch) * d,
        Math.cos(yaw) * Math.cos(pitch) * d,
      );
      camera.lookAt(0, -0.085, 0);
    }
    lamps.visible = angle === 2 || angle === 3 || (pitch < 0.26 && angle === 0);
    camera.updateProjectionMatrix();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.aspect = aspect = w / h;
    const [cap, size, steps] =
      presets[quality === "Auto" ? (w < 800 ? "Medio" : "Alto") : quality];
    gpu.setPixelRatio(Math.min(cap, window.devicePixelRatio));
    gpu.setSize(w, h, false);
    sun.castShadow = gpu.shadowMap.enabled = size > 0;
    if (size && size !== sun.shadow.mapSize.width) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
    }
    for (const mesh of balls) mesh.geometry = sphere(steps);
    cameraPose();
  }
  resize();
  let lastCue: Frame["strike"];
  function draw(frame: Frame, inspect: boolean) {
    for (const mesh of balls) mesh.visible = false;
    for (const shadow of shadows) shadow.visible = false;
    for (const [i, b] of frame.to.entries()) {
      const mesh = balls[b.id],
        shadow = shadows[b.id],
        prev = frame.from[i];
      if (!mesh || !shadow || !prev) continue;
      interpolate(mesh, prev, b, frame.alpha);
      shadow.position.set(mesh.position.x, -mesh.position.z, 0.00012);
      shadow.visible =
        mesh.visible && b.state !== "FALLING" && b.state !== "POCKETED";
    }
    displayCue(frame.to[0], frame.strike);
    debug(inspect, frame.to, balls);
    // Auto retains live shadows when inspecting the idle table and reuses
    // the stationary shadow map during playback.
    const buffered =
      quality === "Bajo" ||
      (quality === "Auto" && frame.tick > 0 && !frame.rest);
    if (buffered) {
      if (frame.strike || lastCue) cache.invalidate();
      cache.draw(scene, camera, root, moving);
    } else {
      cache.invalidate();
      gpu.render(scene, camera);
    }
    lastCue = frame.strike;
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
    scene.environment?.dispose();
    sun.shadow.dispose();
    cache.dispose();
    gpu.dispose();
  }
  return {
    draw,
    dispose,
    resize,
    view(index: number) {
      angle = index;
      zoom = 1;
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
    graphics(value: Quality) {
      quality = value;
      resize();
    },
  };
}
