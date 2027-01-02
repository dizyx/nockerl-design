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

/** Where the fold `col` crosses the row `row`. `zig` is 1 at every second fold, where the row is down, and 0 at the others. The movements depend on the place itself, so it comes closer in four steps. */
function crossing(col: number, row: number, zig: number, time: number): [x: number, y: number] {
  let x = col * WIDE;
  let y = row * TALL + zig * DEEP;
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 2; k++) {
      const sway = swayAt(x, y, time);
      x -= ((x / WIDE + SWAY * Math.sin(sway) - col) * WIDE) / tightAt(sway);
    }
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

  for (let j = 0, at = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++, at++) {
      const col = i - 3;
      const row = j - 3;
      const isOdd = col % 2 !== 0;
      let [x, y] = crossing(col, row, isOdd ? 0 : 1, time);
      for (const wave of view.waves) {
        const dx = x - wave.x;
        const dy = y - wave.y;
        const by = (PUSH * ringOf(wave, x, y)) / (Math.hypot(dx, dy) || 1);
        x += dx * by;
        y += dy * by;
      }
      xs[at] = x;
      ys[at] = y;
      if (i === cols || j === rows) continue;
      // The side to the right and below. All of it has the gray of its middle.
      const [mx, my] = crossing(col + 0.5, row + 0.5, 0.5, time);
      const sway = swayAt(mx, my, time);
      const roll = rollAt(mx, my, time);
      const lift = ring(view, mx, my);
      grays[at] =
        (isOdd ? 1 : -1) * 0.034 * tightAt(sway) ** 2 * Math.cos(sun) * (1 + 2 * lift) +
        (row % 2 !== 0 ? 1 : -1) * 0.018 * flatAt(roll) ** 2 * Math.sin(sun) +
        0.014 * Math.sin(sway + roll) +
        0.012 * (chance(col + 900, row + 900) - 0.5) +
        0.035 * lift;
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
