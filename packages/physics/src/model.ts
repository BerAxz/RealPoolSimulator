export type Vec = [number, number, number];
export type Quat = [number, number, number, number];
export type Ball = {
  id: number;
  p: Vec;
  v: Vec;
  w: Vec;
  q: Quat;
  state:
    | "REST"
    | "SPINNING"
    | "SLIDING"
    | "ROLLING"
    | "FALLING"
    | "AIRBORNE"
    | "OFF_TABLE"
    | "POCKETED";
  pocket: number | null;
};
export const version = "rps-physics-3";
export const radius = 0.028575,
  diameter = 2 * radius,
  gravity = 9.81;
export const standard = Object.freeze({
  mass: 0.1701,
  cueMass: 0.54,
  cueE: 0.73,
  ballE: 0.95,
  ballMu: 0.05,
  railE: 0.75,
  railMu: 0.14,
  jawE: 0.65,
  jawMu: 0.18,
  slide: 0.2,
  roll: 0.01,
  spin: 10,
  hz: 480,
  dynamic: 0,
  clothE: 0.6,
  endMass: 0.170097 / 30,
  linerE: 0.2,
  linerMu: 0.14,
});
export const experimental = Object.freeze({ ...standard, dynamic: 1 });
export type Profile = { [K in keyof typeof standard]: number };
export function profile(options: Partial<Profile> = {}): Profile {
  const p = { ...standard, ...options };
  for (const [k, v] of Object.entries(p)) {
    if (
      !Object.hasOwn(standard, k) ||
      !Number.isFinite(v) ||
      v < 0 ||
      v > (k === "hz" ? 1920 : k === "spin" ? 100 : 1)
    )
      throw new RangeError(k);
  }
  if (
    ![0, 1].includes(p.dynamic) ||
    p.clothE >= 1 ||
    p.endMass <= 0 ||
    p.endMass > p.cueMass ||
    p.mass < 0.1 ||
    p.cueMass < 0.1 ||
    ![120, 240, 480, 960, 1920].includes(p.hz)
  )
    throw new RangeError("mass/hz");
  return Object.freeze(p);
}
export const inertia = (p: Profile) => 0.4 * p.mass * radius ** 2;
export const zero = (): Vec => [0, 0, 0];
export const norm = ([x, y, z]: Vec) => Math.sqrt(x * x + y * y + z * z);
export const cross = ([x, y, z]: Vec, [a, b, c]: Vec): Vec => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
];
export const dot = ([x, y, z]: Vec, [a, b, c]: Vec) => x * a + y * b + z * c;
export const scale = ([x, y, z]: Vec, k: number): Vec => [k * x, k * y, k * z];
export const add = ([x, y, z]: Vec, [a, b, c]: Vec): Vec => [
  x + a,
  y + b,
  z + c,
];
export const sub = (a: Vec, b: Vec) => add(a, scale(b, -1));
export const energy = (b: Ball, p: Profile) =>
  0.5 * (p.mass * dot(b.v, b.v) + inertia(p) * dot(b.w, b.w));
export const inactive = (b: Ball) =>
  b.state === "OFF_TABLE" || b.state === "POCKETED";
export function classify(b: Ball): Ball["state"] {
  if (b.state === "OFF_TABLE") return "OFF_TABLE";
  if (b.pocket !== null) return b.state === "POCKETED" ? "POCKETED" : "FALLING";
  if (b.p[2] > radius || b.v[2] !== 0) return "AIRBORNE";
  if (
    Math.abs(b.v[0] - radius * b.w[1]) + Math.abs(b.v[1] + radius * b.w[0]) >
    1e-10
  )
    return "SLIDING";
  if (norm(b.v) > 1e-12) return "ROLLING";
  return Math.abs(b.w[2]) > 1e-12 ? "SPINNING" : "REST";
}
export function ball(
  id: number,
  x: number,
  y: number,
  v: Vec = zero(),
  w: Vec = zero(),
): Ball {
  const b: Ball = {
    id,
    p: [x, y, radius],
    v: [...v],
    w: [...w],
    q: [0, 0, 0, 1],
    pocket: null,
    state: "REST",
  };
  b.state = classify(b);
  return b;
}
export function rack(seed = 1) {
  const balls = [ball(0, -0.635, 0)];
  const ids = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  let s = seed >>> 0;
  function pick(group = 0) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const options = ids.filter((i) => !group || (group === 1 ? i < 8 : i > 8));
    const id = options[Math.floor((s / 2 ** 32) * options.length)];
    if (id === undefined) throw Error("rack");
    ids.splice(ids.indexOf(id), 1);
    return id;
  }
  const corners = [pick(1), pick(2)];
  if (s & 1) corners.reverse();
  const d = diameter + 1e-8;
  for (let row = 0; row < 5; row++)
    for (let col = 0; col <= row; col++) {
      const id =
        row === 2 && col === 1
          ? 8
          : row === 4 && (col === 0 || col === 4)
            ? corners.pop()
            : pick();
      if (id === undefined) throw Error("rack");
      balls.push(
        ball(id, 0.635 + (row * d * Math.sqrt(3)) / 2, d * (col - row / 2)),
      );
    }
  return balls;
}
