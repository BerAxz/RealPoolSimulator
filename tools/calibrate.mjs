// Offline only. All input is SI, with observations indexed from the release.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ball, PhysicsWorld, version, experimental } from "@rps/physics";
import assert from "node:assert/strict";
const [
  ,
  ,
  file = "fixtures/calibration/synthetic.json",
  out = "lab-output/calibration",
] = process.argv;
const data = JSON.parse(readFileSync(file, "utf8"));
const profile = { ...experimental, ...data.profile };
assert(
  data.schema === 1 &&
    ["analytic", "measured"].includes(data.source) &&
    data.conditions,
);
assert(data.shots.length > 1 && data.shots.length <= 256);
const fields = ["p", "v", "w"];
const ids = new Set();
const signals = new Set();
const checkVec = (a) =>
  Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
for (const shot of data.shots) {
  assert(
    typeof shot.id === "string" &&
      !ids.has(shot.id) &&
      ["fit", "validation"].includes(shot.split),
  );
  ids.add(shot.id);
  if (shot.csv) {
    const [header, ...rows] = readFileSync(
      join(dirname(file), shot.csv),
      "utf8",
    )
      .trim()
      .split(/\r?\n/);
    assert.equal(header, "time,id,x,y,z,vx,vy,vz,wx,wy,wz");
    shot.samples = rows.map((row) => {
      const items = row.split(",");
      assert(items.length === 11 && items.every((s) => s.trim() !== ""));
      const v = items.map(Number);
      return {
        time: v[0],
        id: v[1],
        p: v.slice(2, 5),
        v: v.slice(5, 8),
        w: v.slice(8),
      };
    });
  }
  assert(shot.samples.length && shot.samples.length <= 100000);
  const seen = new Set();
  for (const s of shot.samples) {
    assert(
      Number.isFinite(s.time) &&
        s.time >= 0 &&
        s.time <= 120 &&
        Number.isInteger(s.id),
    );
    const key = JSON.stringify([s.time, s.id]);
    assert(!seen.has(key));
    seen.add(key);
    for (const f of fields)
      if (s[f] !== undefined || f === "p") {
        assert(checkVec(s[f]));
        assert(Number.isFinite(data.sigma[f]) && data.sigma[f] > 0);
      }
  }
  shot.samples.sort((a, b) => a.time - b.time || a.id - b.id);
  const signal = JSON.stringify(shot.samples.map((s) => [s.time, s.id, s.p]));
  assert(!signals.has(signal), "Trayectoria duplicada");
  signals.add(signal);
}
const fit = data.shots.filter((s) => s.split === "fit"),
  hold = data.shots.filter((s) => s.split === "validation");
assert(fit.length && hold.length);
const distance = (u, v) => Math.hypot(...u.map((x, i) => x - v[i]));
function run(shot, params) {
  const world = new PhysicsWorld(
    shot.balls.map((b) => ball(b.id, b.x, b.y, b.v, b.w)),
    params,
  );
  if (shot.strike) world.applyCueStrike(shot.strike);
  let left = world.snapshot(),
    right = left;
  const rows = [],
    tracks = new Map();
  let cost = 0,
    terms = 0;
  for (const s of shot.samples) {
    const target = s.time * params.hz;
    if (target > right.tick) {
      const lo = Math.floor(target);
      world.step(lo - world.tick);
      left = world.snapshot();
      if (lo < target) world.step();
      right = world.snapshot();
      world.drainEvents();
    }
    const low = left.balls.find((b) => b.id === s.id),
      high = right.balls.find((b) => b.id === s.id);
    assert(low && high);
    const row = { time: s.time, id: s.id };
    for (const f of fields) {
      if (!s[f]) continue;
      const predicted = low[f].map(
        (x, i) => x + (high[f][i] - x) * (target - left.tick),
      );
      row[f] = distance(s[f], predicted);
      cost += (row[f] / data.sigma[f]) ** 2;
      terms += 3;
      if (f === "p") {
        const path = tracks.get(s.id) ?? {
          observedM: 0,
          computedM: 0,
          last: s.p,
          lastComputed: predicted,
        };
        path.observedM += distance(path.last, s.p);
        path.computedM += distance(path.lastComputed, predicted);
        path.last = s.p;
        path.lastComputed = predicted;
        path.endErrorM = row.p;
        tracks.set(s.id, path);
      }
    }
    rows.push(row);
  }
  const travel = Array.from(tracks, ([id, t]) => {
    const toleranceM = Math.max(0.03, 0.05 * t.observedM);
    const errorM = Math.abs(t.computedM - t.observedM);
    return {
      id,
      observedM: t.observedM,
      computedM: t.computedM,
      errorM,
      endErrorM: t.endErrorM,
      toleranceM,
      within: errorM <= toleranceM,
    };
  });
  return {
    id: shot.id,
    split: shot.split,
    weightedMSE: cost / terms,
    travel,
    rows,
  };
}
function stats(results) {
  const rows = results.flatMap((r) => r.rows);
  const summary = {};
  for (const f of fields) {
    const a = rows
      .map((s) => s[f])
      .filter(Number.isFinite)
      .sort((x, y) => x - y);
    if (a.length)
      summary[f] = {
        n: a.length,
        rms: Math.sqrt(a.reduce((sum, x) => sum + x * x, 0) / a.length),
        median: a[Math.ceil(0.5 * a.length) - 1],
        p95: a[Math.ceil(0.95 * a.length) - 1],
        max: a.at(-1),
      };
  }
  return summary;
}
const objective = (p) =>
  fit.reduce((s, x) => s + run(x, p).weightedMSE, 0) / fit.length;
const before = { ...profile };
const ranges = Object.entries(data.fit);
assert(ranges.length > 0);
let score = objective(profile);
const history = [score];
for (let pass = 0; pass < 10; pass++) {
  for (const [k, [low, high]] of ranges) {
    assert(
      Object.hasOwn(experimental, k) &&
        !["hz", "dynamic"].includes(k) &&
        Number.isFinite(low) &&
        Number.isFinite(high) &&
        low < high &&
        profile[k] >= low &&
        profile[k] <= high,
    );
    const center = profile[k],
      step = (high - low) / (8 * 2 ** pass);
    for (let i = -8; i <= 8; i++) {
      const candidate = center + step * i;
      if (!i || candidate < low || candidate > high) continue;
      const value = objective({ ...profile, [k]: candidate });
      if (value < score) {
        score = value;
        profile[k] = candidate;
      }
    }
  }
  history.push(score);
}
const train = fit.map((x) => run(x, profile));
const validation = hold.map((x) => run(x, profile));
const report = {
  version,
  source: data.source,
  conditions: data.conditions,
  sigma: data.sigma,
  fit: data.fit,
  before,
  profile,
  history,
  train: stats(train),
  validationBefore: stats(hold.map((x) => run(x, before))),
  validation: stats(validation),
};
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "report.json"),
  JSON.stringify({ ...report, results: [...train, ...validation] }, null, 2),
);
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 590"><rect width="880" height="590" fill="#10252b"/><g fill="#f5fffc" font-family="sans-serif"><text x="36" y="34" font-size="20">Validación · ${data.source} · error absoluto frente al tiempo</text>`,
];
for (const [i, f] of fields.entries()) {
  const stats = report.validation[f];
  if (!stats) continue;
  const base = 186 + 175 * i,
    max = stats.max || 1;
  const span = Math.max(...validation.map((v) => v.rows.at(-1).time)) || 1;
  svg.push(
    `<text x="36" y="${base - 120}">${["Posición (m)", "Velocidad (m/s)", "Giro (rad/s)"][i]} · máximo ${stats.max.toPrecision(4)}</text><path d="M40 ${base - 107}V${base}H840" stroke="#719398" fill="none"/><text x="40" y="${base + 17}">0 s</text><text x="770" y="${base + 17}">${span} s</text>`,
  );
  for (const [j, v] of validation.entries())
    for (const { id } of v.travel) {
      const points = v.rows
        .filter((r) => r.id === id && r[f] !== undefined)
        .map((r) =>
          [40 + (800 * r.time) / span, base - (105 * r[f]) / max].join(","),
        );
      svg.push(
        `<polyline fill="none" stroke="hsl(${(150 + 73 * j + 21 * id) % 360},80%,70%)" stroke-width="2" points="${points.join(" ")}"><title>Serie ${j + 1} · bola ${id}</title></polyline>`,
      );
    }
}
writeFileSync(join(out, "errors.svg"), `${svg.join("\n")}</g></svg>`);
console.log(JSON.stringify(report, null, 2));
