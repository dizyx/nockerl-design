/**
 * changes.ts: what has changed in some files, as numbers. How many lines, and a mountain for each file: the more has changed in it, the higher it is. Whatever
 * is being written right now is a peak at the end of the line. The part on Android has the same numbers, and the same table in its tests.
 */
import { middlesOf } from './mountains.js';
import { MOUNTAIN, PEAK } from './taskRange.js';

/** A file that has changed. */
export interface NockerlChangedFile {
  /** Names the file, when the same `path` can be there twice, like in two repositories. Without it, that is the `path`. */
  id?: string | undefined;
  /** Where it is, like `packages/react/src/line.ts`. */
  path: string;
  /** Where it was before, when it has moved or has another name now. */
  from?: string | undefined;
  /** How many lines are new in it. A picture has none. */
  added?: number | undefined;
  /** How many of the old lines are gone. */
  removed?: number | undefined;
  /** Whether it is a new one, or gone. Without it, it has changed. */
  state?: 'new' | 'changed' | 'gone' | undefined;
  /** Whether somebody writes it right now. Without any new or old lines yet, the row cannot be opened. */
  isWriting?: boolean | undefined;
}

export const idOf = ({ id, path }: NockerlChangedFile): string => id ?? path;
const linesOf = ({ added = 0, removed = 0 }: NockerlChangedFile): number => Math.max(0, added) + Math.max(0, removed);

export interface Sum {
  files: number;
  added: number;
  removed: number;
}
export const sumOf = (files: readonly NockerlChangedFile[]): Sum => ({
  files: files.length,
  added: files.reduce((sum, { added = 0 }) => sum + added, 0),
  removed: files.reduce((sum, { removed = 0 }) => sum + removed, 0),
});

const some = (count: number, word: string): string => `${count.toLocaleString('en')} ${word}${count === 1 ? '' : 's'}`;
/** "124 new lines, 31 old lines", for a screen reader. A zero is left out. */
export const linesSaid = ({ added = 0, removed = 0 }: Pick<NockerlChangedFile, 'added' | 'removed'>): string => [added > 0 && some(added, 'new line'), removed > 0 && some(removed, 'old line')].filter(Boolean).join(', ');

/** What a screen reader says about a row. Its folder comes after everything that is new about it. */
export function fileSaid({ path, from, state, isWriting, ...lines }: NockerlChangedFile): string {
  const at = path.lastIndexOf('/');
  return [path.slice(at + 1), isWriting && 'being written', state === 'new' && 'new file', state === 'gone' && 'gone', linesSaid(lines), from ? `it was ${from} before` : at > 0 && `in ${path.slice(0, at)}`].filter(Boolean).join(', ');
}

/** So far above the lower edge is the line, and so high is the highest one. */
export const BASE = 78;
const [LEAST, MORE] = [12, 62];
/** Whoever has changed only a few lines has no high mountain, also when there is no other one. And one that is only beginning can still rise. */
const FEW = 24;
/** Each mountain has at least so much of the line. When there are more, the oldest ones are not on it any more. */
const ROOM = 14;
/** What is being written has so much, and all of them together never more than this part of the line. */
const [WRITES, PART] = [70, 0.6];

export interface Mountain {
  id: string;
  x: number;
  high: number;
}
export interface OnLine {
  /** What is done, the oldest at the left. */
  done: Mountain[];
  /** What is being written, at the end of the line. */
  writing: Mountain[];
  /** How far a peak goes to each side for each pixel of its height. With several of them, all are steeper. */
  slope: number;
}

/** `files` has the newest first, as an app gives them. */
export function mountainsOf(files: readonly NockerlChangedFile[], width: number): OnLine {
  const most = files.reduce((so, file) => Math.max(so, linesOf(file)), FEW);
  const newest = (all: readonly NockerlChangedFile[], room: number): readonly NockerlChangedFile[] => all.slice(0, Math.max(0, Math.floor(room / ROOM))).reverse();
  const placed = (all: readonly NockerlChangedFile[], middles: (highs: readonly number[]) => readonly number[]): Mountain[] => {
    const highs = all.map((file) => LEAST + MORE * Math.sqrt(linesOf(file) / most));
    const xs = middles(highs);
    return all.map((file, i) => ({ id: idOf(file), x: xs[i]!, high: highs[i]! }));
  };

  const writing = newest(files.filter((file) => file.isWriting), width * PART);
  const slot = writing.length ? Math.min(WRITES, (width * PART) / writing.length) : 0;
  const room = width - slot * writing.length;
  const done = newest(files.filter((file) => !file.isWriting), room);
  return {
    // In the middle of its part of the line. Only a high one beside the end needs more than that.
    done: placed(done, (highs) => middlesOf(highs, room, MOUNTAIN, room / done.length / 2)),
    writing: placed(writing, (highs) => highs.map((_, i) => room + slot * (i + 0.5))),
    slope: Math.min(PEAK, (slot || WRITES) / 2 / (LEAST + MORE)),
  };
}
