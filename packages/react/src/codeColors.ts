/**
 * codeColors.ts: a text in color, by the rules of `codeRules.ts`. It is read from the beginning, and only as far as somebody looks. So the end of a
 * long file costs nothing until it is on the screen.
 */
import { CODE_RULES, SAME_RULES, type CodeRule, type NockerlCodeKind } from './codeRules.js';
import { languageNames } from './languageSign.js';

/** A piece of a line. Without a `kind` it has the color of the text. */
export interface NockerlCodePiece {
  text: string;
  kind?: NockerlCodeKind | undefined;
}

/** Puts a piece behind the others. Two of the same color become one. */
export function addPiece(pieces: NockerlCodePiece[], text: string, kind?: NockerlCodeKind): void {
  const last = pieces.at(-1);
  if (last && last.kind === kind) last.text += text;
  else if (text) pieces.push({ text, kind });
}

/** A line of so many letters was not written by hand, and the rules would take their time for it. It stays gray, and so does a file with a million of them. */
const LONG_LINE = /^[^\n]{2000,}/gm;
const MOST = 1_000_000;

interface Group {
  kind: CodeRule[0];
  /** The number of its group. */
  group: number;
  find: string;
}

/** The rules of a language as the groups of one expression. A rule can have groups as well, so the numbers move on, and with them a `\1` in it. */
export function groupsOf(language: string): Group[] {
  let next = 1;
  return CODE_RULES[language]!.map(([kind, rule]) => {
    const group = next;
    next += new RegExp(`${rule}|`).exec('')!.length;
    return { kind, group, find: `(${rule.replace(/\\([1-9])/g, (_, own: string) => `\\${group + Number(own)}`)})` };
  });
}

const TABLES = new Map<string, { groups: Group[]; rules: RegExp }>();
function tableOf(language: string) {
  let table = TABLES.get(language);
  if (!table) {
    const groups = groupsOf(language);
    table = { groups, rules: new RegExp(groups.map(({ find }) => find).join('|'), 'g') };
    TABLES.set(language, table);
  }
  return table;
}

function* piecesOf(code: string, language: string): Generator<[text: string, kind?: NockerlCodeKind]> {
  const { groups, rules } = tableOf(language);
  let done = 0;
  for (let next = 0; ; ) {
    // Another text can be half read with the same rules, so they have to hear where this one goes on.
    rules.lastIndex = next;
    const found = rules.exec(code);
    if (!found) break;
    const [text] = found;
    // Between two tags can be nothing at all. Then it goes on with the next letter.
    next = found.index + (text.length || 1);
    if (!text) continue;
    yield [code.slice(done, found.index)];
    const { kind } = groups.find(({ group }) => found[group] !== undefined)!;
    if (kind === 'plain') yield [text];
    else if (kind.startsWith('>')) yield* piecesOf(text, kind.slice(1));
    else yield [text, kind as NockerlCodeKind];
    done = next;
  }
  yield [code.slice(done)];
}

/** Gives the lines in color, at least the first ones up to `to`. */
export type CodeColors = (to: number) => NockerlCodePiece[][];

/** Of a line that is too long, the answer has nothing or only the beginning. */
export function codeColors(text: string, language: string): CodeColors {
  const pieces = piecesOf(text.length > MOST ? '' : text.replace(LONG_LINE, ''), language);
  const lines: NockerlCodePiece[][] = [[]];
  return (to) => {
    // A line is finished when the next one has begun.
    while (lines.length <= to) {
      const next = pieces.next();
      if (next.done) break;
      const [all, kind] = next.value;
      all.split('\n').forEach((part, i) => {
        if (i > 0) lines.push([]);
        addPiece(lines.at(-1)!, part, kind);
      });
    }
    return lines;
  };
}

/** The rules for a language in any spelling. Without one, the ending of the file says which it is. */
export const rulesFor = (language: string | null | undefined, file?: string): string | undefined =>
  languageNames(language, file)
    .flatMap((name) => (name === undefined ? [] : [name, SAME_RULES[name]]))
    .find((name) => name !== undefined && Object.hasOwn(CODE_RULES, name));
