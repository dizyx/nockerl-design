/**
 * twist.ts: thin triangles on top of each other, each a little smaller and turned a little further, like a shell seen from above. Each has a bright line at its upper side and throws a hard shadow
 * on the one below. Where the wave of a message is, they turn further for a moment.
 */
import { clamp, FAST, mix, strength, TAU, type Shapes, type View } from './shapes.js';

const EACH = 0.86; // how large one is beside the one below it
const LOW = -0.026;
const LEAST = 7; // no triangle is smaller, from its middle to a corner

/** The triangle `p` in one gray, without what the next one on top of it hides. All of them whole would paint each pixel nine times. */
function around(s: Shapes, p: readonly number[], next: readonly number[], gray: number): void {
  for (let u = 0; u < 6; u += 2) {
    const v = (u + 2) % 6;
    const dx = next[v]! - next[u]!;
    const dy = next[v + 1]! - next[u + 1]!;
    const long = Math.hypot(dx, dy);
    /** How far a corner lies outside of this side of the next one. It is moved in by one point, so there is never a gap between the two. */
    const out = (i: number): number => 1 - (dx * (p[i + 1]! - next[u + 1]!) - dy * (p[i]! - next[u]!)) / long;
    let many = 0;
    let x0 = 0;
    let y0 = 0;
    let x1 = 0;
    let y1 = 0;
    const add = (x: number, y: number): void => {
      if (many === 0) [x0, y0] = [x, y];
      else if (many > 1) s.tri(x0, y0, x1, y1, x, y, gray);
      [x1, y1] = [x, y];
      many++;
    };
    for (let i = 0; i < 6; i += 2) {
      const j = (i + 2) % 6;
      const here = out(i);
      const there = out(j);
      if (here > 0) add(p[i]!, p[i + 1]!);
      if (here > 0 !== there > 0) add(mix(p[i]!, p[j]!, here / (here - there)), mix(p[i + 1]!, p[j + 1]!, here / (here - there)));
    }
  }
}

export function twist(s: Shapes, view: View): void {
  const { w, h, time } = view;
  const cx = w * 0.63;
  const cy = h * 0.46;
  const bend = 0.13 + 0.045 * Math.sin((time * TAU) / 47);
  let turn = time / 75;
  let more = 0;
  /** Turns the next one, as far as the waves push it, and says where its corners are. */
  const place = (size: number): number[] => {
    more = 0;
    for (const wave of view.waves) {
      const off = Math.abs(size * 0.62 - Math.hypot(wave.x - cx, wave.y - cy)) - wave.age * FAST;
      more += strength(wave) * Math.exp((-off * off) / 30_000);
    }
    turn += bend + 0.16 * more;
    return [0, 1, 2].flatMap((i) => [cx + Math.sin(turn + (i * TAU) / 3) * size, cy - Math.cos(turn + (i * TAU) / 3) * size]);
  };
  // The first one is larger than the page.
  let size = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 2.1;
  let p = place(size);
  for (let high = 0; size > LEAST; size *= EACH, high++) {
    const gray = LOW + 0.003 * high + 0.03 * more;
    // A small one lies lower, so its shadow is shorter.
    const deep = clamp(size / 60, 0.12, 1);
    for (let i = 0; i < 6; i += 2) {
      const j = (i + 2) % 6;
      s.shadow(p[j]!, p[j + 1]!, p[i]!, p[i + 1]!, 3 * deep, 11 * deep, gray - 0.05);
    }
    const next = place(size * EACH);
    if (size * EACH > LEAST) around(s, p, next, gray);
    else s.tri(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, gray);
    for (let i = 0; i < 6; i += 2) {
      const j = (i + 2) % 6;
      const up = clamp(((p[j]! - p[i]!) / Math.hypot(p[j]! - p[i]!, p[j + 1]! - p[i + 1]!)) * 1.3 - 0.1);
      s.line(p[i]!, p[i + 1]!, p[j]!, p[j + 1]!, gray + 0.055 * up, gray + 0.055 * up, up > 0 ? 1 : 0.5);
    }
    p = next;
  }
}
