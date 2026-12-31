// The two small graphs: what they say, what a screen reader hears, and when the peaks rise.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlBarList, type NockerlBarListProps } from './BarList.js';
import { NockerlPeakChart, type NockerlPeakChartProps } from './PeakChart.js';

let root: Root | undefined;
let see: (() => void)[] = [];
const kept = { looks: globalThis.IntersectionObserver, wide: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth') };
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
  if (kept.wide) Object.defineProperty(HTMLElement.prototype, 'clientWidth', kept.wide);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
});

function mount(element: React.ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}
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

test('up to ten have their name and their number, more have the first and the last name and the largest number, and a small one has no words', () => {
  const seen = (props: NockerlPeakChartProps): string[][] => {
    const host = mount(<NockerlPeakChart {...props} />);
    return [words(host, '.nk-pkc__names > span'), words(host, '.nk-pkc__value')];
  };
  expect(seen({ peaks: PEAKS })).toEqual([['High', 'Medium', 'None'], ['1,041', '93', '0']]);
  expect(seen({ peaks: MANY })).toEqual([['Day 1', 'Day 11'], ['99']]);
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
  const heights = (): string[] => [...host.querySelectorAll<HTMLElement>('.nk-pkc__value')].map((one) => one.style.bottom);
  const path = (): string => host.querySelector('path')!.getAttribute('d')!;
  expect([heights(), path()]).toEqual([['7px', '7px', '7px'], 'M0 132L200 132']);
  act(() => see[0]!());
  await act(() => new Promise((done) => setTimeout(done, 1200)));
  expect([heights()[0], heights()[2], path().split('L').length]).toEqual(['121px', '7px', 6]);
});
