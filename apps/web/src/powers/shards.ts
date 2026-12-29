import * as T from "three";
import { bed } from "../bed.js";

// A ball in pieces. The sphere is cut once into irregular fragments that keep
// its texture outside and show the resin inside, so each one is recognisable
// as part of the ball that was there.
const pieces = 11;
function random(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
function cut() {
  const next = random(77);
  // Spread over the sphere, then moved so that no two pieces are alike.
  const seeds = Array.from({ length: pieces }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / pieces,
      a = i * 2.39996,
      r = Math.sqrt(1 - y * y);
    return new T.Vector3(
      r * Math.cos(a) + 0.5 * (next() - 0.5),
      y + 0.5 * (next() - 0.5),
      r * Math.sin(a) + 0.5 * (next() - 0.5),
    ).normalize();
  });
  const ball = new T.SphereGeometry(1, 72, 40).toNonIndexed(),
    p = ball.getAttribute("position"),
    uv = ball.getAttribute("uv");
  const own = seeds.map(() => ({
    position: [] as number[],
    normal: [] as number[],
    uv: [] as number[],
    edges: new Map<string, [T.Vector3, T.Vector3]>(),
  }));
  const v = [new T.Vector3(), new T.Vector3(), new T.Vector3()] as const;
  const key = (a: T.Vector3) =>
    `${Math.round(a.x * 1e4)},${Math.round(a.y * 1e4)},${Math.round(a.z * 1e4)}`;
  for (let i = 0; i < p.count; i += 3) {
    for (const k of [0, 1, 2] as const) v[k].fromBufferAttribute(p, i + k);
    const middle = v[0].clone().add(v[1]).add(v[2]).normalize();
    let near = 0,
      best = -2;
    for (const [n, s] of seeds.entries()) {
      const d = s.dot(middle);
      if (d > best) {
        best = d;
        near = n;
      }
    }
    const piece = own[near];
    if (!piece || v[0].equals(v[1]) || v[1].equals(v[2]) || v[2].equals(v[0]))
      continue;
    for (const k of [0, 1, 2] as const) {
      piece.position.push(...v[k].toArray());
      piece.normal.push(...v[k].toArray());
      piece.uv.push(uv.getX(i + k), uv.getY(i + k));
      const a = v[k],
        b = v[((k + 1) % 3) as 0 | 1 | 2],
        back = `${key(b)}|${key(a)}`;
      // An edge used twice is inside the piece.
      if (!piece.edges.delete(back))
        piece.edges.set(`${key(a)}|${key(b)}`, [a.clone(), b.clone()]);
    }
  }
  ball.dispose();
  return own.map((piece, n) => {
    const seed = seeds[n] as T.Vector3,
      skin = piece.position.length / 3;
    // Broken faces run from the rim to a rough point near the centre.
    const core = seed.clone().multiplyScalar(0.12 + 0.2 * next());
    const a = new T.Vector3(),
      b = new T.Vector3();
    // The break is rough, not folded: neighbours share part of their slope.
    const slopes = new Map<string, T.Vector3>();
    const face = (x: T.Vector3, y: T.Vector3, z: T.Vector3) => {
      const n = a.subVectors(y, x).cross(b.subVectors(z, x)).normalize();
      for (const q of [x, y, z]) {
        piece.position.push(...q.toArray());
        piece.normal.push(...n.toArray());
        piece.uv.push(0, 0);
        const slope = slopes.get(key(q));
        if (slope) slope.add(n);
        else slopes.set(key(q), n.clone());
      }
    };
    for (const [from, to] of piece.edges.values()) {
      const rough = (q: T.Vector3) => {
        const h = Math.sin(q.x * 31 + q.y * 57 + q.z * 43);
        return q
          .clone()
          .lerp(core, 0.5)
          .multiplyScalar(1 + 0.13 * h);
      };
      const m = rough(from),
        l = rough(to);
      face(to, from, m);
      face(to, m, l);
      face(l, m, core);
    }
    for (let i = 3 * skin; i < piece.position.length; i += 3) {
      const at = a.fromArray(piece.position, i);
      const slope = slopes.get(key(at));
      if (slope)
        b.fromArray(piece.normal, i)
          .multiplyScalar(0.25)
          .add(slope.clone().normalize())
          .normalize()
          .toArray(piece.normal, i);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(piece.position, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(piece.normal, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(piece.uv, 2));
    g.addGroup(0, skin, 0);
    g.addGroup(skin, piece.position.length / 3 - skin, 1);
    // Turned about its own middle.
    const centre = seed.clone().multiplyScalar(0.62);
    g.translate(-centre.x, -centre.y, -centre.z);
    return { geometry: g, centre };
  });
}
type Flying = {
  mesh: T.Mesh;
  v: T.Vector3;
  w: T.Vector3;
  age: number;
  life: number;
  core: T.MeshStandardMaterial;
  big: number;
};
export function shards() {
  const root = new T.Group();
  let parts: ReturnType<typeof cut> | undefined;
  const live: Flying[] = [];
  return {
    root,
    // Cuts the ball and leaves a piece out of sight for the first drawing.
    warm(skin: T.Material) {
      parts ??= cut();
      const core = new T.MeshStandardMaterial({ emissive: 0xff6a1c });
      const all = parts.map(({ geometry }) => {
        const mesh = new T.Mesh(geometry, [skin, core]);
        mesh.scale.setScalar(0.001);
        root.add(mesh);
        return mesh;
      });
      return () => {
        for (const mesh of all) root.remove(mesh);
        core.dispose();
      };
    },
    get active() {
      return live.length > 0;
    },
    // `push` is the way of the blow, in metres per second.
    burst(
      at: T.Vector3,
      turn: T.Quaternion,
      skin: T.Material,
      color: T.ColorRepresentation,
      push: T.Vector3,
      // What the broken faces shine with, and its size in balls.
      hot = 0xff6a1c,
      big = 1,
    ) {
      parts ??= cut();
      const { radius } = bed.table;
      const core = new T.MeshStandardMaterial({
        color: new T.Color(color).lerp(new T.Color(0xfff1d8), 0.3),
        roughness: 0.62,
        emissive: hot,
        emissiveIntensity: 2.4,
      });
      for (const { geometry, centre } of parts) {
        const mesh = new T.Mesh(geometry, [skin, core]);
        mesh.scale.setScalar(radius * big);
        const out = centre.clone().applyQuaternion(turn);
        mesh.position.copy(at).addScaledVector(out, radius * big);
        mesh.quaternion.copy(turn);
        root.add(mesh);
        live.push({
          mesh,
          core,
          big,
          v: out
            .multiplyScalar(1.1 + 1.6 * Math.random())
            .addScaledVector(push, 0.35 + 0.5 * Math.random())
            .add(new T.Vector3(0, 0.7 + 1.5 * Math.random(), 0)),
          w: new T.Vector3()
            .randomDirection()
            .multiplyScalar(8 + 22 * Math.random()),
          age: 0,
          life: 2.4 + 1.2 * Math.random(),
        });
      }
    },
    update(seconds: number) {
      const turn = new T.Quaternion();
      const { halfLength, halfWidth, radius, railTop } = bed.table;
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i] as Flying;
        s.age += seconds;
        const { mesh, v, w } = s;
        v.y -= 9.81 * seconds;
        mesh.position.addScaledVector(v, seconds);
        const over =
          Math.abs(mesh.position.x) < halfLength &&
          Math.abs(mesh.position.z) < halfWidth;
        const wood =
          Math.abs(mesh.position.x) < bed.borderX &&
          Math.abs(mesh.position.z) < bed.borderY;
        const ground = (over ? 0 : wood ? railTop : bed.floor) + 0.3 * radius;
        if (mesh.position.y < ground && v.y < 0) {
          mesh.position.y = ground;
          v.y = v.y < -0.4 ? -0.34 * v.y : 0;
          v.x *= 0.6;
          v.z *= 0.6;
          w.multiplyScalar(0.5);
        }
        const angle = w.length() * seconds;
        if (angle > 1e-5)
          mesh.quaternion.premultiply(
            turn.setFromAxisAngle(w.clone().normalize(), angle),
          );
        s.core.emissiveIntensity = 2.4 * Math.max(0, 1 - s.age / 0.9) ** 2;
        const left = Math.min(1, (s.life - s.age) / 0.35);
        mesh.scale.setScalar(radius * s.big * Math.max(0.001, left));
        if (s.age < s.life) continue;
        root.remove(mesh);
        live.splice(i, 1);
        if (!live.some((o) => o.core === s.core)) s.core.dispose();
      }
      return live.length > 0;
    },
    dispose() {
      for (const { geometry } of parts ?? []) geometry.dispose();
      for (const { core } of live) core.dispose();
    },
  };
}
export type Shards = ReturnType<typeof shards>;
