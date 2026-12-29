// Sculpts the public of the arena and saves it for the game:
//   node tools/crowd.mjs
// Everything comes from the shapes of apps/web/src/figure/public.ts.
import { writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import { createServer } from "vite";

const server = await createServer({
  root: new URL("../apps/web", import.meta.url).pathname,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
  logLevel: "error",
});
const { body, head, poses, styles } = await server.ssrLoadModule(
  "/src/figure/public.ts",
);
await server.close();
await MeshoptSimplifier.ready;
// Triangles of each part in the first row, in the second and at the back.
const most = {
  top: [620, 200, 90],
  skin: [480, 130, 60],
  legs: [280, 80, 50],
  shoes: [100, 36, 16],
  hair: [340, 110, 48],
  cap: [220, 80, 40],
  white: [40, 0, 0],
  dark: [40, 12, 0],
};
// Eyes and brows.
const tiny = [36, 8, 0];
const scale = 20000;
const pieces = [],
  places = [],
  corners = [],
  normals = [];
function keep(key, list, level) {
  for (const { part, position, normal, index } of list) {
    const wide = position.filter((_, i) => i % 3 === 1),
      small = Math.max(...wide) - Math.min(...wide) < 0.05;
    const target = (small ? tiny : most[part])[level] * 3;
    if (!target) continue;
    const from = new Float32Array(position);
    let left = new Uint32Array(index);
    if (left.length > target)
      [left] = MeshoptSimplifier.simplify(left, from, 3, target, 1);
    const map = new Map();
    for (const i of left) if (!map.has(i)) map.set(i, map.size);
    if (map.size > 65535) throw Error(`${key} is too large`);
    for (const i of map.keys())
      for (let c = 0; c < 3; c++) {
        places.push(Math.round(position[3 * i + c] * scale));
        normals.push(Math.round(normal[3 * i + c] * 127));
      }
    for (const i of left) corners.push(map.get(i));
    pieces.push({ key, part, v: map.size, i: left.length });
  }
}
for (const [level, name] of ["near", "far", "back"].entries()) {
  for (const [n, pose] of poses.entries())
    for (const sleeves of [true, false])
      keep(
        `body${n}${sleeves ? "" : "/short"}/${name}`,
        body(pose, 0.6, sleeves),
        level,
      );
  for (const style of styles)
    keep(`${style}/${name}`, head(style, 0.55), level);
}
let header = JSON.stringify({
  leans: poses.map((p) => p.lean),
  styles,
  scale,
  pieces,
});
// What follows has to start at an even place.
header += " ".repeat((4 - (Buffer.byteLength(header) % 4)) % 4);
const file = Buffer.concat([
  Buffer.from(new Uint32Array([Buffer.byteLength(header)]).buffer),
  Buffer.from(header),
  Buffer.from(new Int16Array(places).buffer),
  Buffer.from(new Uint16Array(corners).buffer),
  Buffer.from(new Int8Array(normals).buffer),
]);
writeFileSync(
  new URL("../apps/web/public/models/crowd.bin", import.meta.url),
  file,
);
console.log(
  `${pieces.length} pieces, ${corners.length / 3} triangles, ${(file.length / 1024).toFixed(0)} KB`,
);
