/**
 * shapes.ts: every ground is a list of triangles, made anew for each picture by plain arithmetic. So the same numbers work in a browser, on Android and on a Mac, a test can read them, and the
 * graphics chip only has to fill them. Each corner says how bright it is, and how far it lies inside of a smooth edge.
 */

export const TAU = Math.PI * 2;
/** A number from 0 to 1 that looks like chance and is always the same for the same place. So a ground looks the same every time. */
export function chance(x: number, y: number): number {
  let h = Math.imul(x, 374_761_393) + Math.imul(y, 668_265_263);
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  h = h ^ (h >>> 16);
  return (h & 0xffffff) / 16_777_216;
}
export const clamp = (value: number, low = 0, high = 1): number => (value < low ? low : value > high ? high : value);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Somebody has sent something: a ring that runs out from there. */
export interface Wave { x: number; y: number; /** In seconds. */ age: number; /** 1 for a message, and less for an answer. */ much: number }
/** What a ground is drawn for. All lengths are in points, so they do not depend on the screen. */
export interface View { w: number; h: number; /** How many pixels of the screen one point has. */ dpr: number; /** In seconds. */ time: number; waves: readonly Wave[] }

/** How far a ring runs in a second. */
export const FAST = 760;
/** After so many seconds nobody sees anything of a wave any more. */
export const WAVE_LASTS = 4.5;
export const strength = (wave: Wave): number => wave.much * Math.exp(-wave.age * 0.95);
/** How much of one wave is at a place right now, from 0 to about 1. */
export function ringOf(wave: Wave, x: number, y: number, wide = 17_000): number {
  const off = Math.hypot(x - wave.x, y - wave.y) - wave.age * FAST;
  return strength(wave) * Math.exp((-off * off) / wide);
}
/** The same, for all waves together. */
export function ring(view: View, x: number, y: number, wide = 17_000): number {
  let sum = 0;
  for (const wave of view.waves) sum += ringOf(wave, x, y, wide);
  return sum;
}

/** How many numbers one corner has. */
export const SIZE = 6;
/** For an edge that is not smooth, so everything lies far inside of it. */
const INSIDE = 9999;

/**
 * The list. Each corner has six numbers: where it is (2), how much brighter than the ground it is (1), how solid (1), and how far it lies inside of two smooth edges (2).
 * What comes later lies on top. Between its corners everything goes evenly, and within one pixel around a smooth edge it fades out.
 */
export class Shapes {
  all = new Float32Array(SIZE * 3 * 2048);
  /** How many corners there are. */
  many = 0;
  /** One pixel of the screen, in points. */
  px = 1;

  begin(dpr: number): void {
    this.many = 0;
    this.px = 1 / dpr;
  }

  corner(x: number, y: number, gray: number, solid: number, inside: number, also = INSIDE): void {
    const at = this.many++ * SIZE;
    if (at + SIZE > this.all.length) {
      const more = new Float32Array(this.all.length * 2);
      more.set(this.all);
      this.all = more;
    }
    const { all } = this;
    all[at] = x;
    all[at + 1] = y;
    all[at + 2] = gray;
    all[at + 3] = solid;
    all[at + 4] = inside;
    all[at + 5] = also;
  }

  /** A triangle in one gray, with hard edges. */
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, gray: number, solid = 1): void {
    this.corner(x0, y0, gray, solid, INSIDE);
    this.corner(x1, y1, gray, solid, INSIDE);
    this.corner(x2, y2, gray, solid, INSIDE);
  }

  /** The same with four corners, one after the other. */
  quad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, gray: number, solid = 1): void {
    this.tri(x0, y0, x1, y1, x2, y2, gray, solid);
    this.tri(x0, y0, x2, y2, x3, y3, gray, solid);
  }

  /** All of the page. */
  ground(view: View, gray: number): void {
    this.quad(0, 0, view.w, 0, view.w, view.h, 0, view.h, gray);
  }

  /** Where two flat parts meet: one pixel wide, from the gray of the one to the gray of the other. `up` is the gray above a line that goes from left to right. */
  seam(x0: number, y0: number, x1: number, y1: number, up: number, down: number): void {
    const long = Math.hypot(x1 - x0, y1 - y0);
    if (long < 1e-6) return;
    const nx = ((y1 - y0) / long) * this.px * 0.5;
    const ny = (-(x1 - x0) / long) * this.px * 0.5;
    this.corner(x0 + nx, y0 + ny, up, 1, INSIDE);
    this.corner(x1 + nx, y1 + ny, up, 1, INSIDE);
    this.corner(x1 - nx, y1 - ny, down, 1, INSIDE);
    this.corner(x0 + nx, y0 + ny, up, 1, INSIDE);
    this.corner(x1 - nx, y1 - ny, down, 1, INSIDE);
    this.corner(x0 - nx, y0 - ny, down, 1, INSIDE);
  }

  /** A thin line with two smooth sides, one point wide. */
  line(x0: number, y0: number, x1: number, y1: number, gray0: number, gray1 = gray0, solid = 1): void {
    const long = Math.hypot(x1 - x0, y1 - y0);
    if (long < 1e-6) return;
    const out = 0.5 + this.px;
    const nx = ((y1 - y0) / long) * out;
    const ny = (-(x1 - x0) / long) * out;
    const near = 0.5 - out;
    const far = 0.5 + out;
    this.corner(x0 + nx, y0 + ny, gray0, solid, near, far);
    this.corner(x1 + nx, y1 + ny, gray1, solid, near, far);
    this.corner(x1 - nx, y1 - ny, gray1, solid, far, near);
    this.corner(x0 + nx, y0 + ny, gray0, solid, near, far);
    this.corner(x1 - nx, y1 - ny, gray1, solid, far, near);
    this.corner(x0 - nx, y0 - ny, gray0, solid, far, near);
  }

  /** What falls down from a side, as far as (fallX, fallY): a hard shadow. The side itself is hidden by what throws it, so only the lower edge is smooth. Nothing falls from a side that looks up. */
  shadow(x0: number, y0: number, x1: number, y1: number, fallX: number, fallY: number, gray: number, solid = 1): void {
    const deep = ((x1 - x0) * fallY - (y1 - y0) * fallX) / (Math.hypot(x1 - x0, y1 - y0) || 1);
    if (deep <= 0) return;
    const more = 1 + this.px / deep;
    const dx = fallX * more;
    const dy = fallY * more;
    this.corner(x0, y0, gray, solid, deep);
    this.corner(x1, y1, gray, solid, deep);
    this.corner(x1 + dx, y1 + dy, gray, solid, -this.px);
    this.corner(x0, y0, gray, solid, deep);
    this.corner(x1 + dx, y1 + dy, gray, solid, -this.px);
    this.corner(x0 + dx, y0 + dy, gray, solid, -this.px);
  }

  /** A shape with four corners whose first side, from (x0, y0) to (x1, y1), goes to the right and is smooth. The two others lie below it, first the one below (x1, y1). */
  under(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, gray: number): void {
    const long = Math.hypot(x1 - x0, y1 - y0);
    if (long < 1e-6) return;
    /** How far a place lies below the smooth side. */
    const below = (x: number, y: number): number => ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) / long;
    const right = below(x2, y2);
    const left = below(x3, y3);
    if (left <= 0 && right <= 0) return;
    // It goes one pixel over that side, along its two other sides. So two shapes beside each other still meet.
    const a = left > this.px ? this.px / left : 0;
    const b = right > this.px ? this.px / right : 0;
    const ax = x0 + (x0 - x3) * a;
    const ay = y0 + (y0 - y3) * a;
    const bx = x1 + (x1 - x2) * b;
    const by = y1 + (y1 - y2) * b;
    this.corner(ax, ay, gray, 1, below(ax, ay));
    this.corner(bx, by, gray, 1, below(bx, by));
    this.corner(x2, y2, gray, 1, right);
    this.corner(ax, ay, gray, 1, below(ax, ay));
    this.corner(x2, y2, gray, 1, right);
    this.corner(x3, y3, gray, 1, left);
  }
}

/** Keeps what was made for the last few sizes. A page has a large ground, and its settings show small ones beside it. */
export function kept<T>(make: (w: number, h: number) => T): (w: number, h: number) => T {
  const all = new Map<string, T>();
  return (w, h) => {
    const key = `${w} ${h}`;
    const has = all.get(key) ?? make(w, h);
    all.delete(key);
    all.set(key, has);
    if (all.size > 6) all.delete(all.keys().next().value!);
    return has;
  };
}

/**
 * Peaks with straight sides that stand in one row, sorted from left to right. One that lies behind another one is taken out. `list` has two numbers for each, its place and its height, and the
 * answer says how many are left.
 */
export function seen(list: Float64Array, many: number, side: number): number {
  for (let i = 1; i < many; i++) {
    const x = list[i * 2]!;
    const h = list[i * 2 + 1]!;
    let at = i;
    for (; at > 0 && list[(at - 1) * 2]! > x; at--) list.copyWithin(at * 2, at * 2 - 2, at * 2);
    list[at * 2] = x;
    list[at * 2 + 1] = h;
  }
  let left = 0;
  for (let i = 0; i < many; i++) {
    const x = list[i * 2]!;
    const h = list[i * 2 + 1]!;
    if (left > 0 && list[left * 2 - 1]! - side * (x - list[left * 2 - 2]!) >= h) continue;
    while (left > 0 && h - side * (x - list[left * 2 - 2]!) >= list[left * 2 - 1]!) left--;
    list[left * 2] = x;
    list[left * 2 + 1] = h;
    left++;
  }
  return left;
}
