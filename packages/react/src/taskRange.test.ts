// Where everything stands on the line of a project. The same table is in the tests of the part on Android.
import { expect, test } from 'bun:test';
import { MOUNTAIN, PEAK, rangeOf, type Range, type Running } from './taskRange.js';
import { riseOf } from './tasks.js';

const works = (...all: ([number, number] | 'review' | undefined)[]): Running[] =>
  all.map((one, i) => (one === 'review' ? { id: `${i}`, rise: 1, review: true } : { id: `${i}`, rise: riseOf('inProgress', one && { done: one[0], of: one[1] }) }));
const round = (value: number): number => Math.round(value * 10) / 10;
const ends = (all: { x: number; high: number }[]): number[] => [all.length, ...[all[0], all.at(-1)].flatMap((one) => (one ? [round(one.x), round(one.high)] : []))];
const inShort = ({ mountains, peaks, worked, todo }: Range): unknown[] => [ends(mountains), ends(peaks), round(worked), round(todo)];
const half = works(...Array.from({ length: 8 }, (): [number, number] => [1, 2]));

test.each<[string, Running[], { done: number; todo: number; backlog: number }, number, unknown[]]>([
  ['six done, three run', works([3, 5], [8, 9], 'review'), { done: 6, todo: 2, backlog: 1 }, 396, [[6, 16.6, 29, 162.2, 31.2], [3, 202, 29.1, 290, 46.9], 312, 364]],
  ['one runs, and nobody knows how far it is', works(undefined), { done: 0, todo: 0, backlog: 0 }, 396, [[0], [1, 198, 20.1, 198, 20.1], 396, 396]],
  ['one is done', [], { done: 1, todo: 0, backlog: 0 }, 396, [[1, 198, 29, 198, 29], [0], 396, 396]],
  ['four have only just begun', works([0, 5], [0, 5], [0, 5], [0, 5]), { done: 12, todo: 3, backlog: 0 }, 396, [[12, 11.9, 20.9, 213.6, 17.4], [4, 240.3, 7.1, 340.9, 7.1], 357.7, 396]],
  ['four hundred', half, { done: 330, todo: 30, backlog: 32 }, 396, [[13, 11.9, 20.9, 145.8, 28.1], [8, 173, 13.1, 329.9, 13.1], 341.2, 368.5]],
  ['four hundred, and little room', half, { done: 330, todo: 30, backlog: 32 }, 260, [[7, 11.9, 20.9, 72.6, 33.1], [7, 99.9, 9.8, 200.7, 9.8], 209.1, 234.5]],
  ['all forty are done', [], { done: 40, todo: 0, backlog: 0 }, 396, [[33, 11.9, 20.9, 376.4, 34.3], [0], 396, 396]],
  ['nobody has begun', [], { done: 0, todo: 25, backlog: 15 }, 396, [[0], [0], 0, 244.6]],
  ['there is nothing', [], { done: 0, todo: 0, backlog: 0 }, 396, [[0], [0], 0, 0]],
])('%s', (_, running, counts, width, result) => {
  expect(inShort(rangeOf(running, counts, width))).toEqual(result);
});

test('with very many, one peak stands for several, and it says when one of them waits', () => {
  const running = half.map((one, i) => ({ ...one, waits: i === 3 }));
  const waiting = (width: number): boolean[] => rangeOf(running, { done: 330, todo: 30, backlog: 32 }, width).peaks.map(({ waits }) => waits);
  expect(waiting(396)).toEqual([false, false, false, true, false, false, false, false]);
  // Three have room here. The one in the middle stands for the third to the fifth task, and the fourth one waits.
  expect(waiting(140)).toEqual([false, true, false]);
});

/** The same numbers each time, so a failure can be repeated. */
function* chances(): Generator<number, never> {
  for (let seed = 7; ; seed = (seed * 48271) % 2147483647) yield seed / 2147483647;
}

test('whatever a project has, all of it stands within the width, in its order, and can be seen', () => {
  const chance = chances();
  const upTo = (most: number): number => Math.floor(chance.next().value * (most + 1));
  for (let round = 0; round < 400; round++) {
    const width = 80 + upTo(900);
    const running = works(...Array.from({ length: upTo(round % 2 ? 4 : 40) }, () => (upTo(3) ? ([upTo(9), 9] as [number, number]) : 'review')));
    const counts = { done: upTo(round % 3 ? 12 : 600), todo: upTo(30), backlog: upTo(30) };
    if (!running.length && !counts.done && !counts.todo && !counts.backlog) continue;
    const { mountains, peaks, worked, todo } = rangeOf(running, counts, width);
    const about = JSON.stringify({ width, counts, running: running.length });
    const inside = [...mountains.map(({ x, high }) => [x - MOUNTAIN * high, x + MOUNTAIN * high]), ...peaks.map(({ x, high }) => [x - PEAK * high, x + PEAK * high])] as [number, number][];
    expect([about, inside.filter(([left, right]) => left < -0.01 || right > width + 0.01)]).toEqual([about, []]);
    const places = [...mountains, ...peaks].map(({ x }) => x);
    expect([about, [...places].sort((a, b) => a - b)]).toEqual([about, places]);
    expect([about, peaks.filter(({ high }) => high < 2).length]).toEqual([about, 0]);
    // Each part that has a task has some room, and together they are as wide as the line.
    const end = counts.todo + counts.backlog ? width : worked;
    expect([about, worked <= todo + 0.01, todo <= width + 0.01, round > -1 && Math.abs(end - width) < 0.01]).toEqual([about, true, true, true]);
    if (counts.todo) expect([about, todo - worked > 8]).toEqual([about, true]);
    if (counts.backlog) expect([about, width - todo > 8]).toEqual([about, true]);
  }
});
