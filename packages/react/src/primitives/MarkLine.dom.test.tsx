// The line with a mark at each time when something was wrong: what a screen reader hears, what stands above a mark, and when the marks rise.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlMarkLine, type NockerlMarkLineProps } from './MarkLine.js';

let root: Root | undefined;
let see: (() => void)[] = [];
const kept = { looks: globalThis.IntersectionObserver, media: window.matchMedia, wide: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth') };
beforeEach(() => {
  see = [];
  globalThis.IntersectionObserver = class {
    constructor(told: (all: { isIntersecting: boolean }[]) => void) {
      see.push(() => told([{ isIntersecting: true }]));
    }
    observe(): void {}
    disconnect(): void {}
  } as unknown as typeof IntersectionObserver;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 200 });
});
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  globalThis.IntersectionObserver = kept.looks;
  window.matchMedia = kept.media;
  if (kept.wide) Object.defineProperty(HTMLElement.prototype, 'clientWidth', kept.wide);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
});
function mount(props: Partial<NockerlMarkLineProps>): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlMarkLine marks={MARKS} from="12 AM" to="Now" {...props} />));
  return host;
}
const withLessMotion = (): void => void (window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia);
const event = (type: string, all: object): Event => Object.assign(new Event(type, { bubbles: true }), all);
const above = (host: HTMLElement): string | undefined => host.querySelector('.nk-ml__said')?.textContent;
const red = (host: HTMLElement): number => (host.querySelector('.nk-ml__red')?.getAttribute('d')?.match(/M/g) ?? []).length;

// The app may send them in any order.
const MARKS = [
  { id: 'c', at: 0.8, label: '7:02 PM, shop' },
  { id: 'a', at: 0.2, label: '5:17 AM, website' },
  { id: 'b', at: 0.5, label: '12:00 PM, mail' },
];

test('it is one picture that says every mark, from the first to the last one', () => {
  const said = (props: Partial<NockerlMarkLineProps>): (string | number | null)[] => {
    const one = mount(props).firstElementChild!;
    return [one.getAttribute('role'), one.getAttribute('aria-label'), (one as HTMLElement).tabIndex];
  };
  expect(said({ ariaLabel: 'Errors' })).toEqual(['img', 'Errors. 5:17 AM, website; 12:00 PM, mail; 7:02 PM, shop', 0]);
  expect(said({ marks: [] })).toEqual(['img', '12 AM to Now. None', -1]);
  const many = Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, at: i / 40, label: `Mark ${i + 1}` }));
  expect(said({ marks: many })).toEqual(['img', '12 AM to Now. 40 in all, the last one Mark 40', 0]);
});

test('without a mark it is only a line, and the marks rise out of it when somebody sees them', async () => {
  const none = mount({ marks: [] });
  expect([red(none), none.querySelector('path')!.getAttribute('d')]).toEqual([0, 'M0 56L200 56']);
  const host = mount({});
  expect(red(host)).toBe(0);
  act(() => see.at(-1)!());
  await act(() => new Promise((done) => setTimeout(done, 1200)));
  expect([red(host), above(host)]).toEqual([3, undefined]);
});

test('what was wrong stands above the mark that somebody points at, and nobody points at one that is far away', () => {
  withLessMotion();
  const host = mount({});
  Object.assign(host.querySelector('.nk-ml__line')!, { getBoundingClientRect: () => ({ left: 100, width: 200 }) });
  const point = (clientX: number, pointerType = 'mouse', type = 'pointermove'): string | undefined => {
    act(() => void host.firstElementChild!.dispatchEvent(event(type, { clientX, pointerType })));
    return above(host);
  };
  expect([point(142), point(170), point(195), point(299), point(262)]).toEqual(['5:17 AM, website', undefined, '12:00 PM, mail', undefined, '7:02 PM, shop']);
  // The mouse goes, and so do the words. After a finger they stay.
  act(() => void host.firstElementChild!.dispatchEvent(event('pointerout', { pointerType: 'mouse' })));
  expect([above(host), point(260, 'touch', 'pointerdown')]).toEqual([undefined, '7:02 PM, shop']);
  act(() => void host.firstElementChild!.dispatchEvent(event('pointerout', { pointerType: 'touch' })));
  expect(above(host)).toBe('7:02 PM, shop');
});

test('with onOpen every mark is a button, only one of them stands in the way of Tab, and the arrows go from one to the next', () => {
  withLessMotion();
  const opened: string[] = [];
  const host = mount({ onOpen: (id) => opened.push(id), ariaLabel: 'Errors' });
  const buttons = [...host.querySelectorAll('button')];
  expect([host.firstElementChild!.getAttribute('role'), host.querySelector('ul')!.getAttribute('aria-label')]).toEqual([null, 'Errors']);
  expect(buttons.map((one) => [one.getAttribute('aria-label'), one.tabIndex])).toEqual([['5:17 AM, website', -1], ['12:00 PM, mail', -1], ['7:02 PM, shop', 0]]);
  act(() => buttons[1]!.click());
  expect(opened).toEqual(['b']);
  act(() => buttons[2]!.focus());
  act(() => void buttons[2]!.dispatchEvent(event('keydown', { key: 'ArrowLeft' })));
  expect([document.activeElement === buttons[1], above(host), buttons.map((one) => one.tabIndex)]).toEqual([true, '12:00 PM, mail', [-1, 0, -1]]);
});

test('without buttons the arrows say each mark, in front of the last one first', () => {
  withLessMotion();
  const host = mount({});
  const press = (key: string): string | undefined => {
    act(() => void host.firstElementChild!.dispatchEvent(event('keydown', { key })));
    return above(host);
  };
  expect([press('ArrowLeft'), press('ArrowLeft'), press('ArrowLeft'), press('End'), press('Home')]).toEqual(['12:00 PM, mail', '5:17 AM, website', '5:17 AM, website', '7:02 PM, shop', '5:17 AM, website']);
});
