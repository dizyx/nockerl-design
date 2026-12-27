/**
 * compare.ts: whether two pictures show the same, and a third one that shows where they do not.
 */
import { PNG } from 'pngjs';

/**
 * How far a color may be off and still count as the same, out of 255. The machines of GitHub are not all
 * built alike, and one can round a color to its neighbor.
 */
const STEP = 3;

export interface Comparison {
  /** How many pixels are different. */
  changed: number;
  /** The new picture, pale, with every changed pixel in red. */
  difference: PNG;
}

export function compare(before: PNG, after: PNG): Comparison {
  const [width, height] = [Math.max(before.width, after.width), Math.max(before.height, after.height)];
  const difference = new PNG({ width, height });
  let changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [a, b, to] = [at(before, x, y), at(after, x, y), (y * width + x) * 4];
      const same = a !== null && b !== null && a.every((value, i) => Math.abs(value - b[i]!) <= STEP);
      if (!same) changed++;
      const pale = b === null ? 255 : 255 - (255 - (b[0]! + b[1]! + b[2]!) / 3) / 4;
      difference.data.set(same ? [pale, pale, pale, 255] : [230, 0, 60, 255], to);
    }
  }
  return { changed, difference };
}

/** The color of a pixel, or null when the picture does not reach that far. */
function at(picture: PNG, x: number, y: number): number[] | null {
  if (x >= picture.width || y >= picture.height) return null;
  const from = (y * picture.width + x) * 4;
  return [...picture.data.subarray(from, from + 4)];
}
