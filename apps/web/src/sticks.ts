// Designs of the cue. Only paint: every cue has the same shape and weight.
type C = CanvasRenderingContext2D;
const around = 256,
  along = 1024;
// The butt from the joint to the end: forearm, grip and sleeve.
const grip = 0.4,
  sleeve = 0.76;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function fill(c: C, from: number, to: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, from * along, 0, to * along);
  for (const [i, color] of colors.entries())
    g.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, color);
  c.fillStyle = g;
  c.fillRect(0, from * along, around, (to - from) * along);
}
// Whatever crosses the seam appears again on the other side.
function wrapped(c: C, x: number, y: number, draw: () => void) {
  for (const shift of [-around, 0, around]) {
    c.save();
    c.translate(x + shift, y * along);
    draw();
    c.restore();
  }
}
function shape(c: C, color: string, points: readonly [number, number][]) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function disc(c: C, color: string, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
function wood(c: C, from: number, to: number, dark: string, seed: number) {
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
function points(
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
function diamond(c: C, color: string, w: number, h: number) {
  shape(c, color, [
    [-w, 0],
    [0, -h],
    [w, 0],
    [0, h],
  ]);
}
function band(c: C, color: string, at: number, thick = 0.006) {
  c.fillStyle = color;
  c.fillRect(0, (at - thick / 2) * along, around, thick * along);
}
// Wound thread over the grip.
function linen(c: C, base: string, speck: string) {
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
function flames(c: C, color: string, count: number, base: number, h: number) {
  const wide = around / count / 2;
  for (let i = 0; i < count; i++)
    wrapped(c, (i + 0.5) * wide * 2, base, () => {
      const top = -h * along * (i % 2 ? 0.68 : 1);
      c.beginPath();
      c.moveTo(-wide * 1.05, 2);
      c.bezierCurveTo(-wide * 1.2, top * 0.45, wide * 0.2, top * 0.5, -4, top);
      c.bezierCurveTo(wide * 1.3, top * 0.6, wide * 0.4, top * 0.3, wide, 2);
      c.fillStyle = color;
      c.fill();
    });
}
function blossom(c: C, r: number) {
  for (let i = 0; i < 5; i++) {
    c.save();
    c.rotate((i * 2 * Math.PI) / 5);
    c.beginPath();
    c.ellipse(0, -r * 0.62, r * 0.42, r * 0.6, 0, 0, 2 * Math.PI);
    c.fillStyle = i % 2 ? "#ff9dbd" : "#ff7fa9";
    c.fill();
    c.restore();
  }
  disc(c, "#ffe28a", 0, 0, r * 0.26);
}
function skull(c: C, r: number) {
  const bone = "#f3ecd8";
  disc(c, bone, 0, 0, r);
  c.fillRect(-r * 0.55, r * 0.5, r * 1.1, r * 0.85);
  const dark = "#121015";
  disc(c, dark, -r * 0.4, r * 0.1, r * 0.29);
  disc(c, dark, r * 0.4, r * 0.1, r * 0.29);
  shape(c, dark, [
    [0, r * 0.35],
    [-r * 0.14, r * 0.62],
    [r * 0.14, r * 0.62],
  ]);
  for (const x of [-0.25, 0, 0.25])
    c.fillRect(x * r - 1, r * 0.92, 2, r * 0.43);
}

export type Stick = {
  name: string;
  shaft: number;
  joint: number;
  // Some paints shine by themselves.
  glow?: number;
  draw: (c: C) => void;
};
export const sticks: readonly Stick[] = [
  {
    name: "Clásico",
    shaft: 0xe6b779,
    joint: 0xdaa965,
    draw(c) {
      fill(c, 0, 1, "#7a3a1c", "#5f2913");
      wood(c, 0, 1, "#2c0f05", 3);
      points(c, ["#f2ddb4", "#1b1310", "#a5562a"], 4, 0.05);
      linen(c, "#17130f", "#8d7b61");
      wrapped(c, 64, 0.88, () => diamond(c, "#f2ddb4", 20, 70));
      wrapped(c, 192, 0.88, () => diamond(c, "#f2ddb4", 20, 70));
      for (const y of [0.012, grip, sleeve, 0.988]) band(c, "#e0b56c", y, 0.01);
    },
  },
  {
    name: "Turquesa",
    shaft: 0xf0d3a1,
    joint: 0xd7dde0,
    draw(c) {
      fill(c, 0, 1, "#17120f", "#241a14");
      wood(c, 0, 1, "#4a362a", 8);
      points(c, ["#e8eef0", "#17a7a4", "#0c2f33"], 6, 0.12);
      for (let i = 0; i < 6; i++)
        wrapped(c, (i * around) / 6, 0.13 + 0.05 * (i % 2), () => {
          diamond(c, "#e8eef0", 11, 32);
          diamond(c, "#27c7bf", 8, 24);
        });
      linen(c, "#efece2", "#2b7f82");
      for (let i = 0; i < 8; i++)
        wrapped(c, (i + 0.5) * 32, 0.88, () => {
          diamond(c, "#e8eef0", 15, 82);
          diamond(c, i % 2 ? "#17a7a4" : "#5fe0d4", 11, 64);
        });
      for (const y of [0.012, grip, sleeve, 0.988])
        band(c, "#d5dcdf", y, 0.012);
    },
  },
  {
    name: "Fuego",
    shaft: 0xe6b779,
    joint: 0x2a2523,
    glow: 0.12,
    draw(c) {
      fill(c, 0, 1, "#0d0a0a", "#1a0b08");
      flames(c, "#a80f0a", 5, grip, 0.37);
      flames(c, "#f04a0c", 5, grip, 0.27);
      flames(c, "#ffd23a", 5, grip, 0.16);
      linen(c, "#1a0a08", "#c4381a");
      flames(c, "#c3190d", 6, 1, 0.22);
      flames(c, "#ff7a12", 6, 1, 0.15);
      flames(c, "#ffe26a", 6, 1, 0.08);
      for (const y of [grip, sleeve]) band(c, "#ffb02e", y, 0.008);
    },
  },
  {
    name: "Galaxia",
    shaft: 0xdfe3ee,
    joint: 0xb8c2e6,
    glow: 0.35,
    draw(c) {
      fill(c, 0, 1, "#0a0d2c", "#2b1160", "#0b1b4a", "#3a0f5c");
      const rand = seeded(21);
      for (let i = 0; i < 46; i++) {
        const r = 30 + 70 * rand(),
          color = ["#c63bd0", "#3d6bff", "#17c3d8", "#ff5fa2"][i % 4] ?? "";
        wrapped(c, rand() * around, rand(), () => {
          const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, color);
          g.addColorStop(1, "transparent");
          c.globalAlpha = 0.26;
          c.fillStyle = g;
          c.fillRect(-r, -r, 2 * r, 2 * r);
        });
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 420; i++)
        disc(
          c,
          i % 7 ? "#ffffff" : "#ffe9a8",
          rand() * around,
          rand() * along,
          0.6 + 1.9 * rand() ** 3,
        );
      for (const y of [0.012, grip, sleeve, 0.988])
        band(c, "#c9d2ff", y, 0.007);
    },
  },
  {
    name: "Sakura",
    shaft: 0xf6dfc0,
    joint: 0xe7a5b4,
    draw(c) {
      fill(c, 0, 1, "#fff4f2", "#ffd5de", "#fff0ee");
      const rand = seeded(5);
      c.strokeStyle = "#5b3327";
      c.lineCap = "round";
      for (let i = 0; i < 4; i++)
        for (const [from, to] of [
          [0.39, 0.06],
          [0.98, 0.79],
        ] as const)
          wrapped(c, 32 + i * 64, 0, () => {
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(0, from * along);
            c.quadraticCurveTo(
              i % 2 ? 46 : -46,
              ((from + to) / 2) * along,
              i % 2 ? -8 : 8,
              to * along,
            );
            c.stroke();
          });
      for (let i = 0; i < 34; i++) {
        const y = i % 3 ? 0.04 + 0.34 * rand() : 0.79 + 0.18 * rand();
        const r = 11 + 13 * rand();
        wrapped(c, rand() * around, y, () => blossom(c, r));
      }
      linen(c, "#f6b9c7", "#ffffff");
      for (const y of [0.012, grip, sleeve, 0.988]) band(c, "#d98a9c", y, 0.01);
    },
  },
  {
    name: "Dragón",
    shaft: 0xe9c088,
    joint: 0xe7b445,
    draw(c) {
      fill(c, 0, 1, "#6d0710", "#a50f18", "#5a050c");
      const step = 32;
      for (let row = Math.ceil(along / 22); row >= 0; row--)
        for (let i = 0; i < 8; i++)
          wrapped(c, i * step + (row % 2) * 16, (row * 22) / along, () => {
            disc(c, "#e7b445", 0, 0, 17);
            const g = c.createRadialGradient(0, 6, 1, 0, 0, 16);
            g.addColorStop(0, "#e0262b");
            g.addColorStop(1, "#6d0710");
            c.beginPath();
            c.arc(0, 0, 14.5, 0, 2 * Math.PI);
            c.fillStyle = g;
            c.fill();
          });
      linen(c, "#150c0a", "#d9a63c");
      for (const y of [0.012, grip, sleeve, 0.988])
        band(c, "#f4c95c", y, 0.016);
    },
  },
  {
    name: "Océano",
    shaft: 0xf0d3a1,
    joint: 0xd7dde0,
    draw(c) {
      fill(c, 0, 1, "#0b3c78", "#0f77a8", "#0a2f66");
      // Seigaiha: rows of overlapped waves.
      for (let row = 0; row * 16 < along + 40; row++)
        for (let i = 0; i < 4; i++)
          wrapped(c, i * 64 + (row % 2) * 32, (row * 16) / along, () => {
            for (const [r, color] of [
              [32, "#eaf6f8"],
              [28, "#0c5c97"],
              [21, "#eaf6f8"],
              [17, "#1793b8"],
              [10, "#eaf6f8"],
              [6, "#0a3f7c"],
            ] as const)
              disc(c, color, 0, 0, r);
          });
      linen(c, "#0a2747", "#8fd3e6");
      for (const y of [0.012, grip, sleeve, 0.988])
        band(c, "#e6eef0", y, 0.012);
    },
  },
  {
    name: "Neón",
    shaft: 0x24262d,
    joint: 0x5d6270,
    glow: 0.75,
    draw(c) {
      fill(c, 0, 1, "#08070f");
      c.lineWidth = 6;
      const colors = ["#ff2fb3", "#22e6ff", "#a6ff3d", "#ffb02e"];
      for (let i = 0; i < 34; i++) {
        const y = i * 32;
        if (y > (grip - 0.02) * along && y < (sleeve + 0.01) * along) continue;
        c.strokeStyle = colors[i % 4] ?? "";
        c.beginPath();
        for (let x = 0; x <= 8; x++) c.lineTo(x * 32, y + (x % 2 ? 26 : 0));
        c.stroke();
      }
      linen(c, "#0c0b14", "#3a3c55");
      for (const [i, y] of [0.012, grip, sleeve, 0.988].entries())
        band(c, colors[i % 2] ?? "", y, 0.012);
    },
  },
  {
    name: "Carbono",
    shaft: 0x1d1f22,
    joint: 0xc4cace,
    draw(c) {
      for (let y = 0; y < along / 8; y++)
        for (let x = 0; x < around / 8; x++) {
          c.fillStyle = (x + y) % 4 < 2 ? "#30343a" : "#15171a";
          c.fillRect(x * 8, y * 8, 8, 8);
        }
      c.fillStyle = "#d9141e";
      for (const x of [58, 186]) {
        c.fillRect(x, 0, 12, grip * along);
        c.fillRect(x, sleeve * along, 12, (1 - sleeve) * along);
      }
      fill(c, grip, sleeve, "#101113");
      c.fillStyle = "#24272b";
      for (let y = grip * along; y < sleeve * along; y += 14)
        c.fillRect(0, y, around, 5);
      for (const y of [0.012, grip, sleeve, 0.988]) band(c, "#d2d8dc", y, 0.01);
    },
  },
  {
    name: "Calavera",
    shaft: 0xf2e8d0,
    joint: 0x8f969c,
    draw(c) {
      fill(c, 0, 1, "#1a1320", "#2c1238", "#120d16");
      points(c, ["#7d2bb0", "#1a1320"], 4, 0.2);
      for (let i = 0; i < 4; i++) {
        wrapped(c, i * 64 + 32, 0.07 + 0.09 * (i % 2), () => skull(c, 21));
        wrapped(c, i * 64 + 32, 0.85 + 0.07 * (i % 2), () => skull(c, 22));
      }
      linen(c, "#141017", "#7d2bb0");
      for (const y of [0.012, grip, sleeve, 0.988]) band(c, "#b9bfc4", y, 0.01);
    },
  },
];
export const stickAt = (i: number) => (sticks[i] ?? sticks[0]) as Stick;

// The butt unrolled. The first row is its end and the last one the joint, as
// the texture of a cylinder expects.
export function butt(stick: Stick) {
  const canvas = document.createElement("canvas");
  canvas.width = around;
  canvas.height = along;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  c.translate(0, along);
  c.scale(1, -1);
  stick.draw(c);
  return canvas;
}
// How far from the tip the paint of the shaft starts and how much of the butt
// it repeats. The forearm is the only part seen over the ball while aiming.
const bare = 0.17;
export function shaft(stick: Stick) {
  const skin = butt(stick),
    canvas = document.createElement("canvas");
  canvas.width = around;
  canvas.height = along;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas 2D");
  c.fillStyle = `#${stick.shaft.toString(16).padStart(6, "0")}`;
  c.fillRect(0, 0, around, along);
  // Two forearms, each as long as the real one. The tip is at the bottom.
  const part = Math.round(((1 - bare) / 2) * along),
    from = grip * along;
  for (const top of [0, part])
    c.drawImage(skin, 0, along - from, around, from, 0, top, around, part);
  return canvas;
}
// The whole cue lying down, for the menu.
export function preview(stick: Stick, canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const { width: w, height: h } = canvas,
    joint = 0.3 * w;
  const half = (x: number) => h * (0.2 + (0.26 * x) / w);
  c.clearRect(0, 0, w, h);
  c.save();
  c.beginPath();
  c.moveTo(0, h / 2 - half(0));
  c.lineTo(w, h / 2 - half(w));
  c.lineTo(w, h / 2 + half(w));
  c.lineTo(0, h / 2 + half(0));
  c.closePath();
  c.clip();
  c.fillStyle = `#${stick.shaft.toString(16).padStart(6, "0")}`;
  c.fillRect(0, 0, joint, h);
  if (stick !== sticks[0]) {
    const x = 0.45 * joint;
    c.save();
    c.translate(x, h);
    c.rotate(-Math.PI / 2);
    c.scale(1, -1);
    c.translate(0, x - joint);
    const from = grip * along;
    c.drawImage(
      butt(stick),
      0,
      along - from,
      around / 2,
      from,
      0,
      0,
      h,
      joint - x,
    );
    c.restore();
  }
  c.fillStyle = "#5fb7e8";
  c.fillRect(0, 0, 5, h);
  c.fillStyle = "#fff4da";
  c.fillRect(5, 0, 9, h);
  c.save();
  // The joint of the drawing goes to the left and its end to the right.
  c.translate(joint, h);
  c.rotate(-Math.PI / 2);
  c.scale(1, -1);
  c.translate(0, joint - w);
  c.drawImage(butt(stick), 0, 0, around / 2, along, 0, 0, h, w - joint);
  c.restore();
  c.fillStyle = `#${stick.joint.toString(16).padStart(6, "0")}`;
  c.fillRect(joint - 5, 0, 7, h);
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [
    [0, "#0006"],
    [0.3, "#fff6"],
    [0.45, "#fff0"],
    [1, "#000b"],
  ] as const)
    g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}
