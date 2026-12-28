/**
 * values.tsx: a page with one list of facts, as wide as a test wants it. values.browser.ts says which.
 */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlAvatar, NockerlBadge, NockerlKeyValue, NockerlLink, type NockerlKeyValueItem, type NockerlKeyValueProps } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
/** Values that are more than a text, by name. */
const OWN: Record<string, ReactNode> = {
  avatar: (
    <>
      <NockerlAvatar name="Ada Lovelace" size="xs" /> Ada Lovelace
    </>
  ),
  badge: <NockerlBadge label="Running" tone="success" />,
  link: <NockerlLink href="#repository">dizyx/nockerl-design</NockerlLink>,
};
export type Fact = NockerlKeyValueItem & { own?: string };
let shown = 0;

/** Shows a new list that is so many pixels wide. */
async function show(width: number, items: Fact[], props: Omit<NockerlKeyValueProps, 'items'> = {}): Promise<void> {
  await fonts;
  shown++;
  flushSync(() => root.render(<NockerlKeyValue key={shown} {...props} items={items.map(({ own, ...item }) => (own ? { ...item, value: OWN[own] } : item))} />));
  await resize(width);
}

/** The same list in another width. */
async function resize(width: number): Promise<void> {
  document.querySelector<HTMLElement>('.nk-kv')!.style.width = `${width}px`;
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

Object.assign(globalThis, { show, resize });
