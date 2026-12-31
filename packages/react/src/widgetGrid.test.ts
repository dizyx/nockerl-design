import { expect, test } from 'bun:test';
import { closestAmong, gridRoom, orderAfter, placesIn, rowsFor, stepAmong, wideFor, type GridStep, type NockerlWidgetShape } from './widgetGrid.js';

/** So that a page can be written as a word: `s` is a square, and `T` a tall one. */
const shapes = (word: string): NockerlWidgetShape[] => [...word].map((one) => (one === 'T' ? 'tall' : 'square'));
/** A place is written as its column and its row, such as "1 0". */
const written = ({ across, down }: { across: number; down: number }): string => `${across} ${down}`;

/** How wide a grid is, how many stand beside each other, what is between them, and how wide one is. */
const ROOMS: readonly [wide: number, many: number, gap: number, side: number][] = [
  [0, 1, 12, 0],
  [200, 1, 12, 200],
  [251, 1, 12, 251],
  [252, 2, 12, 120],
  [296, 2, 12, 142],
  [387, 2, 12, 187.5],
  // The page of the picture on a phone that is 443 wide.
  [418, 2, 12, 203],
  [559, 2, 12, 273.5],
  [560, 2, 16, 272],
  [631, 2, 16, 307.5],
  [632, 3, 16, 200],
  [768, 3, 16, 245.33],
  [847, 3, 16, 271.67],
  [848, 4, 16, 200],
  [1064, 5, 16, 200],
  [1376, 6, 16, 216],
  [3440, 16, 16, 200],
  // As many as that at most.
  [5104, 16, 16, 304],
];
for (const [wide, many, gap, side] of ROOMS)
  test(`${wide} wide: ${many} beside each other`, () => {
    const room = gridRoom(wide);
    expect([room.many, room.gap, Math.round(room.side * 100) / 100]).toEqual([many, gap, side]);
  });
test('from 200 for each one on, there is one more', () => {
  for (let many = 3; many <= 16; many++) expect([gridRoom(wideFor(many) - 1).many, gridRoom(wideFor(many)).many]).toEqual([many - 1, many]);
});

/** Which ones there are, how many stand beside each other, the place of each one, and how many rows that needs. */
const PLACES: readonly [page: string, many: number, places: string, rows: number][] = [
  ['', 2, '', 0],
  ['s', 2, '0 0', 1],
  ['T', 2, '0 0', 2],
  ['ss', 2, '0 0, 1 0', 1],
  ['sss', 2, '0 0, 1 0, 0 1', 2],
  ['sTs', 2, '0 0, 1 0, 0 1', 2],
  // A square goes up beside a tall one, and the next one stands below that.
  ['Tsss', 2, '0 0, 1 0, 1 1, 0 2', 3],
  ['TT', 2, '0 0, 1 0', 2],
  ['ssT', 2, '0 0, 1 0, 0 1', 3],
  // The tall one at the end leaves a place free beside it, and that is the end of the page.
  ['ssTs', 2, '0 0, 1 0, 0 1, 1 1', 3],
  ['TsTs', 2, '0 0, 1 0, 1 1, 0 2', 3],
  ['sTsTs', 3, '0 0, 1 0, 2 0, 0 1, 2 1', 3],
  ['sTssTs', 4, '0 0, 1 0, 2 0, 3 0, 0 1, 2 1', 3],
  // The page of the picture, 1440 wide.
  ['sTsssTssTs', 4, '0 0, 1 0, 2 0, 3 0, 0 1, 2 1, 3 1, 0 2, 1 2, 3 2', 4],
  ['TTT', 1, '0 0, 0 2, 0 4', 6],
  ['sTs', 1, '0 0, 0 1, 0 3', 4],
  ['ssss', 6, '0 0, 1 0, 2 0, 3 0', 1],
];
for (const [page, many, places, rows] of PLACES)
  test(`${page || 'nobody'} with ${many} beside each other`, () => {
    expect(placesIn(shapes(page), many).map(written).join(', ')).toBe(places);
    expect(rowsFor(shapes(page), many)).toBe(rows);
  });

/** The numbers from 0 up to `many`, always the same ones and in no order. */
const mixed = (many: number, from: number): number[] => Array.from({ length: many }, (_, i) => ((i + 1) * 7919 + from * 104729) % 101);

test('on every page: no hole, nobody on somebody else, and the list is in the order that one sees', () => {
  for (let size = 1; size <= 40; size++) {
    for (let many = 1; many <= 6; many++) {
      const page = mixed(size, many).map((one): NockerlWidgetShape => (one % 3 === 0 ? 'tall' : 'square'));
      const places = placesIn(page, many);
      const taken = places.flatMap(({ across, down }, i) => (page[i] === 'tall' ? [`${across} ${down}`, `${across} ${down + 1}`] : [`${across} ${down}`]));
      expect(new Set(taken).size).toBe(taken.length);
      // Each place that has one below it is taken, too.
      for (const one of taken) {
        const [across, down] = one.split(' ').map(Number) as [number, number];
        if (down > 0) expect(taken).toContain(`${across} ${down - 1}`);
      }
      const seen = places.map(({ across, down }) => down * many + across);
      expect(seen).toEqual([...seen].sort((one, other) => one - other));
    }
  }
});

/** The others on the page, how many stand beside each other, where somebody holds the corner of one, and which place among the others that is. */
const HELD: readonly [others: string, many: number, across: number, down: number, to: number][] = [
  // Alone, it stays.
  ['', 2, 1.8, 3, 0],
  ['sss', 2, 0, 0, 0],
  ['sss', 2, 0.4, 0.1, 0],
  ['sss', 2, 0.6, 0.1, 1],
  ['sss', 2, 0.1, 0.6, 2],
  ['sss', 2, 1.2, 1.4, 3],
  // Far below the last one and far beside it, too.
  ['sss', 2, 0.2, 9, 2],
  ['sss', 2, 5, -3, 1],
  // Beside a tall one, there is a place in its second row. On it, there is only the one at its corner.
  ['Tss', 2, 1, 1, 2],
  ['Tss', 2, 0, 0.9, 0],
  ['Tss', 2, 0, 1.2, 3],
  ['sTsTs', 3, 2.1, 1.1, 4],
  ['sTsTs', 3, 0.9, 1.9, 5],
];
for (const [others, many, across, down, to] of HELD)
  test(`held at ${across} ${down} among ${others || 'nobody'}, with ${many} beside each other: place ${to}`, () => expect(closestAmong(shapes(others), many, { across, down })).toBe(to));

/** The others, how many stand beside each other, from which place among them, the step, and the place after it. */
const STEPS: readonly [others: string, many: number, from: number, step: GridStep, to: number][] = [
  ['sss', 2, 0, 'on', 1],
  ['sss', 2, 1, 'on', 2],
  ['sss', 2, 3, 'on', 3],
  ['sss', 2, 1, 'back', 0],
  ['sss', 2, 0, 'back', 0],
  ['sss', 2, 1, 'last', 3],
  ['sss', 2, 2, 'first', 0],
  ['sss', 2, 0, 'down', 2],
  ['sss', 2, 1, 'down', 3],
  ['sss', 2, 3, 'up', 1],
  // At the upper and at the lower edge, it stays.
  ['sss', 2, 1, 'up', 1],
  ['sss', 2, 2, 'down', 2],
  // Below it, the page has ended already. So it goes to the end.
  ['ss', 2, 1, 'down', 2],
  // Above it stands a tall one. Its corner is the next place in this column.
  ['Tsss', 2, 3, 'up', 0],
  ['Tsss', 2, 0, 'down', 3],
  ['Tsss', 2, 2, 'up', 1],
  ['Tsss', 2, 2, 'down', 4],
  ['', 2, 0, 'on', 0],
  ['', 2, 0, 'down', 0],
];
for (const [others, many, from, step, to] of STEPS) test(`${step} from place ${from} among ${others || 'nobody'}, with ${many} beside each other`, () => expect(stepAmong(shapes(others), many, from, step)).toBe(to));

/** All of them, which of those a filter shows, who has moved, to which place on the page, and all of them after that. */
const ORDERS: readonly [all: string, shown: string, id: string, to: number, after: string][] = [
  ['abcd', 'abcd', 'a', 2, 'bcad'],
  ['abcd', 'abcd', 'a', 3, 'bcda'],
  ['abcd', 'abcd', 'd', 0, 'dabc'],
  ['abcd', 'abcd', 'c', 1, 'acbd'],
  // Behind the one that is before it on the page, and before whoever the filter hides there.
  ['aXbYcZ', 'abc', 'a', 1, 'XbaYcZ'],
  ['aXbYcZ', 'abc', 'a', 2, 'XbYcaZ'],
  ['aXbYcZ', 'abc', 'c', 1, 'acXbYZ'],
  // At the first place there is nobody before it. So it stands right in front of the next one.
  ['XaYbZ', 'ab', 'b', 0, 'XbaYZ'],
  ['XYabZ', 'ab', 'b', 0, 'XYbaZ'],
  // Nothing has changed, also when somebody hidden is between them.
  ['abcd', 'abcd', 'b', 1, 'abcd'],
  ['aXbYc', 'abc', 'b', 1, 'aXbYc'],
  ['aXY', 'a', 'a', 0, 'aXY'],
  // Nobody can move one that is not there.
  ['aXb', 'ab', 'X', 0, 'aXb'],
  ['ab', 'ab', 'q', 0, 'ab'],
];
for (const [all, shown, id, to, after] of ORDERS)
  test(`${id} to place ${to} of ${shown}, of all ${all}`, () => {
    const before = [...all];
    const order = orderAfter(before, [...shown], id, to);
    expect(order.join('')).toBe(after);
    // The same list says that nothing has to be saved.
    expect(order === before).toBe(all === after);
  });
