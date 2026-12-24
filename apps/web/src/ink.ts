import * as T from "three";

export const inks = [
  "#ffffff",
  "#ffd21f",
  "#ff5a4d",
  "#4db8ff",
  "#ff7ee2",
  "#ffa03a",
] as const;
const half = 0.0035,
  most = 600;

// Lines that those who look on draw over the cloth. Flat ribbons, because a
// line of the graphics card is always one pixel wide.
export function drawings(parent: T.Object3D) {
  const root = new T.Group();
  parent.add(root);
  const materials = inks.map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -10,
      }),
  );
  const pieces: { author: number; mesh: T.Mesh }[] = [];
  function discard({ mesh }: { mesh: T.Mesh }) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  return {
    add(
      author: number,
      color: number,
      points: readonly (readonly [number, number])[],
    ) {
      const path = points.length === 1 ? [...points, ...points] : points;
      const vertices: number[] = [];
      for (const [i, b] of path.entries()) {
        const a = path[i - 1];
        if (!a) continue;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const u = length ? ((b[0] - a[0]) * half) / length : half,
          v = length ? ((b[1] - a[1]) * half) / length : 0;
        // Each stretch overlaps the next one so that corners stay closed.
        const corner = (p: readonly [number, number], s: number, n: number) =>
          vertices.push(p[0] + s * u - n * v, 0.0008, -(p[1] + s * v + n * u));
        corner(a, -1, -1);
        corner(b, 1, -1);
        corner(b, 1, 1);
        corner(a, -1, -1);
        corner(b, 1, 1);
        corner(a, -1, 1);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(vertices, 3),
      );
      const mesh = new T.Mesh(geometry, materials[color] ?? materials[0]);
      root.add(mesh);
      pieces.push({ author, mesh });
      const old = pieces.length > most ? pieces.shift() : undefined;
      if (old) discard(old);
    },
    clear(author: number | null) {
      for (const piece of pieces.splice(0))
        if (author === null || piece.author === author) discard(piece);
        else pieces.push(piece);
    },
    get count() {
      return pieces.length;
    },
  };
}
