/**
 * HeadSearch is the search in the head of something: a magnifier at its end goes to its beginning and gets cyan, a field takes the place of everything else,
 * and an x ends it again. The inbox and the head of a page have the same one. It is an inner part, and it is not published.
 *
 * The head has a place for it, with a `position` and five values: `--nk-hs-start` is where its magnifier begins, `--nk-hs-end` how much is free behind its x,
 * and `--nk-hs-top` how far down both are. `--nk-hs-ink` is the color of what somebody types, and `--nk-hs-muted` the one of the signs.
 *
 * Lucide: search.
 */
import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useFollows } from '../follows.js';
import { isEscape, spendEscape } from '../layers.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { SLIDES } from '../slides.js';
import { rises } from '../spring.js';

/** A finger has this much, and the magnifier in it is so large. */
const BUTTON = 44;
const MAGNIFIER = 21;

export const HEAD_SEARCH_STYLES = `
.nk-hs__sign.nk-ico { position: absolute; inset-block-start: var(--nk-hs-top); color: var(--nk-hs-muted); }
.nk-hs__sign.nk-ico svg { width: 22px; height: 22px; stroke-width: 1.5; }
.nk-hs__sign.nk-hs__find svg { width: ${MAGNIFIER}px; height: ${MAGNIFIER}px; }
/* Its words begin 12 behind the magnifier. */
.nk-hs__field { box-sizing: border-box; position: absolute; inset-block-start: var(--nk-hs-top); inset-inline: calc(var(--nk-hs-start) + ${MAGNIFIER}px + var(--space-3)) calc(var(--nk-hs-end) + ${BUTTON}px); width: auto; min-width: 0; height: ${BUTTON}px; margin: 0; padding: 0; border: 0; border-radius: 0; outline: 0; background: transparent; appearance: none;
  color: var(--nk-hs-ink); caret-color: var(--color-accent-primary); font: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-28) var(--font-family-sans); letter-spacing: normal; }
.nk-hs__field::-webkit-search-cancel-button, .nk-hs__field::-webkit-search-decoration { display: none; }
`;

type Search = string | undefined;
type OnSearch = ((search: Search) => void) | undefined;

const FIND = (
  <NockerlIcon>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.34-4.34" />
  </NockerlIcon>
);

export interface HeadSearchMove {
  isSearching: boolean;
  /** 0 is a head as it always is, and 1 is one with the field. */
  at: number;
  /** For everything that stands where the field comes. */
  rest: { style?: CSSProperties | undefined; inert?: boolean | undefined };
}

/** How far the search has come. The rest of the head fades, and nobody reaches it any more. */
export function useHeadSearch(search: Search): HeadSearchMove {
  const isSearching = search !== undefined;
  const { at = 0 } = useFollows({ at: { at: isSearching ? 1 : 0 } }, SLIDES, { pixels: 1600 });
  return { isSearching, at, rest: isSearching || at > 0 ? { style: { opacity: 1 - rises(at, 0, 0.5) }, inert: isSearching } : {} };
}

/** Escape ends the search, and nobody further out hears it. */
export function endsSearch(event: KeyboardEvent<HTMLElement>, search: Search, onSearch: OnSearch): void {
  if (search === undefined || !isEscape(event.nativeEvent)) return;
  spendEscape(event);
  onSearch?.(undefined);
}

export interface HeadSearchProps {
  /** All of the head. Whoever is in it when the search ends is at the magnifier then. */
  head: RefObject<HTMLElement | null>;
  move: HeadSearchMove;
  search: Search;
  onSearch: OnSearch;
  /** What a screen reader calls the magnifier and the field. */
  label: string;
  /** From the beginning of the magnifier to the end of what it lies in, as long as nobody searches. */
  beside?: number | undefined;
  /** The x of the head itself. While somebody searches, it only ends the search. */
  onClose?: (() => void) | undefined;
  closeLabel?: string | undefined;
  /** What stands behind the magnifier. */
  children?: ReactNode;
}

export function HeadSearch({ head, move: { isSearching, at }, search, onSearch, label, beside = BUTTON, onClose, closeLabel = 'Close', children }: HeadSearchProps) {
  const field = useRef<HTMLInputElement>(null);
  const magnifier = useRef<HTMLButtonElement>(null);
  const was = useRef(isSearching);
  useLayoutEffect(() => {
    if (was.current === isSearching) return;
    was.current = isSearching;
    if (isSearching) field.current?.focus({ preventScroll: true });
    // Whoever has gone somewhere else in between stays there.
    else if (!document.activeElement || document.activeElement === document.body || head.current?.contains(document.activeElement)) magnifier.current?.focus({ preventScroll: true });
  }, [isSearching, head]);

  const words = rises(at, 0.3, 1);
  const isThere = isSearching || at > 0;
  return (
    <>
      {isThere && (
        <input
          ref={field} className="nk-hs__field" type="search" aria-label={label} enterKeyHint="search" autoComplete="off" spellCheck={false}
          value={search ?? ''} onChange={(event) => onSearch?.(event.target.value)} inert={!isSearching} style={{ opacity: words }}
        />
      )}
      {onSearch && (
        <NockerlIconButton
          ref={magnifier} icon={FIND} label={label} size={BUTTON} className="nk-hs__sign nk-hs__find" inert={isSearching} onClick={() => onSearch('')}
          style={{
            insetInlineStart: `calc(${1 - at} * (100% - ${beside}px) + ${at} * (var(--nk-hs-start) - ${(BUTTON - MAGNIFIER) / 2}px))`,
            color: at > 0 ? `color-mix(in srgb, var(--color-accent-primary) ${Math.round(100 * rises(at))}%, var(--nk-hs-muted))` : undefined,
          }}
        />
      )}
      {children}
      {(onClose || isThere) && (
        <NockerlIconButton
          icon={<NockerlIcon name="x" />} label={isSearching ? 'Close the search' : closeLabel} size={BUTTON} className="nk-hs__sign"
          style={{ insetInlineEnd: 'var(--nk-hs-end)', opacity: onClose ? undefined : words }} inert={!onClose && !isSearching} onClick={() => (isSearching ? onSearch?.(undefined) : onClose?.())}
        />
      )}
      <ComponentStyles name="head-search" css={HEAD_SEARCH_STYLES} />
    </>
  );
}

/** CONTAINER of the buttons behind its magnifier. OWNS: the field, which has no edge and no ground. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['input'] } satisfies ComposeContract;

export default HeadSearch;
