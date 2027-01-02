/**
 * What anything that leads to another website says: the small sign behind its words, the tab that it opens, and the words
 * that only a screen reader hears. NockerlLink has it, and the rows of a widget take it from here.
 */
import { useSyncExternalStore } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from './Icon.js';

/** A page of another site opens in a tab of its own, and that tab learns nothing about this one. */
export const OUTSIDE_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** What a screen reader hears behind the sign. It says what the small sign says. */
export const OUTSIDE_WORDS = '(opens in a new tab)';

/** A square with an arrow that leaves it at its top right. Lucide: external-link. */
export const OUTSIDE_SIGN = (
  <NockerlIcon>
    <path d="M14 5h5v5" />
    <path d="M19 5 10 14" />
    <path d="M19 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V7a1.5 1.5 0 0 1 1.5-1.5H11" />
  </NockerlIcon>
);

const noop = (): (() => void) => () => {};
const pageAddress = (): string => (typeof window === 'undefined' ? '' : (window.location?.href ?? ''));
const noPage = (): string => '';

/** The address of this page in the browser, and empty on a server so hydration matches first and corrects right after. */
export const usePageAddress = (): string => useSyncExternalStore(noop, pageAddress, noPage);

const FULL_ADDRESS = /^(?:https?:|\/\/)/i;

/**
 * Whether an address leads to another website than the page at `page`: a full `http:`, `https:` or `//` address of another
 * origin. A path, a `#`, another scheme (`mailto:`), anything invalid, and an unknown `page` on a server all return `false`.
 */
export function leadsOutside(href: string, page?: string): boolean {
  if (!page) return false;
  const raw = href.trim();
  if (!FULL_ADDRESS.test(raw)) return false;
  try {
    const here = new URL(page);
    const base = here.protocol === 'http:' || here.protocol === 'https:' ? here : 'https://nockerl.invalid';
    const target = new URL(raw, base);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return false;
    return target.origin !== here.origin;
  } catch {
    return false;
  }
}

/** LEAF: the sign of a link that leaves this site, and what a screen reader hears instead. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;
