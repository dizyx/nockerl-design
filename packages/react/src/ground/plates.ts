/**
 * plates.ts: thin triangles that stand at different heights, and rise and sink slowly. Each has a bright line at its upper side and throws a hard shadow on the ones that stand lower. A message
 * makes one after the other jump up.
 */
import { chance, clamp, kept, mix, ring, TAU, type Shapes, type View } from './shapes.js';

const CELL = 128; // how large a cell is, with two triangles in it
const JITTER = 0.34; // how far a corner may lie from its place, as a part of a cell
const MOST = 2.4; // how high a plate can stand. 1 is the highest without a wave
const FALL_X = 3; // how far the shadow of one height falls
const FALL_Y = 13;
const SHADE = 0.034;
const LINE = 0.06;

type Point = readonly [x: number, y: number];
interface Plate { a: Point; b: Point; c: Point; x: number; y: number; own: number; high: number }
/** Where two plates meet, from left to right. At the edge of the page one of them is missing. */
interface Side { from: Point; to: Point; above: Plate | undefined; below: Plate | undefined; /** How much its line is turned to the light. */ up: number; /** On which plates its shadow can fall. */ reaches: Plate[] }
interface Net { plates: Plate[]; sides: Side[] }

/** A shape that is cut, one corner after the other: where it is, and how far it lies inside of its smooth edge. */
let cut: number[] = [];
/** Cuts off what does not lie on the plate. */
function cutTo({ a, b, c }: Plate): void {
  const way = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? 1 : -1;
  for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
    const all = cut;
    const inside = (i: number): number => way * ((v[0] - u[0]) * (all[i + 1]! - u[1]) - (v[1] - u[1]) * (all[i]! - u[0]));
    cut = [];
    for (let i = 0, before = all.length - 3; i < all.length; before = i, i += 3) {
      const last = inside(before);
      const now = inside(i);
      if (now >= 0 !== last >= 0) {
        const t = last / (last - now);
        for (let k = 0; k < 3; k++) cut.push(mix(all[before + k]!, all[i + k]!, t));
      }
      if (now >= 0) cut.push(all[i]!, all[i + 1]!, all[i + 2]!);
    }
  }
}
/** What falls down from a side when its plate stands `more` higher, as far as it lies on the plate `on`. */
function fallsOn(on: Plate, { from, to }: Side, more: number, px: number): boolean {
  const deep = (((to[0] - from[0]) * FALL_Y - (to[1] - from[1]) * FALL_X) / Math.hypot(to[0] - from[0], to[1] - from[1])) * more;
  if (deep <= 1e-3) return false;
  const far = more * (1 + px / deep);
  cut = [from[0], from[1], deep, to[0], to[1], deep, to[0] + FALL_X * far, to[1] + FALL_Y * far, -px, from[0] + FALL_X * far, from[1] + FALL_Y * far, -px];
  cutTo(on);
  return cut.length > 0;
}

/** All plates of a page. Each corner of a grid lies a little beside its place, and the line between the two plates of a cell goes the other way in every second cell, so it never looks like stripes. */
const netOf = kept((w, h): Net => {
  const cols = Math.floor(w / CELL) + 1;
  const rows = Math.floor(h / CELL) + 1;
  const points = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i): Point => {
    const col = i % (cols + 1);
    const row = Math.floor(i / (cols + 1));
    if (col === 0 || row === 0 || col === cols || row === rows) return [col * CELL, row * CELL];
    return [(col + (chance(col, row) - 0.5) * 2 * JITTER) * CELL, (row + (chance(col + 101, row + 211) - 0.5) * 2 * JITTER) * CELL];
  });
  const plates: Plate[] = [];
  const sides = new Map<string, Side>();
  const around = new Map<Point, Plate[]>(points.map((one) => [one, []]));
  const add = (a: Point, b: Point, c: Point, own: number): void => {
    const plate: Plate = { a, b, c, x: (a[0] + b[0] + c[0]) / 3, y: (a[1] + b[1] + c[1]) / 3, own, high: 0 };
    plates.push(plate);
    for (const point of [a, b, c]) around.get(point)!.push(plate);
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      const [from, to] = v[0] < u[0] || (v[0] === u[0] && v[1] < u[1]) ? [v, u] : [u, v];
      const key = `${points.indexOf(from)} ${points.indexOf(to)}`;
      const side = sides.get(key) ?? { from, to, above: undefined, below: undefined, up: clamp(((to[0] - from[0]) / Math.hypot(to[0] - from[0], to[1] - from[1])) * 1.4 - 0.2), reaches: [] };
      const isAbove = (to[0] - from[0]) * (plate.y - from[1]) - (to[1] - from[1]) * (plate.x - from[0]) < 0;
      side[isAbove ? 'above' : 'below'] = plate;
      sides.set(key, side);
    }
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const at = row * (cols + 1) + col;
      const [tl, tr, bl, br] = [points[at]!, points[at + 1]!, points[at + cols + 1]!, points[at + cols + 2]!];
      const own = (half: number): number => chance(col * 2 + half + 11, row + 5);
      if ((col + row) % 2 === 0) {
        add(tl, tr, br, own(0));
        add(tl, br, bl, own(1));
      } else {
        add(tl, tr, bl, own(0));
        add(tr, br, bl, own(1));
      }
    }
  }
  for (const side of sides.values()) {
    if (!side.above) continue;
    for (const plate of new Set([...around.get(side.from)!, ...around.get(side.to)!])) if (plate !== side.above && fallsOn(plate, side, MOST, 1)) side.reaches.push(plate);
  }
  return { plates, sides: [...sides.values()] };
});

const grayOf = ({ high }: Plate): number => 0.052 * (high - 0.55);

export function plates(s: Shapes, view: View): void {
  const { plates: all, sides } = netOf(view.w, view.h);
  for (const plate of all) {
    const { x, y, own } = plate;
    const slow = 0.5 + 0.5 * Math.sin(TAU * (own + view.time / 17 - (x + y * 1.4) / 1500));
    plate.high = clamp(own * 0.62 + 0.38 * slow + 1.7 * ring(view, x, y, 5200), 0, MOST);
  }
  for (const plate of all) s.tri(plate.a[0], plate.a[1], plate.b[0], plate.b[1], plate.c[0], plate.c[1], grayOf(plate));

  // The bright line lies inside of the lower one of two plates, at its upper side.
  for (const { from, to, below, up } of sides) {
    if (!below || up === 0) continue;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const wide = 0.5 + s.px * 1.5;
    const nx = (-(to[1] - from[1]) / long) * wide;
    const ny = ((to[0] - from[0]) / long) * wide;
    const near = 0.5 + s.px / 2;
    const gray = grayOf(below) + LINE * up;
    s.corner(from[0], from[1], gray, 1, near);
    s.corner(to[0], to[1], gray, 1, near);
    s.corner(to[0] + nx, to[1] + ny, gray, 1, near - wide);
    s.corner(from[0], from[1], gray, 1, near);
    s.corner(to[0] + nx, to[1] + ny, gray, 1, near - wide);
    s.corner(from[0] + nx, from[1] + ny, gray, 1, near - wide);
  }

  for (const side of sides) {
    if (!side.above) continue;
    for (const plate of side.reaches) {
      const more = side.above.high - plate.high;
      if (more <= 0 || !fallsOn(plate, side, more, s.px)) continue;
      const gray = grayOf(plate) - SHADE;
      for (let i = 6; i < cut.length; i += 3) {
        s.corner(cut[0]!, cut[1]!, gray, 1, cut[2]!);
        s.corner(cut[i - 3]!, cut[i - 2]!, gray, 1, cut[i - 1]!);
        s.corner(cut[i]!, cut[i + 1]!, gray, 1, cut[i + 2]!);
      }
    }
  }

  // And where two of them meet, one pixel goes from the one to the other.
  for (const { from, to, above, below, up } of sides) {
    if (!above || !below) continue;
    const deep = (((to[0] - from[0]) * FALL_Y - (to[1] - from[1]) * FALL_X) / Math.hypot(to[0] - from[0], to[1] - from[1])) * (above.high - below.high);
    s.seam(from[0], from[1], to[0], to[1], grayOf(above), grayOf(below) + mix(LINE * up, -SHADE, clamp(deep / s.px)));
  }
}
