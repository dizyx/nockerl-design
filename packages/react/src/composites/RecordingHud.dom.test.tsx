// What the pill of a recording shows in each phase, and what somebody hears of it. How it gets wider and narrower is in pictures/recording.browser.ts, and how
// it looks is in the pictures.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ANNOUNCEMENTS } from '../announce.js';
import { barHeight, NockerlRecordingHud, type NockerlRecordingHudProps } from './RecordingHud.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(first: NockerlRecordingHudProps = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: NockerlRecordingHudProps): Promise<void> => act(() => root!.render(<NockerlRecordingHud {...props} />));
  await render(first);
  const pill = (): HTMLElement => host.querySelector('.nk-hud')!;
  return {
    host,
    render,
    pill,
    /** The words that one sees, and how many bars. */
    seen: (): string => [...pill().querySelectorAll('.nk-hud__content span:not(:has(*))')].map((one) => one.textContent).filter(Boolean).join(' '),
    bars: (): number => pill().querySelectorAll('.nk-hud__bars rect').length,
    has: (what: string): boolean => pill().querySelector(what) !== null,
    button: (): HTMLButtonElement | null => pill().querySelector('button'),
  };
}
/** What was read out since the last time. */
const heard = (): (string | null)[] => {
  const all = [...document.querySelectorAll(`#${ANNOUNCEMENTS} > *`)];
  const words = all.map((one) => one.textContent);
  for (const one of all) one.remove();
  return words;
};
const LEVELS = [0.2, 0.4, 0.6, 0.4, 0.2];

test('while somebody speaks it has a red dot, the time and a bar for each value, and while it is paused also the word for it', async () => {
  const { seen, bars, has, render, pill } = await show({ elapsedLabel: '0:12', amplitudes: LEVELS });
  expect([seen(), bars(), has('.nk-hud__dot'), pill().classList.contains('nk-hud--recording')]).toEqual(['0:12', 5, true, true]);
  await render({ phase: 'paused', elapsedLabel: '0:12', amplitudes: LEVELS });
  expect([seen(), bars(), has('.nk-hud__dot')]).toEqual(['0:12 Paused', 5, true]);
  await render({ phase: 'recording' });
  expect([seen(), bars(), has('.nk-hud__bars'), has('.nk-hud__time')]).toEqual(['', 0, false, false]);
});

test('after that there is no time any more, only a sign and what became of it', async () => {
  const { seen, has, render, pill } = await show({ phase: 'transcribing', elapsedLabel: '0:12', amplitudes: LEVELS });
  expect([seen(), has('.nk-spin'), has('.nk-hud__time'), has('.nk-hud__bars'), has('.nk-hud__dot')]).toEqual(['Transcribing…', true, false, false, false]);
  /** The first line of the sign. */
  const sign = (): string => pill().querySelector('.nk-hud__end > svg')!.innerHTML;
  await render({ phase: 'result' });
  const [pasted, itsSign] = [seen(), sign()];
  await render({ phase: 'result', pasted: false });
  expect([pasted, seen(), itsSign === sign()]).toEqual(['Pasted', 'Copied', true]);
  await render({ phase: 'error', errorMessage: 'No microphone' });
  expect([seen(), itsSign === sign(), pill().classList.contains('nk-hud--error')]).toEqual(['No microphone', false, true]);
});

test('every word in it can be another one', async () => {
  const words = { pausedLabel: 'Waits', transcribingLabel: 'Writes it down', resultPastedLabel: 'In the field', resultCopiedLabel: 'In the clipboard', cancelLabel: 'Throw away', onCancel: () => {} };
  const { seen, render, button } = await show({ ...words, phase: 'paused' });
  const all = [seen()];
  for (const more of [{ phase: 'transcribing' }, { phase: 'result' }, { phase: 'result', pasted: false }] as const) {
    await render({ ...words, ...more });
    all.push(seen());
  }
  expect([...all, button()!.textContent!.includes('Throw away')]).toEqual(['Waits', 'Writes it down', 'In the field', 'In the clipboard', true]);
});

test('a screen reader hears each phase once, and never the seconds. Whoever looks at the pill finds them', async () => {
  const { render, pill } = await show({ elapsedLabel: '0:01' });
  const name = (): string | null => pill().getAttribute('aria-label');
  expect([heard(), name()]).toEqual([['Recording'], 'Recording, 0:01']);
  await render({ elapsedLabel: '0:02', amplitudes: LEVELS });
  expect([heard(), name()]).toEqual([[], 'Recording, 0:02']);
  await render({ phase: 'paused', elapsedLabel: '0:02' });
  expect([heard(), name()]).toEqual([['Paused'], 'Paused, 0:02']);
  await render({ phase: 'transcribing', elapsedLabel: '0:02' });
  expect([heard(), name()]).toEqual([['Transcribing…'], 'Transcribing…']);
  await render({ phase: 'error', errorMessage: 'No microphone' });
  expect([heard(), name()]).toEqual([['Error: No microphone'], 'Error: No microphone']);
  // It hears nothing twice, because the letters in the pill are only for the eye.
  expect([...pill().querySelectorAll('.nk-hud__mark, .nk-hud__content')].map((one) => one.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
});

test('the sign at the start is the logo of Nockerl or another one, and without it the line behind it goes, too', async () => {
  const { has, render, pill } = await show();
  expect([has('.nk-hud__mark svg'), has('.nk-hud__rule')]).toEqual([true, true]);
  await render({ mark: <i>mine</i> });
  expect([pill().querySelector('.nk-hud__mark')!.innerHTML, has('.nk-hud__rule')]).toEqual(['<i>mine</i>', true]);
  await render({ showBrand: false });
  expect([has('.nk-hud__mark'), has('.nk-hud__rule')]).toEqual([false, false]);
});

test('there is a button only when somebody can cancel, and it has its own name', async () => {
  let cancelled = 0;
  const { button, render } = await show();
  expect(button() === null).toBe(true);
  await render({ onCancel: () => cancelled++ });
  await act(() => button()!.click());
  expect([button()!.textContent!.startsWith('Cancel'), cancelled]).toEqual([true, 1]);
});

test('a bar goes up with how loud it is for an ear, one sees a little of it in silence, and nothing gets higher than the row', () => {
  expect([0, 0.0001, 0.01, 0.1, 0.5, 1].map((level) => Math.round(barHeight(level) * 10) / 10)).toEqual([1.6, 2.8, 11.1, 15.6, 18.7, 20]);
  expect([-3, 7].map(barHeight)).toEqual([1.6, 20]);
});

test('its ref is the pill, it takes a class and everything else for it, and an app can say it in its own words', async () => {
  const ref = React.createRef<HTMLDivElement>();
  const { pill } = await show({ ref, className: 'mine', id: 'hud', 'aria-label': 'Something is recorded' } as NockerlRecordingHudProps);
  expect([ref.current === pill(), pill().className, pill().id, pill().getAttribute('aria-label')]).toEqual([true, 'nk-hud nk-hud--recording mine', 'hud', 'Something is recorded']);
});

test('letters that nobody sees have their label in an error, too', async () => {
  const { has } = await show({ phase: 'error', errorMessage: `No${String.fromCodePoint(0x202e)}microphone` });
  expect(has('.nk-unseen')).toBe(true);
});
