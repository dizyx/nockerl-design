// The rows of a card: what a screen reader hears, where the color of a state stands, what a click does, and how many of them have room.
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlWidgetRows, type NockerlWidgetRow, type NockerlWidgetRowsProps } from './WidgetRows.js';

let root: Root | undefined;
const measured = HTMLElement.prototype.getBoundingClientRect;
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  HTMLElement.prototype.getBoundingClientRect = measured;
});
function mount(props: NockerlWidgetRowsProps): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlWidgetRows {...props} />));
  return host;
}
/** The list is so high, and every row in it, with the least room around it. */
const withRoom = (list: number, row: number, wide = 171): void => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return { width: wide, height: this.tagName === 'UL' ? list : row } as DOMRect;
  };
};
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!.replace(/\s+/g, ' ').trim());
const many = (count: number): NockerlWidgetRow[] => Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `Picture ${i + 1}` }));

test('it is a list with a name, and every row is one sentence', () => {
  const host = mount({
    ariaLabel: 'Services',
    rows: [
      { id: 'site', name: 'Website', state: 'done', end: '5 hours' },
      { id: 'mail', name: 'Mail', says: 'Two letters wait', state: 'waits' },
      { id: 'shop', sign: 'Sh', name: 'Shop', end: '4 min', state: 'failed' },
      { id: 'files', name: 'Files' },
    ],
  });
  expect(host.querySelector('ul')!.getAttribute('aria-label')).toBe('Services');
  expect(words(host, 'li')).toEqual(['Website, done, 5 hours', 'Mail, waits, Two letters wait', 'ShShop, failed, 4 min', 'Files']);
  expect(words(host, '.nk-wr__sign[aria-hidden="true"]')).toEqual(['', '', 'Sh']);
  expect([host.querySelectorAll('button, a').length, host.querySelectorAll('.nk-wr--wide').length]).toEqual([0, 1]);
});

test('a state has one sign or one color, and where it stands depends on what else is in the row', () => {
  /** What stands in the first place, what at the end, and what has the color of the state. */
  const seen = (row: Omit<NockerlWidgetRow, 'id' | 'name'>): (string | null)[] => {
    const one = mount({ rows: [{ id: 'a', name: 'A', ...row }] });
    const what = (place: string): string | null => {
      const it = one.querySelector(place);
      return it && (it.querySelector('.nk-state') ? 'state' : it.textContent!.replace(/[, ]/g, ''));
    };
    return [what('.nk-wr__sign'), what('.nk-wr__end'), [...one.querySelectorAll('[class*="--failed"]:not(.nk-state)')].map((it) => it.classList[0]!.slice(7)).join(' ')];
  };
  expect(seen({ state: 'failed' })).toEqual(['state', null, 'name']);
  expect(seen({ state: 'failed', end: '4min' })).toEqual(['state', '4min', 'name']);
  expect(seen({ sign: 'S', state: 'failed' })).toEqual(['S', 'state', '']);
  expect(seen({ sign: 'S', state: 'failed', end: '4min' })).toEqual(['S', '4min', 'sign end']);
  expect(seen({ sign: 'S', end: '4min' })).toEqual(['S', '4min', '']);
  expect(seen({ state: 'failed', end: '7GB', values: [1, 2] })).toEqual([null, 'state', 'name end']);
});

test('a whole row is a button or a link, and a click with a key belongs to the browser', () => {
  const opened: string[] = [];
  const host = mount({ onOpen: (id) => opened.push(id), rows: [{ id: 'a', name: 'First' }, { id: 'b', name: 'Second', href: '/second' }] });
  const [button, link] = [host.querySelector('button')!, host.querySelector('a')!];
  expect([button.type, words(host, 'li > button, li > a'), link.getAttribute('href')]).toEqual(['button', ['First', 'Second'], '/second']);
  const click = (one: HTMLElement, keys: MouseEventInit = {}): boolean => {
    let isOurs = false;
    act(() => void (isOurs = !one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...keys }))));
    return isOurs;
  };
  expect([click(button), click(link), click(link, { ctrlKey: true }), opened]).toEqual([false, true, false, ['a', 'b']]);

  const alone = mount({ rows: [{ id: 'b', name: 'Second', href: '/second' }] });
  expect([click(alone.querySelector('a')!), opened.length]).toEqual([false, 2]);
});

test('small mountains take the place of the words, and a screen reader hears the name and what they show', () => {
  const host = mount({
    rows: [
      { id: 'a', sign: 'Sh', name: 'Shop', values: [4, 1200, 7] },
      { id: 'b', name: 'shop.example', end: '18 GB', values: [5, 5, 5] },
      { id: 'c', sign: 'We', name: 'Website', values: [3] },
      { id: 'd', sign: 'Ph', name: 'Photos', values: [] },
    ],
  });
  expect(words(host, 'li')).toEqual(['ShShop, between 4 and 1,200, 7 at the end', 'shop.example, 18 GB, always 5', 'WeWebsite, always 3', 'PhPhotos']);
  expect([words(host, '.nk-wr__name'), host.querySelectorAll('.nk-wr__below').length, host.querySelectorAll('.nk-pkc[aria-hidden="true"]').length]).toEqual([['shop.example'], 1, 4]);
});

test('as many as have room are there, and the last line says how many more there are', () => {
  const there = (host: HTMLElement): (number | string)[] => [host.querySelectorAll('li[data-row]:not([data-away])').length, words(host, '.nk-others').join()];
  withRoom(111, 26);
  expect(there(mount({ rows: many(4) }))).toEqual([4, '']);
  expect(there(mount({ rows: many(5) }))).toEqual([3, 'and 2 more']);
  expect(there(mount({ rows: many(3), more: 1194 }))).toEqual([3, 'and 1,194 more']);
  expect(there(mount({ rows: many(4), more: 10 }))).toEqual([3, 'and 11 more']);
  // Of two hundred, nobody waits for the ones that have no room.
  const host = mount({ rows: many(200) });
  expect([there(host), host.querySelectorAll('li[data-row]').length]).toEqual([[3, 'and 197 more'], 24]);
  // Without a height, all of them are there.
  withRoom(0, 26);
  expect(there(mount({ rows: many(9) }))).toEqual([9, '']);
});

test('a high page shows all of them, however many there are', () => {
  withRoom(9000, 26);
  const host = mount({ rows: many(200) });
  expect([host.querySelectorAll('li[data-row]:not([data-away])').length, words(host, '.nk-others')]).toEqual([200, []]);
});

test('fewer than five begin at the top of a high card, but mountains have all of its height', () => {
  const few = (props: NockerlWidgetRowsProps): boolean => mount(props).querySelector('ul')!.hasAttribute('data-few');
  withRoom(328, 26);
  expect([few({ rows: many(4) }), few({ rows: many(5) }), few({ rows: many(4), more: 3 }), few({ rows: many(4).map((one) => ({ ...one, values: [1, 2] })) })]).toEqual([true, false, false, false]);
  withRoom(111, 26);
  expect(few({ rows: many(2) })).toBe(false);
});

test('a row that leads to another website has a small sign behind its name, and opens a tab of its own', () => {
  const host = mount({
    onOpen: () => undefined,
    rows: [
      { id: 'a', name: 'Garden', href: 'https://garden.example', external: true },
      { id: 'b', name: 'Pond', href: 'https://pond.example', external: true, end: '4 min' },
      { id: 'c', name: 'Weather', external: true },
      { id: 'd', name: 'Shop', href: 'https://shop.example' },
    ],
  });
  // Without an address there is no other page, so `Weather` has nothing to say.
  expect(words(host, 'li')).toEqual(['Garden(opens in a new tab)', 'Pond, 4 min(opens in a new tab)', 'Weather', 'Shop']);
  expect([...host.querySelectorAll('a')].map((one) => [one.getAttribute('target'), one.getAttribute('rel')])).toEqual([
    ['_blank', 'noopener noreferrer'],
    ['_blank', 'noopener noreferrer'],
    [null, null],
  ]);
  // The sign stands behind the name, and a screen reader does not read it, only what it means. It is a square with an
  // arrow that leaves it: the head, the shaft, and the square.
  const signs = [...host.querySelectorAll('.nk-wr__out')];
  expect([signs.length, signs.every((one) => one.getAttribute('aria-hidden') === 'true' && one.previousElementSibling!.classList.contains('nk-wr__name')), signs.every((one) => one.querySelectorAll('svg path').length === 3)]).toEqual([2, true, true]);
});
