// Fields that open something below themselves: one at a time, what a screen reader hears, and where the keys are afterwards. How it moves is in pictures/opens.browser.ts.
import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlOpeningFields, type NockerlOpeningField } from './OpeningFields.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
/** The pictures that the screen still has to draw. */
let pictures: FrameRequestCallback[] = [];
beforeEach(() => {
  pictures = [];
  spyOn(window, 'requestAnimationFrame').mockImplementation((draw) => pictures.push(draw));
});
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
  mock.restore();
});

async function show(first: string | null = null) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: (string | null)[] = [];
  function Fields() {
    const [open, setOpen] = useState(first);
    const turn = (id: string | null): void => (heard.push(id), setOpen(id));
    const fields: NockerlOpeningField[] = [
      { id: 'model', label: 'Model', value: 'Opus 5.6', content: <NockerlButton text="Opus 5.5" onClick={() => turn(null)} /> },
      { id: 'sampling', label: 'Sampling', content: <p>Seven numbers</p> },
    ];
    return <NockerlOpeningFields fields={fields} open={open} onOpenChange={turn} />;
  }
  await act(() => root!.render(<Fields />));
  const field = (words: string) => [...host.querySelectorAll<HTMLElement>('.nk-of__field')].find((one) => one.textContent === words)!;
  /** Which ones are there, and whether somebody can use them. */
  const below = () => [...host.querySelectorAll('.nk-of__below')].map((one) => `${one.getAttribute('aria-label')}${one.hasAttribute('inert') ? ', closing' : ''}`);
  const settle = (): Promise<void> =>
    act(() => {
      for (let now = 0; pictures.length > 0; now += 16) pictures.shift()!(now);
    });
  return { host, heard, field, below, settle };
}

test('one is open at a time, and what is closed is not there', async () => {
  const { heard, field, below, settle } = await show();
  expect(below()).toEqual([]);
  await act(() => field('Opus 5.6').click());
  expect(below()).toEqual(['Model']);
  await act(() => field('Sampling').click());
  expect(below()).toEqual(['Model, closing', 'Sampling']);
  await settle();
  expect(below()).toEqual(['Sampling']);
  await act(() => field('Sampling').click());
  await settle();
  expect([heard, below()]).toEqual([['model', 'sampling', null], []]);
});

test('a screen reader hears what the field is, what is set there, and whether it is open', async () => {
  const { host, field } = await show('model');
  const says = (words: string) => ['aria-label', 'aria-expanded'].map((what) => field(words).getAttribute(what));
  expect([says('Opus 5.6'), says('Sampling')]).toEqual([['Model, Opus 5.6', 'true'], [null, 'false']]);
  expect(host.querySelector(`[id="${field('Opus 5.6').getAttribute('aria-controls')}"]`)!.textContent).toBe('Opus 5.5');
  expect(field('Sampling').hasAttribute('aria-controls')).toBe(false);
});

test('whoever has chosen something in it is on the field again', async () => {
  const { host, field, below, settle } = await show('model');
  const inside = host.querySelector<HTMLElement>('.nk-of__below button')!;
  inside.focus();
  await act(() => inside.click());
  await settle();
  expect([below().length, document.activeElement === field('Opus 5.6')]).toEqual([0, true]);
});
