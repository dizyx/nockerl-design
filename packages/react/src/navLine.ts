/**
 * navLine.ts: what stands on the line at the side of an app, which sign each of them has, and what a screen reader hears of it.
 */
import type { ReactNode } from 'react';
import { lettersOf } from './navLetters.js';

/** Why somebody should go there: it waits for an answer, or something went wrong. */
export type NockerlNavMark = 'asks' | 'failed';

/** Something on a `NockerlNavLine`: a project or a place. */
export interface NockerlNavStop {
  /** Its own name for the app. Nothing else on the line has the same one. */
  id: string;
  /** What it is called: "Greenhouse". */
  name: string;
  /**
   * The letters on the line. Without them, the line makes some from the `name`, so that no two are the same. Whoever stands first gets the ones that say
   * most, or whoever is the oldest, with `since`.
   */
  letters?: string | undefined;
  /**
   * When the project began, as a date or as any number that is higher for a younger one. The oldest of all organizations gets the letters that say most, so
   * a new project never takes them from another one. Whoever has none comes after all of those.
   */
  since?: Date | number | undefined;
  /** A sign in place of letters, for a place. */
  icon?: ReactNode;
  /** A picture in place of letters: a photo, and that is cut round, or the sign of a product, which looks best 22 large. Nothing gets larger than 30. */
  picture?: ReactNode;
  /** Something runs there right now. A ring turns around it. */
  works?: boolean | undefined;
  /** Why somebody should go there: `asks` is a yellow hand, and `failed` a red x. */
  mark?: NockerlNavMark | undefined;
  /** How many of its sessions wait to be read, or how many things are new in a place like the inbox. */
  count?: number | undefined;
  /** How many subagents run there. The number stands beside its name. */
  subagents?: number | undefined;
  /** Nobody can go there right now, and it is pale. */
  disabled?: boolean | undefined;
  /** The address of its page. With it, the sign is a link, so the middle button of the mouse opens it in a new tab. */
  href?: string | undefined;
}

/** An organization, or whatever else the projects of an app belong to. */
export interface NockerlNavGroup {
  /** Stable identifier of the organization. Without it, `name` is used. */
  id?: string | undefined;
  /** Its name stands below the one of each of its projects. */
  name: string;
  /** All of its projects, also the ones on the line. Those have the same `id` here. */
  projects: readonly NockerlNavStop[];
}

export type NavSignKind = 'logo' | 'project' | 'dots' | 'plus' | 'place';

/** One sign on the line. */
export interface NavSign {
  kind: NavSignKind;
  id: string;
  stop: NockerlNavStop;
  /** What one sees when it has neither an icon nor a picture. */
  letters?: string | undefined;
  /** The organization of a project. */
  group?: string | undefined;
}

const own = (kind: NavSignKind, name: string): NavSign => ({ kind, id: `nockerl:${kind}`, stop: { id: `nockerl:${kind}`, name } });
/** These three are the line's own. No app has such an id. */
export const LOGO = own('logo', 'Nockerl');
export const DOTS = own('dots', 'More projects');
export const PLUS = own('plus', 'Add a project');

/** Everything that wants to stand on the line, in the order of the app. The line never changes that order. */
export interface OnNavLine {
  projects: readonly NavSign[];
  /** The pages at the end of the line, like the inbox. */
  places: readonly NavSign[];
  /** Every organization with all of its projects, also with the ones that are not on the line. */
  groups: readonly NavSignGroup[];
  /** Whether somebody can put one more project on it. */
  hasPlus: boolean;
  /** Whether somebody can take one off. The last one stays. */
  hasCrosses: boolean;
}

export interface NavSignGroup {
  id: string;
  name: string;
  projects: readonly NavSign[];
}

/** What somebody can do with the projects on the line. */
export interface NavLineCan {
  add?: boolean | undefined;
  close?: boolean | undefined;
}

/** Whoever is not a number, like a date that does not exist, is as young as whoever has none. Those stay in the order of the app. */
const ageOf = ({ since }: NockerlNavStop): number => (Number(since) <= Number.MAX_VALUE ? Number(since) : Number.MAX_VALUE);

/** All that the app has given, with letters for whoever has none. */
export function signsOf(projects: readonly NockerlNavStop[], places: readonly NockerlNavStop[] = [], groups: readonly NockerlNavGroup[] = [], can: NavLineCan = {}): OnNavLine {
  const whose = new Map(groups.flatMap(({ name, projects: its }) => its.map(({ id }): [string, string] => [id, name])));
  const lettersFor = (all: readonly NockerlNavStop[]): Map<string, string> => {
    const stops = [...all].sort((one, other) => ageOf(one) - ageOf(other));
    const letters = lettersOf(stops.map(({ name }) => name), stops.map(({ id }) => whose.get(id)), stops.map((stop) => stop.letters));
    return new Map(stops.map(({ id }, i) => [id, letters[i]!]));
  };
  // The letters come from all projects together, so that a sign stays the same whoever stands beside it.
  const all = new Map<string, NockerlNavStop>();
  for (const stop of [...groups.flatMap((group) => group.projects), ...projects]) if (!all.has(stop.id)) all.set(stop.id, stop);
  const [ofProjects, ofPlaces] = [lettersFor([...all.values()]), lettersFor(places)];
  const project = (stop: NockerlNavStop): NavSign => ({ kind: 'project', id: stop.id, stop, letters: ofProjects.get(stop.id), group: whose.get(stop.id) });
  return {
    projects: projects.map(project),
    places: places.map((stop) => ({ kind: 'place', id: stop.id, stop, letters: ofPlaces.get(stop.id) })),
    groups: groups.map((group) => ({ id: group.id ?? group.name, name: group.name, projects: group.projects.map(project) })),
    hasPlus: !!can.add && groups.length > 0,
    hasCrosses: !!can.close && projects.length > 1,
  };
}

/**
 * The letters of every project on a `NockerlNavLine` with these lists, by its `id`: also of the ones that are not on the line. With them, a project has the same sign
 * wherever the app shows it, such as in a row of a `NockerlWidget`.
 *
 * @example
 * const letters = nockerlLetters({ projects, groups });
 * letters.get('greenhouse'); // "Gr"
 */
export function nockerlLetters({ projects = [], groups = [] }: { projects?: readonly NockerlNavStop[] | undefined; groups?: readonly NockerlNavGroup[] | undefined }): ReadonlyMap<string, string> {
  const on = signsOf(projects, [], groups);
  return new Map([...on.projects, ...on.groups.flatMap((group) => group.projects)].map(({ id, letters }) => [id, letters!]));
}

/** How much it says that somebody has to be seen, from 0, for whoever sleeps, to 4. Whoever says least leaves first when there is no room for all. */
export const weightOf = ({ stop: { mark, works, count = 0 } }: NavSign): number => (mark === 'asks' ? 4 : mark === 'failed' ? 3 : works ? 2 : count > 0 ? 1 : 0);

/** Whoever sleeps is gray, and so is the plus. */
export const isQuiet = (sign: NavSign): boolean => sign.kind === 'plus' || (sign.kind === 'project' && weightOf(sign) === 0);

/** Whether it has a page. */
export const leads = ({ kind }: NavSign): boolean => kind === 'project' || kind === 'place';

/** The dots, with the strongest mark of all that are hidden behind them, and how many things are new there. `isAll` is for the ones that lead to all names. */
export function dotsFor(hidden: readonly NavSign[], isAll: boolean): NavSign {
  const marks = hidden.map(({ stop }) => stop.mark);
  const mark = (['asks', 'failed'] as const).find((one) => marks.includes(one));
  return { ...DOTS, stop: { ...DOTS.stop, name: isAll ? 'All names' : DOTS.stop.name, mark, count: hidden.reduce((sum, { stop }) => sum + (stop.count ?? 0), 0) } };
}

/** A number that has room beside a sign. */
export const countText = (count: number): string => (count > 99 ? '99+' : `${count}`);

const MARK_SAID: Record<NockerlNavMark, string> = { asks: 'waits for an answer', failed: 'failed' };

/** "Greenhouse, Garden, works, 2 to read, 1 subagent, waits for an answer". */
export const saidOfSign = ({ kind, group, stop: { name, works, count = 0, subagents = 0, mark } }: NavSign): string =>
  [
    name,
    group,
    works && 'works',
    count > 0 && `${count} ${kind === 'place' ? 'new' : 'to read'}`,
    subagents > 0 && `${subagents} ${subagents === 1 ? 'subagent' : 'subagents'}`,
    mark && MARK_SAID[mark],
  ]
    .filter(Boolean)
    .join(', ');
