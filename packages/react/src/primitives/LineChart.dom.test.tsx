// Numbers that are drawn: a screen reader hears each of them, and pointing at one shows it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlBarChart } from './BarChart.js';
import { NockerlLineChart } from './LineChart.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(element: React.ReactElement): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.firstElementChild as HTMLElement;
}
const SERIES = [{ key: 'l', label: 'Large', color: 'red', data: [4, 9] }, { key: 's', label: 'Small', color: 'blue', data: [2, 3] }];
const ticks = (chart: HTMLElement): (string | null)[] => [...chart.querySelectorAll('.nk-plot__tick--y')].map((tick) => tick.textContent);

test('a screen reader hears every value of a chart', async () => {
  const lines = await draw(<NockerlLineChart series={SERIES} xLabels={['Mon', 'Tue']} valuePrefix="$" />);
  expect(lines.querySelector('svg')!.getAttribute('aria-label')).toBe('Line chart. Large: Mon $4, Tue $9. Small: Mon $2, Tue $3');
  const bars = await draw(<NockerlBarChart bars={[{ label: 'Mon', value: 4, color: 'red' }, { label: 'Tue', value: 9, color: 'red' }]} valueFormat={(value) => `${value} h`} />);
  expect([bars.getAttribute('role'), bars.getAttribute('aria-label'), bars.textContent]).toEqual(['img', 'Bar chart. Mon: 4 h, Tue: 9 h.', '4 hMon9 hTue']);
  expect((await draw(<NockerlBarChart bars={[]} ariaLabel="Nothing yet" />)).getAttribute('aria-label')).toBe('Nothing yet');
});

test('the scale has room above the largest value, or goes as far as it is told', async () => {
  expect(ticks(await draw(<NockerlLineChart series={SERIES} xLabels={['Mon', 'Tue']} />))).toEqual(['0', '8', '15']);
  expect(ticks(await draw(<NockerlLineChart series={SERIES} xLabels={['Mon', 'Tue']} yMax={40} />))).toEqual(['0', '20', '40']);
  expect(ticks(await draw(<NockerlLineChart series={SERIES} xLabels={['Mon', 'Tue']} yTicks={[0, 9]} />))).toEqual(['0', '9']);
});

test('pointing at a value, or going there with Tab, shows all values of that day, until one leaves', async () => {
  const chart = await draw(<NockerlLineChart series={SERIES} xLabels={['Mon', 'Tue']} />);
  const points = [...chart.querySelectorAll<SVGGElement>('.nk-pt')];
  expect([points.map((point) => point.getAttribute('aria-label')), chart.querySelectorAll('[role=status]').length]).toEqual([['Large, Mon: 4', 'Large, Tue: 9', 'Small, Mon: 2', 'Small, Tue: 3'], 0]);
  const shown = (): string | undefined => chart.querySelector('[role=status]')?.textContent;
  await act(() => void points[1]!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })));
  expect(shown()).toBe('TueLarge9Small3');
  await act(() => void points[1]!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })));
  expect(shown()).toBeUndefined();
  await act(() => void points[2]!.dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
  expect([shown(), points[2]!.getAttribute('aria-describedby') === chart.querySelector('[role=status]')!.id]).toEqual(['MonLarge4Small2', true]);
});
