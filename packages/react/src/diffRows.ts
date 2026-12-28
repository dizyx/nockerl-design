/**
 * diffRows.ts: what stands in a diff, before anybody knows how it looks. Two texts, or lines that somebody has compared
 * already, become rows with numbers. Rows far from a change fold up, and for two halves side by side, an old line finds
 * the new one that stands for it.
 */
import { changedWords, compare, pairs, slide, type Word } from './compare.js';

/** What happened to a line. */
export type NockerlDiffKind = 'same' | 'added' | 'removed';

/** A line of a diff that was compared already, for example a patch of Git. */
export interface NockerlDiffLine {
  /** What happened to it: `same`, `added` or `removed`. */
  kind: NockerlDiffKind;
  /** The line itself, without its line break. */
  text: string;
  /** Its number in the old text. Without it, it goes on from the line above. */
  before?: number | undefined;
  /** Its number in the new text. */
  after?: number | undefined;
}

/** Some lines that were replaced by others. */
interface Place {
  before: Row[];
  after: Row[];
}
export interface Row extends NockerlDiffLine {
  place?: Place | undefined;
}

/** From here on, nothing is compared any more. */
export const MOST_LINES = 5000;

/** The lines of a text. One line break at the end is no line. */
export function linesOf(text: string): string[] {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/** Gives every line its numbers, and tells changed lines which others they stand beside. */
export function numbered(lines: readonly NockerlDiffLine[]): Row[] {
  let [old, now] = [0, 0];
  let place: Place | undefined;
  return lines.map(({ kind, text, before, after }) => {
    const row: Row = { kind, text };
    if (kind !== 'added') row.before = old = before ?? old + 1;
    if (kind !== 'removed') row.after = now = after ?? now + 1;
    if (kind === 'same') {
      place = undefined;
    } else {
      place = row.place = place ?? { before: [], after: [] };
      place[kind === 'added' ? 'after' : 'before'].push(row);
    }
    return row;
  });
}

/** Compares two texts. Nothing, when they are too long for that. */
export function rowsOf(before: string, after: string): Row[] | null {
  const [a, b] = [linesOf(before), linesOf(after)];
  if (Math.max(a.length, b.length) > MOST_LINES) return null;
  const { removed, added } = compare(a, b);
  slide(a, removed, added);
  slide(b, added, removed);
  const lines: NockerlDiffLine[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (removed[i]) lines.push({ kind: 'removed', text: a[i++]! });
    else if (added[j]) lines.push({ kind: 'added', text: b[j++]! });
    else {
      lines.push({ kind: 'same', text: a[i++]! });
      j++;
    }
  }
  return numbered(lines);
}

const mates = new WeakMap<Place, number[]>();
/** For each old line of a place the new one that stands for it, or -1. It is only looked for when somebody asks. */
function matesOf(place: Place): number[] {
  const known = mates.get(place) ?? pairs(place.before.map((row) => row.text), place.after.map((row) => row.text));
  mates.set(place, known);
  return known;
}

/** The line in pieces, when it stands for another one and only some of its words have changed. */
export function wordsOf(row: Row): Word[] | null {
  if (!row.place) return null;
  const { before, after } = row.place;
  const mate = matesOf(row.place);
  const at = row.kind === 'removed' ? before.indexOf(row) : mate.indexOf(after.indexOf(row));
  const other = mate[at];
  if (other === undefined || other < 0) return null;
  return changedWords(before[at]!.text, after[other]!.text)?.[row.kind === 'removed' ? 0 : 1] ?? null;
}

/** What stands between two groups of rows: where they are in the file, and how many lines are folded up. */
export interface Band {
  /** `@@ -1,9 +1,11 @@` */
  where?: string | undefined;
  folded?: number | undefined;
  /** Opens the folded lines, see `opened`. */
  id?: number | undefined;
}
export type Section = { band: Band } | { rows: Row[] };

/** Rows that follow each other without a gap in their numbers. */
function hunks(rows: readonly Row[]): Row[][] {
  const all: Row[][] = [];
  // The number of the last line on each side, as far as it is known. A new line has no number in the old text.
  let old: number | undefined;
  let now: number | undefined;
  const follows = (number: number | undefined, last: number | undefined): boolean => number === undefined || last === undefined || number === last + 1;
  for (const row of rows) {
    if (all.length > 0 && follows(row.before, old) && follows(row.after, now)) {
      all.at(-1)!.push(row);
      old = row.before ?? old;
      now = row.after ?? now;
    } else {
      all.push([row]);
      ({ before: old, after: now } = row);
    }
  }
  return all;
}

function whereIs(rows: readonly Row[]): string {
  const side = (of: 'before' | 'after'): string => {
    const numbers = rows.flatMap((row) => row[of] ?? []);
    return `${numbers[0] ?? 0},${numbers.length}`;
  };
  return `@@ -${side('before')} +${side('after')} @@`;
}

/**
 * The rows in groups, with a band wherever something is left out. `context` unchanged lines stay beside each change. When
 * more than that are behind them, they fold up. `opened` has the ids of what somebody has opened.
 */
export function sections(rows: readonly Row[], { context, opened, where }: { context: number; opened: ReadonlySet<number>; where: boolean }): Section[] {
  const all: Section[] = [];
  const band = (more: Band): void => {
    const last = all.at(-1);
    // Two bands below each other are one.
    if (last && 'band' in last && last.band.folded === undefined) last.band = { ...last.band, ...more };
    else all.push({ band: more });
  };
  for (const hunk of hunks(rows)) {
    if (where) band({ where: whereIs(hunk) });
    let shown: Row[] = [];
    for (let i = 0; i < hunk.length; ) {
      let end = i;
      while (hunk[end]?.kind === 'same') end++;
      // Unchanged lines at the beginning and at the end have a change on one side only.
      const [first, last] = [i === 0 ? i : Math.min(end, i + context), end === hunk.length ? end : Math.max(i, end - context)];
      const id = hunk[first]?.before;
      if (id !== undefined && last - first > context && !opened.has(id)) {
        shown.push(...hunk.slice(i, first));
        if (shown.length > 0) all.push({ rows: shown });
        band({ folded: last - first, id });
        shown = hunk.slice(last, end);
      } else {
        shown.push(...hunk.slice(i, end));
      }
      while (end < hunk.length && hunk[end]!.kind !== 'same') shown.push(hunk[end++]!);
      i = end;
    }
    if (shown.length > 0) all.push({ rows: shown });
  }
  return all;
}

/** The rows for two halves: the old line at the left, and at the right the new one that stands for it. */
export function halves(rows: readonly Row[]): [Row | undefined, Row | undefined][] {
  const all: [Row | undefined, Row | undefined][] = [];
  for (let i = 0; i < rows.length; ) {
    const { place } = rows[i]!;
    if (!place) {
      all.push([rows[i], rows[i]]);
      i++;
      continue;
    }
    const { before, after } = place;
    const mate = matesOf(place);
    let [a, b] = [0, 0];
    /** Lines without a mate stand side by side as well, from the top. */
    const until = (endA: number, endB: number): void => {
      while (a < endA || b < endB) all.push([a < endA ? before[a++] : undefined, b < endB ? after[b++] : undefined]);
    };
    mate.forEach((other, at) => {
      if (other < 0) return;
      until(at, other);
      until(at + 1, other + 1);
    });
    until(before.length, after.length);
    i += before.length + after.length;
  }
  return all;
}
