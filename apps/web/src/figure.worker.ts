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
import { assemble, type Mesh } from "./figure/model.js";

export type Piece =
  | "body"
  | "bare"
  | "trousers"
  | "left"
  | "right"
  | "far-left"
  | "far-right"
  | "sleeve";
export interface Order {
  piece: Piece;
  outfit: number;
}
export type Delivery = Order & { mesh: Mesh };
const worker = self as unknown as {
  onmessage: (e: MessageEvent<Order>) => void;
  postMessage: (data: Delivery, transfer: Transferable[]) => void;
};
worker.onmessage = ({ data: { piece, outfit } }) => {
  const mesh =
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
  worker.postMessage(
    { piece, outfit, mesh },
    Object.values(mesh).map((a) => a.buffer),
  );
};
