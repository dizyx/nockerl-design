// The inbox: what a screen reader hears, what a tap does, and who keeps its place. The order itself is in inbox.test.ts and inboxView.test.ts, and what
// only a browser knows is in pictures/inbox.browser.ts.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ANNOUNCEMENTS } from '../announce.js';
import { FLAGS } from '../inbox.js';
import { NockerlInbox, type NockerlInboxEntry, type NockerlInboxProps } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;
const { matchMedia, IntersectionObserver: Observer } = window;
/** What is watched, and what a test tells the inbox about it. */
const watched = new Map<Element, (isSeen: boolean) => void>();
class Watches {
  private readonly tell: (all: { isIntersecting: boolean }[]) => void;
  constructor(tell: IntersectionObserverCallback) {
    this.tell = tell as unknown as Watches['tell'];
  }
  observe(one: Element): void {
    watched.set(one, (isIntersecting) => act(() => this.tell([{ isIntersecting }])));
  }
  disconnect(): void {
    for (const one of [...watched.keys()]) if (one.classList.contains('nk-ib__end')) watched.delete(one);
  }
}
let isHidden = false;
beforeEach(() => {
  jest.useFakeTimers();
  // Everything moves at once. How it moves is in the tests with a browser.
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
  globalThis.IntersectionObserver = Watches as unknown as typeof IntersectionObserver;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => isHidden });
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  watched.clear();
  window.matchMedia = matchMedia;
  globalThis.IntersectionObserver = Observer;
  jest.useRealTimers();
});
/** Another tab is in front for a while. */
const lookAway = (): void => {
  for (const now of [true, false]) {
    isHidden = now;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
  }
};

const entry = (id: string, state: NockerlInboxEntry['state'], more: Partial<NockerlInboxEntry> = {}): NockerlInboxEntry => ({ id, name: `About the ${id}`, state, from: 'Mountain hut', ago: '3 hours', at: 'Today, 9:12 AM', words: `All about the ${id}`, ...more });
const STOVE = entry('stove', 'waits', { action: { label: 'Open it' } });
const [WOOD, KEYS, MAP, BRIDGE] = [entry('wood', 'new', { flag: 'important' }), entry('keys', 'new'), entry('map', 'new'), entry('bridge', 'read')];
const ALL = [STOVE, WOOD, KEYS, MAP, BRIDGE];

function mount(props: Partial<NockerlInboxProps> = {}) {
  const heard: unknown[][] = [];
  const hear = (what: string) => (...all: unknown[]) => void heard.push([what, ...all.filter((one) => typeof one !== 'object')]);
  const calls = Object.fromEntries(['onShow', 'onOpen', 'onRead', 'onArchive', 'onReadAll', 'onArchiveRead', 'onSearch', 'onFilter', 'onRetry'].map((one) => [one, hear(one)]));
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  let now: Partial<NockerlInboxProps> = props;
  const render = (next: Partial<NockerlInboxProps> = {}): void => {
    now = { ...now, ...next };
    act(() => root!.render(<NockerlInbox entries={ALL} {...calls} {...now} />));
  };
  render();
  const rows = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.nk-ibr:not([inert])')];
  const row = (id: string): HTMLElement => rows().find((one) => one.querySelector('.nk-ibr__name')?.textContent === `About the ${id}`)!;
  const head = (id: string): HTMLElement => row(id).querySelector<HTMLElement>('.nk-ibr__head')!;
  const button = (words: string, within: ParentNode = document): HTMLButtonElement =>
    [...within.querySelectorAll<HTMLButtonElement>('button, a, [role^="menuitem"]')].find((one) => !one.closest('[inert]') && (one.getAttribute('aria-label') ?? one.textContent) === words)!;
  const has = (words: string, within: ParentNode = document): boolean => Boolean(button(words, within));
  /** How many there are. Never an element in an `expect`: a failing one prints the whole page. */
  const many = (selector: string, within: ParentNode = host): number => within.querySelectorAll(selector).length;
  const press = (one: HTMLElement): void => act(() => one.click());
  return {
    host, render, rows, row, head, button, press, has, many,
    heard: () => heard.splice(0),
    tap: (id: string) => press(head(id)),
    /** The names in their order, the open one in brackets. */
    seen: () => rows().map((one) => { const its = one.querySelector('.nk-ibr__name')?.textContent?.replace('About the ', ''); return one.querySelector('[aria-expanded="true"]') ? `[${its}]` : its; }).join(' '),
    said: () => rows().map((one) => one.querySelector('.nk-ibr__head')!.getAttribute('aria-label')),
  };
}

test('a screen reader hears the state first, then all of the words, and whether a row is open', () => {
  const { host, said, rows } = mount({
    entries: [STOVE, WOOD, entry('car', 'new', { kind: 'failed', fresh: '1 new' }), entry('ranger', 'new', { kind: 'timer', from: 'Keeper, every hour' }), BRIDGE, entry('roof', 'read', { outcome: 'Allowed' }), entry('door', 'archived', { ago: 'December 4' })],
    firstOpen: 'wood',
  });
  expect(said()).toEqual([
    'Waits for you, About the stove, Mountain hut, 3 hours',
    'New, About the wood, Important, Mountain hut, Today, 9:12 AM',
    'Failed, About the car, Mountain hut, 3 hours, 1 new',
    'New, About the ranger, Keeper, every hour, 3 hours',
    'About the bridge, Mountain hut, 3 hours',
    'About the roof, Allowed, Mountain hut, 3 hours',
    'Archived, About the door, Mountain hut, December 4',
  ]);
  expect(rows().map((one) => one.querySelector('.nk-ibr__head')!.getAttribute('aria-expanded'))).toEqual(['false', 'true', 'false', 'false', 'false', 'false', 'false']);
  expect(host.querySelector('ul')!.getAttribute('aria-label')).toBe('Inbox');
  // A closed row is one stop for a keyboard, and the check and the box at its end are only for a mouse.
  expect([...rows()[2]!.querySelectorAll('button')].map((one) => [one.tabIndex, Boolean(one.closest('[aria-hidden="true"]'))])).toEqual([[0, false], [-1, true], [-1, true]]);
  expect([...host.querySelectorAll('svg')].every((sign) => sign.getAttribute('aria-hidden') === 'true')).toBe(true);
});

test('the first one that waits is open by itself, and nobody has read it. A tap opens another one, and only that one', () => {
  const { seen, tap, heard, row } = mount();
  expect([seen(), heard()]).toEqual(['[stove] wood keys map bridge', []]);
  expect(row('stove').textContent).toContain('All about the stove');
  tap('keys');
  expect([seen(), heard()]).toEqual(['stove wood [keys] map bridge', [['onOpen', 'keys']]]);
  expect(row('keys').querySelector('.nk-ibr__face--large')!.textContent).toBe('About the keysMountain hutToday, 9:12 AM');
  tap('keys');
  expect([seen(), heard()]).toEqual(['stove wood keys map bridge', []]);
  tap('bridge');
  expect(heard()).toEqual([['onOpen', 'bridge']]);
});

test('a row that has been read keeps its place, and goes to the other gray ones when nobody looks', () => {
  const { seen, tap, render, row, host } = mount({ entries: [WOOD, KEYS, MAP, BRIDGE] });
  tap('wood');
  render({ entries: [KEYS, MAP, { ...WOOD, state: 'read' }, BRIDGE] });
  expect([seen(), row('wood').classList.contains('nk-ibr--quiet')]).toEqual(['[wood] keys map bridge', true]);
  // As long as it is open, it stays, whoever else is in front.
  lookAway();
  expect(seen()).toBe('[wood] keys map bridge');
  tap('wood');
  expect(seen()).toBe('wood keys map bridge');
  lookAway();
  expect(seen()).toBe('keys map wood bridge');
  // It is the same when the whole inbox was out of sight, like a pane that somebody has closed.
  tap('keys');
  render({ entries: [MAP, { ...KEYS, state: 'read' }, { ...WOOD, state: 'read' }, BRIDGE] });
  tap('keys');
  expect(seen()).toBe('keys map wood bridge');
  watched.get(host.querySelector('.nk-ib')!)!(false);
  expect(seen()).toBe('map keys wood bridge');
});

test('after another choice behind the three dots it is at its place, too', () => {
  const { seen, tap, render } = mount({ entries: [WOOD, KEYS, BRIDGE], show: 'open' });
  tap('wood');
  const read = [KEYS, { ...WOOD, state: 'read' as const }, BRIDGE];
  render({ entries: read });
  // The old rows stay until the app has the other ones.
  render({ show: 'archived' });
  expect(seen()).toBe('[wood] keys bridge');
  render({ entries: [] });
  render({ show: 'open', entries: [...read] });
  expect(seen()).toBe('keys wood bridge');
});

test('a sixth failed check brings its row up, also when somebody has read the other five', () => {
  const checks = entry('checks', 'new', { kind: 'failed' });
  const { seen, tap, render, row, many } = mount({ entries: [WOOD, checks, KEYS, BRIDGE] });
  tap('checks');
  const read = { ...checks, state: 'read' as const };
  render({ entries: [WOOD, KEYS, read, BRIDGE] });
  tap('checks');
  expect([seen(), many('.nk-ibr__light--news')]).toEqual(['wood checks keys bridge', 0]);
  render({ entries: [{ ...checks, fresh: '1 new' }, WOOD, KEYS, BRIDGE] });
  expect([seen(), many('.nk-ibr__light--news', row('checks')), row('checks').querySelector('.nk-ibr__fresh')!.textContent]).toEqual(['checks wood keys bridge', 1, '1 new']);
  // One that nobody had before only comes, without a light.
  render({ entries: [MAP, { ...checks, fresh: '1 new' }, WOOD, KEYS, BRIDGE] });
  expect([seen(), many('.nk-ibr__light--news', row('map'))]).toEqual(['map checks wood keys bridge', 0]);
});

test('a question that has been answered loses its hand and its buttons, and stays where it is', () => {
  const { seen, render, row, button, press, heard, has } = mount();
  expect(['Open it', 'Later', 'Archive'].map((words) => has(words, row('stove')))).toEqual([true, true, false]);
  press(button('Later', row('stove')));
  expect([seen(), heard(), document.activeElement === row('stove').querySelector('.nk-ibr__head')]).toEqual(['stove wood keys map bridge', [], false]);
  press(row('stove').querySelector<HTMLElement>('.nk-ibr__head')!);
  render({ entries: [WOOD, KEYS, MAP, { ...STOVE, state: 'read', action: undefined, outcome: 'Allowed' }, BRIDGE] });
  expect(seen()).toBe('[stove] wood keys map bridge');
  expect(['Open it', 'Later', 'Archive'].map((words) => has(words, row('stove')))).toEqual([false, false, true]);
  expect(row('stove').querySelector('.nk-ibr__face--large .nk-ibr__small')!.firstElementChild!.textContent).toBe('Allowed');
  expect(row('stove').querySelector('.nk-ibr__its:not(.nk-ibr__its--goes)')!.className).toContain('nk-ibr__its--read');
});

test('what one can do with a row, and where the focus is afterwards', () => {
  const { render, row, head, button, press, heard, tap, seen, has } = mount();
  tap('keys');
  heard();
  act(() => button('Mark as read', row('keys')).focus());
  press(button('Mark as read', row('keys')));
  expect([heard(), document.activeElement === head('keys')]).toEqual([[['onRead', 'keys']], true]);
  render({ entries: [STOVE, WOOD, MAP, { ...KEYS, state: 'read' }, BRIDGE] });
  expect(has('Mark as read', row('keys'))).toBe(false);
  act(() => button('Archive', row('keys')).focus());
  press(button('Archive', row('keys')));
  expect([heard(), document.activeElement === head('map')]).toEqual([[['onArchive', 'keys']], true]);
  render({ entries: [STOVE, WOOD, MAP, BRIDGE] });
  expect(seen()).toBe('stove wood map bridge');
  // The check and the box at the end of a row do the same, and a question has none.
  const quick = (id: string): (string | null)[] => [...row(id).querySelectorAll('.nk-ibr__quick button')].map((one) => one.getAttribute('title'));
  expect([quick('stove'), quick('wood'), quick('bridge')]).toEqual([[], ['Mark as read', 'Archive'], ['Archive']]);
  press(row('wood').querySelector<HTMLElement>('.nk-ibr__quick [title="Archive"]')!);
  expect(heard()).toEqual([['onArchive', 'wood']]);
  // The last one of all: the focus goes to the one before it.
  act(() => row('bridge').querySelector<HTMLElement>('.nk-ibr__quick button')!.focus());
  press(row('bridge').querySelector<HTMLElement>('.nk-ibr__quick button')!);
  expect(document.activeElement === head('map')).toBe(true);
});

test('without anything to call, there is no button for it', () => {
  const { has, many, row, tap } = mount({ onShow: undefined, onRead: undefined, onArchive: undefined, onReadAll: undefined, onArchiveRead: undefined, onSearch: undefined });
  tap('keys');
  expect([has('More'), has('Search in the inbox'), has('Archive', row('keys')), many('.nk-ibr__quick')]).toEqual([false, false, false, 0]);
});

test('behind the three dots stands what else there is, and what one can do with all of them', () => {
  const { host, button, press, heard, render } = mount({ count: 12 });
  const open = (): HTMLElement[] => {
    press(button('More'));
    return [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
  };
  expect(open().map((one) => [one.textContent, one.getAttribute('aria-checked'), one.getAttribute('aria-disabled')])).toEqual([
    ['New and read', 'true', null], ['Only new12', 'false', null], ['Archived', 'false', null], ['Everything', 'false', null], ['Mark all as read', null, null], ['Archive all that is read', null, null],
  ]);
  press(open()[1]!);
  expect(heard()).toEqual([['onShow', 'new']]);
  const says = (): string | undefined => host.querySelector('.nk-ibh__many')?.textContent ?? undefined;
  expect(says()).toBe('12 new');
  const all: (string | undefined)[] = [];
  for (const show of ['new', 'archived', 'all'] as const) {
    render({ show });
    all.push(says());
  }
  expect(all).toEqual(['Only new', 'Archived', 'Everything']);
  // With nothing new, there is no number, and nothing to do for all of them.
  render({ show: 'open', count: 0, entries: [] });
  expect(says()).toBeUndefined();
  expect(open().slice(4).map((one) => one.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
});

test('the magnifier turns the head into a field, and Escape closes that and nothing else', () => {
  const { host, button, press, heard, render, seen } = mount();
  const escapes: string[] = [];
  const outside = (event: KeyboardEvent): void => void escapes.push(event.key);
  document.addEventListener('keydown', outside);
  const escape = (from: Element, repeat = false): void => act(() => void from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat, bubbles: true, cancelable: true })));
  escape(host.querySelector('.nk-ibr__head')!);
  expect([escapes.length, heard()]).toEqual([1, []]);
  press(button('Search in the inbox'));
  expect(heard()).toEqual([['onSearch', '']]);
  render({ search: '' });
  const field = host.querySelector('input')!;
  expect([document.activeElement === field, field.getAttribute('aria-label'), seen()]).toEqual([true, 'Search in the inbox', '[stove] wood keys map bridge']);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'key');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(heard()).toEqual([['onSearch', 'key']]);
  // One that is still held down was meant for something else. And nobody hears the rest of the one that ends the search.
  escape(field, true);
  expect([heard(), escapes.length]).toEqual([[], 2]);
  escape(field);
  escape(field, true);
  expect([heard(), escapes.length]).toEqual([[['onSearch', undefined]], 2]);
  render({ search: undefined });
  expect(document.activeElement === button('Search in the inbox')).toBe(true);
  document.removeEventListener('keydown', outside);
});

test('what somebody searches for is cyan in the names, and in the piece of the text where it was', () => {
  const found = { ...BRIDGE, found: 'under a stone, with the keys of an old hut' };
  const { host, render, seen, tap, row, many } = mount({ search: 'KEYS the', entries: [KEYS, found] });
  const marks = (): (string | null)[] => [...host.querySelectorAll('mark')].map((one) => one.textContent);
  expect([marks(), row('bridge').querySelector('.nk-ibr__found')!.textContent]).toEqual([['the', 'keys', 'the', 'the', 'keys'], found.found]);
  tap('bridge');
  expect(many('.nk-ibr__found', row('bridge'))).toBe(1);
  render({ search: 'stairs', entries: [] });
  expect([seen(), host.querySelector('[role="status"]')!.textContent]).toEqual(['', 'Nothing with "stairs"']);
});

test('after a search all of it is there again, and the same one is open', () => {
  const { render, seen, tap } = mount();
  tap('map');
  render({ search: '' });
  render({ search: 'wood', entries: [WOOD] });
  expect(seen()).toBe('wood');
  render({ search: undefined, entries: [...ALL] });
  expect(seen()).toBe('stove wood keys [map] bridge');
});

test('one can search by something, and the next tap takes that away', () => {
  const choices = [{ id: 'lake hut', name: 'Lake hut' }, { id: 'map', name: 'Trail map' }];
  const { button, press, heard, render } = mount({ search: '', filters: [{ id: 'project', name: 'Project', choices }, { id: 'from', name: 'From', choices }] });
  press(button('From'));
  expect(button('From').getAttribute('aria-expanded')).toBe('true');
  press(button('Lake hut'));
  expect(heard()).toEqual([['onFilter', 'from', 'lake hut']]);
  render({ filters: [{ id: 'project', name: 'Project', choices }, { id: 'from', name: 'From', chosen: 'lake hut', choices }] });
  press(button('From: Lake hut. Take it away'));
  expect(heard()).toEqual([['onFilter', 'from', undefined]]);
});

test('while it loads there are gray rows after a moment, and rows that are there stay', () => {
  const { host, render, seen, button, press, heard, tap, many } = mount({ entries: [], isLoading: true });
  const gray = (): number => many('.nk-ib__gray-row');
  const wait = (ms: number): void => act(() => void jest.advanceTimersByTime(ms));
  expect([gray(), many('[role="status"]')]).toEqual([0, 0]);
  wait(290);
  expect(gray()).toBe(0);
  wait(20);
  expect([gray(), host.querySelector('[role="status"]')!.textContent]).toEqual([5, 'Loading the inbox']);
  // The first one that waits opens by itself, also when it had to load.
  render({ entries: ALL, isLoading: false });
  expect([gray(), seen()]).toEqual([0, '[stove] wood keys map bridge']);
  render({ isLoading: true });
  wait(1000);
  expect([gray(), seen()]).toEqual([0, '[stove] wood keys map bridge']);
  render({ isLoading: false, hasFailed: true });
  expect([host.querySelector('[role="alert"]')!.textContent, seen()]).toEqual(['Could not load the inboxTry again', '[stove] wood keys map bridge']);
  press(button('Try again'));
  expect(heard()).toEqual([['onRetry']]);
  // Without any rows, nobody hears that there is nothing.
  tap('stove');
  render({ entries: [] });
  expect([seen(), many('.nk-es')]).toEqual(['', 0]);
  render({ hasFailed: false });
  expect(host.querySelector('.nk-es')!.textContent).toBe('Nothing new');
});

test('while the app still loads what is in a message, there are three gray lines', () => {
  const { render, row, tap, many } = mount();
  render({ entries: ALL.map((one) => ({ ...one, words: one.id === 'keys' ? undefined : one.words })) });
  tap('keys');
  expect([many('.nk-ibw .nk-sk--line', row('keys')), row('keys').querySelector('[role="status"]')!.textContent]).toEqual([3, 'Loading the message']);
  render({ entries: ALL });
  expect([many('.nk-sk', row('keys')), row('keys').querySelector('.nk-ibw')!.textContent]).toEqual([0, 'All about the keys']);
});

test('"4 new" is said once, when the number has changed', () => {
  const { render } = mount({ count: 4 });
  const said = (): string => [...document.getElementById(ANNOUNCEMENTS)!.children].map((one) => one.textContent).join(', ');
  const before = said();
  render({ entries: [...ALL] });
  expect(said()).toBe(before);
  render({ count: 5 });
  render({ entries: [...ALL] });
  expect(said().slice(before.length).replace(/^, /, '')).toBe('5 new');
  render({ count: 0 });
  expect(said().endsWith('5 new, Nothing new')).toBe(true);
});

test('the app gets more before somebody reaches the end, and only once for each piece', () => {
  let asked = 0;
  const { host, render, many } = mount({ more: true, onMore: () => void asked++ });
  const end = (isSeen: boolean): void => watched.get(host.querySelector('.nk-ib__end')!)?.(isSeen);
  end(false);
  expect(asked).toBe(0);
  end(true);
  end(true);
  expect(asked).toBe(1);
  render({ isLoading: true });
  end(true);
  expect(asked).toBe(1);
  render({ isLoading: false, entries: [...ALL, entry('gate', 'read')] });
  end(true);
  expect(asked).toBe(2);
  render({ more: false });
  expect(many('.nk-ib__end')).toBe(0);
});

test('of three hundred rows only the one is drawn again that has changed', () => {
  // A row asks for the word of its flag when it is drawn, once for the ear and once for the eye.
  const word = FLAGS.important;
  let asked = 0;
  Object.defineProperty(FLAGS, 'important', { configurable: true, get: () => (asked++, word) });
  const count = (run: () => void): number => {
    asked = 0;
    run();
    return asked;
  };
  try {
    // The app has asked its server, and has all of them anew.
    const all = (from: string): NockerlInboxEntry[] => Array.from({ length: 300 }, (_, i) => entry(`${i}`, i < 20 ? 'new' : 'read', { flag: 'important', words: <i>{i}</i>, action: { label: 'Open it' }, from: i === 7 ? from : 'Hut' }));
    let inbox: ReturnType<typeof mount>;
    expect([count(() => void (inbox = mount({ entries: all('Hut') }))), count(() => inbox.render({ entries: all('Hut') }))]).toEqual([600, 0]);
    for (const change of [() => inbox.render({ entries: all('Lake hut') }), () => inbox.tap('40'), () => inbox.tap('80')]) expect(Math.ceil(count(change) / 10)).toBe(1);
  } finally {
    Object.defineProperty(FLAGS, 'important', { configurable: true, writable: true, enumerable: true, value: word });
  }
});

test('a name may have as many letters as it wants, and any sign in it', () => {
  const name = `A name (with [signs] in it) and ${'letters'.repeat(24)} *`;
  const { host, said } = mount({ entries: [{ ...WOOD, name }], search: '(with *' });
  expect([[...host.querySelectorAll('.nk-ibr__name')].map((one) => one.textContent), said()[0]!.includes(name)]).toEqual([[name], true]);
  expect([...host.querySelectorAll('mark')].map((one) => one.textContent)).toEqual(['(with', '*']);
});
