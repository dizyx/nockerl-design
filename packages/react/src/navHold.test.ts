// A sign that somebody holds: where the others go meanwhile, how far the line bends after it, and when it is off.
import { expect, test } from 'bun:test';
import { bendAt, isOffAt, orderAt, placedAt, placesIn, rowAt } from './navHold.js';

/** Five projects. The one in the middle has no room on this screen. */
const IDS = ['a', 'b', 'hidden', 'c', 'd'];
const AT = new Map([['logo', 34], ['a', 84], ['b', 132], ['c', 180], ['d', 228], ['inbox', 700]]);
const at = (id: string, along: number, isOff = false): string => orderAt(IDS, AT, id, along, isOff).join(' ');

test('it takes the place that is next to the finger, and whoever has no room keeps his own', () => {
  expect(at('b', 84)).toBe('b a hidden c d');
  expect(at('b', 107)).toBe('b a hidden c d');
  expect(at('b', 109)).toBe('a b hidden c d');
  expect(at('b', 170)).toBe('a hidden c b d');
  expect(at('a', 228)).toBe('b hidden c d a');
  expect(at('d', 0)).toBe('d a b hidden c');
  // Far below, it is still the last one, and does not come among the places.
  expect(at('b', 700)).toBe('a hidden c d b');
});

test('without a move nothing changes, also not for whoever has no room', () => {
  for (const id of ['a', 'b', 'c', 'd']) expect(orderAt(IDS, AT, id, AT.get(id)!, false)).toBe(IDS);
  expect(placedAt(['a', 'hidden'], ['a'], 'a', 3)).toEqual(['a', 'hidden']);
  expect(placedAt(IDS, ['a', 'b'], 'nobody', 0)).toBe(IDS);
});

test('the one that is off comes last, so the others close up', () => {
  expect(at('a', 84, true)).toBe('b hidden c d a');
  const places = placesIn(orderAt(IDS, AT, 'a', 84, true), AT);
  expect(['logo', 'b', 'c', 'd', 'a', 'inbox'].map((id) => places.get(id))).toEqual([34, 84, 132, 180, 228, 700]);
});

test('a whole row goes no farther than to the first place and to the last one', () => {
  expect([0, 84, 100, 228, 700].map((along) => rowAt(IDS, AT, along))).toEqual([84, 84, 100, 228, 228]);
  // With a single project, it stays where it is.
  expect([0, 84, 700].map((along) => rowAt(['a'], AT, along))).toEqual([84, 84, 84]);
});

test('the line bends after it like a string, and snaps back when it is too far away', () => {
  expect([0, 30, 31, 84, 176, 189, 190, 400].map(bendAt)).toEqual([0, 0, 5, 58, 150, 150, 0, 0]);
  expect([84, 85].map(isOffAt)).toEqual([false, true]);
});
