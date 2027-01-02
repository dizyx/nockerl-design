/**
 * mountains.ts: the three peaks of the logo as a landscape. The sun goes over it once a minute, and each side of a mountain gets its light and its shade. A message makes every mountain rise
 * once, the front ones first.
 */
import { chance, clamp, mix, ring, seen, TAU, type Shapes, type View } from './shapes.js';

const RANGES = 7;
const ROOM = 64; // more mountains than any screen has in one range
const lists = Array.from({ length: RANGES }, () => new Float64Array(ROOM * 2));

interface Range { /** From the back (0) to the front (1). */ near: number; many: number; side: number; foot: number; step: number; /** The lowest place of its upper edge. */ valley: number }

export function mountains(s: Shapes, view: View): void {
  const { w, h, time } = view;
  const wide = clamp(w / 1280, 0.5, 1.25);
  const day = Math.sin((time * TAU) / 60 + 0.9);
  const sun = 0.25 + 0.75 * day;
  const lean = 0.34 * day;
  const rises = (x: number, foot: number, step: number): number => 0.8 * ring(view, x, foot - step * 0.4);

  const ranges: Range[] = lists.map((list, i) => {
    const near = i / (RANGES - 1);
    const step = mix(150, 430, near) * wide;
    const side = mix(1, 0.8, near);
    const foot = h * mix(0.27, 0.9, near ** 1.1) + step * side * 0.62;
    // The front ones go by more quickly than the ones far away.
    const gone = time * mix(0.5, 4.5, near * near) + i * 377;
    let many = 0;
    for (let k = Math.floor(gone / step) - 2; k <= Math.ceil((gone + w) / step) + 1 && many < ROOM; k++) {
      const x = (k + 0.5 + (chance(k, i * 7) - 0.5) * 0.5) * step - gone;
      list[many * 2] = x;
      list[many++ * 2 + 1] = step * side * (0.45 + 0.55 * chance(k + 31, i * 5 + 2)) * (1 + rises(x, foot, step));
    }
    many = seen(list, many, side);
    let valley = 0;
    for (let k = 1; k < many; k++) valley = Math.max(valley, foot - (list[k * 2 - 1]! + list[k * 2 + 1]! - side * (list[k * 2]! - list[k * 2 - 2]!)) / 2);
    return { near, many, side, foot, step, valley };
  });

  s.ground(view, 0.016);
  ranges.forEach(({ near, many, side, foot, step }, i) => {
    const list = lists[i]!;
    // What the next range covers as a whole is left out.
    const floor = i + 1 < RANGES ? Math.min(h, ranges[i + 1]!.valley + 1) : h;
    const base = mix(0.03, -0.034, near);
    const part = mix(0.009, 0.016, near);
    // The line between light and shade goes down from each peak and each valley, as the sun stands.
    const down = (x: number, high: number): number => x + lean * (high - (foot - floor));
    let before = 0;
    for (let k = 0; k + 1 < many; k++) {
      const ax = list[k * 2]!;
      const ah = list[k * 2 + 1]!;
      const bx = list[k * 2 + 2]!;
      const bh = list[k * 2 + 3]!;
      const x = (ax + bx) / 2 + (ah - bh) / (2 * side);
      const high = ah - side * (x - ax);
      const shade = base - part * (sun + rises(ax, foot, step));
      const light = base + part * (sun + rises(bx, foot, step));
      s.under(ax, foot - ah, x, foot - high, down(x, high), floor, down(ax, ah), floor, shade);
      s.under(x, foot - high, bx, foot - bh, down(bx, bh), floor, down(x, high), floor, light);
      if (k > 0) s.seam(ax, foot - ah, down(ax, ah), floor, shade, before);
      s.seam(x, foot - high, down(x, high), floor, light, shade);
      before = light;
    }
  });
}
