// The comparison has to be right first of all: nothing gets lost, and never more changes than needed. A simple table of
// every line with every line knows the truth, for small texts.
import { expect, test } from 'bun:test';
import { changedWords, compare, pairs, slide } from './compare.js';

/** The most lines that two texts can have in common. */
function mostInCommon(a: string[], b: string[]): number {
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  a.forEach((x, i) => b.forEach((y, j) => (table[i + 1]![j + 1] = x === y ? table[i]![j]! + 1 : Math.max(table[i]![j + 1]!, table[i + 1]![j]!))));
  return table[a.length]![b.length]!;
}
const rest = (lines: string[], changed: Uint8Array): string[] => lines.filter((_, i) => !changed[i]);
/** Always the same numbers, so that a failure comes again. */
const dice = (seed: number) => (sides: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % sides;

test('what is left is the same in both texts, and as much as possible, also after blocks have moved', () => {
  const roll = dice(7);
  const wrong: string[] = [];
  for (let run = 0; run < 5000; run++) {
    const kinds = ['a', 'b', '', '  c', '}'].slice(0, 1 + roll(5));
    const text = (): string[] => Array.from({ length: roll(14) }, () => kinds[roll(kinds.length)]!);
    const a = text();
    const b = roll(3) ? text() : a.flatMap((line) => (roll(5) ? [line] : roll(2) ? [] : [line, 'new']));
    const { removed, added } = compare(a, b);
    for (const step of ['compared', 'moved']) {
      if (step === 'moved') {
        slide(a, removed, added);
        slide(b, added, removed);
      }
      const [ofA, ofB] = [rest(a, removed), rest(b, added)];
      if (JSON.stringify(ofA) !== JSON.stringify(ofB) || ofA.length !== mostInCommon(a, b)) wrong.push(`${step}: ${JSON.stringify([a, b])}`);
    }
  }
  expect(wrong.slice(0, 3)).toEqual([]);
});

/** A change as Git would write it. */
function patch(before: string, after: string): string {
  const [a, b] = [before.split('\n'), after.split('\n')];
  const { removed, added } = compare(a, b);
  slide(a, removed, added);
  slide(b, added, removed);
  const lines: string[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (removed[i]) lines.push(`-${a[i++]}`);
    else if (added[j]) lines.push(`+${b[j++]}`);
    else {
      lines.push(` ${a[i++]}`);
      j++;
    }
  }
  return lines.join('\n');
}

test('a new block begins and ends where somebody would see it', () => {
  const before = 'one() {\n  1;\n}\n\ntwo() {\n  2;\n}';
  expect(patch(before, 'one() {\n  1;\n}\n\nnew() {\n  0;\n}\n\ntwo() {\n  2;\n}')).toBe(' one() {\n   1;\n }\n \n+new() {\n+  0;\n+}\n+\n two() {\n   2;\n }');
  // Set in, it still begins with its first line, and not with the empty one above it.
  expect(patch('class A {\n  one() {\n  }\n\n  two() {\n  }\n}', 'class A {\n  one() {\n  }\n\n  new() {\n  }\n\n  two() {\n  }\n}')).toContain('\n \n+  new() {\n+  }\n+\n   two() {');
  // Not "a(); } for (x) {", although that would be a way, too.
  expect(patch('go();\nfor (x) {\n  b();\n}', 'go();\nfor (x) {\n  a();\n}\nfor (x) {\n  b();\n}')).toBe(' go();\n+for (x) {\n+  a();\n+}\n for (x) {\n   b();\n }');
  expect(patch('[\n  {\n    a: 1,\n  },\n]', '[\n  {\n    a: 1,\n  },\n  {\n    a: 2,\n  },\n]')).toBe(' [\n   {\n     a: 1,\n   },\n+  {\n+    a: 2,\n+  },\n ]');
});

test('5,000 lines are quick, also when everything has moved', () => {
  const lines = Array.from({ length: 5000 }, (_, i) => (i % 9 ? `const value${i} = compute(${i});` : ''));
  const roll = dice(5);
  const texts: Record<string, string[]> = {
    'every tenth is new': lines.map((line, i) => (i % 10 ? line : `${line} // new`)),
    'everything is new': lines.map((line) => `${line} // new`),
    'half is gone': lines.filter((_, i) => i % 2),
    'upside down': [...lines].reverse(),
    'in any order': lines.map((_, i) => lines[(i * 1499) % 5000]!),
    'only two different ones': lines.map(() => (roll(2) ? 'a' : 'b')),
  };
  for (const [name, after] of Object.entries(texts)) {
    const start = performance.now();
    compare(name === 'only two different ones' ? lines.map(() => (roll(2) ? 'a' : 'b')) : lines, after);
    expect(performance.now() - start, name).toBeLessThan(500);
  }
});

/** The words of a line, with the changed ones in brackets. */
const marked = (before: string, after: string): string[] | null => changedWords(before, after)?.map((line) => line.map(({ text, changed }) => (changed ? `[${text}]` : text)).join('')) ?? null;

test('only the words that changed are marked', () => {
  expect(marked('  val base = minOf(15_000L, wait)', '  val base = minOf(30_000L, wait)')).toEqual(['  val base = minOf([15_000L], wait)', '  val base = minOf([30_000L], wait)']);
  // Two words in a row are one mark.
  expect(marked('let old one = 1;', 'let new two = 1;')).toEqual(['let [old one] = 1;', 'let [new two] = 1;']);
  // A line that only goes on, and one that is set in further.
  expect(marked('  return base', '  return base + random(250)')).toEqual(['  return base', '  return base[ + random(250)]']);
  expect(marked('  foo(a);', '    foo(a);')).toEqual(['[  ]foo(a);', '[    ]foo(a);']);
  expect(marked('Größe zählt.', 'Größe zählt nicht.')).toEqual(['Größe zählt.', 'Größe zählt[ nicht].']);
  // Too little in common: then the whole line has changed, and marks would only be in the way.
  expect(marked('  return base', '  val base = minOf(30_000L, wait)')).toBeNull();
  expect(marked('}', 'const wide = { a: 1, b: 2, c: 3 };')).toBeNull();
});

test.each([
  ['an emoji out of two', '\u{1F468}\u{200D}\u{1F4BB}', '\u{1F469}\u{200D}\u{1F4BB}'],
  ['its look', '\u{2764}', '\u{2764}\u{FE0F}'],
  ['a color of skin', '\u{1F44B}\u{1F3FB}', '\u{1F44B}\u{1F3FD}'],
  ['a flag', '\u{1F1E6}\u{1F1F9}', '\u{1F1E6}\u{1F1FA}'],
  ['a flag with the letters of its country behind it', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}'],
  ['a number on a key', '1\u{FE0F}\u{20E3}', '2\u{FE0F}\u{20E3}'],
  ['an accent', 'cafe\u{301}', 'cafe'],
])('a sign is never torn apart: %s', (_name, before, after) => {
  const line = (sign: string): string => `Here is a ${sign} for you and for everybody else`;
  expect(marked(line(before), line(after))).toEqual([line(`[${before}]`), line(`[${after}]`)]);
});

test('an old line finds the new one that stands for it, also when others come before', () => {
  expect(pairs(['/** Waits longer each time. */'], ['import random;', '', '/** Waits longer each time, up to a cap. */'])).toEqual([2]);
  expect(pairs(['go();', 'let wait = 1;'], ['let wait = 2;', 'stop();'])).toEqual([-1, 0]);
  // Very many at once: one with one when there are as many, and otherwise nobody knows.
  expect(pairs(Array<string>(30).fill('a b'), Array<string>(30).fill('a c'))).toEqual(Array.from({ length: 30 }, (_, i) => i));
  expect(pairs(Array<string>(30).fill('a b'), Array<string>(31).fill('a c'))).toEqual(Array<number>(30).fill(-1));
});
