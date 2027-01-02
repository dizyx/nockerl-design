/**
 * paper.ts: one large sheet, folded in a zigzag, that opens and closes slowly. Each side of it has one gray, as it is turned to the light. A message pushes the sheet outwards, so the folds close
 * in front of the wave and open behind it.
 */
import { chance, ring, ringOf, TAU, type Shapes, type View } from './shapes.js';

const WIDE = 92; // from one fold to the next
const TALL = 112; // and from one row to the next
const DEEP = 46; // how far the zigzag goes up and down
const SWAY = 0.36; // how much the folds open and close, to the side
const ROLL = 0.2; // and up and down
const PUSH = 46;

/** How far the two slow movements are at a place. */
const swayAt = (x: number, y: number, time: number): number => TAU * (x / 1100 + y / 2700 - time / 26);
const rollAt = (x: number, y: number, time: number): number => TAU * (y / 820 - x / 2900 + time / 34);
/** How tightly it is folded there, to the side and up and down. 1 is the middle. */
const tightAt = (sway: number): number => 1 + ((SWAY * TAU) / 1100) * WIDE * Math.cos(sway);
const flatAt = (roll: number): number => 1 + ((ROLL * TAU) / 820) * TALL * Math.cos(roll);

/** Where the fold `col` crosses the row `row`. `zig` is 1 at every second fold, where the row is down, and 0 at the others. The movements depend on the place itself, so it comes closer in three steps. */
function crossing(col: number, row: number, zig: number, time: number): [x: number, y: number] {
  let x = col * WIDE;
  let y = row * TALL + zig * DEEP;
  for (let i = 0; i < 3; i++) {
    const sway = swayAt(x, y, time);
    x -= ((x / WIDE + SWAY * Math.sin(sway) - col) * WIDE) / tightAt(sway);
    y = TALL * (row - ROLL * Math.sin(rollAt(x, y, time))) + zig * DEEP * (0.55 + 0.45 * tightAt(swayAt(x, y, time)));
  }
  return [x, y];
}

let xs = new Float32Array(0);
let ys = xs;
let grays = xs;

export function paper(s: Shapes, view: View): void {
  const { time } = view;
  const cols = Math.ceil(view.w / WIDE) + 6;
  const rows = Math.ceil(view.h / TALL) + 5;
  const across = cols + 1;
  const sun = -2.15 + 0.5 * Math.sin((time * TAU) / 46);
  if (xs.length < across * (rows + 1)) [xs, ys, grays] = [0, 1, 2].map(() => new Float32Array(across * (rows + 1))) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];

  for (let j = 0, at = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, at++) [xs[at], ys[at]] = crossing(i - 3, j - 3, i % 2, time) as [number, number];
  // Each side has one gray, the one of its middle.
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * across + i;
      const d = a + across;
      const x = (xs[a]! + xs[a + 1]! + xs[d]! + xs[d + 1]!) / 4;
      const y = (ys[a]! + ys[a + 1]! + ys[d]! + ys[d + 1]!) / 4;
      const sway = swayAt(x, y, time);
      const roll = rollAt(x, y, time);
      const lift = ring(view, x, y);
      grays[a] =
        (i % 2 === 0 ? 1 : -1) * 0.034 * tightAt(sway) ** 2 * Math.cos(sun) * (1 + 2 * lift) +
        (j % 2 === 0 ? 1 : -1) * 0.018 * flatAt(roll) ** 2 * Math.sin(sun) +
        0.014 * Math.sin(sway + roll) +
        0.012 * (chance(i + 897, j + 897) - 0.5) +
        0.035 * lift;
    }
  }
  for (const wave of view.waves) {
    for (let at = 0; at < across * (rows + 1); at++) {
      const dx = xs[at]! - wave.x;
      const dy = ys[at]! - wave.y;
      const by = (PUSH * ringOf(wave, xs[at]!, ys[at]!)) / (Math.hypot(dx, dy) || 1);
      xs[at]! += dx * by;
      ys[at]! += dy * by;
    }
  }

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * across + i;
      const d = a + across;
      s.quad(xs[a]!, ys[a]!, xs[a + 1]!, ys[a + 1]!, xs[d + 1]!, ys[d + 1]!, xs[d]!, ys[d]!, grays[a]!);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * across + i;
      if (j > 0) s.seam(xs[a]!, ys[a]!, xs[a + 1]!, ys[a + 1]!, grays[a - across]!, grays[a]!);
      if (i > 0) s.seam(xs[a]!, ys[a]!, xs[a + across]!, ys[a + across]!, grays[a]!, grays[a - 1]!);
    }
  }
}
