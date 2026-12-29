import * as T from "three";
import type { Part } from "./figure/public.js";
import { random } from "./materials.js";

// The public of the arena. Everybody of a stand ends in one mesh, with the
// colours in the vertices.
type Piece = {
  part: Part;
  position: Int16Array;
  normal: Int8Array;
  index: Uint16Array;
};
type Header = {
  // How far each pose leans, and the styles of the heads.
  leans: number[];
  styles: string[];
  // Units in each metre.
  scale: number;
  pieces: { key: string; part: Part; v: number; i: number }[];
};
export type Cast = {
  leans: readonly number[];
  styles: readonly string[];
  scale: number;
  pieces: (key: string) => readonly Piece[];
};
// The file of tools/crowd.mjs: a header, places, corners and normals.
export function read(file: ArrayBuffer): Cast {
  const [long = 0] = new Uint32Array(file, 0, 1);
  const { leans, styles, scale, pieces } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(file, 4, long)),
  ) as Header;
  const v = pieces.reduce((n, p) => n + p.v, 0),
    i = pieces.reduce((n, p) => n + p.i, 0);
  let place = 4 + long,
    corner = place + v * 6,
    out = corner + i * 2;
  const made = new Map<string, Piece[]>();
  for (const p of pieces) {
    const list = made.get(p.key) ?? [];
    made.set(p.key, list);
    list.push({
      part: p.part,
      position: new Int16Array(file, place, p.v * 3),
      index: new Uint16Array(file, corner, p.i),
      normal: new Int8Array(file, out, p.v * 3),
    });
    place += p.v * 6;
    corner += p.i * 2;
    out += p.v * 3;
  }
  return { leans, styles, scale, pieces: (key) => made.get(key) ?? [] };
}

const skins = [0xf0c3a0, 0xe0ac86, 0xc78d64, 0x9c6540, 0x6e442b, 0x4d2f20],
  hairs = [
    0x17110d, 0x2b1a11, 0x4b2d1a, 0x7a4d2a, 0xb98f56, 0x8d8a86, 0x5a2414,
  ],
  tops = [
    0x27406e, 0x8c2836, 0x2f3338, 0xd8d2c4, 0x2f6a58, 0x6b7f94, 0xb9793a,
    0x4a3763, 0x9aa58a, 0x1f2a3a, 0xc9b28a, 0x7a3b2a,
  ],
  bottoms = [0x1b2230, 0x2a2c30, 0x3b4a63, 0x51463a, 0x15171b];
export type Seat = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  // 0 the nearest: the others need less detail.
  row: number;
  empty: boolean;
};
// Everybody of a stand in one geometry.
export function crowd(cast: Cast, seats: readonly Seat[], seed: number) {
  const rand = random(seed);
  const pick = <V>(list: readonly V[]) =>
    list[Math.floor(rand() * list.length)] as V;
  type Copy = { piece: Piece; m: T.Matrix4; color: T.Color };
  const copies: Copy[] = [];
  let vertices = 0,
    corners = 0,
    before = -1;
  const place = new T.Matrix4(),
    turn = new T.Matrix4(),
    up = new T.Vector3(0, 0, 1);
  for (const { x, y, z, yaw, row, empty } of seats) {
    if (empty) continue;
    const near = ["near", "far"][row] ?? "back";
    let n = Math.floor(rand() * cast.leans.length);
    // Two neighbours never sit alike, and few lift their arms.
    if (n === before || (n === 5 && rand() < 0.6)) n = (n + 1) % 3;
    before = n;
    const lean = cast.leans[n] ?? 0,
      sleeves = rand() < 0.62,
      style = pick(cast.styles),
      big = 0.94 + 0.12 * rand();
    const colors: Record<Part, T.Color> = {
      skin: new T.Color(pick(skins)),
      top: new T.Color(pick(tops)),
      legs: new T.Color(pick(bottoms)),
      shoes: new T.Color(pick([0x17181a, 0xd8d6d0, 0x4a2f1f])),
      hair: new T.Color(pick(hairs)),
      white: new T.Color(0xf2efe8),
      dark: new T.Color(0x120d0b),
      cap: new T.Color(pick([0x1b3f8f, 0xa32030, 0x1c1d20, 0xe5e0d5])),
    };
    const at = place
      .clone()
      .makeRotationAxis(up, yaw + 0.1 * (rand() - 0.5))
      .scale(new T.Vector3(big, big * (0.95 + 0.14 * rand()), big))
      .setPosition(x, y, z);
    const add = (pieces: readonly Piece[], m: T.Matrix4) => {
      for (const piece of pieces) {
        copies.push({ piece, m, color: colors[piece.part] });
        vertices += piece.position.length / 3;
        corners += piece.index.length;
      }
    };
    add(cast.pieces(`body${n}${sleeves ? "" : "/short"}/${near}`), at);
    // The head follows the game, each in its own way.
    const lift = new T.Matrix4()
      .makeTranslation(lean + 0.02, 0, 1.205 - 0.22 * lean)
      .multiply(turn.makeRotationZ(0.5 * (rand() - 0.5)))
      .multiply(new T.Matrix4().makeRotationY(0.12 + 0.12 * rand()))
      .multiply(new T.Matrix4().makeRotationX(0.18 * (rand() - 0.5)))
      .scale(new T.Vector3(1.07, 1.07, 1.07));
    add(cast.pieces(`${style}/${near}`), at.clone().multiply(lift));
  }
  const position = new Float32Array(vertices * 3),
    normal = new Int8Array(vertices * 3),
    color = new Uint8Array(vertices * 3),
    index = new Uint32Array(corners);
  const v = new T.Vector3(),
    n = new T.Vector3(),
    nm = new T.Matrix3();
  let a = 0,
    b = 0;
  for (const { piece, m, color: c } of copies) {
    nm.getNormalMatrix(m);
    const base = a / 3;
    for (let i = 0; i < piece.position.length; i += 3) {
      v.fromArray(piece.position, i).divideScalar(cast.scale);
      // Legs and laps are in the shade of what is above and in front of them.
      const high =
        v.z + (piece.part === "legs" || piece.part === "shoes" ? 0 : 0.2);
      n.fromArray(piece.normal, i).normalize();
      const dim =
        (piece.part === "legs" || piece.part === "shoes"
          ? 0.35 + 0.65 * Math.min(1, high / 0.62)
          : 1) *
        (0.8 + 0.2 * n.z);
      v.applyMatrix4(m).toArray(position, a);
      n.applyMatrix3(nm).normalize();
      normal[a] = n.x * 127;
      normal[a + 1] = n.y * 127;
      normal[a + 2] = n.z * 127;
      // In the space in which the shader works.
      color[a] = 255 * c.r * dim;
      color[a + 1] = 255 * c.g * dim;
      color[a + 2] = 255 * c.b * dim;
      a += 3;
    }
    for (const i of piece.index) index[b++] = base + i;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(position, 3));
  g.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  g.setAttribute("color", new T.BufferAttribute(color, 3, true));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
