// A divider keeps what an app gives it, also with a word in it. With a label it lost the id, the ref and everything else.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlDivider, type NockerlDividerProps } from './Divider.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const KINDS: [string, NockerlDividerProps][] = [['only a line', {}], ['with a word', { label: 'or' }], ['as a heading', { label: 'Sessions', sectionLabel: true }]];
test.each(KINDS)('%s: the id, the ref and what a screen reader gets arrive at the outer element', async (_name, props) => {
  const host = document.body.appendChild(document.createElement('div'));
  const ref = React.createRef<HTMLHRElement>();
  let clicks = 0;
  root = createRoot(host);
  await act(() =>
    root!.render(
      <NockerlDivider {...props} ref={ref} id="line" aria-hidden data-test="1" className="own" style={{ opacity: 0.5 }} onClick={() => (clicks += 1)} />,
    ),
  );
  const outer = host.querySelector<HTMLElement>('#line')!;
  expect(outer.parentElement === host).toBe(true);
  expect(ref.current === outer).toBe(true);
  expect([outer.getAttribute('aria-hidden'), outer.dataset['test'], outer.classList.contains('own'), outer.style.opacity]).toEqual(['true', '1', true, '0.5']);
  outer.click();
  expect(clicks).toBe(1);
});

test('a heading names what follows it', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlDivider label="Sessions" sectionLabel id="sessions" />));
  expect(document.getElementById('sessions')?.querySelector('.nk-dv-labeled__lbl')?.textContent).toBe('Sessions');
});
