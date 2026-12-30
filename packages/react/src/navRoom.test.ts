import { expect, test } from 'bun:test';
import { DOTS, LOGO, PLUS, signsOf, type NockerlNavStop } from './navLine.js';
import { acrossTheTop, downTheSide, hasTwoPages, placeOf, roomOn, secondWidth } from './navRoom.js';

const stops = (...names: string[]): NockerlNavStop[] => names.map((name) => ({ id: name.toLowerCase(), name }));

// Who says something, from the least on. All others sleep. The open one is `co`.
const PROJECTS: NockerlNavStop[] = [
  { id: 'gr', name: 'Greenhouse', works: true },
  { id: 'wa', name: 'Watering', works: true },
  { id: 'we', name: 'Weather', mark: 'asks' },
  { id: 'po', name: 'Pond', mark: 'failed' },
  { id: 'se', name: 'Seeds', count: 2 },
  ...['co', 'be', 'to', 'sh'].map((id) => ({ id, name: id })),
];
const PLACES = stops('Inbox', 'Tasks', 'Files', 'Settings');
const [projects, places] = [PROJECTS, PLACES].map((all) => all.map(({ id }) => id)) as [string[], string[]];

const garden = (hasPlus = true) => ({ ...signsOf(PROJECTS, PLACES), hasPlus });
const side = (length: number, hasPlus = true) => downTheSide(garden(hasPlus), length, 'co');
const top = (length: number) => acrossTheTop(garden(), length, 'co');
const idsOf = (all: readonly { id: string }[]): string[] => all.map(({ id }) => id);
/** Everything that the app has given, in the order in which it stands there. */
const stand = ({ at }: { at: ReadonlyMap<string, number> }): [string, number][] => [...at].filter(([id]) => !id.startsWith('nockerl:')).sort(([, one], [, other]) => one - other);

test('in a high window all of them have room, below the logo and above the plus', () => {
  for (const [length, firstPlace] of [[1280, 1102], [800, 622]] as const) {
    const { at, hidden } = side(length);
    expect(stand({ at })).toEqual([...projects.map((id, i): [string, number] => [id, 84 + 48 * i]), ...places.map((id, i): [string, number] => [id, firstPlace + 48 * i])]);
    expect([at.get(LOGO.id), at.get(PLUS.id), at.get(DOTS.id), hidden.length]).toEqual([34, 516, undefined, 0]);
  }
  expect(side(1280, false).at.has(PLUS.id)).toBe(false); // somebody who cannot add a project sees no plus
});

test('with less room the logo leaves first, then whoever says least, and of those the last one', () => {
  const leave = ['sh', 'to', 'be', 'se', 'wa', 'gr', 'po', 'we'];
  for (const hasPlus of [true, false]) {
    let hasBoth = false;
    for (let length = 180; length <= 900; length++) {
      const { at, hidden } = side(length, hasPlus);
      const gone = idsOf(hidden).filter((id) => projects.includes(id));
      expect(new Set(gone)).toEqual(new Set(leave.slice(0, gone.length)));
      if (gone.length > 0) expect(at.has(LOGO.id)).toBe(false);
      hasBoth ||= !at.has(LOGO.id) && !at.has(DOTS.id);
    }
    expect(hasBoth).toBe(true); // without the logo, there is still room for all
  }
});

test('it keeps its order, and nobody gets closer than a finger needs', () => {
  for (let length = 180; length <= 1300; length++)
    for (const hasPlus of [true, false]) {
      const { at, hidden } = side(length, hasPlus);
      const order = [...projects, ...places];
      expect(stand({ at }).map(([id]) => id)).toEqual(order.filter((id) => at.has(id)));
      expect(new Set([...stand({ at }).map(([id]) => id), ...idsOf(hidden)])).toEqual(new Set(order));
      const all = [...at.values()].sort((one, other) => one - other);
      const steps = all.slice(1).map((one, i) => one - all[i]!).sort((one, other) => one - other);
      expect(steps.slice(1).every((step) => step >= 48)).toBe(true);
      expect(steps[0]!).toBeGreaterThanOrEqual(46); // in front of the first place it is a little less
      expect(all[0]! >= 34 && all.at(-1)! <= length - 34).toBe(true);
      expect([at.has(DOTS.id), at.has(PLUS.id), at.has('co')]).toEqual([hidden.length > 0, hasPlus, true]);
    }
});

test('in a very low window the places are behind the dots', () => {
  const { at, hidden } = side(411);
  expect(stand({ at })).toEqual([['gr', 34], ['wa', 82], ['we', 130], ['po', 178], ['se', 226], ['co', 274]]);
  expect(idsOf(hidden)).toEqual(['be', 'to', 'sh', ...places]);
  expect([at.get(DOTS.id), at.get(PLUS.id)]).toEqual([322, 370]);
  expect([449, 450].map((length) => side(length).at.has('inbox'))).toEqual([false, true]);
});

test('across the top of a phone there are eight, equally far from each other', () => {
  const { at, hidden } = top(411);
  expect(stand({ at }).map(([id, along]) => [id, Math.floor(along)])).toEqual(['gr', 'wa', 'we', 'po', 'se', 'co', 'be'].map((id, i) => [id, [30, 80, 130, 180, 230, 280, 330][i]!]));
  expect(at.get(DOTS.id)).toBe(381); // the dots are the last one
  expect(idsOf(hidden)).toEqual(['to', 'sh', ...places]);
  expect(at.has(PLUS.id) || at.has(LOGO.id)).toBe(false);
  for (let length = 160; length < 600; length++) {
    const all = [...top(length).at.values()];
    expect(all.slice(1).every((one, i) => one - all[i]! >= 48)).toBe(true);
    expect(top(length).at.has('co')).toBe(true);
  }
});

test('nobody at all, a project alone, and a hundred of them', () => {
  const stands = (all: NockerlNavStop[], open: string) => downTheSide({ ...signsOf(all, PLACES), hasPlus: true }, 800, open);
  expect(stand(stands([], 'inbox')).map(([id]) => id)).toEqual(places);
  expect(stands([], 'inbox').at.get(PLUS.id)).toBe(84);
  expect(stands(stops('Pond'), 'pond').at.get(PLUS.id)).toBe(132);
  const hundred = Array.from({ length: 100 }, (_, i): NockerlNavStop => ({ id: `${i}`, name: `Bed ${i}`, mark: i === 50 ? 'asks' : undefined }));
  const { at, hidden } = stands(hundred, '99');
  expect(stand({ at }).map(([id]) => id)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '50', '99', ...places]);
  expect(hidden.length).toBe(90);
});

test('where the line stands, and where the page begins', () => {
  const few = signsOf(stops('Greenhouse', 'Watering', 'Weather'), stops('Inbox', 'Files'));
  // For each window: the line, the page, the line with the names, whether the page has room beside the names, and the line with all projects.
  const table: [number, number, (number | boolean)[]][] = [
    [1280, 800, [true, 44, 76, 368, true, 442]],
    [1000, 800, [true, 44, 76, 368, true, 442]],
    [999, 800, [true, 44, 76, 368, false, 442]],
    [852, 883, [true, 44, 76, 368, false, 442]],
    [600, 900, [true, 44, 76, 368, false, 442]],
    // A list with four rows: 60 for its head, 48 for each project and for the plus, and 64 for the places.
    [599, 900, [false, 54, 54, 316, false, 852]],
    [443, 970, [false, 54, 54, 316, false, 922]],
    // One always sees 96 of the page, and 48 of it below all projects.
    [411, 400, [false, 54, 54, 304, false, 352]],
    [411, 100, [false, 54, 54, 54, false, 52]],
  ];
  for (const [width, height, expected] of table) {
    const { isSide, base, strip, outBase, isBeside, allBase } = roomOn({ ...few, hasPlus: true }, width, height, 'greenhouse');
    expect([width, height, isSide, base, strip, outBase, isBeside, allBase]).toEqual([width, height, ...expected]);
  }
  expect(roomOn(few, 443, 970, 'greenhouse').outBase).toBe(268); // without a plus it is one row less
});

test('whoever has no sign of his own is behind the dots, or behind the plus', () => {
  const beds = signsOf(Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, name: `Bed ${i}` })));
  const many = roomOn({ ...beds, hasPlus: true }, 1280, 800, '0');
  expect(placeOf(many, '39')).toBe(many.at.get(DOTS.id)!);
  const few = roomOn({ ...signsOf(stops('Greenhouse')), hasPlus: true }, 1280, 800, 'pond');
  expect(placeOf(few, 'pond')).toBe(few.at.get(PLUS.id)!);
  expect(placeOf({ at: new Map() }, 'pond')).toBe(34);
});

test('two pages share what is beside the line, and the first one keeps more of it for as long as that goes', () => {
  // The window, where the first page begins, how wide the second one is, and how much is left for the first one.
  const table = [[1680, 76, 560, 1012], [1440, 400, 528, 480], [1280, 76, 560, 612], [1280, 400, 368, 480], [1152, 400, 360, 360], [1000, 76, 412, 480]];
  for (const [width, from, second, first] of table) expect([width, from, secondWidth(width!, from!), width! - from! - secondWidth(width!, from!) - 32]).toEqual([width, from, second, first]);
  const few = { ...signsOf(stops('Greenhouse', 'Inbox')), hasPlus: true };
  const fits = (width: number, isOut: boolean): boolean => hasTwoPages(roomOn(few, width, 800, 'greenhouse', 'inbox'), isOut);
  expect([[999, false], [1000, false], [1000, true], [1151, true], [1152, true]].map(([width, isOut]) => fits(width as number, isOut as boolean))).toEqual([false, true, false, false, true]);
});

test('neither the open page nor the one beside it leaves the line', () => {
  const beds = signsOf(Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, name: `Bed ${i}` })));
  const { at } = roomOn({ ...beds, hasPlus: true }, 1280, 800, '38', '39');
  expect([at.has('38'), at.has('39')]).toEqual([true, true]);
});
