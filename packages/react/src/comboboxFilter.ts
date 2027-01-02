/**
 * comboboxFilter.ts: filtering, accent folding, ranking and match ranges for NockerlCombobox.
 * Pure TypeScript so it runs fast over hundreds of options and tests without a DOM.
 */
export interface FilterableOption {
  label: string;
  secondary?: string | undefined;
  group?: string | undefined;
}

export interface FoldedText {
  /** Lowercased text with combining diacritical marks removed. */
  text: string;
  /** Original string start index for each character of `text`. */
  starts: number[];
  /** Original string exclusive end index for each character of `text`. */
  ends: number[];
}

export type MatchRange = readonly [start: number, end: number];

export interface IndexedOption<T extends FilterableOption = FilterableOption> {
  option: T;
  label: FoldedText;
  secondary: FoldedText | null;
}

export interface FilteredOption<T extends FilterableOption = FilterableOption> {
  option: T;
  labelHit: MatchRange | null;
  secondaryHit: MatchRange | null;
}

const MARKS = /\p{M}+/gu;
const WORD_BREAK = /[\s\-_/.·]/;

/** Folds a string to lowercase without accents while remembering the original slice of every character. */
export function foldText(raw: string): FoldedText {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  for (let i = 0; i < raw.length; ) {
    const code = raw.codePointAt(i)!;
    const step = code > 0xffff ? 2 : 1;
    const end = i + step;
    const clean = raw.slice(i, end).normalize('NFD').replace(MARKS, '').toLowerCase();
    if (clean.length === 0) {
      // A standalone combining mark extends the slice of the base character before it.
      if (ends.length > 0) ends[ends.length - 1] = end;
    } else {
      for (const ch of clean) {
        text += ch;
        starts.push(i);
        ends.push(end);
      }
    }
    i = end;
  }
  return { text, starts, ends };
}

/** Precomputes folded text for every option once so typing never repeats Unicode normalization. */
export function indexOptions<T extends FilterableOption>(options: readonly T[]): IndexedOption<T>[] {
  return options.map((option) => ({
    option,
    label: foldText(option.label),
    secondary: option.secondary ? foldText(option.secondary) : null,
  }));
}

function findHit(folded: FoldedText, query: string): { index: number; range: MatchRange } | null {
  const index = folded.text.indexOf(query);
  if (index < 0) return null;
  return {
    index,
    range: [folded.starts[index]!, folded.ends[index + query.length - 1]!],
  };
}

/** Higher scores rank earlier: label prefix > label word start > label middle > secondary prefix > secondary middle. */
function scoreMatch(labelText: string, labelIndex: number, secondaryIndex: number): number {
  if (labelIndex === 0) return 4;
  if (labelIndex > 0) return WORD_BREAK.test(labelText[labelIndex - 1]!) ? 3 : 2;
  return secondaryIndex === 0 ? 1 : 0;
}

/**
 * Filters and ranks pre-indexed options against `rawQuery`.
 * Matches label and secondary text case-insensitively and without accents.
 * Prefix matches precede mid-string matches; when `grouped` is true, groups keep their original order.
 */
export function filterOptions<T extends FilterableOption>(indexed: readonly IndexedOption<T>[], rawQuery: string, grouped: boolean): FilteredOption<T>[] {
  const query = foldText(rawQuery.trim()).text;
  if (!query) {
    return indexed.map(({ option }) => ({ option, labelHit: null, secondaryHit: null }));
  }

  interface Scored extends FilteredOption<T> {
    score: number;
  }

  const hits: Scored[] = [];
  for (const entry of indexed) {
    const labelFound = findHit(entry.label, query);
    const secondaryFound = entry.secondary ? findHit(entry.secondary, query) : null;
    if (!labelFound && !secondaryFound) continue;
    hits.push({
      option: entry.option,
      labelHit: labelFound?.range ?? null,
      secondaryHit: secondaryFound?.range ?? null,
      score: scoreMatch(entry.label.text, labelFound ? labelFound.index : -1, secondaryFound ? secondaryFound.index : -1),
    });
  }

  if (!grouped) {
    hits.sort((a, b) => b.score - a.score);
    return hits;
  }

  // Keep groups in their first-appearance order and rank only within each group.
  const buckets = new Map<string, Scored[]>();
  for (const hit of hits) {
    const key = hit.option.group ?? '';
    const list = buckets.get(key);
    if (list) list.push(hit);
    else buckets.set(key, [hit]);
  }
  const ordered: FilteredOption<T>[] = [];
  for (const list of buckets.values()) {
    list.sort((a, b) => b.score - a.score);
    for (const item of list) ordered.push(item);
  }
  return ordered;
}
