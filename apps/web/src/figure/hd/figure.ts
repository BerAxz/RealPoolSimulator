import { build, type FineMesh, type Surface, withShadow } from "./build.js";
import {
  bareSurfaces,
  capSurfaces,
  looseSurface,
  shirtClay,
  shoeSurfaces,
  sleeveSurfaces,
  trouserClay,
  trouserSurface,
  upperSurfaces,
  vestClay,
} from "./cloth.js";
import { hairSurfaces } from "./hair.js";
import { handMesh } from "./hands.js";
import { eyeSurface, headClay, headSurface, teethSurface } from "./head.js";
import { person } from "./people.js";
import { sides } from "./skeleton.js";

const body = (surfaces: readonly Surface[]) =>
  withShadow(build(surfaces), 0.017, 0.009);
// Everything over the waist, or everything under it.
export function upperBody(index: number): FineMesh {
  const p = person(index),
    neck = headClay(p),
    shirt = shirtClay(p),
    vest = vestClay(p);
  return body([
    headSurface(p, neck),
    ...sides.map((s) => eyeSurface(p, s, neck)),
    teethSurface(),
    ...hairSurfaces(p, neck),
    ...capSurfaces(p),
    ...upperSurfaces(p, { shirt, vest, neck }),
  ]);
}
export function lowerBody(index: number): FineMesh {
  const p = person(index);
  return body([
    trouserSurface(p, trouserClay(p), [vestClay(p)]),
    ...shoeSurfaces(p),
  ]);
}
// The same without trousers, and the trousers on their own.
export function bareLegs(index: number): FineMesh {
  const p = person(index);
  return body([...bareSurfaces(p), ...shoeSurfaces(p)]);
}
export const looseTrousers = (index: number): FineMesh =>
  body([looseSurface(person(index))]);
export const handOf = (index: number, cell: number, mirrored: boolean) =>
  withShadow(handMesh(person(index), cell, mirrored), 0.006, 0.001);
export const ownSleeve = (index: number): FineMesh =>
  body(sleeveSurfaces(person(index)));
