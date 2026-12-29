import { type PowerKind, standard } from "@rps/physics";
import * as T from "three";
import { colorOf, worn } from "../balls.js";
import { bed, twin } from "../bed.js";
import type { Frame } from "../playback.js";
import { position } from "../transform.js";
import { giant } from "./giant.js";
import { type Shards, shards } from "./shards.js";
import { type Smoke, smoke } from "./smoke.js";
import { tiger } from "./tiger.js";
import type { Voice } from "./voice.js";

export type Speak = (name: Voice, wait: number, x: number, y: number) => void;
export type Tools = {
  root: T.Group;
  smoke: Smoke;
  shards: Shards;
  speak: Speak;
  // A blow of the camera, or the level of a tremor that goes on.
  shake: (level: number, held?: boolean) => void;
  // The light that the power itself gives, for this frame.
  glow: (at: T.Vector3, color: number, level: number, height: number) => void;
};
type Host = {
  gpu: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  sun: T.SpotLight;
  hemi: T.HemisphereLight;
  skin: (id: number) => T.Material;
  speak: Speak;
  // Whoever asks for less movement keeps the effects without the tremor.
  calm: () => boolean;
  ready: () => void;
};

// Draws the powers over what the engine has already decided. Nothing here
// moves a ball, breaks it or changes a point.
export function show({
  gpu,
  scene,
  camera,
  sun,
  hemi,
  skin,
  speak,
  calm,
  ready,
}: Host) {
  const root = new T.Group();
  scene.add(root);
  const air = smoke(),
    broken = shards();
  root.add(air.mesh, broken.root);
  const lamp = new T.PointLight(0xff7a1e, 0, 2.6, 1.6);
  let blow = 0,
    tremor = 0,
    dim = 0,
    clock = 0;
  const tools: Tools = {
    root,
    smoke: air,
    shards: broken,
    speak,
    shake(level, held) {
      if (held) tremor = Math.max(tremor, level);
      else blow = Math.max(blow, level);
    },
    glow(at, color, level, height) {
      lamp.position.set(at.x, at.y + height, at.z);
      lamp.color.set(color);
      lamp.intensity =
        level * (0.88 + 0.12 * Math.sin(clock * 31) * Math.sin(clock * 17));
    },
  };
  const acts = { giant: giant(tools), tiger: tiger(tools) };
  // Everything is drawn once, out of sight, as soon as it arrives. Otherwise
  // the first stroke with a power would stop to compile and to upload it.
  void acts.tiger.ready
    .catch(() => {})
    .then(async () => {
      // One more lamp changes every material of the room. It enters now, so
      // that all of them are prepared together and only once.
      root.add(lamp);
      air.add({
        at: new T.Vector3(0, 0.5, 0),
        v: new T.Vector3(),
        size: 0.001,
        grow: 0.001,
        life: 0.01,
        fire: 1,
      });
      air.update(0, camera);
      const undo = [acts.giant.warm(), acts.tiger.warm(), broken.warm(skin(1))];
      const hidden = new Map<T.Object3D, boolean>();
      root.traverse((o) => {
        hidden.set(o, o.frustumCulled);
        o.frustumCulled = false;
      });
      await gpu.compileAsync(scene, camera).catch(() => {});
      // On the canvas itself: another target would need other programs. Only
      // one pixel is touched, until the next frame.
      gpu.setScissor(0, 0, 1, 1);
      gpu.setScissorTest(true);
      gpu.render(scene, camera);
      gpu.setScissorTest(false);
      for (const [o, was] of hidden) o.frustumCulled = was;
      for (const back of undo) back();
      ready();
    });
  let playing: PowerKind | undefined,
    reached = 0;
  const normal = {
    exposure: gpu.toneMappingExposure,
    sun: 0,
    hemi: 0,
    environment: 0,
  };
  const pose = new T.Vector3(),
    turn = new T.Quaternion();
  let changed = false;
  const where = new Map<number, T.Quaternion>();
  return {
    root,
    // What happened since the last delivery, drawn or not.
    witness(frame: Frame) {
      for (const e of frame.events) {
        if (e.type !== "burst" || e.x === undefined || e.y === undefined)
          continue;
        const at = position([e.x, e.y, e.z ?? bed.table.radius]);
        const white = frame.to[0];
        const push = new T.Vector3();
        if (frame.power?.kind === "tiger") {
          const { v } = frame.power;
          push.set(v[0], 0, -v[1]).setLength(2.2);
          acts.tiger.took(at);
        } else if (white)
          push.set(e.x - white.p[0], 0, white.p[1] - e.y).setLength(1.6);
        broken.burst(
          at,
          where.get(e.id) ?? new T.Quaternion(),
          skin(e.id),
          colorOf(worn.set, twin(e.id)),
          push,
        );
        speak("shatter", 0, e.x, e.y);
        blow = Math.max(blow, 0.4);
        for (let i = 0; i < 7; i++)
          air.add({
            at,
            v: new T.Vector3()
              .randomDirection()
              .multiplyScalar(0.9)
              .setY(0.5 * Math.random()),
            size: 0.025,
            grow: 0.09,
            life: 0.7,
            fire: i < 3 ? 1 : 0,
            color: new T.Color(colorOf(worn.set, twin(e.id)))
              .lerp(new T.Color(0xffffff), 0.45)
              .getHex(),
          });
      }
    },
    // Returns whether there is something to draw.
    update(
      frame: Frame,
      seconds: number,
      meshOf: (id: number) => T.Object3D | undefined,
      inside: boolean,
    ) {
      clock += seconds;
      tremor = 0;
      lamp.intensity = 0;
      const { power } = frame,
        white = meshOf(0);
      for (const b of frame.to) {
        const mesh = meshOf(b.id);
        if (mesh?.visible) {
          const q = where.get(b.id);
          if (q) q.copy(mesh.quaternion);
          else where.set(b.id, mesh.quaternion.clone());
        }
      }
      if (power && white) {
        const act = acts[power.kind];
        // The same power again, played right after, starts over.
        if (playing !== power.kind || power.age < reached) {
          if (playing) acts[playing].stop();
          act.begin();
          playing = power.kind;
        }
        reached = power.age;
        const age =
          Math.max(0, power.age - (frame.span ?? 1) * (1 - frame.alpha)) /
          standard.hz;
        act.update(power, age, white, seconds);
      } else if (playing) {
        acts[playing].stop();
        playing = undefined;
      }
      const smoking = air.update(seconds, camera),
        falling = broken.update(seconds),
        marked = acts.giant.rest(seconds),
        scarred = acts.tiger.rest(seconds);
      dim += ((playing ? 1 : 0) - dim) * (1 - Math.exp(-seconds * 4));
      if (dim < 0.004) dim = 0;
      blow *= Math.exp(-seconds * 5.5);
      if (blow < 0.004) blow = 0;
      const active =
        !!playing ||
        smoking ||
        falling ||
        marked ||
        scarred ||
        dim > 0 ||
        blow > 0;
      if (!active) return false;
      // The room goes dark so that the light of the power is the one that counts.
      normal.sun = sun.intensity;
      normal.hemi = hemi.intensity;
      normal.environment = scene.environmentIntensity;
      sun.intensity *= 1 - 0.58 * dim;
      hemi.intensity *= 1 - 0.62 * dim;
      scene.environmentIntensity *= 1 - 0.55 * dim;
      changed = true;
      pose.copy(camera.position);
      turn.copy(camera.quaternion);
      const level = calm() ? 0 : blow + tremor;
      if (level > 0) {
        const t = clock * 34,
          k = level * (inside ? 0.012 : 0.02);
        camera.position.x += k * Math.sin(t * 1.13);
        camera.position.y += k * Math.sin(t * 1.57 + 1);
        camera.position.z += k * Math.sin(t * 0.97 + 2);
        camera.rotateZ(level * 0.007 * Math.sin(t * 1.31));
        camera.rotateX(level * 0.006 * Math.sin(t * 1.73));
      }
      return true;
    },
    // Leaves the room and the camera as they were, once drawn.
    restore() {
      if (!changed) return;
      changed = false;
      sun.intensity = normal.sun;
      hemi.intensity = normal.hemi;
      scene.environmentIntensity = normal.environment;
      camera.position.copy(pose);
      camera.quaternion.copy(turn);
    },
    // Out of the scene while its materials are changed.
    aside(out: boolean) {
      if (out) scene.remove(root);
      else scene.add(root);
    },
    dispose() {
      air.dispose();
      broken.dispose();
      acts.tiger.dispose();
    },
  };
}
export type Show = ReturnType<typeof show>;
