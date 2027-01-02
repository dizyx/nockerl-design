// Behavior tests for NockerlCutCard: headings, buttons, aria-expanded, controlled/uncontrolled state, and lazy mount/unmount.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlButton } from '../primitives/Button.js';
import { NOCKERL_CUT_CARD_STYLES, NockerlCutCard, type NockerlCutPart } from './CutCard.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

const mountedRoots: (() => void)[] = [];
function mount(node: ReactNode): { host: HTMLElement; unmount: () => void } {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  const unmount = (): void => {
    act(() => root.unmount());
    host.remove();
  };
  mountedRoots.push(unmount);
  act(() => root.render(node));
  return { host, unmount };
}

afterEach(() => {
  for (const unmount of mountedRoots.splice(0)) unmount();
});

const makeParts = (onMount?: (id: string) => void, onUnmount?: (id: string) => void): NockerlCutPart[] => {
  const Body = ({ id, text }: { id: string; text: string }) => {
    useEffect(() => {
      onMount?.(id);
      return () => onUnmount?.(id);
    }, [id]);
    return (
      <div>
        <p>{text}</p>
        <NockerlButton text={`Action ${id}`} size="sm" />
      </div>
    );
  };
  return [
    { id: 'look', name: 'Appearance', sign: <svg aria-hidden="true" />, content: () => <Body id="look" text="Theme and ground" /> },
    { id: 'sounds', name: 'Sounds', sign: <svg aria-hidden="true" />, content: () => <Body id="sounds" text="Reply chimes" /> },
    { id: 'voice', name: 'Voice', sign: <svg aria-hidden="true" />, content: () => <Body id="voice" text="Backup model" /> },
  ];
};

test('renders each head as a heading with an aria-expanded button and keeps closed content unmounted', () => {
  const mounted: string[] = [];
  const { host } = mount(<NockerlCutCard parts={makeParts((id) => mounted.push(id))} />);

  const headings = [...host.querySelectorAll('h2')];
  expect(headings.map((h) => h.textContent)).toEqual(['Appearance', 'Sounds', 'Voice']);
  expect(headings.every((h) => h.querySelector('button')?.getAttribute('aria-expanded') === 'false')).toBe(true);
  expect(mounted).toEqual([]);
  expect(host.querySelectorAll('.nk-cc__rows').length).toBe(0);
  expect(host.querySelector('.nk-cc__sign')?.getAttribute('aria-hidden')).toBe('true');
  expect(NOCKERL_CUT_CARD_STYLES).toContain('var(--color-card-surface1)');
  // A filter around parts that move leaves one of them out now and then, for one frame.
  expect(NOCKERL_CUT_CARD_STYLES).not.toMatch(/filter:/);
  expect(NOCKERL_CUT_CARD_STYLES).toContain('var(--color-surface-highlight)');
});

test('supports uncontrolled open/close with defaultOpen and only mounts the open part', () => {
  const mounted: string[] = [];
  const unmounted: string[] = [];
  const origMatch = window.matchMedia;
  window.matchMedia = (() => ({ matches: true }) as MediaQueryList) as typeof window.matchMedia;
  try {
    const { host } = mount(
      <NockerlCutCard
        parts={makeParts((id) => mounted.push(id), (id) => unmounted.push(id))}
        defaultOpen="sounds"
        headingLevel={3}
      />,
    );
    expect([...host.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Appearance', 'Sounds', 'Voice']);
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.nk-cc__head')];
    expect(buttons.map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'true', 'false']);
    expect(host.textContent).toContain('Reply chimes');
    expect(host.textContent).not.toContain('Backup model');
    expect(mounted).toEqual(['sounds']);

    // Clicking Voice closes Sounds and unmounts it.
    act(() => buttons[2]!.click());
    expect(buttons.map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true']);
    expect(host.textContent).toContain('Backup model');
    expect(host.textContent).not.toContain('Reply chimes');
    expect(unmounted).toEqual(['sounds']);

    // Clicking the open part closes it.
    act(() => buttons[2]!.click());
    expect(buttons.map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false']);
    expect(host.querySelectorAll('.nk-cc__rows').length).toBe(0);
  } finally {
    window.matchMedia = origMatch;
  }
});

test('supports controlled open and onOpenChange', () => {
  const calls: (string | null)[] = [];
  function Host() {
    const [open, setOpen] = useState<string | null>('look');
    return (
      <NockerlCutCard
        parts={makeParts()}
        open={open}
        onOpenChange={(next) => {
          calls.push(next);
          setOpen(next);
        }}
      />
    );
  }
  const { host } = mount(<Host />);
  const buttons = [...host.querySelectorAll<HTMLButtonElement>('.nk-cc__head')];
  expect(host.textContent).toContain('Theme and ground');
  act(() => buttons[1]!.click());
  expect(calls).toEqual(['sounds']);
  expect(buttons[1]!.getAttribute('aria-expanded')).toBe('true');
  act(() => buttons[1]!.click());
  expect(calls).toEqual(['sounds', null]);
});
