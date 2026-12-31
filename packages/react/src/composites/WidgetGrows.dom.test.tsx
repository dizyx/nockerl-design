// A card that somebody makes larger, without a browser: which title is a button, what the app hears, and what stands in it. How it moves is in `pictures/widget-grows.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { NockerlWidgetLargeBody } from '../widget.js';
import type { NockerlWidgetGridItem } from '../widgetGrid.js';
import { NockerlWidget, type NockerlWidgetProps } from './Widget.js';
import { NockerlWidgetGrid, type NockerlWidgetGridProps } from './WidgetGrid.js';

const WIDGETS: NockerlWidgetGridItem[] = [
  { id: 'errors', name: 'Errors', shape: 'square', grows: 'large' },
  { id: 'log', name: 'Log', shape: 'tall', grows: 'wide' },
  { id: 'news', name: 'News', shape: 'square' },
];
const ROWS = { kind: 'rows', rows: [{ id: 'shop', name: 'Shop' }] } as const;
const LARGE: NockerlWidgetLargeBody[] = [{ kind: 'rows', rows: [{ id: 'shop', name: 'Shop', says: 'Since noon' }] }, { kind: 'words', title: 'What it means', text: 'Nobody could buy anything.' }];

type Given = Partial<Omit<NockerlWidgetGridProps, 'children'>> & { card?: (Omit<Partial<NockerlWidgetProps>, 'largeBody'> & { largeBody?: unknown }) | undefined };
const grid = ({ card: { largeBody = LARGE, ...card } = {}, ...props }: Given) => (
  <NockerlWidgetGrid widgets={WIDGETS} {...props}>
    {(id) => <NockerlWidget title={id} body={ROWS} largeBody={largeBody as NockerlWidgetLargeBody[]} {...card} />}
  </NockerlWidgetGrid>
);
let root: Root | undefined;
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
});
function mount(props: Given = {}): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(grid(props)));
  return host;
}
const again = (props: Given): void => act(() => root!.render(grid(props)));
const click = (host: Element, words: string): void => act(() => [...host.querySelectorAll<HTMLElement>('button')].find((one) => one.textContent === words)!.click());
/** Of each card: whether it is large, if it can be, and its shape in the page. */
const cards = (host: Element): string[] => [...host.querySelectorAll('.nk-wg__list > li')].map((one) => `${one.querySelector('h2')!.textContent} ${one.querySelector('h2 > button')?.getAttribute('aria-expanded') ?? '-'}${one.className.replace('nk-wg__cell', '')}`.replace('nk-wg__cell', ''));
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!);

test('the title of one that has more to say is the button for that, and the grid keeps who is large', () => {
  const heard: string[][] = [];
  const opened: unknown[] = [];
  const host = mount({ onLarge: (ids) => heard.push(ids), card: { onOpen: (id) => opened.push(id) } });
  expect(cards(host)).toEqual(['errors false', 'log false --tall', 'news -']);
  click(host, 'errors');
  click(host, 'log');
  // One that is tall and grows as wide as two is both.
  expect([cards(host), heard]).toEqual([['errors true --large', 'log true --large', 'news -'], [['errors'], ['errors', 'log']]]);
  click(host, 'errors');
  expect([cards(host), heard.at(-1), opened]).toEqual([['errors false', 'log true --large', 'news -'], ['log'], []]);
  // One that does not grow does with a click what the app wants, as before.
  click(host, 'news');
  expect(opened).toEqual([undefined]);
});

test('an app that keeps who is large has the last word', () => {
  const heard: string[][] = [];
  const onLarge = (ids: string[]): void => void heard.push(ids);
  const host = mount({ large: ['log', 'news', 'gone'], onLarge });
  expect(cards(host)).toEqual(['errors false', 'log true --large', 'news -']);
  click(host, 'errors');
  expect([cards(host)[0], heard]).toEqual(['errors false', [['log', 'news', 'gone', 'errors']]]);
  again({ large: heard[0]!, onLarge });
  expect(cards(host)[0]).toBe('errors true --large');
  again({ large: [], onLarge });
  expect(cards(host)).toEqual(['errors false', 'log false --tall', 'news -']);
});

test('a large one says all of its `largeBody`, each with its own heading, and a row in it opens itself', () => {
  const opened: unknown[] = [];
  const host = mount({ large: ['errors'], card: { onOpen: (id) => opened.push(id) } });
  const [errors, log] = host.querySelectorAll('.nk-wdg') as unknown as [HTMLElement, HTMLElement];
  expect([words(errors, 'h3'), words(errors, '.nk-ww__text, .nk-ww p').length > 0, errors.textContent!.includes('Since noon')]).toEqual([['What it means'], true, true]);
  expect([words(log, 'h3'), log.textContent!.includes('Since noon')]).toEqual([[], false]);
  act(() => errors.querySelector<HTMLElement>('.nk-wdg__in button')!.click());
  expect([opened, cards(host)[0]]).toEqual([['shop'], 'errors true --large']);
});

test('what stands in a large one can come later, and until then its small body stays', () => {
  const host = mount({ large: ['errors'], card: { largeBody: null } });
  const row = host.querySelector('[data-row="Shop"]');
  expect([cards(host)[0], row !== null, words(host, 'h3')]).toEqual(['errors true --large', true, []]);
  again({ large: ['errors'] });
  // It is the same row, so whoever has the focus there keeps it.
  expect([host.querySelector('[data-row="Shop"]') === row, words(host, 'h3')]).toEqual([true, ['What it means']]);
});

test.each([
  ['a text', 'rows', ['Shop']],
  ['a number in a list', [4, null], ['Shop']],
  ['a kind from a newer server', [{ kind: 'map', title: 'Where' }], ['Shop']],
  ['one of them, and no list', { kind: 'rows', title: 7, rows: [{ id: 'a', name: 'Alone' }] }, ['7', 'Alone']],
  ['one that is known among others', [{ kind: 'map' }, { kind: 'rows', title: { en: 'A' }, rows: [{ id: 'a', name: 'Known' }] }, []], ['Known']],
  ['more than anybody reads', Array.from({ length: 30 }, (_, i) => ({ kind: 'rows', title: `${i}`, rows: [] })), ['0', '1', '2', '3']],
])('the `largeBody` of a server can be wrong in any way, and the page stays: %s', (_, largeBody, says) => {
  const host = mount({ large: ['errors'], card: { largeBody } });
  const card = host.querySelector('.nk-wdg')!;
  expect([cards(host).length, words(card, 'h3, [data-row]')]).toEqual([3, says]);
});

test('without a grid, nobody can make a card larger', () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlWidget title="Errors" body={ROWS} largeBody={LARGE} />));
  expect([host.querySelectorAll('button, h3').length, host.textContent!.includes('Since noon')]).toEqual([0, false]);
});

test('only the card that somebody has made larger is drawn anew', () => {
  const drawn: string[] = [];
  const draw = (id: string, isLarge: boolean) => {
    drawn.push(`${id} ${isLarge}`);
    return <NockerlWidget title={id} />;
  };
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlWidgetGrid widgets={WIDGETS}>{draw}</NockerlWidgetGrid>));
  expect(drawn.splice(0)).toEqual(['errors false', 'log false', 'news false']);
  click(host, 'errors');
  expect(drawn.splice(0)).toEqual(['errors true']);
});

test('a server writes a large one as large as it is', () => {
  const host = document.createElement('div');
  host.innerHTML = renderToString(grid({ large: ['errors'] }));
  expect([cards(host), words(host, 'h3')]).toEqual([['errors true --large', 'log false --tall', 'news -'], ['What it means']]);
});
