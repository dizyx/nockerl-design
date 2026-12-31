import { expect, test } from 'bun:test';
import { dayOf, highOf, knownOf, pathsOf, placeOf } from './inboxEach';

const HOUR = 3_600_000;
const NOW = 1_000 * HOUR;
const NONE: ReadonlySet<string> = new Set();
/** The messages that came so many hours ago, the newest first. */
const ago = (...hours: number[]) => hours.map((one, at) => ({ id: `${at}`, when: NOW - one * HOUR }));

test('the first one is at the beginning of the line, and one that comes now at its end', () => {
  expect([...dayOf(ago(0, 1, 12, 12, 24), new Set(['0']), NOW)!]).toEqual([
    [23, { many: 2, isNew: true }],
    [12, { many: 2, isNew: false }],
    [0, { many: 1, isNew: false }],
  ]);
  // The same for an hour as for a day.
  expect([...dayOf(ago(0, 1 / 24, 0.5, 0.5, 1), NONE, NOW)!.keys()]).toEqual([23, 12, 0]);
  expect([placeOf(0, 330), placeOf(23, 330)]).toEqual([18, 312]);
});

/** So many, the newest first. The first of them has the highest number, so that one more changes no other one. */
const many = (from: number, to = 1) => Array.from({ length: from - to + 1 }, (_, at) => ({ id: `${from - at}`, name: `Message ${from - at}`, ago: 'now', isNew: from - at > 13 }));

test('eight of them stand there, and one more adds itself to them', () => {
  const begin = knownOf(many(15));
  expect([begin.many, [...begin.fresh]]).toEqual([8, ['15', '14']]);
  const next = knownOf(many(16), begin);
  expect([next.many, [...next.fresh]]).toEqual([9, ['15', '14', '16']]);
  // One of them is gone, and none of the others comes in its place.
  expect(knownOf(many(16).filter(({ id }) => id !== '12'), next).many).toBe(8);
  // Older ones that the app has found later stand behind "Show all".
  expect(knownOf(many(16, -20), next).many).toBe(9);
});

test('what has been read in between still counts as new, as long as the row is open', () => {
  const read = many(15).map((one) => ({ ...one, isNew: false }));
  expect([...knownOf(read, knownOf(many(15))).fresh]).toEqual(['15', '14']);
  expect([...knownOf(read).fresh]).toEqual([]);
});

test('an app that finds more of them later fills up to eight', () => {
  const begin = knownOf(many(15, 13));
  expect(begin.many).toBe(8);
  expect([knownOf(many(15), begin).many, knownOf(many(15), knownOf([])).many]).toEqual([8, 8]);
  // All of the ones that stood there are gone.
  expect(knownOf(many(7), knownOf(many(15))).many).toBe(8);
});

test('there is no line for fewer than five, for five at once, and when nobody knows the moment of one', () => {
  expect(dayOf(ago(0, 1, 12, 24), NONE, NOW)).toBeUndefined();
  expect(dayOf(ago(3, 3, 3, 3, 3), NONE, NOW)).toBeUndefined();
  expect(dayOf(ago(0, 0, 0, 0, 0), NONE, NOW)).toBeUndefined();
  expect(dayOf([...ago(0, 1, 12, 20, 24), { id: 'other' }], NONE, NOW)).toBeUndefined();
  // A clock that goes ahead of the one of the server, and a date in place of a number.
  expect(dayOf(ago(-1, 1, 12, 20, 24).map((one) => ({ ...one, when: new Date(one.when) })), NONE, NOW)!.get(23)).toEqual({ many: 1, isNew: false });
});

test('the more, the higher, and never higher than 40', () => {
  expect([1, 2, 3, 4, 15].map(highOf)).toEqual([21, 30, 39, 40, 40]);
});

test('the highest peak at either end stays within the line', () => {
  const { gray } = pathsOf([0, 23].map((part) => ({ x: placeOf(part, 330), high: highOf(9), isNew: false })), 330, 42);
  expect(gray).toBe('M0 42L0 42L18 2L36 42L294 42L312 2L330 42L330 42');
});

test('a peak has straight sides, and the line beside it is flat', () => {
  expect(pathsOf([{ x: 50, high: 20, isNew: false }], 100, 42)).toEqual({ gray: 'M0 42L41 42L50 22L59 42L100 42', cyan: '' });
  // Nothing is up yet, or nothing any more.
  expect(pathsOf([{ x: 50, high: 0, isNew: true }], 100, 42)).toEqual({ gray: 'M0 42L100 42', cyan: '' });
});

test('two that lie on each other meet between them, and each one has its color up to there', () => {
  const [low, high] = [{ x: 40, high: 20, isNew: false }, { x: 52, high: 30, isNew: true }];
  // Their feet are at 49 and at 38.5, so they meet at 43.75.
  expect(pathsOf([high, low], 100, 42)).toEqual({ gray: 'M0 42L31 42L40 22L43.75 30.33M65.5 42L100 42', cyan: 'M43.75 30.33L52 12L65.5 42' });
});

test('one that is in a higher one cannot be seen, and has no color', () => {
  const alone = pathsOf([{ x: 50, high: 40, isNew: false }], 100, 42);
  expect(pathsOf([{ x: 50, high: 40, isNew: false }, { x: 52, high: 21, isNew: true }], 100, 42)).toEqual(alone);
  // Two that are the same are one.
  expect(pathsOf([{ x: 50, high: 40, isNew: false }, { x: 50, high: 40, isNew: false }], 100, 42)).toEqual(alone);
});
