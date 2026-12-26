import * as T from "three";
import { segments, pockets, diameter, radius, type Ball } from "@rps/physics";
import { bed } from "./bed.js";
import { position } from "./transform.js";

export function diagnostics(scene: T.Group) {
  const layer = new T.Group();
  scene.add(layer);
  const points: T.Vector3[] = [];
  for (const edge of segments)
    for (const p of [edge.a, edge.b])
      points.push(position([p[0], p[1], diameter * 0.635]));
  for (const h of pockets) {
    const cut = new T.Vector3(...h.center).addScaledVector(
      new T.Vector3(...h.out),
      h.shelf,
    );
    for (const sign of [-1, 1]) {
      const end = cut
        .clone()
        .addScaledVector(new T.Vector3(...h.side), (sign * h.mouth) / 2);
      points.push(new T.Vector3(end.x, 0, -end.y));
    }
  }
  const edges = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({ color: 0x6effbc, depthTest: false }),
  );
  edges.renderOrder = 10;
  layer.add(edges);
  const shape = new T.WireframeGeometry(new T.SphereGeometry(radius, 10, 6));
  const lines = new T.LineBasicMaterial({
    color: 0xcaff82,
    transparent: true,
    opacity: 0.42,
  });
  const markers = Array.from({ length: 16 }, () => {
    const wire = new T.LineSegments(shape, lines);
    const v = new T.ArrowHelper(undefined, undefined, 1, 0xffbd4d);
    const w = new T.ArrowHelper(undefined, undefined, 1, 0xf36aff);
    layer.add(wire, v, w);
    return { wire, v, w };
  });
  function vector(arrow: T.ArrowHelper, dir: T.Vector3, p: T.Vector3) {
    const length = Math.min(dir.length(), 0.6);
    arrow.visible = length > 0.0001;
    if (!arrow.visible) return;
    arrow.position.copy(p);
    arrow.setDirection(dir.normalize());
    arrow.setLength(
      length,
      Math.min(0.03, length * 0.25),
      Math.min(0.016, length * 0.12),
    );
  }
  return (enabled: boolean, balls: Ball[], meshes: T.Mesh[]) => {
    // Built for the table of the laboratory.
    layer.visible = enabled && !bed.table.id;
    if (!layer.visible) return;
    for (const { wire, v, w } of markers)
      wire.visible = v.visible = w.visible = false;
    for (const b of balls) {
      const m = markers[b.id],
        mesh = meshes[b.id];
      if (!m || !mesh?.visible) continue;
      m.wire.visible = true;
      m.wire.position.copy(mesh.position);
      vector(m.v, position(b.v).multiplyScalar(0.16), mesh.position);
      vector(m.w, position(b.w).multiplyScalar(0.005), mesh.position);
    }
  };
}
