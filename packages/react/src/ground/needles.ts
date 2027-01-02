/**
 * needles.ts: a field of thin blades that lean in a slow wind. Each has two sides, and the light from above shines on the one that is turned to it. A message is a gust that blows all of them
 * away from it.
 */
import { chance, FAST, mix, strength, TAU, type Shapes, type View } from './shapes.js';

const GAP = 58; // from one blade to the next
const LONG = 58;
const WIDE = 11;

export function needles(s: Shapes, view: View): void {
  const { time } = view;
  const rows = Math.ceil(view.h / (GAP * 0.87)) + 2;
  const cols = Math.ceil(view.w / GAP) + 2;
  s.ground(view, -0.014);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = (col + (row % 2 ? 0.5 : 0) - 0.5) * GAP;
      const y = (row - 0.3) * GAP * 0.87;
      // Straight up is 0.
      let turn = 0.9 * Math.sin(TAU * (x / 980 + y / 1500 - time / 23)) + 0.55 * Math.sin(TAU * (x / 1900 - y / 720 + time / 37 + 0.4)) + 0.25 * (chance(col, row) - 0.5);
      let lift = 0;
      for (const wave of view.waves) {
        const off = Math.hypot(x - wave.x, y - wave.y) - wave.age * FAST;
        const its = Math.min(1, strength(wave) * Math.exp((-off * off) / 30_000) * 1.25);
        if (its <= 0.004) continue;
        let away = Math.atan2(y - wave.y, x - wave.x) + Math.PI / 2;
        while (away - turn > Math.PI) away -= TAU;
        while (away - turn < -Math.PI) away += TAU;
        turn = mix(turn, away, its);
        lift += its;
      }
      const ux = Math.sin(turn);
      const uy = -Math.cos(turn);
      const topX = x + ux * LONG * 0.5;
      const topY = y + uy * LONG * 0.5;
      const endX = x - ux * LONG * 0.275;
      const endY = y - uy * LONG * 0.275;
      // Where it is widest.
      const midX = x - ux * LONG * 0.1;
      const midY = y - uy * LONG * 0.1;
      const sideX = -uy * WIDE * 0.5;
      const sideY = ux * WIDE * 0.5;
      s.tri(topX + 2, topY + 7, midX + sideX + 2, midY + sideY + 7, midX - sideX + 2, midY - sideY + 7, -0.05, 0.6);
      s.tri(endX + 2, endY + 7, midX + sideX + 2, midY + sideY + 7, midX - sideX + 2, midY - sideY + 7, -0.05, 0.6);
      const gray = 0.016 + 0.02 * lift;
      const light = (uy * 0.5 - ux * 0.87) * (0.046 + 0.03 * lift);
      s.quad(topX, topY, midX + sideX, midY + sideY, endX, endY, midX, midY, gray + light);
      s.quad(topX, topY, midX - sideX, midY - sideY, endX, endY, midX, midY, gray - light);
    }
  }
}
