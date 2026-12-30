/**
 * navFind.ts: what stands in the list with all projects, and what somebody finds there. Android has the same rules, and both have the same tests.
 */
import type { NavSign, OnNavLine } from './navLine.js';

/** In this order they stand there: it is on the line, but has no room there in this window. A click puts it on the line. Or one sees it on the line already. */
const KINDS = ['hidden', 'new', 'on'] as const;
export type NavFoundKind = (typeof KINDS)[number];

/** Something in the list of all projects. */
export interface NavFound {
  sign: NavSign;
  /** Its organization, when that is not clear by itself. */
  where: string | undefined;
  kind: NavFoundKind;
}

/** Whoever is there twice counts where he comes first. */
function eachOnce<T>(all: readonly T[], idOf: (one: T) => string): T[] {
  const seen = new Set<string>();
  return all.filter((one) => !seen.has(idOf(one)) && seen.add(idOf(one)));
}

/** The letters say it best, and then the beginning of the name. Enter takes the first one of the list. */
function howWell({ letters, stop: { name } }: NavSign, words: string): number {
  if (letters?.toLowerCase() === words) return 2;
  return name.toLowerCase().startsWith(words) ? 1 : 0;
}

/** Each word is somewhere in the name, or all of it together are its letters. */
const isMeantBy = (sign: NavSign, words: string): boolean => howWell(sign, words) === 2 || words.split(/\s+/).every((one) => sign.stop.name.toLowerCase().includes(one));

/**
 * Without `words`, these are the projects of the `chosen` organization, and above them whatever has no room on the line. With words it is everything that
 * they mean, in all organizations. Whoever is on the line already comes last.
 */
export function findAll(words: string, chosen: string | undefined, { projects, places, groups }: OnNavLine, hidden: readonly NavSign[]): NavFound[] {
  const onLine = new Set([...projects, ...places].map(({ id }) => id));
  const found = (sign: NavSign, where?: string): NavFound => ({ sign, where, kind: onLine.has(sign.id) ? 'on' : 'new' });
  const said = words.trim().toLowerCase();
  const all = said
    ? eachOnce([...groups.flatMap((group) => group.projects), ...projects, ...places], ({ id }) => id)
        .filter((sign) => isMeantBy(sign, said))
        .sort((one, other) => howWell(other, said) - howWell(one, said))
        .map((sign) => found(sign, sign.group))
    : eachOnce(
        [
          ...hidden.map((sign): NavFound => ({ sign, where: sign.group, kind: 'hidden' })),
          ...(groups.find(({ name }) => name === chosen)?.projects ?? []).map((sign) => found(sign)),
        ],
        ({ sign }) => sign.id,
      );
  return KINDS.flatMap((kind) => all.filter((one) => one.kind === kind));
}
