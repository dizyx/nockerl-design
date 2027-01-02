/**
 * twist.ts: thin triangles on top of each other, each a little smaller and turned a little further, like a shell seen from above. Each has a bright line at its upper side and throws a hard shadow
 * on the one below. Where the wave of a message is, they turn further for a moment.
 */
import { clamp, FAST, strength, TAU, type Shapes, type View } from './shapes.js';

const EACH = 0.86; // how large one is beside the one below it
const LOW = -0.026;

export function twist(s: Shapes, view: View): void {
  const { w, h, time } = view;
  const cx = w * 0.63;
  const cy = h * 0.46;
  const bend = 0.13 + 0.045 * Math.sin((time * TAU) / 47);
  const p = [0, 0, 0, 0, 0, 0];
  s.ground(view, LOW);
  let turn = time / 75;
  let size = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 2.1;
  for (let high = 0; size > 7; size *= EACH, high++) {
    let more = 0;
    for (const wave of view.waves) {
      const off = Math.abs(size * 0.62 - Math.hypot(wave.x - cx, wave.y - cy)) - wave.age * FAST;
      more += strength(wave) * Math.exp((-off * off) / 30_000);
    }
    turn += bend + 0.16 * more;
    const gray = LOW + 0.003 * high + 0.03 * more;
    for (let i = 0; i < 3; i++) {
      const at = turn + (i * TAU) / 3;
      p[i * 2] = cx + Math.sin(at) * size;
      p[i * 2 + 1] = cy - Math.cos(at) * size;
    }
    // A small one lies lower, so its shadow is shorter.
    const deep = clamp(size / 60, 0.12, 1);
    for (let i = 0; i < 6; i += 2) {
      const j = (i + 2) % 6;
      s.shadow(p[j]!, p[j + 1]!, p[i]!, p[i + 1]!, 3 * deep, 11 * deep, gray - 0.05);
    }
    s.tri(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, gray);
    for (let i = 0; i < 6; i += 2) {
      const j = (i + 2) % 6;
      const up = clamp(((p[j]! - p[i]!) / Math.hypot(p[j]! - p[i]!, p[j + 1]! - p[i + 1]!)) * 1.3 - 0.1);
      s.line(p[i]!, p[i + 1]!, p[j]!, p[j + 1]!, gray + 0.055 * up, gray + 0.055 * up, up > 0 ? 1 : 0.5);
    }
  }
}
