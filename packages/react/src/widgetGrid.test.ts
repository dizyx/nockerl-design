import { expect, test } from 'bun:test';
import { closestAmong, gridRoom, largerOf, orderAfter, placesAmong, placesIn, rowsFor, seenOrder, spanOf, stepAmong, wideFor, type GridStep, type GridTakes, type NockerlWidgetShape } from './widgetGrid.js';

const LETTERS: Record<string, GridTakes> = {
  s: { shape: 'square' },
  T: { shape: 'tall' },
  W: { shape: 'wide' },
  L: { shape: 'large' },
  // Somebody has made these larger. The first three were squares, and the last one a tall one.
  t: { shape: 'tall', small: 'square' },
  w: { shape: 'wide', small: 'square' },
  l: { shape: 'large', small: 'square' },
  g: { shape: 'large', small: 'tall' },
};
/** So that a page can be written as a word: `s` is a square, `T` a tall one, `W` a wide one and `L` a large one. */
const shapes = (word: string): GridTakes[] => [...word].map((one) => LETTERS[one]!);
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
  ['W', 2, '0 0', 1],
  ['L', 2, '0 0', 2],
  ['sWs', 3, '0 0, 1 0, 0 1', 2],
  // A wide one has no room beside a square, and the next square goes up into the free place. At the end, that place stays free.
  ['sWs', 2, '0 0, 0 1, 1 0', 2],
  ['sW', 2, '0 0, 0 1', 2],
  ['ssWs', 3, '0 0, 1 0, 0 1, 2 0', 2],
  ['TWss', 2, '0 0, 0 2, 1 0, 1 1', 3],
  ['TWT', 2, '0 0, 0 2, 1 0', 3],
  ['WWs', 3, '0 0, 0 1, 2 0', 2],
  ['WWT', 3, '0 0, 0 1, 2 0', 2],
  ['sLss', 2, '0 0, 0 1, 1 0, 0 3', 4],
  ['sLss', 3, '0 0, 1 0, 0 1, 0 2', 3],
  ['TLsW', 4, '0 0, 1 0, 3 0, 0 2', 3],
  ['sLWsTs', 4, '0 0, 1 0, 0 2, 3 0, 3 1, 0 1', 3],
  // Where only one stands beside each other, a wide one is a square, and a large one is a tall one.
  ['sWTLs', 1, '0 0, 0 1, 0 2, 0 4, 0 6', 7],
  // One that somebody has made larger keeps its row, and whoever stood beside it goes behind it.
  ['sssls', 2, '0 0, 1 0, 0 3, 0 1, 1 3', 4],
  ['sslss', 2, '0 0, 1 0, 0 1, 0 3, 1 3', 4],
  ['ls', 2, '0 0, 0 2', 3],
  ['sl', 2, '0 2, 0 0', 3],
  // It had gone up beside the first one, so it is in that row now.
  ['sWl', 2, '0 2, 0 3, 0 0', 4],
  // Beside a tall one that begins higher up it has no room, so it stands below that one.
  ['sTlss', 2, '0 0, 1 0, 0 2, 0 1, 0 4', 5],
  // At the end of a row, it grows toward the beginning.
  ['ssslss', 4, '0 0, 1 0, 0 1, 2 0, 1 1, 0 2', 3],
  ['swss', 3, '0 0, 1 0, 0 1, 1 1', 2],
  ['ssw', 3, '0 0, 0 1, 1 0', 2],
  // Two of them never move each other.
  ['lls', 4, '0 0, 2 0, 0 2', 3],
  ['llss', 3, '0 0, 1 2, 2 0, 2 1', 4],
  ['ww', 2, '0 0, 0 1', 2],
  // Higher only: the one below it goes on, and so does everybody behind it.
  ['stss', 2, '0 0, 1 0, 0 1, 0 2', 3],
  ['sgss', 2, '0 2, 0 0, 1 2, 0 3', 4],
  ['sls', 1, '0 0, 0 1, 0 3', 4],
  ['sws', 1, '0 0, 0 1, 0 2', 3],
];
for (const [page, many, places, rows] of PLACES)
  test(`${page || 'nobody'} with ${many} beside each other`, () => {
    expect(placesIn(shapes(page), many).map(written).join(', ')).toBe(places);
    expect(rowsFor(shapes(page), many)).toBe(rows);
  });

/** The numbers from 0 up to `many`, always the same ones and in no order. */
const mixed = (many: number, from: number): number[] => Array.from({ length: many }, (_, i) => ((i + 1) * 7919 + from * 104729) % 101);

/** All of them have a number here, so that no two pages are alike. */
const pageOf = (size: number, from: number, letters: string): GridTakes[] => shapes(mixed(size, from).map((one) => letters[one % letters.length]).join(''));

test('on every page of squares and tall ones: no hole, and the list is in the order that one sees', () => {
  for (let size = 1; size <= 40; size++) {
    for (let many = 1; many <= 6; many++) {
      const page = pageOf(size, many, 'Tss');
      const taken = placesIn(page, many).flatMap(({ across, down }, i) => (page[i]!.shape === 'tall' ? [`${across} ${down}`, `${across} ${down + 1}`] : [`${across} ${down}`]));
      // Each place that has one below it is taken, too.
      for (const one of taken) {
        const [across, down] = one.split(' ').map(Number) as [number, number];
        if (down > 0) expect(taken).toContain(`${across} ${down - 1}`);
      }
      expect(seenOrder(page, many)).toEqual(page.map((_, i) => i));
    }
  }
});

test('on every page: nobody stands on somebody else or beyond the edge, and nobody would have had room farther ahead', () => {
  for (let size = 1; size <= 24; size++) {
    for (let many = 1; many <= 6; many++) {
      const page = pageOf(size, many, 'sTWsLs');
      const taken = new Set<string>();
      placesIn(page, many).forEach(({ across, down }, i) => {
        const span = spanOf(page[i]!.shape, many);
        const fieldsAt = (x: number, y: number): string[] => Array.from({ length: span.across }, (_, dx) => Array.from({ length: span.down }, (__, dy) => `${x + dx} ${y + dy}`)).flat();
        const hasRoom = (x: number, y: number): boolean => x + span.across <= many && fieldsAt(x, y).every((field) => !taken.has(field));
        const ahead = Array.from({ length: down * many + across }, (_, one) => [one % many, Math.floor(one / many)] as const);
        expect([hasRoom(across, down), ahead.some(([x, y]) => hasRoom(x, y))]).toEqual([true, false]);
        for (const field of fieldsAt(across, down)) taken.add(field);
      });
    }
  }
});

test('on every page where some are larger now: nobody stands on somebody else or beyond the edge, and each of them stands in the row in which it was, or below that', () => {
  for (let size = 1; size <= 30; size++) {
    for (let many = 1; many <= 6; many++) {
      const page = pageOf(size, many, 'slTswsLgst');
      const taken = new Set<string>();
      const places = placesIn(page, many);
      places.forEach(({ across, down }, i) => {
        const span = spanOf(page[i]!.shape, many);
        for (let x = across; x < across + span.across; x++)
          for (let y = down; y < down + span.down; y++) {
            expect([x < many, taken.has(`${x} ${y}`)]).toEqual([true, false]);
            taken.add(`${x} ${y}`);
          }
        if (page[i]!.small) expect(down).toBeGreaterThanOrEqual(placesIn([...page.slice(0, i).map((one) => (one.small ? { shape: one.small } : one)), { shape: page[i]!.small! }], many)[i]!.down);
      });
    }
  }
});

const LARGER: readonly [one: NockerlWidgetShape, other: NockerlWidgetShape, both: NockerlWidgetShape][] = [
  ['square', 'tall', 'tall'],
  ['square', 'wide', 'wide'],
  ['square', 'large', 'large'],
  ['tall', 'tall', 'tall'],
  ['tall', 'wide', 'large'],
  ['wide', 'tall', 'large'],
  ['wide', 'large', 'large'],
  ['large', 'wide', 'large'],
];
for (const [one, other, both] of LARGER) test(`${one} and ${other}: ${both}`, () => expect([largerOf(one, other), largerOf(other, one)]).toEqual([both, both]));

/** Which ones there are, how many stand beside each other, and their numbers in the order that one sees. */
const SEEN: readonly [page: string, many: number, order: string][] = [
  ['', 2, ''],
  ['sTs', 2, '0 1 2'],
  ['sWs', 3, '0 1 2'],
  // The last one has gone up beside the first one.
  ['sWs', 2, '0 2 1'],
  ['ssWs', 3, '0 1 3 2'],
  ['TWss', 2, '0 2 3 1'],
  ['sLss', 2, '0 2 1 3'],
  ['sLWsTs', 4, '0 1 3 5 4 2'],
  ['sWs', 1, '0 1 2'],
  // The large one was the second one, and has gone in front of the first one.
  ['sls', 2, '1 0 2'],
  ['ssslss', 4, '0 1 3 2 4 5'],
];
for (const [page, many, order] of SEEN) test(`${page || 'nobody'} with ${many} beside each other, as one sees them`, () => expect(seenOrder(shapes(page), many).join(' ')).toBe(order));

/** The others, which one somebody has, how many stand beside each other, and where that one would be in front of the first of them, in front of the second, and so on. */
const AMONG: readonly [others: string, its: string, many: number, places: string][] = [
  ['', 's', 2, '0 0'],
  ['sss', 's', 2, '0 0, 1 0, 0 1, 1 1'],
  ['Tss', 's', 2, '0 0, 1 0, 1 1, 0 2'],
  ['sss', 'T', 2, '0 0, 1 0, 0 1, 1 1'],
  // Several of them are the same place, and only the others stand elsewhere.
  ['sss', 'W', 2, '0 0, 0 1, 0 1, 0 2'],
  ['ssss', 'L', 4, '0 0, 1 0, 2 0, 0 1, 0 1'],
  ['WW', 's', 3, '0 0, 2 0, 2 0'],
  ['WW', 'L', 1, '0 0, 0 1, 0 2'],
  ['sss', 'l', 2, '0 0, 0 0, 0 1, 0 1'],
  // Whoever comes later can still move it: here the large one, when only this one stands before it.
  ['l', 's', 2, '0 2, 0 2'],
  ['sl', 's', 2, '0 0, 1 0, 1 2'],
];
for (const [others, its, many, places] of AMONG)
  test(`all places of ${its} among ${others || 'nobody'}, with ${many} beside each other`, () => {
    const all = placesAmong(shapes(others), LETTERS[its]!, many);
    expect(all.map(written).join(', ')).toBe(places);
    // It really stands there when it has that place in the list.
    all.forEach((place, i) => expect(placesIn(shapes(others.slice(0, i) + its + others.slice(i)), many)[i]).toEqual(place));
  });

/** The others, which one somebody holds, how many stand beside each other, where its corner is, its number among them until now, and the one after that. */
const HELD: readonly [others: string, its: string, many: number, across: number, down: number, now: number, to: number][] = [
  // Alone, it stays.
  ['', 's', 2, 1.8, 3, 0, 0],
  ['sss', 's', 2, 0, 0, 0, 0],
  ['sss', 's', 2, 0.4, 0.1, 0, 0],
  ['sss', 's', 2, 0.6, 0.1, 0, 1],
  ['sss', 's', 2, 0.1, 0.6, 0, 2],
  ['sss', 's', 2, 1.2, 1.4, 0, 3],
  // Far below the last one and far beside it, too.
  ['sss', 's', 2, 0.2, 9, 0, 2],
  ['sss', 's', 2, 5, -3, 0, 1],
  // Beside a tall one, there is a place in its second row. On it, there is only the one at its corner.
  ['Tss', 's', 2, 1, 1, 0, 2],
  ['Tss', 's', 2, 0, 0.9, 0, 0],
  ['Tss', 's', 2, 0, 1.2, 0, 3],
  ['sTsTs', 's', 3, 2.1, 1.1, 0, 4],
  ['sTsTs', 's', 3, 0.9, 1.9, 0, 5],
  // In front of the second or the third square, a wide one has the same place. It stays at the number that is closer, so the others move less.
  ['sss', 'W', 2, 0, 0.8, 0, 1],
  ['sss', 'W', 2, 0, 0.8, 3, 2],
  ['WW', 's', 3, 1.7, 0.9, 2, 2],
  ['WW', 's', 3, 1.7, 0.9, 0, 1],
  ['ssss', 'L', 4, 1.6, 0.3, 0, 2],
  ['ssss', 'L', 4, 0.4, 0.8, 0, 3],
  ['ssss', 'l', 2, 0, 0.7, 1, 2],
  ['ssss', 'l', 2, 0.3, 1.8, 0, 4],
];
for (const [others, its, many, across, down, now, to] of HELD)
  test(`${its} at number ${now}, held at ${across} ${down} among ${others || 'nobody'}, with ${many} beside each other: number ${to}`, () =>
    expect(closestAmong(placesAmong(shapes(others), LETTERS[its]!, many), { across, down }, now)).toBe(to));

/** The others, which one somebody moves, how many stand beside each other, its number among them, the step, and the number after it. */
const STEPS: readonly [others: string, its: string, many: number, now: number, step: GridStep, to: number][] = [
  ['sss', 's', 2, 0, 'on', 1],
  ['sss', 's', 2, 1, 'on', 2],
  ['sss', 's', 2, 3, 'on', 3],
  ['sss', 's', 2, 1, 'back', 0],
  ['sss', 's', 2, 0, 'back', 0],
  ['sss', 's', 2, 1, 'last', 3],
  ['sss', 's', 2, 2, 'first', 0],
  ['sss', 's', 2, 0, 'down', 2],
  ['sss', 's', 2, 1, 'down', 3],
  ['sss', 's', 2, 3, 'up', 1],
  // At the upper and at the lower edge, it stays.
  ['sss', 's', 2, 1, 'up', 1],
  ['sss', 's', 2, 2, 'down', 2],
  // Below it, the page has ended already. So it goes to the end.
  ['ss', 's', 2, 1, 'down', 2],
  // Above it stands a tall one. Its corner is the next place in this column.
  ['Tsss', 's', 2, 3, 'up', 0],
  ['Tsss', 's', 2, 0, 'down', 3],
  ['Tsss', 's', 2, 2, 'up', 1],
  ['Tsss', 's', 2, 2, 'down', 4],
  ['', 's', 2, 0, 'on', 0],
  ['', 's', 2, 0, 'down', 0],
  // Each step goes to another place, and not only to another number at the same one.
  ['sss', 'W', 2, 0, 'on', 1],
  ['sss', 'W', 2, 1, 'on', 3],
  ['sss', 'W', 2, 3, 'back', 2],
  ['sss', 'W', 2, 3, 'up', 2],
  ['sss', 'W', 2, 0, 'last', 3],
  ['WW', 's', 3, 0, 'on', 1],
  ['WW', 's', 3, 1, 'on', 1],
  ['WW', 's', 3, 2, 'back', 0],
  ['WW', 's', 3, 0, 'down', 0],
  ['ssss', 'L', 4, 2, 'on', 3],
  ['ssss', 'L', 4, 1, 'down', 3],
  ['ssss', 'L', 4, 4, 'up', 0],
];
for (const [others, its, many, now, step, to] of STEPS)
  test(`${its}: ${step} from number ${now} among ${others || 'nobody'}, with ${many} beside each other`, () => expect(stepAmong(placesAmong(shapes(others), LETTERS[its]!, many), now, step)).toBe(to));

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
