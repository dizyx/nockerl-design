import { expect, test } from 'bun:test';
import { roomFor, type CardRoom } from './cardRoom.js';

/** So many rows of the same height. A line of words is 20 high, with a small one below it 36, and each has 4 around it. */
const of = (many: number, high: number): number[] => Array.from({ length: many }, () => high);
/** What is left for a list in a square card and in a tall one, on a phone with two of them beside each other. */
const [SQUARE, TALL] = [{ high: 111, wide: 171 }, { high: 328, wide: 171 }];

/** `hasMore` says that the app has not sent all of them. */
interface Room {
  high: number;
  wide: number;
  hasMore?: boolean | undefined;
}

const CASES: readonly [what: string, rows: number[], room: Room, CardRoom][] = [
  ['nothing', [], SQUARE, { shown: 0, isFew: false }],
  ['three in a square', of(3, 26), SQUARE, { shown: 3, isFew: false }],
  ['one in a square stands in its middle', of(1, 26), SQUARE, { shown: 1, isFew: false }],
  ['three of two lines are too high for a square: two, and how many more', of(3, 40), SQUARE, { shown: 2, isFew: false }],
  ['six of two lines share a tall card', of(6, 40), TALL, { shown: 6, isFew: false }],
  ['four of them begin at its top', of(4, 40), TALL, { shown: 4, isFew: true }],
  ['one alone, too', of(1, 24), TALL, { shown: 1, isFew: true }],
  ['five share it', of(5, 24), TALL, { shown: 5, isFew: false }],
  ['four high ones fill it', of(4, 70), TALL, { shown: 4, isFew: false }],
  ['two hundred: as many as have room, and one line', of(200, 40), TALL, { shown: 7, isFew: false }],
  ['they do not have to be equally high', [40, 24, 58, 24, 40], SQUARE, { shown: 2, isFew: false }],
  ['exactly as high as the room', of(3, 37), SQUARE, { shown: 3, isFew: false }],
  ['half a pixel more', of(3, 37.1), SQUARE, { shown: 3, isFew: false }],
  ['one pixel more', of(3, 37.4), SQUARE, { shown: 2, isFew: false }],
  ['one is there in any case', of(3, 58), { high: 40, wide: 110 }, { shown: 1, isFew: false }],
  ['a page of its own is as high as all of them', of(40, 40), { high: 1604, wide: 600 }, { shown: 40, isFew: false }],
  ['there are more than these: the line needs its room, too', of(4, 26), { ...SQUARE, hasMore: true }, { shown: 3, isFew: false }],
  ['and it has it', of(3, 26), { ...SQUARE, hasMore: true }, { shown: 3, isFew: false }],
  ['three and the line begin at the top of a tall card', of(3, 40), { ...TALL, hasMore: true }, { shown: 3, isFew: true }],
  ['four and the line share it', of(4, 40), { ...TALL, hasMore: true }, { shown: 4, isFew: false }],
  ['none, only the line', [], { ...SQUARE, hasMore: true }, { shown: 0, isFew: false }],
];

for (const [what, rows, { high, wide, hasMore }, room] of CASES) test(what, () => expect(roomFor(rows, 20, high, wide, hasMore)).toEqual(room));
