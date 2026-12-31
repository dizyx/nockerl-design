/**
 * inbox.ts: what a message in the inbox is, in which order they stand while somebody looks at them, and how each one sounds.
 */
import type { MouseEvent, ReactNode } from 'react';

/** What somebody has done with a message so far. `waits` is one that needs an answer. */
export type NockerlInboxState = 'waits' | 'new' | 'read' | 'archived';
/** What a message is about, when it has a sign of its own: something that has failed, or a timer. */
export type NockerlInboxKind = 'failed' | 'timer';
export type NockerlInboxFlag = 'important' | 'urgent';
/** Which of them the inbox shows: `open` has everything that is not in the archive. */
export type NockerlInboxShow = 'open' | 'new' | 'archived' | 'all';

/** What one can do about a message, as the one cyan button below its words. */
export interface NockerlInboxAction {
  /** What the button says. */
  label: string;
  /** Called when somebody presses it. With an `href`, `event.preventDefault()` leaves it to a router. */
  onSelect?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  /** Makes a real link of it. */
  href?: string | undefined;
}

/** One of several messages that share a row. */
export interface NockerlInboxOne {
  /** `onOpenEach` is called with it. */
  id: string;
  /** What this one is about, like the branch or the file. The row has said the rest. */
  name: string;
  /** How long ago it came, as the app writes it: "2 hours". */
  ago: string;
  /** The moment, for the line above the list. Only when all of them have one, there is a line. */
  when?: Date | number | undefined;
  /** Nobody has seen it yet. It has white words and a cyan dot until somebody folds up the row. */
  isNew?: boolean | undefined;
  /** What is in it. While the app still loads it, it stays away, and three gray lines stand there. With `null` there is nothing more to say, and nobody can open it. */
  words?: ReactNode;
  /** What one can do about it. */
  action?: NockerlInboxAction | undefined;
}

export interface NockerlInboxEntry {
  /** `onOpen`, `onRead` and `onArchive` are called with it. */
  id: string;
  /** What it is about, in a few words. */
  name: string;
  /** Whether it waits for an answer, is new, has been read, or lies in the archive. The sign before the name shows it. */
  state: NockerlInboxState;
  /** Changes its sign: a red x for something that has failed, an alarm clock for a timer. */
  kind?: NockerlInboxKind | undefined;
  /** Who it is from. */
  from: string;
  /** How long ago it came, as the app writes it: "14 hours". */
  ago: string;
  /** When exactly, for the one that is open: "Today, 12:20 AM". */
  at: string;
  /** One that matters more than others. `important` is cyan, `urgent` is red, also when somebody has read it. */
  flag?: NockerlInboxFlag | undefined;
  /** How many are new in a row that stands for several, when somebody has read the others already: "1 new". */
  fresh?: string | undefined;
  /** What has become of a question: "Allowed". */
  outcome?: string | undefined;
  /** What is in it. While the app still loads it, it stays away, and three gray lines stand there. */
  words?: ReactNode;
  /** What one can do about it. */
  action?: NockerlInboxAction | undefined;
  /** For a row that stands for several messages: each of them, the newest first. They stand in place of its own `words` and `action`. */
  each?: readonly NockerlInboxOne[] | undefined;
  /** For a search whose words are not in the name: the piece of the text around them. */
  found?: string | undefined;
}

export interface NockerlInboxChoice {
  id: string;
  name: string;
}

/** Something to search by, like a project. */
export interface NockerlInboxFilter extends NockerlInboxChoice {
  /** The `id` of what is chosen. */
  chosen?: string | undefined;
  choices: readonly NockerlInboxChoice[];
}

/** Whether nobody has to look at it any more. */
export const isQuiet = ({ state }: Pick<NockerlInboxEntry, 'state'>): boolean => state === 'read' || state === 'archived';

/** Whether something has come into a row that was there already. */
export const hasNews = (was: NockerlInboxEntry, now: NockerlInboxEntry): boolean => now.state === 'new' && (was.state !== 'new' || was.name !== now.name || was.from !== now.from || was.fresh !== now.fresh);

export interface Held {
  entries: readonly NockerlInboxEntry[];
  /** The ones that keep their place, although the app has them somewhere else by now. */
  held: ReadonlySet<string>;
}

/**
 * The order of the app, except for what somebody has read or archived while it was on the screen: that one stays behind the one that stood before it.
 * As soon as it has something new, it goes where the app has it.
 */
export function inPlace(entries: readonly NockerlInboxEntry[], { entries: before, held }: Held): Held {
  const were = new Map(before.map((entry) => [entry.id, entry]));
  const holds = entries.filter((now) => {
    const was = were.get(now.id);
    return was && isQuiet(now) && (held.has(now.id) || !isQuiet(was));
  });
  if (holds.length === 0) return { entries, held: new Set() };
  const stay = new Map(holds.map((entry) => [entry.id, entry]));
  const rest = entries.filter(({ id }) => !stay.has(id));
  const behind = new Map<string, NockerlInboxEntry[]>([['', []]]);
  const place = new Map(rest.map(({ id }, at) => [id, at]));
  let last = '';
  let lowest = -1;
  for (const was of before) {
    const at = place.get(was.id);
    if (stay.has(was.id)) behind.get(last)!.push(stay.get(was.id)!);
    // One that something new has brought up is no neighbor any more.
    if (at === undefined || (at < lowest && hasNews(was, rest[at]!))) continue;
    behind.set((last = was.id), []);
    lowest = Math.max(lowest, at);
  }
  return { entries: [...behind.get('')!, ...rest.flatMap((entry) => [entry, ...(behind.get(entry.id) ?? [])])], held: new Set(stay.keys()) };
}

/** The words of a search, without the spaces between them. */
export const wordsOf = (search: string | undefined): string[] => (search ?? '').split(/\s+/).filter(Boolean);

/** A text in pieces. Every second one is a word that somebody searches for, whatever its capitals are. */
export function piecesOf(text: string, words: readonly string[]): string[] {
  if (words.length === 0) return [text];
  const any = [...words].sort((one, other) => other.length - one.length).map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'));
  return text.split(new RegExp(`(${any.join('|')})`, 'giu'));
}

/** What the inbox says beside its name when it shows something else than usual. */
export const SHOWS: Record<NockerlInboxShow, string> = { open: 'New and read', new: 'Only new', archived: 'Archived', all: 'Everything' };

export const FLAGS: Record<NockerlInboxFlag, string> = { important: 'Important', urgent: 'Urgent' };

/** How a row sounds: first what one sees at its sign, then all of its words. One that has been read says nothing about that. */
export function saidOf({ state, kind, name, flag, outcome, from, ago, fresh }: NockerlInboxEntry): string {
  const sign = state === 'waits' ? 'Waits for you' : state === 'archived' ? 'Archived' : state === 'read' ? undefined : kind === 'failed' ? 'Failed' : 'New';
  return [sign, name, flag && FLAGS[flag], outcome, from, ago, fresh].filter(Boolean).join(', ');
}

/** What stands there when there is nothing. */
export function nothingOf(show: NockerlInboxShow, search: string | undefined): string {
  const words = search?.trim();
  if (words) return `Nothing with "${words}"`;
  if (search !== undefined) return 'Nothing found';
  return show === 'archived' ? 'Nothing archived' : 'Nothing new';
}
