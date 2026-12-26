import * as T from "three";

export const inks = [
  "#ffffff",
  "#ffd21f",
  "#ff5a4d",
  "#4db8ff",
  "#ff7ee2",
  "#ffa03a",
] as const;
const half = 0.006;

type Line = {
  author: number;
  stroke: number;
  color: number;
  mesh: T.Mesh;
  data: Float32Array;
  used: number;
};
// Lines that those who look on draw over the cloth. Flat ribbons, because a
// line of the graphics card is always one pixel wide. The pieces of one line
// share a mesh, so that nothing has to be thrown away to keep drawing.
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
  const lines: Line[] = [];
  let count = 0;
  function discard({ mesh }: Line) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  function begin(author: number, stroke: number, color: number) {
    const mesh = new T.Mesh(
      new T.BufferGeometry(),
      materials[color] ?? materials[0],
    );
    // It grows while it is drawn, and it is always over the table.
    mesh.frustumCulled = false;
    root.add(mesh);
    const line = {
      ...{ author, stroke, color, mesh, used: 0 },
      data: new Float32Array(0),
    };
    lines.push(line);
    return line;
  }
  function append(line: Line, vertices: number[]) {
    const total = line.used + vertices.length;
    if (total > line.data.length) {
      const data = new Float32Array(Math.max(720, total * 2));
      data.set(line.data.subarray(0, line.used));
      line.data = data;
      line.mesh.geometry.dispose();
      line.mesh.geometry = new T.BufferGeometry();
      line.mesh.geometry.setAttribute(
        "position",
        new T.BufferAttribute(data, 3),
      );
    }
    line.data.set(vertices, line.used);
    line.used = total;
    line.mesh.geometry.getAttribute("position").needsUpdate = true;
    line.mesh.geometry.setDrawRange(0, total / 3);
  }
  return {
    add(
      author: number,
      color: number,
      points: readonly (readonly [number, number])[],
      stroke: number,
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
      append(
        lines.findLast(
          (l) =>
            l.author === author && l.stroke === stroke && l.color === color,
        ) ?? begin(author, stroke, color),
        vertices,
      );
      count++;
    },
    clear(author: number | null) {
      for (const line of lines.splice(0))
        if (author === null || line.author === author) discard(line);
        else lines.push(line);
      if (!lines.length) count = 0;
    },
    // Pieces received since the table was last clean.
    get count() {
      return count;
    },
  };
}
