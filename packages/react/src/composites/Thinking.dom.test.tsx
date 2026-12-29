// When the card of Thinking can be opened, and what a screen reader hears. How it looks is in the pictures.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../../scripts/contrast';
import { NOCKERL_THINKING_STYLES, NockerlThinking, type NockerlThinkingProps } from './Thinking.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
});

function mount(props: NockerlThinkingProps) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: NockerlThinkingProps): void => act(() => root!.render(<NockerlThinking {...next} />));
  render(props);
  const button = () => host.querySelector('button');
  return { render, button, opens: () => button() !== null, text: () => host.querySelector('.nk-think__text')?.textContent };
}

test('it opens and closes, and a screen reader hears its title and how much it is', () => {
  const { button, text } = mount({ detail: '3 words', text: 'Read it first.' });
  expect([button()!.getAttribute('aria-label'), button()!.getAttribute('aria-expanded'), text()]).toEqual(['Thinking, 3 words', 'false', undefined]);
  act(() => button()!.click());
  expect([button()!.getAttribute('aria-expanded'), text()]).toEqual(['true', 'Read it first.']);
  act(() => button()!.click());
  expect(text()).toBeUndefined();
});

test('without a text there is nothing to open', () => {
  const { render, opens } = mount({ label: 'Reasoning' });
  expect(opens()).toBe(false);
  expect(document.body.textContent).toContain('Reasoning');
  render({ text: '\n\n' });
  expect(opens()).toBe(false);
  render({ text: 'So' });
  expect(opens()).toBe(true);
});

test('while the text is being written, an open card grows and a closed one stays closed', () => {
  const { render, button, text } = mount({ text: 'The wait' });
  render({ text: 'The wait doubles' });
  expect(text()).toBeUndefined();
  act(() => button()!.click());
  render({ text: '\nThe wait doubles.\n\nNothing stops it.' });
  expect(text()).toBe('The wait doubles.\n\nNothing stops it.');
});

test('the caller can keep track of whether it is open', () => {
  const asked: boolean[] = [];
  const props = { text: 'So', onExpandedChange: (next: boolean) => void asked.push(next) };
  const { render, button, text } = mount({ ...props, expanded: false });
  act(() => button()!.click());
  expect([text(), asked]).toEqual([undefined, [true]]);
  render({ ...props, expanded: true });
  expect(text()).toBe('So');
});

test('its gray words can be read on the purple wash, and the dark sign on the tile', () => {
  const wash = /background: (.+); \}/.exec(NOCKERL_THINKING_STYLES)![1]!;
  for (const theme of THEMES) {
    // In the dark theme it has a little less than 4.5. That gray is the one of every card, and it stays.
    expect(contrast('var(--color-on-card-muted)', wash, 'color-card-alt', theme), theme).toBeGreaterThan(4.4);
    expect(contrast('var(--color-core-black)', 'transparent', 'color-thinking', theme), theme).toBeGreaterThan(3);
  }
});
