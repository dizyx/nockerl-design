import { describe, expect, test } from 'bun:test';
import type { NockerlInboxEntry, NockerlInboxState } from './inbox';
import { arrives, isOther, listOf, marks, NOTHING_YET, opens, released, type Arrival, type InboxView } from './inboxView';

const STATES: Record<string, NockerlInboxState> = { '?': 'waits', '*': 'new', '-': 'read', '=': 'archived' };
/** "*b" is a new one with the name "b", "?" waits, "-" is read, and "=" lies in the archive. A number behind it says how many are new in it. */
const list = (short: string): NockerlInboxEntry[] =>
  short.split(' ').filter(Boolean).map((one) => ({ id: one[1]!, name: one[1]!, state: STATES[one[0]!]!, from: 'Hut', ago: 'now', at: 'Today', fresh: one[2] && `${one[2]} new` }));
/** What one sees, with the open one in brackets. */
const seen = ({ shown, open }: InboxView): string => shown.map(({ id, state }) => `${Object.entries(STATES).find(([, one]) => one === state)![0]}${open === id ? `[${id}]` : id}`).join(' ');
const comes = (view: InboxView, short: string, more: Partial<Arrival> = {}): InboxView => arrives(view, { entries: list(short), list: view.list || 'open', firstOpen: view.first.id, ...more });
const begin = (short: string, more: Partial<Arrival> = {}): InboxView => comes(NOTHING_YET, short, more);

describe('what is open', () => {
  test('the first one that waits, by itself, also when the app had to load it first', () => {
    expect(seen(begin('?v ?w *a -r'))).toBe('?[v] ?w *a -r');
    expect(seen(begin('*a -r'))).toBe('*a -r');
    // A question that comes later opens nothing.
    expect(seen(comes(begin('*a -r'), '?w *a -r'))).toBe('?w *a -r');
  });
  test('with `firstOpen` that one, as soon as it is there', () => {
    const view = begin('?w *a *b', { firstOpen: 'b' });
    expect(seen(view)).toBe('?w *a *[b]');
    const later = begin('?w *a', { firstOpen: 'b' });
    expect(seen(later)).toBe('?w *a');
    expect(seen(comes(later, '?w *b *a'))).toBe('?w *[b] *a');
    // Closed again, it stays closed, whatever comes from the app.
    expect(seen(comes(opens(view, undefined), '?w *a *b'))).toBe('?w *a *b');
    // And a second message on the phone leads to another one.
    expect(isOther(view, { entries: view.entries!, list: 'open', firstOpen: 'a' })).toBe(true);
    expect(seen(arrives(view, { entries: view.entries!, list: 'open', firstOpen: 'a' }))).toBe('?w *[a] *b');
  });
  test('one at a time', () => expect(seen(opens(opens(begin('*a *b *c'), 'a'), 'c'))).toBe('*a *b *[c]'));
  test('it stays open when it turns gray, and when the app has taken it out in between', () => {
    const open = opens(begin('*a *b -r'), 'a');
    expect(seen(comes(open, '*b -a -r'))).toBe('-[a] *b -r');
    const gone = comes(open, '*b -r');
    expect(seen(gone)).toBe('=[a] *b -r');
    expect(seen(opens(gone, undefined))).toBe('*b -r');
    expect(seen(opens(gone, 'b'))).toBe('*[b] -r');
  });
  test('whoever archives it is done with it', () => {
    const open = marks(opens(begin('*a *b'), 'a'), 'archived', ['a']);
    expect(seen(open)).toBe('*[a] *b');
    expect(seen(comes(open, '*b'))).toBe('*b');
    // In a list with everything it stays, with the box.
    expect(seen(comes({ ...open, list: 'all' }, '*b =a'))).toBe('=a *b');
  });
});

describe('what has been read keeps its place', () => {
  const read = comes(opens(begin('*a *b *c -r'), 'b'), '*a *c -b -r');
  test('until nobody looks at it. The open one waits for that until it is closed', () => {
    expect(seen(read)).toBe('*a -[b] *c -r');
    expect(released(read)).toBe(read);
    const closed = opens(read, undefined);
    expect(seen(closed)).toBe('*a -b *c -r');
    expect(seen(released(closed))).toBe('*a *c -b -r');
    // There is nothing more to do then.
    const rested = released(closed);
    expect(released(rested)).toBe(rested);
  });
  test('in the list of the new ones, too, where the app has only new ones', () => {
    const view = comes(opens(begin('*a *b *c', { list: 'new' }), 'b'), '*a *c');
    expect(seen(view)).toBe('*a -[b] *c');
    expect(seen(opens(view, 'c'))).toBe('*a -b *[c]');
    expect(seen(released(opens(view, undefined)))).toBe('*a *c');
    expect(seen(comes(marks(begin('*a *b', { list: 'new' }), 'read', ['a', 'b']), ''))).toBe('-a -b');
    // What he has archived is gone, and so is what somebody has read on another device.
    expect(seen(marks(opens(view, undefined), 'archived', ['b']))).toBe('*a *c');
    expect(seen(comes(begin('*a *b', { list: 'new' }), '*b'))).toBe('*b');
  });
});

test('a row has news when something has come into it, each time another one', () => {
  const view = comes(begin('*a -c'), '*c1 *a');
  expect([...view.news]).toEqual([['c', 1]]);
  expect([...comes(comes(view, '*c1 *a'), '*c2 *a').news]).toEqual([['c', 2]]);
});

describe('another list', () => {
  const choices = [{ id: 'hut', name: 'Mountain hut' }];
  test('has a name of its own as soon as somebody has typed or chosen something', () => {
    expect([listOf('open', undefined), listOf('new', ''), listOf('open', ' '), listOf('open', undefined, [{ id: 'project', name: 'Project', chosen: 'hut', choices }])]).toEqual(['open', 'new', 'open', 'open']);
    expect(listOf('open', 'keys ')).toBe(listOf('archived', 'keys'));
    expect(listOf('open', '', [{ id: 'project', name: 'Project', chosen: 'hut', choices }])).toBe('?[[],[["project","hut"]]]');
  });
  test('nothing is open in it, and what has been read goes to its place', () => {
    const read = comes(opens(begin('*a *b *c -r'), 'b'), '*a *c -b -r');
    const other = comes(read, '*a *c', { list: 'new' });
    expect(seen(other)).toBe('*a *c');
    expect(seen(comes(other, '*a *c -b -r', { list: 'open' }))).toBe('*a *c -b -r');
  });
  test('after a search all of it is there again, and the same one is open', () => {
    const view = opens(begin('*a *b *c -r'), 'c');
    const found = comes(view, '*b =z', { list: listOf('open', 'b') });
    expect(seen(found)).toBe('*b =z');
    const more = comes(opens(found, 'z'), '=z', { list: listOf('open', 'bz') });
    const back = comes(more, '*a *b *c -r', { list: 'open' });
    expect([seen(back), back.back, back.turn - more.turn]).toEqual(['*a *b *[c] -r', undefined, 1]);
  });
  test('its rows come and go one by one, but not when somebody has scrolled', () => {
    const view = begin('*a *b *c');
    expect(comes(view, '*a', { list: 'new' }).turn).toBe(view.turn);
    expect(comes(view, '*a', { list: 'new', isScrolled: true }).turn).toBe(view.turn + 1);
  });
});
