import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import {
  PhysicsWorld,
  ball,
  standard,
  gravity,
  norm,
  energy,
  diameter,
  version,
} from "@rps/physics";
import { rebound } from "../packages/physics/dist/impact.js";
import { advance } from "../packages/physics/dist/cloth.js";
const fixture = (name) =>
  JSON.parse(
    readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8"),
  );
const cut = fixture("cut"),
  shot = fixture("break"),
  ref = fixture("pooltool");
function measure(hz, runs) {
  const times = [];
  let duration = 0;
  for (let i = 0; i < runs; i++) {
    const w = PhysicsWorld.create({ hz }, shot.seed);
    w.applyCueStrike(shot.strike);
    while (!w.isAtRest() && w.tick < 60 * hz) {
      const start = performance.now();
      w.step();
      times.push((performance.now() - start) * 1000);
    }
    if (!w.isAtRest()) throw Error("timeout");
    duration += w.tick / hz;
  }
  times.sort((a, b) => a - b);
  const at = (p) => times[Math.ceil(times.length * p) - 1];
  const w = new PhysicsWorld(
    cut.balls.map((b) => ball(b.id, b.x, b.y, b.v, b.w)),
    { hz },
  );
  w.step(hz * cut.seconds);
  return {
    hz,
    ticks: times.length,
    p95us: at(0.95),
    p99us: at(0.99),
    maxUs: at(1),
    tickMsPerSimSecond: times.reduce((a, b) => a + b, 0) / 1000 / duration,
    cutXY: w.snapshot().balls[1].p.slice(0, 2),
  };
}
measure(480, 2);
const results = [240, 480, 960, 1920].map((hz) => measure(hz, 5));
const [x, y] = results.at(-1).cutXY;
for (const row of results)
  row.cutErrorUm = Math.hypot(row.cutXY[0] - x, row.cutXY[1] - y) * 1e6;
const cushion = ref.cushion.map(
  ({ input: [x, y, s], output: [vx, vy, wx, wy, wz] }) => {
    const b = ball(0, 0, 0, [x, y, 0], [0, 0, s]);
    rebound(b, [0, -1, 0], standard, "rail");
    return {
      input: [x, y, s],
      angleDeg:
        (Math.abs(Math.atan2(vx, -vy) - Math.atan2(b.v[0], -b.v[1])) * 180) /
        Math.PI,
      speedPct: 100 * Math.abs(norm(b.v) / Math.hypot(vx, vy) - 1),
      spinRadSec: norm([b.w[0] - wx, b.w[1] - wy, b.w[2] - wz]),
    };
  },
);
const central = new PhysicsWorld([ball(0, 0, 0)]);
central.applyCueStrike({ cueSpeedMps: 3, azimuthRad: 0 });
const analyticSpeed =
  ((1 + standard.cueE) * standard.cueMass * 3) /
  (standard.mass + standard.cueMass);
const speed = central.snapshot().balls[0].v[0];
const slide = ball(0, 0, 0, [1, 0, 0]);
const t = 2 / (7 * gravity * standard.slide);
advance(slide, t, standard);
const slipError = Math.abs(
  slide.p[0] - (t - (gravity * standard.slide * t * t) / 2),
);
const cloth = new PhysicsWorld([ball(0, 0, 0, [1, 0, 0])]);
cloth.step(192);
const clothError = Math.abs(cloth.snapshot().balls[0].p[0] - ref.cloth[0][0]);
const ideal = new PhysicsWorld(
  [ball(0, -0.15, 0, [2, 0, 0]), ball(1, 0, diameter / 2)],
  { ballE: 1, ballMu: 0, slide: 0, roll: 0, spin: 0 },
);
ideal.step(48);
const [a, b] = ideal.snapshot().balls;
const energyError = Math.abs(
  (energy(a, standard) + energy(b, standard)) / (2 * standard.mass) - 1,
);
console.log(
  JSON.stringify(
    {
      version,
      node: process.version,
      cpu: cpus()[0].model,
      results,
      cushion,
      speed,
      analyticSpeed,
      energyError,
      slipError,
      clothError,
    },
    null,
    2,
  ),
);
