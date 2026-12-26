// Brushes for the butt of a cue, unrolled: around it from left to right and
// along it from the joint, at the top, to its end.
export type C = CanvasRenderingContext2D;
export const around = 256,
  along = 1024;
// The butt from the joint to the end: forearm, grip and sleeve.
export const grip = 0.4,
  sleeve = 0.76;

export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function fill(c: C, from: number, to: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, from * along, 0, to * along);
  for (const [i, color] of colors.entries())
    g.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, color);
  c.fillStyle = g;
  c.fillRect(0, from * along, around, (to - from) * along);
}
// Whatever crosses the seam appears again on the other side.
export function wrapped(c: C, x: number, y: number, draw: () => void) {
  for (const shift of [-around, 0, around]) {
    c.save();
    c.translate(x + shift, y * along);
    draw();
    c.restore();
  }
}
export function shape(
  c: C,
  color: string,
  points: readonly [number, number][],
) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
export function disc(c: C, color: string, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
export function wood(
  c: C,
  from: number,
  to: number,
  dark: string,
  seed: number,
) {
  const rand = seeded(seed);
  c.strokeStyle = dark;
  for (let i = 0; i < 90; i++) {
    const x = rand() * around,
      y = (from + rand() * (to - from)) * along;
    c.globalAlpha = 0.12 + 0.3 * rand();
    c.lineWidth = 1 + 2 * rand();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 8 * rand() - 4, Math.min(to * along, y + 60 + 160 * rand()));
    c.stroke();
  }
  c.globalAlpha = 1;
}
// Long spliced points that grow from the grip towards the tip.
export function points(
  c: C,
  colors: readonly string[],
  count: number,
  tip: number,
  base = grip,
) {
  const wide = around / count / 2;
  for (let i = 0; i < count; i++)
    wrapped(c, (i + 0.5) * wide * 2, base, () => {
      for (const [n, color] of colors.entries()) {
        const k = 1 - n * 0.2;
        shape(c, color, [
          [-wide * k, 0],
          [0, (tip - base) * along * k],
          [wide * k, 0],
        ]);
      }
    });
}
export function diamond(c: C, color: string, w: number, h: number) {
  shape(c, color, [
    [-w, 0],
    [0, -h],
    [w, 0],
    [0, h],
  ]);
}
export function band(c: C, color: string, at: number, thick = 0.006) {
  c.fillStyle = color;
  c.fillRect(0, (at - thick / 2) * along, around, thick * along);
}
// Wound thread over the grip.
export function linen(c: C, base: string, speck: string) {
  fill(c, grip, sleeve, base);
  const rand = seeded(77);
  c.fillStyle = speck;
  for (let i = 0; i < 1700; i++) {
    c.globalAlpha = 0.35 + 0.5 * rand();
    c.fillRect(
      rand() * around,
      (grip + rand() * (sleeve - grip)) * along,
      6,
      2,
    );
  }
  c.globalAlpha = 0.25;
  c.fillStyle = "#000";
  for (let y = grip * along; y < sleeve * along; y += 4)
    c.fillRect(0, y, around, 1);
  c.globalAlpha = 1;
}
