export type Impact = { time: number; speed: number };
type Point = { t: number; s: number };
export const readyDistance = 0.045;
// How far back the cue can be drawn.
export const pull = 0.35;
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(x, max));

// The input clock is the only clock used here. Positive movement approaches
// the ball. Retain the most recent forward run, including the interpolated hit.
export class Stroke {
  s = -readyDistance;
  private points: Point[] = [];
  private last = 0;
  private pending = 0;
  private armed = false;
  private moved = false;
  arm(t: number) {
    this.cancel();
    if (!Number.isFinite(t)) return;
    this.last = t;
    this.moved = false;
    this.armed = true;
  }
  cancel() {
    this.armed = false;
    this.s = -readyDistance;
    this.pending = 0;
    this.points = [];
  }
  sample(t: number, travel: number, deadZone: number): Impact | undefined {
    if (!this.armed || !Number.isFinite(t) || !Number.isFinite(travel)) return;
    if (t < this.last) {
      // A movement queued before the click is only ignored. A large gap means
      // that clicks and movements are stamped by different clocks, and then
      // the first movement sets the one that measures the stroke.
      if (!this.moved && this.last - t > 100) {
        this.last = t;
        this.moved = true;
      }
      return;
    }
    this.moved = true;
    if (t === this.last) {
      this.pending += travel;
      return;
    }
    const dt = t - this.last,
      old = this.s;
    travel += this.pending;
    this.pending = 0;
    const start = this.last;
    this.last = t;
    this.s = clamp(old + travel, -pull, 0);
    if (travel <= 0) {
      this.points = [];
      return;
    }
    if (!this.points.length || dt > 60) this.points = [{ t: start, s: old }];
    const end = this.s === 0 ? start + dt * (-old / travel) : t;
    this.points.push({ t: end, s: this.s });
    const windowStart = end - 40;
    while (
      this.points.length > 2 &&
      (this.points[1]?.t ?? Infinity) <= windowStart
    )
      this.points.shift();
    if (this.s < 0) return;
    const first = this.points[0];
    const second = this.points[1];
    if (first && second && first.t < windowStart) {
      first.s +=
        ((second.s - first.s) * (windowStart - first.t)) / (second.t - first.t);
      first.t = windowStart;
    }
    const speed = this.estimate();
    // No latching at s=0 after a subthreshold touch. Require a new crossing.
    if (old < 0 && first && -first.s >= deadZone && speed >= 0.05) {
      this.armed = false;
      return { time: end, speed: Math.min(speed, 8) };
    }
    this.points = [];
  }
  private estimate() {
    const end = this.points.at(-1);
    if (!end) return 0;
    const slopes: number[] = [];
    for (const p of this.points) {
      const dt = end.t - p.t;
      if (dt > 0) slopes.push(((end.s - p.s) * 1000) / dt);
    }
    slopes.sort((a, b) => a - b);
    const mid = Math.floor(slopes.length / 2);
    return (
      ((slopes[mid] ?? 0) +
        (slopes[Math.floor((slopes.length - 1) / 2)] ?? 0)) /
      2
    );
  }
}

// Median scaling prevents one atypical gesture dominating calibration.
export function calibratedGain(current: number, speeds: number[]) {
  if (speeds.length !== 3 || speeds.some((v) => !Number.isFinite(v) || v <= 0))
    throw RangeError("Calibration samples");
  const targets = [0.5, 1.5, 4];
  const ratios = speeds
    .map((v, i) => (targets[i] ?? 1) / v)
    .sort((a, b) => a - b);
  return clamp(current * (ratios[1] ?? 1), 0.0001, 0.004);
}
