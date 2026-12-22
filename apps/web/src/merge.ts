import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Collapse the fixed meshes of a group into one draw call per material.
export function mergeStatic(root: T.Group) {
  const groups = new Map<string, T.Mesh[]>();
  for (const o of [...root.children]) {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) continue;
    const key = `${o.material.uuid}/${o.castShadow}`;
    const list = groups.get(key);
    if (list) list.push(o);
    else groups.set(key, [o]);
  }
  const used = new Set<T.BufferGeometry>();
  for (const list of groups.values()) {
    const first = list[0];
    if (!first || list.length < 2) continue;
    const parts = list.map((mesh) => {
      mesh.updateMatrix();
      used.add(mesh.geometry);
      const g = mesh.geometry.index
        ? mesh.geometry.toNonIndexed()
        : mesh.geometry.clone();
      for (const name of Object.keys(g.attributes))
        if (!["position", "normal", "uv"].includes(name))
          g.deleteAttribute(name);
      return g.applyMatrix4(mesh.matrix);
    });
    const merged = new T.Mesh(mergeGeometries(parts), first.material);
    for (const g of parts) g.dispose();
    merged.castShadow = first.castShadow;
    merged.receiveShadow = true;
    merged.matrixAutoUpdate = false;
    root.remove(...list);
    root.add(merged);
  }
  root.traverse((o) => {
    if (o instanceof T.Mesh) used.delete(o.geometry);
  });
  for (const g of used) g.dispose();
}
