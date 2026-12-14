import { PhysicsWorld, ball, segments, diameter } from "@rps/physics";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { join } from "node:path";

const {
  values: flags,
  positionals: [file = "fixtures/break.json"],
} = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(
    ["speed", "angle", "side", "height", "hz", "seconds", "stride", "out"].map(
      (k) => [k, { type: "string" }],
    ),
  ),
});
const input = JSON.parse(readFileSync(file, "utf8"));
const profile = { ...input.profile };
if (flags.hz) profile.hz = Number(flags.hz);
const world = input.balls
  ? new PhysicsWorld(
      input.balls.map((b) => ball(b.id, b.x, b.y, b.v, b.w)),
      profile,
    )
  : PhysicsWorld.create(profile, input.seed);
const { hz } = world.profile;
const stride = Number(flags.stride ?? 8),
  limit = Math.round(Number(flags.seconds ?? input.seconds ?? 60) * hz);
if (
  !Number.isInteger(stride) ||
  stride < 1 ||
  !Number.isInteger(limit) ||
  limit < 1 ||
  limit > 120 * hz
)
  throw RangeError("stride >= 1, 0 < seconds <= 120");
const initial = world.snapshot();
const strike = { ...input.strike };
for (const [key, field] of Object.entries({
  speed: "cueSpeedMps",
  angle: "azimuthRad",
  side: "tipOffsetXMeter",
  height: "tipOffsetZMeter",
}))
  if (flags[key] !== undefined) strike[field] = Number(flags[key]);
if (Object.keys(strike).length) world.applyCueStrike(strike);
const events = [],
  samples = [];
function record() {
  const { tick, balls } = world.snapshot();
  samples.push({ tick, balls });
}
events.push(...world.drainEvents());
record();
while (!world.isAtRest() && world.tick < limit) {
  world.step();
  const batch = world.drainEvents();
  events.push(...batch);
  if (
    batch.length ||
    world.tick % stride === 0 ||
    world.tick === limit ||
    world.isAtRest()
  )
    record();
}
const final = world.snapshot(),
  out = flags.out ?? "lab-output";
mkdirSync(out, { recursive: true });
function save(name, content) {
  writeFileSync(join(out, name), content);
}
save(
  "shot.json",
  JSON.stringify({
    initial,
    strike,
    events,
    samples,
    final,
    atRest: world.isAtRest(),
  }),
);
const lines = ["tick,seconds,id,state,x,y,z,vx,vy,vz,wx,wy,wz,qx,qy,qz,qw"];
for (const { tick, balls } of samples)
  for (const b of balls)
    lines.push(
      [tick, tick / hz, b.id, b.state, ...b.p, ...b.v, ...b.w, ...b.q].join(
        ",",
      ),
    );
save("trajectory.csv", `${lines.join("\n")}\n`);

// Orthographic diagnostic plot from samples, in millimetres.
const xy = (p) =>
  [1000 * p[0], -1000 * p[1]].map((n) => n.toFixed(2)).join(",");
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1450 -840 2900 1680"><title>Trayectorias XY en milímetros</title><rect x="-1450" y="-840" width="2900" height="1680" fill="#092526"/>',
];
for (const s of segments)
  svg.push(
    `<polyline points="${xy(s.a)} ${xy(s.b)}" stroke="${s.kind === "rail" ? "#b3cfcb" : "#e78c66"}" stroke-width="6"/>`,
  );
for (const b of initial.balls) {
  const color = b.id ? `hsl(${(b.id * 137) % 360},80%,70%)` : "#ffffff";
  const points = samples.map((row) =>
    xy(row.balls.find((a) => a.id === b.id).p),
  );
  svg.push(
    `<g fill="${color}"><title>Bola ${b.id}</title><polyline points="${points.join(" ")}" stroke="${color}" fill="none" stroke-width="3"/><circle transform="translate(${points[0]})" r="${diameter * 500}" opacity=".35"/><g transform="translate(${points.at(-1)})"><circle r="${diameter * 500}"/><text y="10" text-anchor="middle" fill="#092526" font-family="sans-serif" font-size="30">${b.id}</text></g></g>`,
  );
}
svg.push(
  `<text x="-1370" y="-775" font-family="sans-serif" font-size="32" fill="white">XY · mm  /  ${hz} Hz  /  ${world.tick} ticks  /  ${world.isAtRest() ? "Reposo" : "Corte temporal"}</text></svg>`,
);
save("trajectory.svg", svg.join("\n"));
console.table(
  final.balls.map(({ id, state, p, v, w }) => ({
    id,
    state,
    p: p.join(" "),
    v: v.join(" "),
    w: w.join(" "),
  })),
);
console.log({
  out,
  hz,
  ticks: world.tick,
  atRest: world.isAtRest(),
  events: events.length,
});
