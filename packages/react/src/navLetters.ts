/**
 * navLetters.ts: the letters that stand on the line at the side of an app, in place of the name of a project. Greenhouse is Gr, Local Models is LM, and
 * a short name in capitals stays as it is, like CLI. Android has the same rules, and both have the same test.
 */

/** Its words, without the signs between them. A number is a word of its own, also when it stands right behind a letter. */
const wordsOf = (name: string): string[] => name.match(/\p{L}+|\p{Nd}+/gu) ?? [];

/** Its words without the ones of its organization in front of them, when there are others. */
function without(words: string[], group: string[]): string[] {
  const beginsWithIt = words.length > group.length && group.every((one, i) => one.toLowerCase() === words[i]!.toLowerCase());
  return beginsWithIt ? words.slice(group.length) : words;
}

/** A name in capitals that is not longer than this has room in the ring. */
const SHORT = 3;

/**
 * What stands best for these words, and then what comes after that. Two words are two capitals, and one is a capital and a small letter. When all of
 * that is taken, it is any other small letter.
 */
function* lettersFor([first = '', ...more]: string[]): Generator<string> {
  const [sign = '', ...others] = first;
  const capital = sign.toUpperCase();
  if (more.length === 0 && first.length <= SHORT && first === first.toUpperCase()) yield first;
  for (const [begins = ''] of more) yield capital + begins.toUpperCase();
  if (others.length === 0) yield capital;
  for (const next of [...others, ...more].join('').toLowerCase()) yield capital + next;
  for (const next of 'abcdefghijklmnopqrstuvwxyz') yield capital + next;
}

/** For a name without a single letter, like a flower: that one, or a question mark for nothing at all. */
const firstSign = (name: string): string => [...name.trim()][0] ?? '?';

/**
 * Letters for each of the `names`, and no two are the same.
 *
 * Whoever stands first gets the ones that say most, so the names have to be in the order of their age. Then a new name at the end never changes the
 * letters of another one. The only exception is a second project with the same first word: from then on, that word does not count for both.
 *
 * `groups` is the organization of each one. When a name begins with it, only what comes after that counts: "Garden Shop" is the shop of the garden.
 * `own` are letters that the app has chosen for one of them. He keeps them, and nobody else gets them.
 */
export function lettersOf(names: readonly string[], groups: readonly (string | undefined)[] = [], own: readonly (string | undefined)[] = []): string[] {
  const words = names.map((name, i) => without(wordsOf(name), wordsOf(groups[i] ?? '')));
  const [once, shared] = [new Set<string>(), new Set<string>()];
  for (const [first] of words) if (first) (once.has(first.toLowerCase()) ? shared : once).add(first.toLowerCase());
  const taken = new Set(own.filter(Boolean));
  return names.map((name, i) => {
    if (own[i]) return own[i];
    const all = words[i]!;
    const counts = all.length > 1 && shared.has(all[0]!.toLowerCase()) ? all.slice(1) : all;
    const ways = all.length === 0 ? [firstSign(name)] : [...lettersFor(counts)];
    const letters = ways.find((one) => !taken.has(one)) ?? ways[0]!;
    taken.add(letters);
    return letters;
  });
}
