import {
  bodyParts,
  bones,
  outfits,
  sleeveBones,
  sleeveParts,
  trouserBones,
  trouserParts,
} from "./figure/body.js";
import { bones as fingers, handParts } from "./figure/hand-model.js";
import type { FineMesh } from "./figure/hd/build.js";
import {
  bareLegs,
  handOf,
  looseTrousers,
  lowerBody,
  ownSleeve,
  upperBody,
} from "./figure/hd/figure.js";
import { assemble, type Mesh } from "./figure/model.js";

export type Piece =
  | "body"
  | "bare"
  | "trousers"
  | "left"
  | "right"
  | "far-left"
  | "far-right"
  | "sleeve"
  // The same pieces in high resolution.
  | "fine-upper"
  | "fine-lower"
  | "fine-bare"
  | "fine-trousers"
  | "fine-left"
  | "fine-right"
  | "fine-far-left"
  | "fine-far-right"
  | "fine-sleeve";
export interface Order {
  piece: Piece;
  outfit: number;
}
export type Delivery = Order & { mesh: Mesh | FineMesh };
const worker = self as unknown as {
  onmessage: (e: MessageEvent<Order>) => void;
  postMessage: (data: Delivery, transfer: Transferable[]) => void;
};
function fine(piece: Piece, outfit: number) {
  if (piece === "fine-upper") return upperBody(outfit);
  if (piece === "fine-lower") return lowerBody(outfit);
  if (piece === "fine-bare") return bareLegs(outfit);
  if (piece === "fine-trousers") return looseTrousers(outfit);
  if (piece === "fine-sleeve") return ownSleeve(outfit);
  return handOf(
    outfit,
    piece.includes("far") ? 0.0031 : 0.0019,
    piece.endsWith("right"),
  );
}
const simple = (piece: Piece, outfit: number) =>
  piece === "body" || piece === "bare"
    ? assemble(bodyParts(outfit, piece === "bare"), bones)
    : piece === "trousers"
      ? assemble(trouserParts(outfit), trouserBones)
      : piece === "sleeve"
        ? assemble(sleeveParts(outfit), sleeveBones)
        : assemble(
            handParts(
              (outfits[outfit] ?? outfits[0]).skin,
              piece.startsWith("far") ? 1.75 : 1,
            ),
            fingers,
            piece.endsWith("right"),
          );
worker.onmessage = ({ data: { piece, outfit } }) => {
  const mesh = (piece.startsWith("fine") ? fine : simple)(piece, outfit);
  worker.postMessage(
    { piece, outfit, mesh },
    Object.values(mesh).flatMap((a) => (ArrayBuffer.isView(a) ? a.buffer : [])),
  );
};
