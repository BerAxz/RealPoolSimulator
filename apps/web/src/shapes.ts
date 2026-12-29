import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Palette } from "./materials.js";

// Static models use the same Z-up coordinates as the physics package.
export class Shapes {
  private cache = new Map<string, T.BufferGeometry>();
  constructor(
    public root: T.Group,
    public m: Palette,
  ) {}
  mesh(g: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }
  geometry(key: string, create: () => T.BufferGeometry) {
    let g = this.cache.get(key);
    if (!g) {
      g = create();
      this.cache.set(key, g);
    }
    return g;
  }
  box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    r = 0,
  ) {
    const g = this.geometry(`box:${w},${d},${h},${r}`, () =>
      // A small edge looks as round with a third of the triangles.
      r
        ? new RoundedBoxGeometry(w, d, h, r > 0.012 ? 2 : 1, r)
        : new T.BoxGeometry(w, d, h),
    );
    return this.mesh(g, mat, x, y, z);
  }
  cylinder(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top = r,
  ) {
    const g = this.geometry(`tube:${r},${h},${top}`, () =>
      new T.CylinderGeometry(top, r, h, 32).rotateX(Math.PI / 2),
    );
    return this.mesh(g, mat, x, y, z);
  }
  plane(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    const g = this.geometry(`plane:${w},${h}`, () => new T.PlaneGeometry(w, h));
    return this.mesh(g, mat, x, y, z);
  }
}
