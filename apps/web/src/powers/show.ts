import {
  leaning,
  type PowerKind,
  powers,
  standard,
  type Trace,
} from "@rps/physics";
import * as T from "three";
import { colorOf, worn } from "../balls.js";
import { bed, twin } from "../bed.js";
import type { Frame } from "../playback.js";
import { position } from "../transform.js";
import { fans } from "./fans.js";
import { fire } from "./fire.js";
import { giant } from "./giant.js";
import { hole } from "./hole.js";
import { ice } from "./ice.js";
import { type Act, type Sparks, sparks } from "./kit.js";
import { kraken } from "./kraken.js";
import { ninjas } from "./ninjas.js";
import { type Shards, shards } from "./shards.js";
import { type Smoke, smoke } from "./smoke.js";
import { tank } from "./tank.js";
import { thunder } from "./thunder.js";
import { tiger } from "./tiger.js";
import { slant, tilt } from "./tilt.js";
import type { Voice } from "./voice.js";

export type Speak = (name: Voice, wait: number, x: number, y: number) => void;
export type Tools = {
  root: T.Group;
  smoke: Smoke;
  shards: Shards;
  sparks: Sparks;
  speak: Speak;
  // A blow of the camera, or the level of a tremor that goes on.
  shake: (level: number, held?: boolean) => void;
  // The light that the power itself gives, for this frame.
  glow: (at: T.Vector3, color: number, level: number, height: number) => void;
  // Lights the whole room for an instant.
  flash: (level: number) => void;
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
  const air = smoke(),
    broken = shards(),
    chips = sparks();
  root.add(air.mesh, broken.root, chips.mesh);
  const lamp = new T.PointLight(0xff7a1e, 0, 2.6, 1.6);
  let blow = 0,
    tremor = 0,
    dim = 0,
    light = 0,
    clock = 0;
  const tools: Tools = {
    root,
    smoke: air,
    shards: broken,
    sparks: chips,
    speak,
    shake(level, held) {
      if (held) tremor = Math.max(tremor, level);
      else blow = Math.max(blow, level);
    },
    flash(level) {
      if (!calm()) light = Math.max(light, level);
    },
    glow(at, color, level, height) {
      lamp.position.set(at.x, at.y + height, at.z);
      lamp.color.set(color);
      lamp.intensity =
        level * (0.88 + 0.12 * Math.sin(clock * 31) * Math.sin(clock * 17));
    },
  };
  const cat = tiger(tools);
  // Each one in its own group, prepared apart from the others.
  const groups = {} as Record<PowerKind, T.Group>;
  const made: Partial<Record<PowerKind, Act>> = {};
  const makers: Record<PowerKind, (t: Tools) => Act> = {
    giant,
    tiger: () => cat,
    fire,
    ninjas,
    kraken,
    hole,
    ice,
    thunder,
    fans,
    tilt,
    tank,
  };
  function actOf(kind: PowerKind) {
    const ready = made[kind];
    if (ready) return ready;
    const group = new T.Group();
    root.add(group);
    groups[kind] = group;
    const act = makers[kind]({ ...tools, root: group });
    made[kind] = act;
    return act;
  }
  let gone = false,
    // Out of the scene until everything is compiled: otherwise the ordinary
    // frames would stop to wait for it.
    entered = false,
    hurry = false;
  const breath = () =>
    new Promise<void>((go) => requestAnimationFrame(() => setTimeout(go)));
  const compiled = async () => {
    // In one order or another, the programs of the driver say when they are.
    const all = gpu.info.programs as { isReady?: () => boolean }[] | null;
    for (let i = 0; i < 600 && !hurry && !gone; i++) {
      if (all?.every((p) => p.isReady?.() ?? true)) return;
      await new Promise((go) => setTimeout(go, 16));
    }
  };
  function enter() {
    if (entered || gone) return;
    entered = true;
    root.add(lamp);
    scene.add(root);
  }
  // One pixel of the canvas itself: another target would need other programs.
  function touch() {
    gpu.setScissor(0, 0, 1, 1);
    gpu.setScissorTest(true);
    gpu.render(scene, camera);
    gpu.setScissorTest(false);
  }
  // Everything is compiled and drawn once, out of sight and little by little,
  // as soon as it arrives. Otherwise the first stroke with a power would stop.
  async function prepare() {
    await cat.ready.catch(() => {});
    air.add({
      at: new T.Vector3(0, 0.5, 0),
      v: new T.Vector3(),
      size: 0.001,
      grow: 0.001,
      life: 0.01,
      fire: 1,
    });
    air.update(0, camera);
    chips.add(new T.Vector3(0, 1, 0), new T.Vector3(), 0, 0, 0.01);
    chips.update(0);
    const undo = broken.warm(skin(1));
    // One more lamp changes every material of the room. They are prepared with
    // it before it is there.
    const room = new T.Scene();
    room.environment = scene.environment;
    room.fog = scene.fog;
    room.traverseVisible = (each) => {
      scene.traverseVisible(each);
      each(lamp);
    };
    // One material at a time, so that the frames in between come out.
    const seen = new Set<T.Material>();
    const learn = async (from: T.Object3D) => {
      const meshes: T.Mesh[] = [];
      from.traverse((o) => {
        const { material } = o as Partial<T.Mesh>;
        if (!material) return;
        const all = [material].flat();
        if (all.every((m) => seen.has(m))) return;
        for (const m of all) seen.add(m);
        meshes.push(o as T.Mesh);
      });
      for (const mesh of meshes) {
        if (gone || hurry) return;
        const before = gpu.info.programs?.length;
        gpu.compile(mesh, camera, room);
        if (gpu.info.programs?.length !== before) {
          await compiled();
          await breath();
        }
      }
    };
    await learn(scene);
    await learn(root);
    for (const kind of powers) {
      await breath();
      if (gone || hurry) break;
      await actOf(kind).ready;
      await breath();
      await learn(groups[kind]);
    }
    await compiled();
    if (gone) return;
    enter();
    for (const kind of hurry ? [] : powers) {
      const back = actOf(kind).warm();
      const hidden = new Map<T.Object3D, boolean>();
      root.traverse((o) => {
        hidden.set(o, o.frustumCulled);
        o.frustumCulled = false;
      });
      touch();
      for (const [o, was] of hidden) o.frustumCulled = was;
      back();
      await breath();
      if (gone || hurry) break;
    }
    undo();
    if (!gone) ready();
  }
  void prepare();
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
  let remains: Trace[] = [],
    leans: ReturnType<typeof slant> | undefined;
  return {
    root,
    // What earlier powers left on the table.
    traces(list: Trace[]) {
      remains = list;
    },
    // How the table leans right now, if it does.
    get slant() {
      return leans;
    },
    // What happened since the last delivery, drawn or not.
    witness(frame: Frame) {
      for (const e of frame.events) {
        if (e.x !== undefined && e.y !== undefined) {
          const kind =
            e.type === "thaw"
              ? "ice"
              : e.type === "swat"
                ? "kraken"
                : e.type === "mine"
                  ? "tank"
                  : undefined;
          if (kind)
            actOf(kind).struck?.(
              position([e.x, e.y, e.z ?? bed.table.radius]),
              where.get(e.id) ?? new T.Quaternion(),
            );
        }
        if (e.type !== "burst" || e.x === undefined || e.y === undefined)
          continue;
        const at = position([e.x, e.y, e.z ?? bed.table.radius]);
        const white = frame.to[0];
        const push = new T.Vector3(),
          turn = where.get(e.id) ?? new T.Quaternion();
        const { power } = frame;
        // Every power has its own way of ending a ball. With few frames it may
        // be over by the time that they are told.
        const kind = power?.kind ?? playing;
        if (kind && actOf(kind).took?.(e.id, at, turn, skin(e.id))) continue;
        if (power?.kind === "tiger")
          push.set(power.v[0], 0, -power.v[1]).setLength(2.2);
        else if (white)
          push.set(e.x - white.p[0], 0, white.p[1] - e.y).setLength(1.6);
        broken.burst(at, turn, skin(e.id), colorOf(worn.set, twin(e.id)), push);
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
        // It cannot wait any longer.
        hurry = true;
        enter();
        const act = actOf(power.kind);
        // The same power again, played right after, starts over.
        if (playing !== power.kind || power.age < reached) {
          if (playing) actOf(playing).stop();
          act.begin();
          playing = power.kind;
        }
        reached = power.age;
        const age =
          Math.max(0, power.age - (frame.span ?? 1) * (1 - frame.alpha)) /
          standard.hz;
        act.update(power, age, white, seconds, meshOf);
        const { yaw } = power.marks[0] ?? {};
        leans =
          power.kind === "tilt" && yaw !== undefined
            ? slant(yaw, leaning(age))
            : undefined;
      } else if (playing) {
        actOf(playing).stop();
        playing = undefined;
        leans = undefined;
      }
      for (const t of remains)
        if (t.kind !== playing) {
          enter();
          actOf(t.kind).linger?.(t, meshOf);
        }
      const smoking = air.update(seconds, camera),
        falling = broken.update(seconds),
        flying = chips.update(seconds);
      let marked = false;
      for (const a of Object.values(made)) marked = a.rest(seconds) || marked;
      dim += ((playing ? 1 : 0) - dim) * (1 - Math.exp(-seconds * 4));
      if (dim < 0.004) dim = 0;
      blow *= Math.exp(-seconds * 5.5);
      if (blow < 0.004) blow = 0;
      light *= Math.exp(-seconds * 9);
      if (light < 0.01) light = 0;
      const active =
        !!playing ||
        smoking ||
        falling ||
        flying ||
        marked ||
        light > 0 ||
        dim > 0 ||
        blow > 0;
      if (!active) return false;
      // The room goes dark so that the light of the power is the one that counts.
      normal.sun = sun.intensity;
      normal.hemi = hemi.intensity;
      normal.environment = scene.environmentIntensity;
      sun.intensity *= 1 - 0.58 * dim + 0.7 * light;
      hemi.intensity *= 1 - 0.62 * dim + 3 * light;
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
      else if (entered) scene.add(root);
    },
    dispose() {
      gone = true;
      air.dispose();
      broken.dispose();
      chips.dispose();
      for (const a of Object.values(made)) a.dispose?.();
    },
  };
}
export type Show = ReturnType<typeof show>;
