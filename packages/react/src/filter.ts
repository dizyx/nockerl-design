/**
 * filter.ts: what stands in the filter of a page, what somebody chooses there, and what he finds when he types. Android has the same rules, and both have
 * the same tests.
 */
import type { ReactNode } from 'react';
import type { NavSign } from './navLine.js';

/** A kind of what is on the page: "Code". */
export interface NockerlFilterKind {
  /** Its own name for the app. */
  id: string;
  /** What it is called: "Infrastructure". */
  label: string;
  /** A shorter word for a phone, where six of them stand beside each other: "Infra". */
  short?: string | undefined;
  /** Its sign. */
  icon: ReactNode;
  /** There is nothing of this kind for what is chosen besides it. It is pale, and somebody can still choose it. */
  isEmpty?: boolean | undefined;
}

/** What the projects of an app belong to, like an organization. */
export interface NockerlFilterGroup {
  id: string;
  /** What it is called: "Garden". */
  label: string;
}

/** Somebody can see only what belongs to it. */
export interface NockerlFilterProject {
  /** Its own name for the app. When it stands on a `NockerlNavLine`, it has the same one there. */
  id: string;
  /** What it is called: "Garden Shop". */
  name: string;
  /** Its name without the one of its group: "Shop". It stands beside its sign, where the group is clear already. */
  short?: string | undefined;
  /** The `id` of its group. */
  group?: string | undefined;
  /** The letters of its sign. Without them it has the same ones as on the line around it, or some are made out of its name. */
  letters?: string | undefined;
  /** When it began, as on the line. When several would get the same letters, the oldest one chooses first. */
  since?: Date | number | undefined;
  /** A picture in place of letters: a photo, and that is cut round, or the sign of a product. */
  picture?: ReactNode;
  /** Something runs there right now. A ring turns around its sign. */
  works?: boolean | undefined;
}

/** What is chosen. Nothing in it is "All". There is either a `group` or `projects`, and never both. */
export interface NockerlFilterValue {
  /** The `id` of a kind. */
  kind?: string | undefined;
  /** The `id` of a group. It stands for all of its projects. */
  group?: string | undefined;
  /** The `id`s of some projects. */
  projects?: readonly string[] | undefined;
}

/** A project with everything that one sees of it. */
export interface FilterProject {
  id: string;
  name: string;
  /** What stands beside its sign. */
  calls: string;
  group: string | undefined;
  letters: string;
  picture: ReactNode;
  works: boolean;
}

/** Everything that somebody can choose has a name like `kind:code`, `group:garden` or `project:shop`. Without an id behind it, it is "All". */
export type FilterWhat = 'kind' | 'group' | 'project';
export const pickOf = (what: FilterWhat, id = ''): string => `${what}:${id}`;
const readPick = (pick: string): [what: FilterWhat, id: string] => {
  const at = pick.indexOf(':');
  return [pick.slice(0, at) as FilterWhat, pick.slice(at + 1)];
};

export const isKind = (pick: string): boolean => readPick(pick)[0] === 'kind';
export const isProject = (pick: string): boolean => readPick(pick)[0] === 'project';

/** The same choice always has the same text, in whichever order the projects came. */
export const textOf = ({ kind = '', group = '', projects = [] }: NockerlFilterValue): string => [kind, group, ...[...projects].sort()].join('\n');
export const isAll = (value: NockerlFilterValue): boolean => textOf(value) === textOf({});

/** Without what is empty, so that an app can write it into an address as it is. */
const valueOf = (kind: string | undefined, { group, projects = [] }: Omit<NockerlFilterValue, 'kind'>): NockerlFilterValue => ({
  ...(kind ? { kind } : {}),
  ...(group ? { group } : projects.length > 0 ? { projects } : {}),
});

/** What the page shows when somebody rests on something: that one, and what is chosen besides it. */
export function meantBy(pick: string, value: NockerlFilterValue): NockerlFilterValue {
  const [what, id] = readPick(pick);
  if (what === 'kind') return valueOf(id, value);
  return valueOf(value.kind, what === 'group' ? { group: id } : { projects: [id] });
}

/** Several projects are chosen. From then on every tap adds one, or takes one away. */
export const hasSeveral = ({ projects = [] }: NockerlFilterValue): boolean => projects.length > 1;

/** What is chosen after a tap. A tap on what is chosen takes it away again, apart from a kind: there, "All" does that. `adds` is for one more project. */
export function chosenBy(pick: string, value: NockerlFilterValue, adds = false): NockerlFilterValue {
  const [what, id] = readPick(pick);
  if (what === 'project' && (adds || hasSeveral(value))) {
    const { projects = [] } = value;
    return valueOf(value.kind, { projects: projects.includes(id) ? projects.filter((one) => one !== id) : [...projects, id] });
  }
  const next = meantBy(pick, value);
  return what !== 'kind' && textOf(next) === textOf(value) ? valueOf(value.kind, {}) : next;
}

/** Which one has the outline. With several projects, each has one of its own. */
export function picksOf({ kind, group, projects = [] }: NockerlFilterValue): { kind: string; of: string | undefined } {
  return { kind: pickOf('kind', kind), of: projects.length > 1 ? undefined : projects[0] !== undefined ? pickOf('project', projects[0]) : pickOf('group', group) };
}

/** What one sees of each project. The `signs` come from the same rules as the ones on the line. When only the letters would be left of a name, all of it stands there. */
export function seenProjects(projects: readonly NockerlFilterProject[], signs: readonly NavSign[], letters: ReadonlyMap<string, string> | undefined): FilterProject[] {
  return projects.map(({ id, name, short, group, letters: own, picture, works = false }, i) => {
    const its = own ?? letters?.get(id) ?? signs[i]?.letters ?? '';
    return { id, name, calls: !short || (!picture && short === its) ? name : short, group, letters: its, picture, works };
  });
}

/** So many stand below "All" on a phone. */
export const LAST = 6;

/** The ones that were used last. The newest one stands at the end, where the thumb is. When there are fewer, others from the beginning stand in front of them. */
export function lastOf(projects: readonly FilterProject[], last: readonly string[] = []): FilterProject[] {
  const used = [...new Set(last)].flatMap((id) => projects.find((one) => one.id === id) ?? []).slice(0, LAST);
  const others = projects.filter((one) => !used.includes(one)).slice(0, LAST - used.length);
  return [...others, ...used.reverse()];
}

/** How well a name fits to what somebody has typed: it begins with that, one of its words does, or it is somewhere in it. */
function howWell({ name, calls, letters }: FilterProject, words: string): number {
  const [all, short] = [name.toLowerCase(), calls.toLowerCase()];
  if (all.startsWith(words) || short.startsWith(words) || letters.toLowerCase() === words) return 3;
  if (all.split(/\s+/).some((one) => one.startsWith(words))) return 2;
  return all.includes(words) ? 1 : 0;
}

/** Who is meant, the best one first. Enter takes that one. Without words, nobody is. */
export function findProjects(projects: readonly FilterProject[], words: string): FilterProject[] {
  const said = words.trim().toLowerCase();
  if (!said) return [];
  const found = projects.map((one) => ({ one, well: howWell(one, said) })).filter(({ well }) => well > 0);
  return found.sort((one, other) => other.well - one.well).map(({ one }) => one);
}

/** What the filter is for a screen reader: "Filter, 3 widgets, Code, Design". */
export function saidOfFilter(ariaLabel: string, number: string, { kind, group, projects = [] }: NockerlFilterValue, kinds: readonly NockerlFilterKind[], groups: readonly NockerlFilterGroup[], all: readonly FilterProject[]): string {
  const names = projects.flatMap((id) => all.find((one) => one.id === id)?.calls ?? []);
  return [ariaLabel, number, kinds.find(({ id }) => id === kind)?.label, groups.find(({ id }) => id === group)?.label, ...names].filter(Boolean).join(', ');
}
