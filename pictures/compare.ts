/**
 * compare.ts: whether two pictures show the same, and a third one that shows where they do not.
 */
import { PNG } from 'pngjs';

/**
 * How far a color may be off and still count as the same, out of 255. The machines of GitHub are not all
 * built alike, and one can round a color to its neighbor.
 */
const STEP = 3;

/**
 * The finest edge of a letter can lie a pixel outside of its box. A browser draws that pixel only when it draws everything anew, and not when it
 * only renews what has changed, so it is there at random. Nobody sees a single pixel that is so little off, with nothing changed around it.
 */
const ALONE = 16;

export interface Comparison {
  /** How many pixels are different. */
  changed: number;
  /** The new picture, pale, with every changed pixel in red. */
  difference: PNG;
}

export function compare(before: PNG, after: PNG): Comparison {
  const [width, height] = [Math.max(before.width, after.width), Math.max(before.height, after.height)];
  const off = new Uint8Array(width * height);
  for (let i = 0; i < off.length; i++) off[i] = apart(at(before, i % width, Math.floor(i / width)), at(after, i % width, Math.floor(i / width)));
  const isOff = (x: number, y: number): boolean => x >= 0 && x < width && (off[y * width + x] ?? 0) > STEP;
  const isAlone = (x: number, y: number): boolean => ![-1, 0, 1].some((down) => [-1, 0, 1].some((side) => (down !== 0 || side !== 0) && isOff(x + side, y + down)));

  const difference = new PNG({ width, height });
  let changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [b, to] = [at(after, x, y), (y * width + x) * 4];
      const same = !isOff(x, y) || (off[y * width + x]! <= ALONE && isAlone(x, y));
      if (!same) changed++;
      const pale = b === null ? 255 : 255 - (255 - (b[0]! + b[1]! + b[2]!) / 3) / 4;
      difference.data.set(same ? [pale, pale, pale, 255] : [230, 0, 60, 255], to);
    }
  }
  return { changed, difference };
}

/** How far two colors are apart, out of 255. */
const apart = (a: number[] | null, b: number[] | null): number => (a && b ? Math.max(...a.map((value, i) => Math.abs(value - b[i]!))) : 255);

/** The color of a pixel, or null when the picture does not reach that far. */
function at(picture: PNG, x: number, y: number): number[] | null {
  if (x >= picture.width || y >= picture.height) return null;
  const from = (y * picture.width + x) * 4;
  return [...picture.data.subarray(from, from + 4)];
}
