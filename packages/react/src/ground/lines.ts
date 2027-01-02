/**
 * lines.ts: the line of the navigation, many times, one below the other. Each one rises to peaks with straight sides, a little beside the ones of the line before, so together they draw a range
 * that moves. A message sends a peak along each line, one to the left and one to the right.
 */
import { chance, clamp, FAST, mix, seen, strength, type Shapes, type View } from './shapes.js';

const GAP = 24; // from one line to the next
const FAR = 330; // from one range to the next
const SIDE = 0.92; // how steep a peak is
const MOST = 130; // and how high it can get
const FLAT = 0.016; // how bright a flat line is
const FULL = 46; // at this height a line is as bright as it gets

/** Straight up and straight down again, from -1 to 1. */
const zag = (x: number): number => Math.abs((x - Math.floor(x)) * 2 - 1) * 2 - 1;
let list = new Float64Array(128);

/** One side of a peak: what is below it in one gray, and its line. */
function side(s: Shapes, y: number, x0: number, h0: number, x1: number, h1: number, top: number): void {
  if (x1 - x0 < 1e-4) return;
  const isLit = h1 > h0;
  s.under(x0, y - h0, x1, y - h1, x1, y + GAP, x0, y + GAP, (isLit ? 0.012 : -0.016) * clamp(top / 60));
  const most = isLit ? 0.09 : 0.046;
  const tone = (h: number): number => mix(FLAT, most, clamp(h / FULL));
  if (Math.min(h0, h1) < FULL && Math.max(h0, h1) > FULL) {
    const x = x0 + ((FULL - h0) / (h1 - h0)) * (x1 - x0);
    s.line(x0, y - h0, x, y - FULL, tone(h0), most);
    s.line(x, y - FULL, x1, y - h1, most, tone(h1));
  } else {
    s.line(x0, y - h0, x1, y - h1, tone(h0), tone(h1));
  }
}

export function lines(s: Shapes, view: View): void {
  const { time, waves } = view;
  const ranges = Math.ceil(view.w / FAR) + 2;
  if (list.length < (ranges + waves.length * 2) * 2) list = new Float64Array((ranges + waves.length * 2) * 4);
  s.ground(view, 0);
  for (let i = -1; i <= Math.ceil((view.h + MOST) / GAP); i++) {
    const y = (i + 0.5) * GAP;
    let many = 0;
    for (let range = -1; range < ranges - 1; range++) {
      const own = chance(range, 5);
      const h = (60 + 66 * zag(y / mix(380, 560, own) + range * 0.61 - time / 44)) * (0.6 + 0.5 * own);
      if (h <= 0) continue;
      list[many * 2] = (range + 0.5 + (own - 0.5) * 0.4) * FAR + 84 * zag(y / mix(520, 760, own) + range * 0.37 + time / 58);
      list[many++ * 2 + 1] = h;
    }
    for (const wave of waves) {
      // Where the ring meets this line.
      const far = (wave.age * FAST) ** 2 - (y - wave.y) ** 2;
      const x = far > 0 ? Math.sqrt(far) : 0;
      const h = 96 * strength(wave) * clamp(x / 90);
      if (h < 0.5) continue;
      for (const way of [-x, x]) {
        list[many * 2] = wave.x + way;
        list[many++ * 2 + 1] = h;
      }
    }
    many = seen(list, many, SIDE);
    let x = -2;
    for (let k = 0; k < many; k++) {
      const at = list[k * 2]!;
      const h = list[k * 2 + 1]!;
      const foot = at - h / SIDE;
      if (foot > x) s.line(x, y, foot, y, FLAT);
      const from = Math.max(x, foot);
      side(s, y, from, h - SIDE * (at - from), at, h, h);
      // Down to where the next one begins, or to the line.
      const next = k + 1 < many ? (at + list[k * 2 + 2]!) / 2 + (h - list[k * 2 + 3]!) / (2 * SIDE) : Infinity;
      x = Math.min(next, at + h / SIDE);
      side(s, y, at, h, x, h - SIDE * (x - at), h);
    }
    if (x < view.w) s.line(x, y, view.w + 2, y, FLAT);
  }
}
