// The page with widgets without a browser: what a screen reader hears, who is there, and what a server writes. Where the cards stand is in `pictures/widget-grid.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { NockerlWidgetGridItem } from '../widgetGrid.js';
import { NockerlWidget } from './Widget.js';
import { NockerlWidgetGrid, type NockerlWidgetGridProps } from './WidgetGrid.js';

const WIDGETS: NockerlWidgetGridItem[] = [
  { id: 'errors', name: 'Errors', shape: 'square' },
  { id: 'load', name: 'Load', shape: 'wide' },
  { id: 'log', name: 'Log', shape: 'tall' },
  { id: 'nodes', name: 'Nodes', shape: 'large' },
];
const grid = (props: Partial<NockerlWidgetGridProps> = {}) => (
  <NockerlWidgetGrid widgets={WIDGETS} {...props}>
    {(id) => <NockerlWidget title={`The ${id}`} value="3" />}
  </NockerlWidgetGrid>
);

let root: Root | undefined;
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
});
function mount(props?: Partial<NockerlWidgetGridProps>): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(grid(props)));
  return host;
}
const again = (props: Partial<NockerlWidgetGridProps>): void => act(() => root!.render(grid(props)));
const cells = (host: ParentNode): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.nk-wg__list > li')];
const titles = (host: ParentNode): string[] => cells(host).map((one) => one.querySelector('h2')?.textContent ?? one.querySelector('button')!.getAttribute('aria-label')!);
const labels = (host: ParentNode): string[] => [...host.querySelectorAll('button')].map((one) => one.getAttribute('aria-label') ?? one.textContent!);

test('it is a list with a name, and each card is one of its entries', () => {
  const host = mount();
  expect([host.querySelector('[role="list"]')!.getAttribute('aria-label'), titles(host)]).toEqual(['Widgets', ['The errors', 'The load', 'The log', 'The nodes']]);
  expect(cells(host).map((one) => one.className.replaceAll('nk-wg__cell', '').trim())).toEqual(['', '--wide', '--tall', '--large']);
  again({ ariaLabel: 'My day', id: 'mine', className: 'far', 'aria-busy': true });
  const outer = host.querySelector('#mine')!;
  expect([host.querySelector('[role="list"]')!.getAttribute('aria-label'), outer.className, outer.getAttribute('aria-busy')]).toEqual(['My day', 'nk-wg far', 'true']);
});

test('each card has a button for its menu that says what one can do there, and without anything to do there is none', () => {
  const buttonsWith = (props: Partial<NockerlWidgetGridProps>): string[] => labels(mount({ widgets: WIDGETS.slice(0, 1), ...props }));
  const [onOrder, onRemove] = [() => {}, () => {}];
  expect([buttonsWith({}), buttonsWith({ onOrder }), buttonsWith({ onRemove }), buttonsWith({ onOrder, onRemove })]).toEqual([[], ['Errors: move'], ['Errors: take away'], ['Errors: move or take away']]);
});

test('the last place has a plus, only when the app can add one, and a click on it asks the app', () => {
  let asked = 0;
  const host = mount({ onAdd: () => void asked++ });
  expect(titles(host).at(-1)).toBe('Add a widget');
  act(() => cells(host).at(-1)!.querySelector('button')!.click());
  expect(asked).toBe(1);
  again({});
  expect(titles(host)).toEqual(['The errors', 'The load', 'The log', 'The nodes']);
  // It is also there when nobody else is.
  again({ widgets: [], onAdd: () => {} });
  expect(titles(host)).toEqual(['Add a widget']);
});

test('only those are there that a filter lets through, in the order of the app, and an unknown one changes nothing', () => {
  const host = mount({ shown: ['nodes', 'errors', 'nobody'] });
  expect(titles(host)).toEqual(['The errors', 'The nodes']);
  again({ shown: [] });
  expect(titles(host)).toEqual([]);
  again({ shown: undefined });
  expect(titles(host).length).toBe(4);
});

test('a widget that is there twice in the list is drawn once', () => {
  expect(titles(mount({ widgets: [...WIDGETS, { id: 'errors', name: 'Errors', shape: 'tall' }] }))).toEqual(['The errors', 'The load', 'The log', 'The nodes']);
});

test('a card keeps what is in it when the order or its shape changes', () => {
  const host = mount();
  const card = cells(host)[0]!.querySelector('[role="group"]')!;
  again({ widgets: [...WIDGETS.slice(1), { ...WIDGETS[0]!, shape: 'large' }] });
  const last = cells(host).at(-1)!;
  expect([titles(host).at(-1), last.className, last.querySelector('[role="group"]') === card]).toEqual(['The errors', 'nk-wg__cell nk-wg__cell--large', true]);
});

test('a server writes all of them in the order of the app, and nothing on them says where they stand', () => {
  const html = renderToString(grid({ onAdd: () => {} }));
  document.body.innerHTML = html;
  expect([titles(document.body), cells(document.body).filter((one) => one.hasAttribute('style')).length]).toEqual([['The errors', 'The load', 'The log', 'The nodes', 'Add a widget'], 0]);
});
