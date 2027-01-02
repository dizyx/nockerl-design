// The table of a card: what it is for a screen reader, a row that misses something, what a click does, and how many rows have room.
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlWidgetTable, type NockerlWidgetTableProps } from './WidgetTable.js';

let root: Root | undefined;
const measured = HTMLElement.prototype.getBoundingClientRect;
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  HTMLElement.prototype.getBoundingClientRect = measured;
});
function mount(props: NockerlWidgetTableProps): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlWidgetTable {...props} />));
  return host;
}
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!.replace(/\s+/g, ' ').trim());
const COLUMNS = [{ sign: <svg />, label: 'Load' }, { sign: <svg />, label: 'Traffic' }];
const many = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `Server ${i + 1}`, values: [`${i} %`] }));

test('it is a table: the signs of its head have words, and each name is the head of its row', () => {
  const host = mount({
    ariaLabel: 'Servers',
    columns: COLUMNS,
    rows: [
      { id: 'site', name: 'website', values: ['41 %', '18 GB'] },
      { id: 'shop', name: 'shop', values: [{ text: '91 %', state: 'waits' }, { state: 'failed' }] },
    ],
  });
  expect([host.querySelector('[role="table"]')!.getAttribute('aria-label'), words(host, '[role="columnheader"]'), words(host, '[role="rowheader"]')]).toEqual(['Servers', ['Load', 'Traffic'], ['website', 'shop']]);
  expect(words(host, 'tbody [role="cell"]')).toEqual(['41 %', '18 GB', '91 %, waits', 'failed']);
  expect([...host.querySelectorAll('.nk-state')].map((one) => one.className)).toEqual(['nk-state nk-state--waits', 'nk-state nk-state--failed']);
});

test('a row with too few values has empty places, and one with more than there are signs keeps all of them', () => {
  const host = mount({ columns: COLUMNS.slice(0, 1), rows: [{ id: 'a', name: 'one', values: ['1', '2', '3'] }, { id: 'b', name: 'two', values: [] }] });
  expect([...host.querySelectorAll('[role="row"]')].map((row) => words(row, 'th, td'))).toEqual([['', 'Load', '', ''], ['one', '1', '2', '3'], ['two', '', '', '']]);
  expect(host.querySelector('table')!.style.getPropertyValue('--nk-wt-values')).toBe('3');
});

test('without signs there is no head, and without rows there is only an empty table', () => {
  expect(mount({ rows: many(2) }).querySelectorAll('thead').length).toBe(0);
  expect(words(mount({ rows: [] }), 'tr')).toEqual([]);
});

test('a column that goes without a sign stands as one with an empty sign', () => {
  const rows = [{ id: 'site', name: 'website', values: ['41 %'] }];
  const without = mount({ columns: [{ label: 'Load' }], rows });
  const empty = mount({ columns: [{ sign: '', label: 'Load' }], rows });
  expect(words(without, '[role="columnheader"]')).toEqual(['Load']);
  expect(without.innerHTML).toBe(empty.innerHTML);
});

test('the name is the button or the link of its row, and a click with a key belongs to the browser', () => {
  const opened: string[] = [];
  const host = mount({ onOpen: (id) => opened.push(id), rows: [{ id: 'a', name: 'First', values: ['1'] }, { id: 'b', name: 'Second', values: ['2'], href: '/second' }] });
  const click = (one: HTMLElement, keys: MouseEventInit = {}): boolean => {
    let isOurs = false;
    act(() => void (isOurs = !one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...keys }))));
    return isOurs;
  };
  const [button, link] = [host.querySelector('button')!, host.querySelector('a')!];
  expect([words(host, 'th > button, th > a'), link.getAttribute('href')]).toEqual([['First', 'Second'], '/second']);
  expect([click(button), click(link), click(link, { metaKey: true }), opened]).toEqual([false, true, false, ['a', 'b']]);
});

test('as many rows as have room below the head, and the last line says how many more there are', () => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return { width: 171, height: this.tagName === 'TABLE' ? 127 : 24 } as DOMRect;
  };
  const there = (host: HTMLElement): (number | string)[] => [host.querySelectorAll('[data-row]:not([data-away])').length, words(host, '[data-more]').join()];
  expect(there(mount({ rows: many(5) }))).toEqual([5, '']);
  expect(there(mount({ rows: many(5), columns: COLUMNS }))).toEqual([3, 'and 2 more']);
  const host = mount({ rows: many(200), more: 50 });
  expect([there(host), host.querySelector<HTMLTableCellElement>('[data-more] > td')!.colSpan]).toEqual([[4, 'and 246 more'], 2]);
});

test('a row that leads to another website has a small sign behind its name, and opens a tab of its own', () => {
  const host = mount({
    onOpen: () => undefined,
    rows: [
      { id: 'a', name: 'garden.example', values: ['41 GB'], href: 'https://garden.example', external: true },
      { id: 'b', name: 'pond.example', values: ['12 GB'], external: true },
      { id: 'c', name: 'kitchen.example', values: ['6 GB'], href: 'https://kitchen.example' },
    ],
  });
  // Without an address there is no other page, so `pond.example` has nothing to say.
  expect(words(host, '[role="rowheader"]')).toEqual(['garden.example(opens in a new tab)', 'pond.example', 'kitchen.example']);
  expect([...host.querySelectorAll('a')].map((one) => [one.getAttribute('target'), one.getAttribute('rel')])).toEqual([
    ['_blank', 'noopener noreferrer'],
    [null, null],
  ]);
  // The sign stands behind the name, and a screen reader does not read it, only what it means.
  const signs = [...host.querySelectorAll('.nk-wt__out')];
  expect([signs.length, signs.every((one) => one.getAttribute('aria-hidden') === 'true' && one.previousElementSibling!.classList.contains('nk-wt__text')), signs.every((one) => one.querySelector('svg') !== null)]).toEqual([1, true, true]);
});
