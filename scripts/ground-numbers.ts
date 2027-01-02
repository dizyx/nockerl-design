#!/usr/bin/env bun
/**
 * ground-numbers.ts: writes ground-numbers.json. Every ground is a list of triangles that plain arithmetic makes, once in TypeScript, once in Kotlin and once in Swift. A test on each platform
 * reads this file and makes the same lists, so all three draw the same picture.
 *
 *   bun scripts/ground-numbers.ts               writes the file, after a ground has changed on purpose
 *   bun scripts/ground-numbers.ts plates 0      prints every corner of one ground in the first view, one in a line, to find the first one that is different
 */
import { GROUNDS, type NockerlGround } from '../packages/react/src/ground/grounds';
import { Shapes, SIZE, type View } from '../packages/react/src/ground/shapes';

export const FILE = `${import.meta.dir}/ground-numbers.json`;
/** A phone, a laptop with two waves at once, and a small one in the settings. */
export const VIEWS: View[] = [
  { w: 443, h: 900, dpr: 2, time: 24, waves: [] },
  { w: 1180, h: 800, dpr: 1.5, time: 61.3, waves: [{ x: 900, y: 760, age: 0.55, much: 1 }, { x: 120, y: 700, age: 0.1, much: 0.7 }] },
  { w: 260, h: 440, dpr: 1, time: 300.7, waves: [{ x: 130, y: 430, age: 0.3, much: 1 }] },
];
/** One of so many corners is in the file, with all of its numbers. */
const EVERY = 61;

export interface Numbers {
  /** How many corners there are. */ many: number;
  /** Each of the six numbers of a corner, over all corners together. */ sums: number[];
  /** The same, but the corner `i` counts `i % 97` times. So another order is found, too. */ inOrder: number[];
  /** Every 61st corner, from the first one on: its six numbers. */ corners: number[][];
}
export const round = (value: number): number => Math.round(value * 10_000) / 10_000;

export function numbersOf(ground: NockerlGround, view: View): Numbers {
  const shapes = new Shapes();
  shapes.begin(view.dpr);
  GROUNDS[ground](shapes, view);
  const sums = Array.from({ length: SIZE }, () => 0);
  const inOrder = [...sums];
  const corners: number[][] = [];
  for (let i = 0; i < shapes.many; i++) {
    const corner = [...shapes.all.subarray(i * SIZE, (i + 1) * SIZE)];
    corner.forEach((value, k) => {
      sums[k]! += value;
      inOrder[k]! += value * (i % 97);
    });
    if (i % EVERY === 0) corners.push(corner.map(round));
  }
  return { many: shapes.many, sums: sums.map(round), inOrder: inOrder.map(round), corners };
}

if (import.meta.main) {
  const [ground, view = '0'] = process.argv.slice(2);
  const names = Object.keys(GROUNDS) as NockerlGround[];
  if (ground) {
    const shapes = new Shapes();
    shapes.begin(VIEWS[Number(view)]!.dpr);
    GROUNDS[ground as NockerlGround](shapes, VIEWS[Number(view)]!);
    for (let i = 0; i < shapes.many; i++) console.log(i, ...[...shapes.all.subarray(i * SIZE, (i + 1) * SIZE)].map(round));
  } else {
    const grounds = names.map((name) => `    ${JSON.stringify(name)}: [\n${VIEWS.map((one) => `      ${JSON.stringify(numbersOf(name, one))}`).join(',\n')}\n    ]`);
    await Bun.write(FILE, `{\n  "views": ${JSON.stringify(VIEWS)},\n  "grounds": {\n${grounds.join(',\n')}\n  }\n}\n`);
    console.log(`wrote ${FILE}`);
  }
}
