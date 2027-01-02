// NockerlCard: head, foot, flush, disclosure, href/onSelect router semantics, accessibility, and ref/passthrough.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlCard, type NockerlCardProps } from './Card.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;

afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function renderCard(props: NockerlCardProps & React.RefAttributes<HTMLElement>): Promise<HTMLElement> {
  await act(() => root?.unmount());
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(() => root!.render(<NockerlCard {...props} />));
  return host.querySelector<HTMLElement>('.nk-card')!;
}

const gear = <NockerlIcon><circle cx="12" cy="12" r="3" /></NockerlIcon>;
const refresh = <NockerlIcon><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /></NockerlIcon>;

test('without title it has no head and uses 16px card corners; with title it has a head and 12px panel corners', async () => {
  const bare = await renderCard({ children: <p>Plain body</p> });
  expect([
    bare.classList.contains('nk-surface--panel'),
    bare.classList.contains('nk-surface--l2'),
    bare.querySelectorAll('.nk-card__head').length,
    bare.querySelector('.nk-card__body')?.textContent,
  ]).toEqual([false, true, 0, 'Plain body']);

  const headed = await renderCard({
    title: 'Session settings',
    note: 'garden · main',
    icon: gear,
    count: 3,
    children: <p>Body</p>,
  });
  expect([
    headed.classList.contains('nk-surface--panel'),
    headed.querySelector('h3.nk-card__title')?.textContent,
    headed.querySelector('.nk-card__note')?.textContent,
    headed.querySelectorAll('.nk-inset--xs').length,
    headed.querySelector('.nk-badge--soft [aria-hidden="true"]')?.textContent,
    headed.querySelector('.nk-badge--soft .nk-badge__said')?.textContent,
  ]).toEqual([true, 'Session settings', 'garden · main', 1, '3', '3']);
});

test('headingLevel sets the semantic heading tag', async () => {
  const h2 = await renderCard({ title: 'Overview', headingLevel: 2, children: <p>Text</p> });
  expect([h2.querySelectorAll('h2.nk-card__title').length, h2.querySelectorAll('h3.nk-card__title').length]).toEqual([1, 0]);
  const h4 = await renderCard({ title: 'Details', headingLevel: 4, children: <p>Text</p> });
  expect(h4.querySelectorAll('h4.nk-card__title').length).toBe(1);
});

test('flush removes body padding and foot renders at the bottom', async () => {
  const card = await renderCard({
    title: 'Files',
    flush: true,
    foot: (
      <>
        <span>Unsaved changes</span>
        <NockerlButton text="Save" size="sm" />
      </>
    ),
    children: <div>Rows</div>,
  });
  expect([
    card.querySelector('.nk-card__body')?.classList.contains('nk-card__body--flush'),
    card.querySelector('.nk-card__foot')?.textContent,
  ]).toEqual([true, 'Unsaved changesSave']);
});

test('expandable card removes content and foot from the DOM when closed, and keeps actions independently clickable', async () => {
  const heard: string[] = [];
  const card = await renderCard({
    title: 'Context window',
    expandable: true,
    defaultExpanded: false,
    onExpandedChange: (next) => heard.push(next ? 'open' : 'close'),
    actions: <NockerlIconButton label="Refresh" icon={refresh} size={32} onClick={() => heard.push('refresh')} />,
    foot: <span>Footer note</span>,
    children: <p>Secret content</p>,
  });
  const toggle = card.querySelector<HTMLButtonElement>('.nk-card__toggle')!;
  expect([
    toggle.getAttribute('aria-expanded'),
    toggle.hasAttribute('aria-controls'),
    card.querySelectorAll('.nk-card__panel').length,
    card.querySelectorAll('.nk-card__foot').length,
    card.querySelectorAll('button button').length,
  ]).toEqual(['false', false, 0, 0, 0]);

  // Action button does not toggle the card.
  await act(() => card.querySelector<HTMLButtonElement>('.nk-ico')!.click());
  expect([heard, toggle.getAttribute('aria-expanded')]).toEqual([['refresh'], 'false']);

  // Toggle opens content and foot.
  await act(() => toggle.click());
  expect([
    heard,
    toggle.getAttribute('aria-expanded'),
    toggle.getAttribute('aria-controls') !== null,
    card.querySelector('.nk-card__body')?.textContent,
    card.querySelector('.nk-card__foot')?.textContent,
  ]).toEqual([['refresh', 'open'], 'true', true, 'Secret content', 'Footer note']);
});

test('href renders a real link; with onSelect only a plain click calls onSelect and calls preventDefault', async () => {
  const heard: string[] = [];
  const card = await renderCard({
    title: 'Greenhouse',
    href: '#greenhouse',
    target: '_blank',
    rel: 'noreferrer',
    onSelect: () => heard.push('select'),
    actions: <NockerlIconButton label="Refresh" icon={refresh} size={32} onClick={() => heard.push('refresh')} />,
    children: <p>Details</p>,
  });
  const link = card.querySelector<HTMLAnchorElement>('a.nk-card__cover')!;
  expect([
    link.getAttribute('href'),
    link.getAttribute('target'),
    link.getAttribute('rel'),
    card.querySelectorAll('a button').length,
  ]).toEqual(['#greenhouse', '_blank', 'noreferrer', 0]);

  const clickLink = async (keys: MouseEventInit): Promise<boolean> => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...keys });
    let prevented = false;
    window.addEventListener(
      'click',
      (e) => {
        prevented = e.defaultPrevented;
        e.preventDefault();
      },
      { once: true },
    );
    await act(() => void link.dispatchEvent(event));
    return prevented;
  };
  expect([await clickLink({}), await clickLink({ metaKey: true }), await clickLink({ ctrlKey: true })]).toEqual([true, false, false]);
  await act(() => card.querySelector<HTMLButtonElement>('.nk-ico')!.click());
  expect(heard).toEqual(['select', 'refresh']);
});

test('titleless pressable card uses ariaLabel and forwards ref, level, flat, className, style, and DOM attributes', async () => {
  let tapped = 0;
  let el: HTMLElement | null = null;
  const card = await renderCard({
    ref: (node) => {
      el = node;
    },
    level: 4,
    flat: true,
    ariaLabel: 'Open project',
    onSelect: () => {
      tapped += 1;
    },
    className: 'custom-card',
    style: { maxWidth: '300px' },
    id: 'card-root',
    children: <p>Body</p>,
  });
  const trigger = card.querySelector<HTMLButtonElement>('button.nk-card__cover')!;
  await act(() => trigger.click());
  expect([
    el === card,
    card.classList.contains('nk-surface--l4'),
    card.classList.contains('nk-surface--flat'),
    card.classList.contains('custom-card'),
    card.style.maxWidth,
    card.id,
    trigger.getAttribute('aria-label'),
    tapped,
  ]).toEqual([true, true, true, true, '300px', 'card-root', 'Open project', 1]);
});

test('empty title, note, icon, and actions render no head, line, icon well, or actions wrapper', async () => {
  for (const emptyTitle of [null, false, ''] as const) {
    const bare = await renderCard({ title: emptyTitle, expandable: true, children: <p>Only body</p> });
    expect([
      bare.classList.contains('nk-surface--panel'),
      bare.querySelectorAll('.nk-card__head').length,
      bare.querySelectorAll('.nk-card__panel--lined').length,
      bare.querySelector('.nk-card__body')?.textContent,
    ]).toEqual([false, 0, 0, 'Only body']);
  }

  const clean = await renderCard({
    title: 'Plain head',
    note: '',
    icon: false,
    actions: null,
    children: <p>Body</p>,
  });
  expect([
    clean.querySelectorAll('.nk-card__head').length,
    clean.querySelectorAll('.nk-card__note').length,
    clean.querySelectorAll('.nk-inset').length,
    clean.querySelectorAll('.nk-card__actions').length,
    clean.querySelectorAll('.nk-card__end').length,
  ]).toEqual([1, 0, 0, 0, 0]);

  const arrayEmpty = await renderCard({
    title: 'Still clean',
    note: false,
    icon: '',
    actions: [null, false, ''],
    children: <p>Body</p>,
  });
  expect([
    arrayEmpty.querySelectorAll('.nk-card__note').length,
    arrayEmpty.querySelectorAll('.nk-inset').length,
    arrayEmpty.querySelectorAll('.nk-card__actions').length,
    arrayEmpty.querySelectorAll('.nk-card__end').length,
  ]).toEqual([0, 0, 0, 0]);
});
