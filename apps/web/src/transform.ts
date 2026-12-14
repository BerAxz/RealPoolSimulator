import { Quaternion, Vector3, type Object3D } from "three";
import { type Ball, type Vec, type Quat } from "@rps/physics";
export function position([x, y, z]: Vec, out = new Vector3()) {
  return out.set(x, z, -y);
}
export function rotation([x, y, z, w]: Quat, out = new Quaternion()) {
  return out.set(x, z, -y, w);
}
const end = new Vector3(),
  orientation = new Quaternion();
export function interpolate(mesh: Object3D, a: Ball, b: Ball, t: number) {
  mesh.visible = (t < 1 ? a : b).state !== "POCKETED";
  position(a.p, mesh.position).lerp(position(b.p, end), t);
  rotation(a.q, mesh.quaternion).slerp(rotation(b.q, orientation), t);
}
