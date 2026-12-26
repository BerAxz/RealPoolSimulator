import * as T from "three";
import type { Palette } from "./materials.js";
import { Shapes } from "./shapes.js";
import { cue } from "./table.js";

// A single offscreen target shares the game context and the cue materials.
// Render only on reveal, choice or drag, never in the game loop.
export function showcase(gpu: T.WebGLRenderer, m: Palette, studio: T.Texture) {
  const scene = new T.Scene(),
    root = new T.Group();
  const show = cue(new Shapes(root, m));
  const key = new T.DirectionalLight(0xffefd8, 2.8);
  key.position.set(1, 3, 2);
  scene.add(root, key, new T.HemisphereLight(0xffffff, 0x98745a, 1.5));
  scene.environment = studio;
  const camera = new T.PerspectiveCamera(12, 5, 0.01, 5);
  const width = 800,
    height = 160;
  const target = new T.WebGLRenderTarget(width, height, {
    colorSpace: T.SRGBColorSpace,
  });
  const pixels = new Uint8Array(width * height * 4);
  const image = new ImageData(
    new Uint8ClampedArray(pixels.buffer),
    width,
    height,
  );
  const clear = new T.Color();
  return {
    draw(
      canvas: HTMLCanvasElement,
      index: number,
      roll: number,
      close: boolean,
    ) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const old = gpu.getRenderTarget(),
        alpha = gpu.getClearAlpha();
      gpu.getClearColor(clear);
      show(
        undefined,
        undefined,
        { center: [-0.735, 0, 0], direction: [-1, 0, 0] },
        index,
      );
      root.rotation.set(roll, 0, 0.115, "ZXY");
      const focus = close ? 0.365 : 0;
      camera.position.set(focus + 0.34, 0, close ? 0.83 : 1.55);
      camera.lookAt(focus, focus * 0.115, 0);
      try {
        gpu.setClearColor(0, 0);
        gpu.setRenderTarget(target);
        gpu.render(scene, camera);
        gpu.readRenderTargetPixels(target, 0, 0, width, height, pixels);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        ctx.putImageData(image, 0, 0);
      } finally {
        gpu.setRenderTarget(old);
        gpu.setClearColor(clear, alpha);
      }
    },
    dispose() {
      target.dispose();
      root.traverse((mesh) => {
        if (mesh instanceof T.Mesh) mesh.geometry.dispose();
      });
    },
  };
}
export type DrawCue = ReturnType<typeof showcase>["draw"];

export function bindPreview(
  canvas: HTMLCanvasElement,
  select: HTMLSelectElement,
  draw: DrawCue,
) {
  let roll = 0,
    close = true,
    seen = false,
    queued = false;
  const paint = () => {
    if (!seen || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (seen && canvas.offsetWidth)
        draw(canvas, select.selectedIndex, roll, close);
    });
  };
  new IntersectionObserver((entries) => {
    seen = entries.at(-1)?.isIntersecting ?? false;
    paint();
  }).observe(canvas);
  canvas.tabIndex = 0;
  canvas.role = "button";
  canvas.ariaLabel =
    "Taco 3D. Arrastra o usa las flechas para girar. Pulsa para cambiar el zoom.";
  canvas.className = "cue3d";
  const zoom = () => {
    close = !close;
    paint();
  };
  canvas.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") zoom();
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      roll += e.key === "ArrowLeft" ? -0.4 : 0.4;
      paint();
    } else return;
    e.preventDefault();
  };
  let start = 0,
    base = 0;
  canvas.onpointerdown = (e) => {
    start = e.clientX;
    base = roll;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    roll = base + (e.clientX - start) * 0.03;
    paint();
  };
  canvas.onpointerup = (e) => {
    if (
      canvas.hasPointerCapture(e.pointerId) &&
      Math.abs(e.clientX - start) < 4
    )
      zoom();
  };
  select.addEventListener("change", paint);
}
