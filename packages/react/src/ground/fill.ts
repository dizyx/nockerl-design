/**
 * fill.ts: the same picture as the graphics chip makes, by plain arithmetic. For a browser without such a chip, where the ground stands still then, and for the tests.
 */
import { clamp, SIZE, type Shapes } from './shapes.js';

/**
 * A number from 0 to 1 for a pixel of the screen, as different as possible from the ones beside it. A screen has 255 steps for a gray, and in the dark theme one of them is 6 % more light.
 * So a gray between two steps becomes some pixels of the one and some of the other, and this number decides which.
 */
export function dot(x: number, y: number): number {
  const a = 0.06711056 * x + 0.00583715 * y;
  const b = 52.9829189 * (a - Math.floor(a));
  return b - Math.floor(b);
}

export function fill(shapes: Shapes, w: number, h: number, dpr: number, base: readonly number[]): Uint8ClampedArray<ArrayBuffer> {
  const wide = Math.round(w * dpr);
  const high = Math.round(h * dpr);
  const gray = new Float32Array(wide * high);
  const { all, many } = shapes;
  for (let at = 0; at < many * SIZE; at += SIZE * 3) {
    const p = at;
    let [q, r] = [at + SIZE, at + SIZE * 2];
    const twice = (all[q]! - all[p]!) * (all[r + 1]! - all[p + 1]!) - (all[q + 1]! - all[p + 1]!) * (all[r]! - all[p]!);
    if (twice === 0) continue;
    if (twice < 0) [q, r] = [r, q];
    const sides = [[q, r], [r, p], [p, q]].map(([a, b]) => {
      const [x0, y0, x1, y1] = [all[a!]! * dpr, all[a! + 1]! * dpr, all[b!]! * dpr, all[b! + 1]! * dpr];
      // A pixel right on a side that two triangles have in common belongs to one of them.
      return { x0, y0, dx: x1 - x0, dy: y1 - y0, least: y1 < y0 || (y1 === y0 && x1 > x0) ? 0 : Number.MIN_VALUE };
    });
    const [qr, rp, pq] = sides as [(typeof sides)[0], (typeof sides)[0], (typeof sides)[0]];
    const part = 1 / (Math.abs(twice) * dpr * dpr);
    const top = Math.max(0, Math.floor(Math.min(all[p + 1]!, all[q + 1]!, all[r + 1]!) * dpr));
    const end = Math.min(high, Math.ceil(Math.max(all[p + 1]!, all[q + 1]!, all[r + 1]!) * dpr) + 1);
    const from = Math.max(0, Math.floor(Math.min(all[p]!, all[q]!, all[r]!) * dpr));
    const to = Math.min(wide, Math.ceil(Math.max(all[p]!, all[q]!, all[r]!) * dpr) + 1);
    const isFlat = all[p + 3] === 1 && Math.min(all[p + 4]!, all[q + 4]!, all[r + 4]!, all[p + 5]!, all[q + 5]!, all[r + 5]!) > 99 && all[p + 2] === all[q + 2] && all[p + 2] === all[r + 2];
    for (let y = top; y < end; y++) {
      const inside = (x: number): boolean => sides.every((one) => one.dx * (y + 0.5 - one.y0) - one.dy * (x + 0.5 - one.x0) >= one.least);
      // First roughly where the row begins and ends in here, and then exactly.
      let left = from;
      let right = to;
      for (const { x0, y0, dx, dy } of sides) {
        const x = x0 + (dx * (y + 0.5 - y0)) / dy - 0.5;
        if (dy < 0) left = Math.max(left, Math.min(to, Math.floor(x) - 1));
        else if (dy > 0) right = Math.min(right, Math.max(from, Math.ceil(x) + 2));
      }
      while (left < right && !inside(left)) left++;
      while (right > left && !inside(right - 1)) right--;
      if (left >= right) continue;
      if (isFlat) {
        gray.fill(all[p + 2]!, y * wide + left, y * wide + right);
        continue;
      }
      for (let x = left; x < right; x++) {
        const u = (qr.dx * (y + 0.5 - qr.y0) - qr.dy * (x + 0.5 - qr.x0)) * part;
        const v = (rp.dx * (y + 0.5 - rp.y0) - rp.dy * (x + 0.5 - rp.x0)) * part;
        const t = (pq.dx * (y + 0.5 - pq.y0) - pq.dy * (x + 0.5 - pq.x0)) * part;
        const of = (k: number): number => all[p + k]! * u + all[q + k]! * v + all[r + k]! * t;
        const solid = of(3) * clamp(Math.min(of(4), of(5)) * dpr + 0.5);
        const i = y * wide + x;
        gray[i]! += (of(2) - gray[i]!) * solid;
      }
    }
  }
  const pixels = new Uint8ClampedArray(wide * high * 4);
  for (let y = 0, i = 0; y < high; y++) {
    for (let x = 0; x < wide; x++, i++) {
      const more = gray[i]! * 255 + dot(x + 0.5, y + 0.5);
      for (let c = 0; c < 3; c++) pixels[i * 4 + c] = Math.floor(base[c]! * 255 + more);
      pixels[i * 4 + 3] = 255;
    }
  }
  return pixels;
}
