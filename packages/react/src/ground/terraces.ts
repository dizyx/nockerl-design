/**
 * terraces.ts: a landscape from straight above, as a map shows it. Each step is a layer that is cut along straight lines, with a bright line at its upper side and a hard shadow below. The land
 * rises and sinks slowly, so the steps wander. A message sends a swell through it, and a step of its own runs out from there.
 */
import { chance, clamp, kept, ring, TAU, type Shapes, type View } from './shapes.js';

const CELL = 104;
const JITTER = 0.3;
const STEPS = 7;
const LOW = -0.036;
const EACH = 0.0135; // how much brighter one step is than the one below
const SHADE = -0.09; // a shadow. Darker than this would be less than black on the dark ground, and a graphics chip cuts that off before it lays it over the picture

/** How high the land is there, from 0 to 1. */
function land(x: number, y: number, view: View): number {
  const t = view.time;
  const waves = 0.2 * Math.sin(TAU * (x / 1130 + y / 1710 + t / 97)) + 0.16 * Math.sin(TAU * (x / 790 - y / 940 - t / 71 + 0.31)) + 0.15 * Math.sin(TAU * (x / 1490 - y / 560 + t / 113 + 0.62)) + 0.07 * Math.sin(TAU * (x / 430 + y / 610 + t / 61 + 0.18));
  return clamp(0.5 + waves + 0.3 * ring(view, x, y, 26_000), 0, 0.999);
}

/** The net that the steps are cut from. It always lies in the same place, and `cells` has three numbers of corners for each of its triangles. */
interface Net { xs: Float32Array; ys: Float32Array; heights: Float32Array; cells: Uint16Array }
const netOf = kept((w, h): Net => {
  const cols = Math.ceil(w / CELL) + 3;
  const rows = Math.ceil(h / CELL) + 3;
  const xs = new Float32Array(cols * rows);
  const ys = new Float32Array(cols * rows);
  const cells = new Uint16Array((cols - 1) * (rows - 1) * 6);
  for (let row = 0, at = 0, to = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++, at++) {
      xs[at] = (col - 1 + (row % 2 ? 0.5 : 0) + (chance(col, row) - 0.5) * 2 * JITTER) * CELL;
      ys[at] = (row - 1 + (chance(col + 101, row + 211) - 0.5) * 2 * JITTER) * CELL;
      if (row === rows - 1 || col === cols - 1) continue;
      const below = at + cols;
      cells.set(row % 2 ? [at, at + 1, below + 1, at, below + 1, below] : [at, at + 1, below, at + 1, below + 1, below], to);
      to += 6;
    }
  }
  return { xs, ys, heights: new Float32Array(xs.length), cells };
});

/** Where the edge of a step runs: from left to right, and whether the step lies above it. */
interface Edge { x0: number; y0: number; x1: number; y1: number; isAbove: boolean }

export function terraces(s: Shapes, view: View): void {
  const { xs, ys, heights, cells } = netOf(view.w, view.h);
  for (let i = 0; i < heights.length; i++) heights[i] = land(xs[i]!, ys[i]!, view) * STEPS;
  s.ground(view, LOW);
  for (let step = 1; step < STEPS; step++) {
    const gray = LOW + step * EACH;
    const edges: Edge[] = [];
    const flat: number[] = [];
    for (let i = 0; i < cells.length; i += 3) {
      let p = cells[i]!;
      let q = cells[i + 1]!;
      let r = cells[i + 2]!;
      const isP = heights[p]! > step;
      const isQ = heights[q]! > step;
      const isR = heights[r]! > step;
      if (!isP && !isQ && !isR) continue;
      if (isP && isQ && isR) {
        // What the next step covers as a whole is left out.
        if (Math.min(heights[p]!, heights[q]!, heights[r]!) <= step + 1) flat.push(xs[p]!, ys[p]!, xs[q]!, ys[q]!, xs[r]!, ys[r]!);
        continue;
      }
      // `p` is the corner that is alone on its side of the edge.
      if (isP === isR) [p, q, r] = [q, r, p];
      else if (isP === isQ) [p, q, r] = [r, p, q];
      const toQ = (step - heights[p]!) / (heights[q]! - heights[p]!);
      const toR = (step - heights[p]!) / (heights[r]! - heights[p]!);
      const x0 = xs[p]! + (xs[q]! - xs[p]!) * toQ;
      const y0 = ys[p]! + (ys[q]! - ys[p]!) * toQ;
      const x1 = xs[p]! + (xs[r]! - xs[p]!) * toR;
      const y1 = ys[p]! + (ys[r]! - ys[p]!) * toR;
      const isAlone = heights[p]! > step;
      if (isAlone) flat.push(xs[p]!, ys[p]!, x0, y0, x1, y1);
      else flat.push(x0, y0, xs[q]!, ys[q]!, xs[r]!, ys[r]!, x0, y0, xs[r]!, ys[r]!, x1, y1);
      const edge = x1 < x0 ? { x0: x1, y0: y1, x1: x0, y1: y0 } : { x0, y0, x1, y1 };
      const isOver = (edge.x1 - edge.x0) * (ys[p]! - edge.y0) - (edge.y1 - edge.y0) * (xs[p]! - edge.x0) < 0;
      edges.push({ ...edge, isAbove: isOver === isAlone });
    }
    for (const { x0, y0, x1, y1, isAbove } of edges) if (isAbove) s.shadow(x0, y0, x1, y1, 3, 10, SHADE, 0.45);
    for (let i = 0; i < flat.length; i += 6) s.tri(flat[i]!, flat[i + 1]!, flat[i + 2]!, flat[i + 3]!, flat[i + 4]!, flat[i + 5]!, gray);
    for (const { x0, y0, x1, y1, isAbove } of edges) {
      const up = isAbove ? 0 : clamp(((x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1)) * 1.4 - 0.2);
      s.line(x0, y0, x1, y1, gray + 0.05 * up, gray + 0.05 * up, isAbove ? 0.5 : 0.35 + 0.65 * up);
    }
  }
}
