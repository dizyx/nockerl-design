// What runs and what has finished: a row for each, a tile for each computer, and the line below a chat.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlClusterGrid } from './ClusterGrid.js';
import { NockerlDevStatusBar, NockerlDevStatusSegment } from './DevStatusBar.js';
import { NockerlJobRow, type NockerlJobRowProps } from './JobRow.js';
import { NockerlNodeCell } from './NodeCell.js';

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

test('a click opens a job, unless it is off', async () => {
  let clicks = 0;
  const onSelect = (): void => void (clicks += 1);
  const button = async (job: React.ReactElement): Promise<HTMLElement> => (await draw(job)).querySelector('button')!;
  const row = await button(<NockerlJobRow title="Build" state="success" onSelect={onSelect} dateTime="2026-12-28T20:00" time="2m" />);
  await act(() => row.click());
  expect([clicks, row.tagName, row.title, row.textContent]).toEqual([1, 'BUTTON', '2026-12-28T20:00', 'Build2m']);
  const off = await button(<NockerlJobRow title="Build" state="success" onSelect={onSelect} disabled />);
  await act(() => off.click());
  expect(clicks).toBe(1);
  // Without a click it only says how it is going.
  expect((await draw(<NockerlJobRow title="Build" state="success" />)).querySelectorAll('button').length).toBe(0);
});

test('one that runs has a ring that turns, one that waits a clock or a hand, and one that is through its sign', async () => {
  const signs = async (state: NockerlJobRowProps['state']): Promise<string> => {
    const row = await draw(<NockerlJobRow title="Build" state={state} />);
    return row.querySelector('.nk-spin') ? 'ring' : row.querySelector('.nk-jr__queued') ? 'clock' : row.querySelector('.nk-jr__asks') ? 'hand' : row.querySelector('.nk-li__ico svg') ? 'sign' : 'nothing';
  };
  expect([await signs('running'), await signs('queued'), await signs('needsAnswer'), await signs('success'), await signs('warning'), await signs('error')]).toEqual(['ring', 'clock', 'hand', 'sign', 'sign', 'sign']);
});

test('the number only stands there until somebody has read it, and a screen reader hears what it counts', async () => {
  const badge = (await draw(<NockerlJobRow title="Tests" state="error" count={2} unread />)).querySelector('.nk-badge')!;
  expect([badge.querySelector('[aria-hidden]')!.textContent, badge.querySelector('.nk-badge__said')!.textContent]).toEqual(['2', '2 messages']);
  expect((await draw(<NockerlJobRow title="Tests" state="error" count={2} />)).querySelectorAll('.nk-badge').length).toBe(0);
});

test('a computer says how it is, and its bars turn yellow and red the fuller they are', async () => {
  const metrics = [0.5, 0.6, 0.85].map((ratio) => ({ label: `At ${ratio}`, value: `${ratio * 100} %`, ratio }));
  const grid = await draw(
    <NockerlClusterGrid>
      <NockerlNodeCell name="node-1" status="warning" statusLabel="slow" badge="head" metrics={metrics} footer="Since 4 days" />
    </NockerlClusterGrid>,
  );
  expect([grid.getAttribute('role'), grid.getAttribute('aria-label')]).toEqual(['group', 'Cluster status']);
  expect(grid.textContent).toBe('node-1slowheadAt 0.550 %At 0.660 %At 0.8585 %Since 4 days');
  expect([...grid.querySelectorAll<HTMLElement>('.nk-pb-fill')].map((bar) => [bar.style.width, bar.style.getPropertyValue('--fill').match(/accent|warning|error/)![0]])).toEqual([['50%', 'accent'], ['60%', 'warning'], ['85%', 'error']]);
});

test('a trend takes the place of the bar', async () => {
  const cell = await draw(<NockerlNodeCell name="node-1" status="success" metrics={[{ label: 'Load', value: '12', series: [1, 5, 3], ratio: 0.5 }]} />);
  expect([cell.querySelectorAll('.nk-nc__spark').length, cell.querySelectorAll('.nk-pb-fill').length]).toEqual([1, 0]);
});

test('a screen reader hears each thing about a computer once, in words', async () => {
  const cell = await draw(<NockerlNodeCell name="node-1" status="warning" statusLabel="slow" metrics={[{ label: 'Load', value: '12', series: [1, 5, 3] }, { label: 'Memory', value: '50 %', ratio: 0.5 }]} />);
  // The dot, the small chart and the bar show what the words beside them say.
  for (const drawn of ['.nk-sd', '.nk-nc__spark', '.nk-pb-track']) expect([drawn, cell.querySelector(drawn)?.getAttribute('aria-hidden')]).toEqual([drawn, 'true']);
  expect(cell.querySelectorAll('[role], [aria-label]').length).toBe(0);
});

test('a piece of the line below says other words when it has some, and the line says what it is', async () => {
  const bar = await draw(<NockerlDevStatusBar start={<NockerlDevStatusSegment label="2" ariaLabel="2 problems" />} />);
  expect([bar.getAttribute('role'), bar.getAttribute('aria-label')]).toEqual(['group', 'Status bar']);
  const piece = bar.querySelector('.nk-dsb__seg')!;
  expect([piece.getAttribute('role'), piece.getAttribute('aria-label')]).toEqual(['img', '2 problems']);
});

test('a piece of the line below is a button only when it does something', async () => {
  let clicks = 0;
  const bar = await draw(
    <NockerlDevStatusBar start={<NockerlDevStatusSegment label="main" onSelect={() => (clicks += 1)} />} end={<NockerlDevStatusSegment label="Connected" dot="success" kbd={['K']} />} />,
  );
  const [does, says] = [...bar.querySelectorAll<HTMLElement>('.nk-dsb__seg')];
  await act(() => does!.click());
  expect([clicks, does!.tagName, does!.getAttribute('aria-label'), says!.tagName, says!.querySelector('[role=img]')!.getAttribute('aria-label'), says!.textContent]).toEqual([1, 'BUTTON', 'main', 'SPAN', 'success', 'ConnectedK']);
});
