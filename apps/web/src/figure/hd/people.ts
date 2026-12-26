// Who each figure is. The names, colours and style are those of the simple
// figures, so changing the quality never changes who is playing.
import { outfits } from "../body.js";

export interface Person {
  index: number;
  skin: number;
  // Blood under the skin, which shows at the lips, the nose and the ears.
  flush: number;
  hair: number;
  shine: number;
  iris: number;
  shirt: number;
  vest: number;
  trousers: number;
  tie: number;
  shoes: number;
  style: "short" | "tail" | "beard" | "cap";
  // Softer jaw and brow, fuller lips and narrower shoulders.
  soft: number;
  jaw: number;
  nose: number;
  lips: number;
  brow: number;
  stubble: number;
  freckles: number;
  age: number;
}
const base = (index: number) => {
  const o = outfits[index] ?? outfits[0];
  return { ...o, index };
};
export const people: Person[] = [
  {
    ...base(0),
    flush: 0xb8574a,
    shine: 0x6b4630,
    iris: 0x5a3a20,
    shoes: 0x15110f,
    soft: 0,
    jaw: 0.55,
    nose: 0,
    lips: 0,
    brow: 0.5,
    stubble: 0.55,
    freckles: 0,
    age: 0.35,
  },
  {
    ...base(1),
    flush: 0x7a2f2b,
    shine: 0x4a3024,
    iris: 0x3a2214,
    shoes: 0x1c1210,
    soft: 1,
    jaw: 0,
    nose: 0.35,
    lips: 1,
    brow: 0,
    stubble: 0,
    freckles: 0,
    age: 0,
  },
  {
    ...base(2),
    flush: 0xcf6a5c,
    shine: 0xd08a4a,
    iris: 0x4d7a86,
    shoes: 0x3a2115,
    soft: 0,
    jaw: 0.8,
    nose: -0.2,
    lips: -0.3,
    brow: 0.35,
    stubble: 0,
    freckles: 0.7,
    age: 0.2,
  },
  {
    ...base(3),
    flush: 0x994a3a,
    shine: 0x4d3a30,
    iris: 0x4b3517,
    shoes: 0x241a14,
    soft: 0,
    jaw: 0.25,
    nose: 0.6,
    lips: 0.35,
    brow: 0.75,
    stubble: 0.8,
    freckles: 0,
    age: 0.6,
  },
];
export const person = (index: number) => people[index] ?? (people[0] as Person);
