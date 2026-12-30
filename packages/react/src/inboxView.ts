/**
 * inboxView.ts: what stands on the screen of an inbox. The app says what there is, and here is what somebody sees of it: which one is open, which ones
 * keep their place although they have been read, and which ones have something new.
 */
import { hasNews, inPlace, isQuiet, wordsOf, type NockerlInboxEntry, type NockerlInboxFilter, type NockerlInboxShow } from './inbox.js';

export interface InboxView {
  /** What the app had the last time. */
  entries: readonly NockerlInboxEntry[] | undefined;
  /** Which list that was, as `listOf` names it. */
  list: string;
  shown: readonly NockerlInboxEntry[];
  open: string | undefined;
  /** The one that a message on the phone has led to, and whether it still has to be opened, because the app does not have it yet. */
  first: { id: string | undefined; waits: boolean };
  /** Before a search: which list it was, and which one was open in it. */
  back: { list: string; open: string | undefined } | undefined;
  /** The ones that stay where they were. */
  held: ReadonlySet<string>;
  /** What somebody has read here, and what he has archived. The app may take it out of its list a moment later. */
  read: ReadonlySet<string>;
  archived: ReadonlySet<string>;
  /** The rows into which something new has come, each time with another number. */
  news: ReadonlyMap<string, number>;
  /** With another number, all rows are simply there, as at the beginning. */
  turn: number;
}

const NONE: ReadonlySet<string> = new Set();
export const NOTHING_YET: InboxView = {
  entries: undefined, list: '', shown: [], open: undefined, first: { id: undefined, waits: false }, back: undefined, held: NONE, read: NONE, archived: NONE, news: new Map(), turn: 0,
};

const SEARCH = '?';
export const isSearch = (list: string): boolean => list.startsWith(SEARCH);
/** A name for what the inbox shows. As long as somebody who searches has typed nothing and chosen nothing, it is the same list. */
export function listOf(show: NockerlInboxShow, search: string | undefined, filters: readonly NockerlInboxFilter[] = []): string {
  const chosen = search === undefined ? [] : filters.flatMap(({ id, chosen: one }) => (one === undefined ? [] : [[id, one]]));
  const words = wordsOf(search);
  return words.length || chosen.length ? SEARCH + JSON.stringify([words, chosen]) : show;
}

const has = (entries: readonly NockerlInboxEntry[], id: string | undefined): boolean => entries.some((entry) => entry.id === id);

/** What an app has taken out of its list, and somebody still looks at: the open one, and among the new ones each that he has read. */
function kept({ shown, open, read, archived, list }: InboxView, entries: readonly NockerlInboxEntry[]): NockerlInboxEntry[] {
  const isNew = list === ('new' satisfies NockerlInboxShow);
  return shown.filter(({ id }) => !has(entries, id) && !archived.has(id) && (id === open || (isNew && read.has(id)))).map((entry) => ({ ...entry, state: isNew ? 'read' : 'archived' }));
}

/** The same list, a moment later. */
function goesOn(view: InboxView, entries: readonly NockerlInboxEntry[] = view.entries ?? []): InboxView {
  const { entries: shown, held } = inPlace([...entries, ...kept(view, entries)], { entries: view.shown, held: view.held });
  const were = new Map(view.shown.map((entry) => [entry.id, entry]));
  const news = shown.filter((now) => were.has(now.id) && hasNews(were.get(now.id)!, now));
  // Whoever archives the open one in a list with everything is done with it.
  const isDone = shown.some(({ id, state }) => id === view.open && state === 'archived' && view.archived.has(id));
  return {
    ...view,
    entries,
    shown,
    held,
    open: !isDone && has(shown, view.open) ? view.open : undefined,
    news: news.length ? new Map([...view.news, ...news.map(({ id }) => [id, (view.news.get(id) ?? 0) + 1] as const)]) : view.news,
  };
}

export interface Arrival {
  entries: readonly NockerlInboxEntry[];
  list: string;
  firstOpen?: string | undefined;
  /** Somebody has scrolled into the list that was there. */
  isScrolled?: boolean | undefined;
}

/** Whether there is something else than the last time. Another choice alone is nothing yet: the old rows stay until the app has the new ones. */
export const isOther = (view: InboxView, { entries, firstOpen }: Arrival): boolean => view.entries !== entries || view.first.id !== firstOpen;

/** Something has come from the app. */
export function arrives(view: InboxView, { entries, list, firstOpen, isScrolled = false }: Arrival): InboxView {
  const first = view.first.id === firstOpen ? view.first : { id: firstOpen, waits: firstOpen !== undefined };
  const wanted = first.waits && has(entries, first.id) ? first.id : undefined;
  let next: InboxView;
  if (view.entries && view.list === list) next = goesOn({ ...view, first }, entries);
  else {
    const isBack = view.back?.list === list;
    const isThere = !view.entries || isScrolled || isBack;
    const back = !isSearch(list) ? undefined : (view.back ?? { list: view.list, open: view.open });
    next = { ...NOTHING_YET, entries, list, shown: entries, first, back, turn: view.turn + (isThere ? 1 : 0) };
    // The first one that waits is open by itself, when nobody wants to see another one.
    const open = isBack ? view.back!.open : view.entries || first.waits ? undefined : entries.find(({ state }) => state === 'waits')?.id;
    if (has(entries, open)) next.open = open;
  }
  return wanted === undefined ? next : { ...opens(next, wanted), first: { id: wanted, waits: false } };
}

/** One is opened, and the one that was open closes. */
export const opens = (view: InboxView, id: string | undefined): InboxView => goesOn({ ...view, open: id, read: id === undefined ? view.read : new Set([...view.read, id]) });

/** Somebody has pressed "Mark as read" or "Archive", at one of them or for all. The app does it, and this only knows whose doing it was. */
export const marks = (view: InboxView, as: 'read' | 'archived', ids: readonly string[]): InboxView => goesOn({ ...view, [as]: new Set([...view[as], ...ids]) });

/** Nobody looks at it, so whatever has been read goes where the app has it. Only the open one waits where it was. */
export function released(view: InboxView): InboxView {
  const isOld = (entry: NockerlInboxEntry): boolean => entry.id !== view.open && isQuiet(entry) && (view.held.has(entry.id) || !has(view.entries ?? [], entry.id));
  if (!view.shown.some(isOld)) return view;
  const only = new Set([...view.held].filter((id) => id === view.open));
  return goesOn({ ...view, held: only, read: only });
}
