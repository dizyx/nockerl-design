/**
 * compare.ts: what has changed between two texts, line by line, and between two lines, word by word.
 *
 * It finds the fewest changes, in the way of Myers that Git uses as well: from both ends at once, until they meet.
 * So it needs no table of every line with every other line. Its memory grows with the length of the texts, and its
 * time with the number of changes.
 */

/** So many steps from each end, and then it gives up on this place: everything in it is new. That takes more than 2,000 lines that only moved. */
const STEPS = 1000;

/** For each item of `a` whether it is gone, and for each item of `b` whether it is new. */
export interface Changes {
  removed: Uint8Array;
  added: Uint8Array;
}

/** Compares two lists of numbers. The same number is the same line. */
function compareNumbers(a: Int32Array, b: Int32Array): Changes {
  const removed = new Uint8Array(a.length);
  const added = new Uint8Array(b.length);
  // How far each diagonal has come, from the front and from the back.
  const size = 2 * Math.min(STEPS, Math.ceil((a.length + b.length) / 2)) + 3;
  const front = new Int32Array(size);
  const back = new Int32Array(size);

  /** Where the ways from both ends meet, as far as from the start. */
  const meet = (a0: number, a1: number, b0: number, b1: number): [number, number] | null => {
    const n = a1 - a0;
    const m = b1 - b0;
    const delta = n - m;
    const odd = delta % 2 !== 0;
    const most = Math.min(STEPS, Math.ceil((n + m) / 2));
    const zero = most + 1;
    front[zero + 1] = 0;
    back[zero + 1] = 0;
    for (let d = 0; d <= most; d++) {
      // A diagonal further out would lie beside the two texts.
      const [low, high] = [-d + 2 * Math.max(0, d - m), d - 2 * Math.max(0, d - n)];
      for (let k = low; k <= high; k += 2) {
        let x = k === -d || (k !== d && front[zero + k - 1]! < front[zero + k + 1]!) ? front[zero + k + 1]! : front[zero + k - 1]! + 1;
        while (x < n && x - k < m && a[a0 + x] === b[b0 + x - k]) x++;
        front[zero + k] = x;
        if (odd && Math.abs(delta - k) < d && x + back[zero + delta - k]! >= n) return [x, x - k];
      }
      for (let k = low; k <= high; k += 2) {
        let x = k === -d || (k !== d && back[zero + k - 1]! < back[zero + k + 1]!) ? back[zero + k + 1]! : back[zero + k - 1]! + 1;
        while (x < n && x - k < m && a[a1 - 1 - x] === b[b1 - 1 - x + k]) x++;
        back[zero + k] = x;
        if (!odd && Math.abs(delta - k) <= d && x + front[zero + delta - k]! >= n) return [n - x, m - x + k];
      }
    }
    return null;
  };

  const between = (a0: number, a1: number, b0: number, b1: number): void => {
    // What is the same at both ends needs no search.
    let [before, after] = [0, 0];
    const least = Math.min(a1 - a0, b1 - b0);
    while (before < least && a[a0 + before] === b[b0 + before]) before++;
    while (after < least - before && a[a1 - 1 - after] === b[b1 - 1 - after]) after++;
    [a0, a1, b0, b1] = [a0 + before, a1 - after, b0 + before, b1 - after];
    const middle = a0 < a1 && b0 < b1 ? meet(a0, a1, b0, b1) : null;
    if (middle === null) {
      removed.fill(1, a0, a1);
      added.fill(1, b0, b1);
      return;
    }
    between(a0, a0 + middle[0], b0, b0 + middle[1]);
    between(a0 + middle[0], a1, b0 + middle[1], b1);
  };
  between(0, a.length, 0, b.length);
  return { removed, added };
}

/** Compares two lists of texts. */
export function compare(a: readonly string[], b: readonly string[]): Changes {
  const numbers = new Map<string, number>();
  const numbered = (list: readonly string[]): Int32Array =>
    Int32Array.from(list, (text) => {
      const known = numbers.get(text) ?? numbers.size;
      numbers.set(text, known);
      return known;
    });
  const [first, second] = [numbered(a), numbered(b)];

  // What is only in one of the two has changed for sure. Without these, two texts that have little in common are as quick
  // as two that are nearly the same.
  const inBoth = (list: Int32Array, other: Int32Array): Int32Array => {
    const there = new Uint8Array(numbers.size);
    for (const number of other) there[number] = 1;
    return Int32Array.from(list.keys()).filter((i) => there[list[i]!]);
  };
  const [ofFirst, ofSecond] = [inBoth(first, second), inBoth(second, first)];
  const few = compareNumbers(
    ofFirst.map((i) => first[i]!),
    ofSecond.map((i) => second[i]!),
  );
  const removed = new Uint8Array(a.length).fill(1);
  const added = new Uint8Array(b.length).fill(1);
  ofFirst.forEach((i, at) => (removed[i] = few.removed[at]!));
  ofSecond.forEach((i, at) => (added[i] = few.added[at]!));
  return { removed, added };
}

/** How far a line is set in. An empty one never begins a block, if there is another way. */
const setIn = (line: string): number => (line.trim() === '' ? Infinity : line.search(/\S/));

/**
 * Often a block can stand in several places. Between two functions a new one may begin with its first line and end with
 * the empty line behind it, or begin with the empty line. This moves it to where somebody would see it: to begin with a
 * line that is set in the least, and then as far down as possible.
 */
export function slide(lines: readonly string[], changed: Uint8Array, others: Uint8Array): void {
  let other = 0;
  for (let start = 0; start < lines.length; start++) {
    if (!changed[start]) {
      while (others[other]) other++;
      other++;
      continue;
    }
    let end = start;
    while (changed[end]) end++;
    // Beside another change, it stands where that one is.
    if (!others[other] && !(other > 0 && others[other - 1])) {
      let up = 0;
      while (start - up > 0 && !changed[start - up - 1] && !others[other - up - 1] && lines[start - up - 1] === lines[end - up - 1]) up++;
      let down = 0;
      while (end + down < lines.length && !changed[end + down] && !others[other + down] && lines[start + down] === lines[end + down]) down++;
      let best = down;
      for (let by = down - 1; by >= -up; by--) if (setIn(lines[start + by]!) < setIn(lines[start + best]!)) best = by;
      if (best !== 0) {
        changed.fill(0, start, end);
        changed.fill(1, start + best, end + best);
      }
      if (best > 0) other += best;
      end += Math.max(best, 0);
    }
    start = end - 1;
  }
}

/**
 * Words and numbers, spaces, and every other sign by itself. What belongs to a sign stays with it: an accent, a color of
 * skin, the rest of a flag, and all that makes one emoji out of several.
 */
const PIECES = /[\p{L}\p{N}_][\p{L}\p{N}\p{M}_]*|\s+|(?:\p{Regional_Indicator}{2}|[^\p{L}\p{N}_\s])(?:[\p{M}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]|\u{200D}\p{Extended_Pictographic})*/gu;
const piecesOf = (line: string): string[] => line.match(PIECES) ?? [];
/** A line that has less than this in common with another is not the same line any more. */
const ALIKE = 0.5;
/** Longer lines were not written by hand. */
const LONG_LINE = 2000;

/**
 * How much of two lines is the same, from 0 to 1. The spaces do not count. It looks at both together and at the shorter
 * one, so a line that was only continued is still the same, and a single brace in a long line is not.
 */
function share(same: number, a: string, b: string): number {
  const [x, y] = [a, b].map((line) => Math.max(1, line.replace(/\s+/g, '').length)) as [number, number];
  return same * Math.sqrt(2 / ((x + y) * Math.min(x, y)));
}

/** Pieces of a line that belong together: these stayed, those have changed. */
export type Word = { text: string; changed: boolean };

/** Which words have changed between an old line and the new one. Nothing, when the two have too little in common. */
export function changedWords(before: string, after: string): [Word[], Word[]] | null {
  if (before.length > LONG_LINE || after.length > LONG_LINE) return null;
  const [a, b] = [piecesOf(before), piecesOf(after)];
  const { removed, added } = compare(a, b);
  const same = a.reduce((sum, piece, i) => sum + (removed[i] || piece.trim() === '' ? 0 : piece.length), 0);
  if (share(same, before, after) < ALIKE) return null;
  const words = (pieces: string[], changed: Uint8Array): Word[] => {
    const all: Word[] = [];
    pieces.forEach((text, i) => {
      // A space between two changed words belongs to them.
      const is = Boolean(changed[i] || (text.trim() === '' && changed[i - 1] && changed[i + 1]));
      const last = all.at(-1);
      if (last?.changed === is) last.text += text;
      else all.push({ text, changed: is });
    });
    return all;
  };
  return [words(a, removed), words(b, added)];
}

/** Up to so many comparisons of one line with another in one place. */
const PAIRS = 400;

/**
 * Which new line stands for which old one, where some lines were replaced by others: for each old line the place of the
 * new one, or -1. The order stays, and only lines that are alike belong together.
 */
export function pairs(before: readonly string[], after: readonly string[]): number[] {
  const [n, m] = [before.length, after.length];
  if (n * m > PAIRS) return before.map((_, i) => (n === m ? i : -1));
  const sorted = (line: string): string[] => piecesOf(line).filter((piece) => piece.trim() !== '').sort();
  const [a, b] = [before.map(sorted), after.map(sorted)];
  const alike = (i: number, j: number): number => {
    const [x, y] = [a[i]!, b[j]!];
    let same = 0;
    for (let p = 0, q = 0; p < x.length && q < y.length; ) {
      const [mine, other] = [x[p]!, y[q]!];
      if (mine === other) same += mine.length;
      if (mine <= other) p++;
      if (mine >= other) q++;
    }
    return share(same, before[i]!, after[j]!);
  };
  // The best sum from each place to the end, and then the way along it.
  const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const together = Array.from({ length: n }, () => new Float64Array(m));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const is = alike(i, j);
      together[i]![j] = is >= ALIKE ? is + best[i + 1]![j + 1]! : -1;
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, together[i]![j]!);
    }
  }
  const found = before.map(() => -1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (together[i]![j] === best[i]![j]) found[i++] = j++;
    else if (best[i + 1]![j] === best[i]![j]) i++;
    else j++;
  }
  return found;
}
