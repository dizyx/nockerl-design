import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test';
import { isLetter, Typed } from './typing';

const NAMES = ['Open', 'Copy', 'Copy the link', undefined, 'Clear', 'Open source'];
let now = 0;
beforeEach(() => void setSystemTime((now = 1_000_000)));
afterEach(() => void setSystemTime());
const pause = (ms: number): void => void setSystemTime((now += ms));

/** Types all of it and says where that leads, letter by letter. */
function type(letters: string, from = -1, typed = new Typed()): number[] {
  return [...letters].map((letter) => {
    const to = typed.add(letter, NAMES, from);
    if (to >= 0) from = to;
    return to;
  });
}

test('letters lead to the entry that begins with them, and a space belongs to a name', () => {
  expect(type('cop')).toEqual([1, 1, 1]);
  expect(type('copy t')).toEqual([1, 1, 1, 1, 2, 2]);
  expect(type('OPEN S')).toEqual([0, 0, 0, 0, 5, 5]);
  expect(type('cx')).toEqual([1, -1]);
});

test('the same letter again and again goes from one to the next, and leaves out what is off', () => {
  expect(type('cccc')).toEqual([1, 2, 4, 1]);
  expect(type('o', 0)).toEqual([5]);
});

test('after a pause, it begins anew', () => {
  const typed = new Typed();
  expect([typed.goesOn, ...type('co', -1, typed), typed.goesOn]).toEqual([false, 1, 1, true]);
  pause(600);
  expect(typed.goesOn).toBe(true);
  pause(1);
  expect([typed.goesOn, typed.add('o', NAMES, 1)]).toEqual([false, 5]);
  typed.forget();
  expect([typed.goesOn, typed.add('c', NAMES, -1)]).toEqual([false, 1]);
});

test('a key with Ctrl, Cmd or Alt is no letter, and neither is one with a name', () => {
  const key = (name: string, more = {}): boolean => isLetter({ key: name, metaKey: false, ctrlKey: false, altKey: false, ...more });
  expect([key('c'), key(' '), key('c', { metaKey: true }), key('c', { ctrlKey: true }), key('F1')]).toEqual([true, true, false, false, false]);
});
