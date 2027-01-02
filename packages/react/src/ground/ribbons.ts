/**
 * ribbons.ts: long bands of paper that hang from above and turn slowly. Each piece of a band is flat, so it is bright, dark or nearly gone, as it is turned to the light. A message turns them
 * over once, one after the other.
 */
import { chance, clamp, FAST, TAU, type Shapes, type View } from './shapes.js';

const WIDE = 92;
const TALL = 168; // how long one piece is
const LEAN = -0.16;

export function ribbons(s: Shapes, view: View): void {
  const { w, h, time } = view;
  const first = Math.floor((LEAN * h) / WIDE) - 1;
  const last = Math.ceil((w - LEAN * h) / WIDE) + 1;
  const rows = Math.ceil(h / TALL) + 2;
  /** The middle of a band at a height, where its pieces begin, and how far it is turned there. */
  const middle = (band: number, y: number): number => (band + 0.5) * WIDE + LEAN * y;
  const begins = (band: number, row: number): number => (row - 1 + chance(band + 40, 3)) * TALL + (chance(band, row + 60) - 0.5) * 70;
  const turned = (band: number, y: number): number => {
    let turn = 1.05 * Math.sin(TAU * (band * 0.083 + y / 1500 - time / 33)) + 0.55 * Math.sin(TAU * (band * 0.047 - y / 2100 + time / 51 + 0.2)) + 0.7 * (chance(band, 7) - 0.5);
    for (const wave of view.waves) turn += TAU * clamp(0.5 - (Math.hypot(middle(band, y) - wave.x, y - wave.y) - wave.age * FAST) / 560);
    return turn;
  };
  s.ground(view, -0.034);
  // First the shadows, so none lies on a band beside it.
  for (const isShadow of [true, false]) {
    for (let band = first; band <= last; band++) {
      for (let row = 0; row < rows; row++) {
        const y0 = begins(band, row);
        const y1 = begins(band, row + 1);
        if (y1 < 0 || y0 > h) continue;
        const turn0 = turned(band, y0);
        const turn1 = turned(band, y1);
        const w0 = Math.cos(turn0) * WIDE * 0.47;
        const w1 = Math.cos(turn1) * WIDE * 0.47;
        const x0 = middle(band, y0);
        const x1 = middle(band, y1);
        if (isShadow) {
          s.quad(x0 - w0 + 5, y0 + 10, x0 + w0 + 5, y0 + 10, x1 + w1 + 5, y1 + 10, x1 - w1 + 5, y1 + 10, -0.08, 0.7);
          continue;
        }
        const turn = (turn0 + turn1) / 2;
        const face = Math.cos(turn) > 0 ? 1 : -1;
        const gray = (face > 0 ? 0.006 : -0.008) + 0.036 * Math.sin(turn) * face;
        s.quad(x0 - w0, y0, x0 + w0, y0, x1 + w1, y1, x1 - w1, y1, gray);
        s.line(x0 - w0 * face, y0, x1 - w1 * face, y1, gray + 0.035, gray + 0.035, 0.9);
        s.line(x0 + w0 * face, y0, x1 + w1 * face, y1, gray);
      }
    }
  }
}
