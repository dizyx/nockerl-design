// The two small graphs: what they say, what a screen reader hears, and when the peaks rise.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlBarList, type NockerlBarListProps } from './BarList.js';
import { NockerlPeakChart, type NockerlPeakChartProps } from './PeakChart.js';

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

function mount(element: React.ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}
const withLessMotion = (): void => void (window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia);
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!.replace(/\s+/g, ' ').trim());

const BARS: NockerlBarListProps['bars'] = [
  { id: 'todo', label: 'To do', value: 2000 },
  { id: 'runs', label: 'In progress', value: 500, tone: 'runs', icon: <svg /> },
  { id: 'none', label: 'Blocked', value: 0 },
];
const parts = (host: Element): string[] => [...host.querySelectorAll<HTMLElement>('.nk-bl__bar')].map((one) => (one.classList.contains('nk-bl__bar--none') ? 'none' : one.style.getPropertyValue('--nk-bl-part')));

test('a list of bars is a list with a name, and every row says its name and its number', () => {
  const host = mount(<NockerlBarList bars={BARS} over="2,967 done" ariaLabel="Open tasks" />);
  expect(host.querySelector('ul')!.getAttribute('aria-label')).toBe('Open tasks');
  expect([words(host, 'li'), words(host, 'p'), host.querySelectorAll('button').length]).toEqual([['To do 2,000', 'In progress 500', 'Blocked 0'], ['2,967 done'], 0]);
  expect(parts(host)).toEqual(['1', '0.25', 'none']);
});

test('the app says what the longest bar stands for and how a number is written, and no bar is longer than the card', () => {
  expect(parts(mount(<NockerlBarList bars={BARS} max={1000} />))).toEqual(['1', '0.5', 'none']);
  expect(words(mount(<NockerlBarList bars={BARS} valueFormat={(value) => `${value / 1000}k`} />), '.nk-bl__value')).toEqual(['2k', '0.5k', '0k']);
  expect(parts(mount(<NockerlBarList bars={BARS.slice(2)} />))).toEqual(['none']);
});

test('with onOpen, every row is a button', () => {
  const opened: string[] = [];
  const host = mount(<NockerlBarList bars={BARS} onOpen={(id) => opened.push(id)} />);
  expect(words(host, 'li > button')).toEqual(['To do 2,000', 'In progress 500', 'Blocked 0']);
  act(() => host.querySelectorAll('button')[1]!.click());
  expect(opened).toEqual(['runs']);
});

const PEAKS: NockerlPeakChartProps['peaks'] = [
  { id: 'high', label: 'High', value: 1041 },
  { id: 'medium', label: 'Medium', value: 93, tone: 'runs' },
  { id: 'none', label: 'None', value: 0 },
];
const MANY = Array.from({ length: 11 }, (_, i) => ({ id: `${i}`, label: `Day ${i + 1}`, value: i === 4 ? 99 : i }));

test('a line with peaks is one picture that says every name and every number', () => {
  const said = (props: Partial<NockerlPeakChartProps> = {}) => {
    const one = mount(<NockerlPeakChart peaks={PEAKS} {...props} />).firstElementChild!;
    return [one.getAttribute('role'), one.getAttribute('aria-label')];
  };
  expect(said()).toEqual(['img', 'High: 1,041, Medium: 93, None: 0']);
  expect(said({ ariaLabel: 'Their priority', height: 24 })).toEqual(['img', 'Their priority. High: 1,041, Medium: 93, None: 0']);
  expect(said({ valueFormat: (value) => `${value}%` })).toEqual(['img', 'High: 1041%, Medium: 93%, None: 0%']);
});

test('up to ten have their name and their number, more have some of the names and the largest number, and a small one has no words', () => {
  const seen = (props: NockerlPeakChartProps): string[][] => {
    const host = mount(<NockerlPeakChart {...props} />);
    return [words(host, '.nk-pkc__names > span:not([data-tight])'), words(host, '.nk-pkc__value, .nk-pkc__said')];
  };
  expect(seen({ peaks: PEAKS })).toEqual([['High', 'Medium', 'None'], ['1,041', '93', '0']]);
  expect(seen({ peaks: MANY })).toEqual([['Day 1', 'Day 6', 'Day 11'], ['99']]);
  expect(seen({ peaks: MANY.slice(1) }).map((all) => all.length)).toEqual([10, 10]);
  expect(seen({ peaks: PEAKS, height: 47 })).toEqual([[], []]);
  expect(seen({ peaks: [] })).toEqual([[], []]);
});

test('with onOpen, every peak is a button in a list, and there is no picture around them', () => {
  const opened: string[] = [];
  const host = mount(<NockerlPeakChart peaks={PEAKS} ariaLabel="Their priority" onOpen={(id) => opened.push(id)} />);
  expect([host.firstElementChild!.getAttribute('role'), host.querySelector('ul')!.getAttribute('aria-label')]).toEqual([null, 'Their priority']);
  expect([...host.querySelectorAll('button')].map((one) => one.getAttribute('aria-label'))).toEqual(['High: 1,041', 'Medium: 93', 'None: 0']);
  act(() => host.querySelectorAll('button')[1]!.click());
  expect(opened).toEqual(['medium']);
});

test('the line is flat until somebody sees it, and the peaks rise from there', async () => {
  const host = mount(<NockerlPeakChart peaks={PEAKS} />);
  const heights = (): number[] => [...host.querySelectorAll<HTMLElement>('.nk-pkc__value')].map((one) => parseFloat(one.style.bottom));
  const path = (): string => host.querySelector('path')!.getAttribute('d')!;
  expect([heights(), path()]).toEqual([[7, 7, 7], 'M0 132L200 132']);
  act(() => see[0]!());
  await act(() => new Promise((done) => setTimeout(done, 1200)));
  expect([heights()[0], heights()[2], path().split('L').length]).toEqual([121, 7, 6]);
});

const event = (type: string, all: object): Event => Object.assign(new Event(type, { bubbles: true }), all);
const said = (host: HTMLElement): string[] => words(host, '.nk-pkc__said > span');
const cyan = (host: HTMLElement): string => host.querySelector('.nk-pkc__ground')!.getAttribute('d')!;
const HIGHER = MANY.map((one) => ({ ...one, value: one.value + 1 }));

test('more than ten are mountains without a color, the highest one at the back, and a zero is none', async () => {
  const host = mount(<NockerlPeakChart peaks={MANY.map((one) => ({ ...one, tone: 'runs' as const }))} />);
  act(() => see[0]!());
  await act(() => new Promise((done) => setTimeout(done, 1200)));
  const tips = [...host.querySelectorAll('.nk-pkc__light')].map((one) => parseFloat(one.getAttribute('d')!.split('L')[1]!.split(' ')[1]!));
  expect([tips.length, tips[0], tips.join() === [...tips].sort((a, b) => a - b).join(), cyan(host)]).toEqual([10, 24, true, 'M0 132L200 132']);
});

test('under the mouse the line rises around one of them, and above it stands what it is', () => {
  withLessMotion();
  const moves: number[] = [];
  const host = mount(<NockerlPeakChart peaks={HIGHER} onPointerMove={() => moves.push(1)} />);
  const chart = host.firstElementChild!;
  Object.assign(host.querySelector('.nk-pkc__line')!, { getBoundingClientRect: () => ({ left: 100, width: 200 }) });
  expect(said(host)).toEqual(['100']);
  act(() => void chart.dispatchEvent(event('pointermove', { clientX: 100, pointerType: 'mouse' })));
  expect([said(host), moves.length]).toEqual([['Day 1', '1'], 1]);
  act(() => void chart.dispatchEvent(event('pointermove', { clientX: 300, pointerType: 'mouse' })));
  expect(said(host)).toEqual(['Day 11', '11']);
  expect(cyan(host).split('L').length).toBe(5);
  act(() => void chart.dispatchEvent(event('pointerout', { pointerType: 'mouse', relatedTarget: document.body })));
  expect(said(host)).toEqual(['100']);
});

test('a finger leaves the words there until it touches something else', () => {
  withLessMotion();
  const host = mount(<NockerlPeakChart peaks={HIGHER} />);
  const chart = host.firstElementChild!;
  Object.assign(host.querySelector('.nk-pkc__line')!, { getBoundingClientRect: () => ({ left: 0, width: 200 }) });
  act(() => void chart.dispatchEvent(event('pointerdown', { clientX: 0, pointerType: 'touch' })));
  act(() => void chart.dispatchEvent(event('pointerout', { pointerType: 'touch', relatedTarget: document.body })));
  expect(said(host)).toEqual(['Day 1', '1']);
  act(() => void document.body.dispatchEvent(event('pointerdown', { pointerType: 'touch' })));
  expect(said(host)).toEqual(['100']);
});

test('the keyboard begins at the last one, and goes from one to the next', () => {
  withLessMotion();
  const opened: string[] = [];
  for (const onOpen of [undefined, (id: string) => opened.push(id)]) {
    const host = mount(<NockerlPeakChart peaks={HIGHER} onOpen={onOpen as ((id: string) => void) | undefined} />);
    const stops = [...host.querySelectorAll<HTMLElement>('[tabindex="0"]')];
    expect(stops.map((one) => one.getAttribute('aria-label')?.slice(-10))).toEqual(['Day 11: 11']);
    act(() => stops[0]!.focus());
    expect(said(host)).toEqual(['Day 11', '11']);
    const press = (key: string): void => act(() => void document.activeElement!.dispatchEvent(event('keydown', { key })));
    press('ArrowRight');
    press('ArrowLeft');
    expect(said(host)).toEqual(['Day 10', '10']);
    press('Home');
    expect(said(host)).toEqual(['Day 1', '1']);
    if (onOpen) act(() => (document.activeElement as HTMLElement).click());
    act(() => (document.activeElement as HTMLElement).blur());
    expect(said(host)).toEqual(['100']);
  }
  expect(opened).toEqual(['0']);
});

test('words of the app stand in place of a number, above a peak and beside a bar', () => {
  const sized = PEAKS.map((one, i) => ({ ...one, said: ['8 GB', '93 MB', undefined][i] }));
  const host = mount(<NockerlPeakChart peaks={sized} />);
  expect([words(host, '.nk-pkc__value'), host.firstElementChild!.getAttribute('aria-label')]).toEqual([['8 GB', '93 MB', '0'], 'High: 8 GB, Medium: 93 MB, None: 0']);
  const many = mount(<NockerlPeakChart peaks={HIGHER.map((one) => ({ ...one, said: `${one.value} GB` }))} />);
  expect([said(many), many.firstElementChild!.getAttribute('aria-label')!.startsWith('Day 1: 1 GB, Day 2: 2 GB')]).toEqual([['100 GB'], true]);
  expect(words(mount(<NockerlBarList bars={[{ id: 'a', label: 'Servers', value: 41, said: '€ 41' }]} />), 'li')).toEqual(['Servers € 41']);
});

test('in a card, peaks and mountains take what it has left, and without room they have no words', () => {
  const tall = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  try {
    let room = 160;
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get(this: HTMLElement) { return this.className === 'nk-pkc__line' ? room - 28 : room; } });
    const seen = (peaks: NockerlPeakChartProps['peaks']) => {
      const host = mount(<NockerlPeakChart height="fill" peaks={peaks} />);
      const line = host.querySelector<HTMLElement>('.nk-pkc__line')!;
      return [host.querySelectorAll('.nk-pkc--fill').length, line.style.flexBasis, line.style.height, line.querySelector('svg')!.getAttribute('height'), words(host, '.nk-pkc__names > span').length > 0];
    };
    expect([seen(PEAKS), seen(MANY)]).toEqual([[1, '134px', '', '132', true], [1, '152px', '', '132', true]]);
    room = 70;
    expect([seen(PEAKS), seen(MANY)]).toEqual([[1, '47px', '', '42', false], [1, '47px', '', '42', false]]);
  } finally {
    if (tall) Object.defineProperty(HTMLElement.prototype, 'clientHeight', tall);
    else Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  }
});

test('in a card, as many bars as have room are there, and the last line says how many more there are', () => {
  const measured = HTMLElement.prototype.getBoundingClientRect;
  try {
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      return { width: 171, height: this.tagName === 'UL' ? 100 : 34 } as DOMRect;
    };
    const bars = Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, label: `Bar ${i + 1}`, value: i, tone: 'waits' as const }));
    const seen = (props: NockerlBarListProps): unknown[] => {
      const host = mount(<NockerlBarList {...props} />);
      return [host.querySelectorAll('[data-row]:not([data-away])').length, words(host, '.nk-more')];
    };
    expect([seen({ bars, height: 'fill' }), seen({ bars: bars.slice(4), height: 'fill' }), seen({ bars, height: 'fill', more: 3 })]).toEqual([[1, ['and 5 more']], [2, []], [1, ['and 8 more']]]);
    // Without `fill`, the list is as high as its rows.
    expect([seen({ bars }), seen({ bars, more: 3 }), document.querySelectorAll('.nk-bl__bar--waits').length]).toEqual([[6, []], [6, ['and 3 more']], 26]);
  } finally {
    HTMLElement.prototype.getBoundingClientRect = measured;
  }
});
