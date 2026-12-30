import { describe, expect, test } from 'bun:test';
import { hasNews, inPlace, nothingOf, piecesOf, saidOf, wordsOf, type Held, type NockerlInboxEntry, type NockerlInboxState } from './inbox';

const STATES: Record<string, NockerlInboxState> = { '?': 'waits', '*': 'new', '-': 'read', '=': 'archived' };
/** "*b" is a new one with the name "b", "?" waits, "-" is read, and "=" lies in the archive. A number behind it says how many are new in it. */
const one = (short: string): NockerlInboxEntry => ({ id: short[1]!, name: short[1]!, state: STATES[short[0]!]!, from: 'Hut', ago: 'now', at: 'Today', fresh: short[2] && `${short[2]} new` });
const list = (short: string): NockerlInboxEntry[] => short.split(' ').filter(Boolean).map(one);
const names = ({ entries }: Held): string => entries.map(({ id }) => id).join('');
/** What stands there after each of these lists of the app, one after the other. */
const after = (...lists: string[]): string => {
  let now: Held = { entries: list(lists[0]!), held: new Set() };
  for (const next of lists.slice(1)) now = inPlace(list(next), now);
  return names(now);
};

describe('the order while somebody looks at it', () => {
  test.each<[string, string[], string]>([
    ['one that is read stays in its place', ['?w *a *b *c -r', '?w *a *c -b -r'], 'wabcr'],
    ['two of them, one after the other', ['?w *a *b *c -r', '?w *b *c -a -r', '?w *c -b -a -r'], 'wabcr'],
    ['the first one of all', ['*a *b -r', '*b -a -r'], 'abr'],
    ['a question that is answered', ['?w ?v *a -r', '?v *a -w -r'], 'wvar'],
    ['one that is archived in a list with everything', ['*a *b -r =z', '*b -r =a =z'], 'abrz'],
    ['a new one comes below what waits, and above what is still new', ['?w *a *b -r', '?w *b -a -r', '?w *n *b -a -r'], 'wanbr'],
    ['one that was read before goes where the app has it', ['*a -r -s', '*a -s -r'], 'asr'],
    ['one that has something new comes up, also when somebody has just read it', ['?w *a *b *c -r', '?w *a *b -c -r', '?w *c1 *a *b -r'], 'wcabr'],
    ['and what stood behind it stays where it was', ['?w *a *b *c -r', '?w *a *c -b -r', '?w *a1 *c -b -r', '?w *c1 *a1 -b -r'], 'wcabr'],
    ['one that is gone takes nobody along', ['?w *a *b *c', '?w *a *c -b', '?w *c -b'], 'wbc'],
    ['nobody has read anything', ['*a *b', '*n *a *b'], 'nab'],
  ])('%s', (_, lists, order) => expect(after(...lists)).toBe(order));

  test('a list in which nothing has to stay is the one of the app', () => {
    const entries = list('?w *a -r');
    expect(inPlace(entries, { entries: list('*a -r'), held: new Set() }).entries).toBe(entries);
  });
});

test('something new in a row that was there already', () => {
  const news = (was: string, now: string, changed: Partial<NockerlInboxEntry> = {}): boolean => hasNews(one(was), { ...one(now), ...changed });
  expect([news('-a', '*a1'), news('*a', '*a', { name: 'Checks have failed 6 times' }), news('*a1', '*a2'), news('*a', '*a', { from: 'Hut, 8 messages' })]).toEqual([true, true, true, true]);
  expect([news('*a', '-a'), news('*a', '*a', { ago: '5 minutes' }), news('?a', '-a'), news('?a', '?a', { name: 'Two questions' })]).toEqual([false, false, false, false]);
});

describe('what somebody searches for', () => {
  test.each<[string, string, string]>([
    ['New keys for the hut', 'keys', 'New [keys] for the hut'],
    ['New keys for the hut', 'HUT new', '[New] keys for the [hut]'],
    ['Keys, a key and more keys', 'key keys', '[Keys], a [key] and more [keys]'],
    ['Costs 4.50 (without the hut)', '4.5 (w', 'Costs [4.5]0 [(w]ithout the hut)'],
    ['ÜBER den Pass', 'über', '[ÜBER] den Pass'],
    ['Nothing of it', 'keys', 'Nothing of it'],
    ['All of it', '   ', 'All of it'],
  ])('%s, with "%s"', (text, search, marked) => expect(piecesOf(text, wordsOf(search)).map((piece, i) => (i % 2 ? `[${piece}]` : piece)).join('')).toBe(marked));
});

test('how a row sounds: first its sign, then its words', () => {
  const budget: NockerlInboxEntry = { id: '1', name: 'The wood runs out tonight', state: 'new', flag: 'important', from: 'Mountain hut', ago: '3 hours', at: 'Today, 9:12 AM' };
  const said = (changed: Partial<NockerlInboxEntry>): string => saidOf({ ...budget, flag: undefined, ...changed });
  expect(saidOf(budget)).toBe('New, The wood runs out tonight, Important, Mountain hut, 3 hours');
  expect(said({ state: 'waits' })).toBe('Waits for you, The wood runs out tonight, Mountain hut, 3 hours');
  expect(said({ kind: 'failed', fresh: '1 new' })).toBe('Failed, The wood runs out tonight, Mountain hut, 3 hours, 1 new');
  expect(said({ kind: 'timer' })).toBe('New, The wood runs out tonight, Mountain hut, 3 hours');
  expect(said({ state: 'archived', kind: 'failed' })).toBe('Archived, The wood runs out tonight, Mountain hut, 3 hours');
  expect(said({ state: 'read', kind: 'failed', outcome: 'Allowed' })).toBe('The wood runs out tonight, Allowed, Mountain hut, 3 hours');
});

test('what stands there when there is nothing', () => {
  expect([nothingOf('open', undefined), nothingOf('new', undefined), nothingOf('all', undefined), nothingOf('archived', undefined), nothingOf('open', ' keys '), nothingOf('open', '')]).toEqual([
    'Nothing new', 'Nothing new', 'Nothing new', 'Nothing archived', 'Nothing with "keys"', 'Nothing found',
  ]);
});
