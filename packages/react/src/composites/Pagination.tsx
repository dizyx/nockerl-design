/**
 * NockerlPagination: the Tier-3 numeric page-navigation primitive. ONE home for the windowed
 * page bar the dashboard + any list endpoint needs, so page navigation can never drift.
 * It COMPOSES the real controls: NockerlIconButton (prev/next) and NockerlButton (page cells). The rows-per-page Select + the "showing X-Y of Z"
 * summary stay with the consumer (they speak the limit/offset/total vocabulary the apps
 * use); NockerlPagination owns only the control row.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - every cell is the house control (12px radius, static fill, flash-free feedback).
 *     It is a NockerlButton, so that rule lives in ONE place.
 *   - the CURRENT page has the outline of whatever is chosen, cyan words and aria-current="page". Nothing
 *     happens when somebody presses it, but it keeps the focus; prev/next disable at the bounds (still SEEN).
 *   - ellipsis is a non-interactive truncation gap, never a button.
 *   - focus is an OUTLINE ring (from the composed NockerlButton/NockerlIconButton).
 *
 * Variants: 'numbered' (prev + windowed cells + next) · 'compact' ("Page X of Y" between
 * prev/next) · 'prev-next' (a labelled Prev/Next pair). ArrowLeft/Right + Home/End move a
 * page while the bar is focused.
 */
import { forwardRef, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent } from 'react';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export type NockerlPaginationVariant = 'numbered' | 'compact' | 'prev-next';
export type NockerlPaginationTone = 'accent' | 'neutral';

const IconPrev = <NockerlIcon path="m15 6-6 6 6 6" />;
const IconNext = <NockerlIcon path="m9 6 6 6-6 6" />;

export interface NockerlPaginationProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  /** The current page. The first one is 1. */
  page: number;
  /** How many pages there are. */
  pageCount: number;
  /** Called with the number of the page that somebody wants. */
  onChange: (page: number) => void;
  /** `numbered` has a button for each page. `compact` says "Page 3 of 12" between two arrows, and `prev-next` has two buttons with words. */
  variant?: NockerlPaginationVariant | undefined;
  /** With `numbered`: how many pages stand at each side of the current one. What is left out becomes "…". */
  siblings?: number | undefined;
  /** With `compact`: `neutral` has the color of any other text, and `accent` makes all of the words cyan. */
  tone?: NockerlPaginationTone | undefined;
  /** What it is, for a screen reader. */
  label?: string | undefined;
}

export const NOCKERL_PAGINATION_STYLES = `
.nk-pg { display: inline-flex; align-items: center; flex-wrap: wrap; gap: var(--space-1); }
.nk-pg__list { display: flex; align-items: center; gap: var(--space-1); list-style: none; margin: 0; padding: 0; }
/* the composed page-cell NockerlButton, constrained to an equal square cell (tabular digits). */
.nk-pg__cell.nk-btn { min-width: var(--space-10); padding-inline: var(--space-2); font-variant-numeric: tabular-nums; }
/* the open page: chosen is an outline and cyan words, never a fill. */
.nk-pg__cell--open.nk-btn, .nk-pg__cell--open.nk-btn:is(:hover, :active):not(:disabled) { background: none; color: var(--color-accent-primary); border-color: color-mix(in srgb, var(--color-accent-primary) 45%, transparent); transform: none; cursor: default; }
/* ellipsis, a non-interactive truncation gap (not a button). */
.nk-pg__gap { display: inline-flex; align-items: center; justify-content: center; min-width: var(--space-6);
  height: var(--space-10); color: var(--color-on-card-muted); font-size: var(--font-size-14); user-select: none; }
/* compact "Page X of Y" label between the prev/next controls. */
.nk-pg__count { font-size: var(--font-size-14); line-height: var(--font-line-height-20); color: var(--color-on-card); font-weight: var(--font-weight-label);
  font-variant-numeric: tabular-nums; min-width: calc(var(--space-16) + var(--space-6)); text-align: center; }
/* <b> marks the current page semantically; per the Nockerl type law (weight caps at medium;
   emphasis is by contrast, never additive bold) it INHERITS the phrase weight (overriding the UA
   700) and its COLOR follows the tone (inherit). So the label is uniformly neutral (default) or
   uniformly accent, never a lone cyan digit (). */
.nk-pg__count b { color: inherit; font-weight: inherit; }
/* tone="accent": the ENTIRE phrase is cyan (opt-in; the default is neutral per accent-restraint). */
.nk-pg__count--accent { color: var(--color-accent-primary); }
`;

/** Windowed page tokens with ellipsis: first + last, a window around current, `'gap'` where elided. */
export function pageTokens(current: number, total: number, siblings = 1): Array<number | 'gap'> {
  if (total <= 5 + siblings * 2) return Array.from({ length: total }, (_, i) => i + 1);
  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, total);
  const showLeftGap = left > 2;
  const showRightGap = right < total - 1;
  const out: Array<number | 'gap'> = [1];
  if (showLeftGap) out.push('gap');
  else for (let p = 2; p < left; p++) out.push(p);
  for (let p = left; p <= right; p++) if (p !== 1 && p !== total) out.push(p);
  if (showRightGap) out.push('gap');
  else for (let p = right + 1; p < total; p++) out.push(p);
  out.push(total);
  return out;
}

/**
 * The Nockerl pagination control is a <nav> landmark composing NockerlIconButton (prev/next) +
 * NockerlButton (page cells; the open one has a cyan outline and aria-current="page"). Arrow/Home/End move a
 * page while focused.
 */
export const NockerlPagination = forwardRef<HTMLElement, NockerlPaginationProps>(function NockerlPagination({
  page,
  pageCount,
  onChange,
  variant = 'numbered',
  siblings = 1,
  tone = 'neutral',
  label = 'Pagination',
  className,
  ...rest
}, ref) {
  /** The bar, after an arrow key in it. The focus goes along to the page that opens, because the button where it was can be gone. */
  const goesAlong = useRef<HTMLElement | null>(null);
  const go = (p: number, bar: HTMLElement | null = null) => {
    const next = Math.min(Math.max(p, 1), pageCount);
    if (next === page) return;
    goesAlong.current = bar;
    onChange(next);
  };
  useLayoutEffect(() => {
    const bar = goesAlong.current;
    goesAlong.current = null;
    if (bar && (document.activeElement === document.body || bar.contains(document.activeElement))) bar.querySelector<HTMLElement>('button[aria-current="page"]')?.focus();
  }, [page]);
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    let to: number;
    if (e.key === 'ArrowLeft') to = page - 1;
    else if (e.key === 'ArrowRight') to = page + 1;
    else if (e.key === 'Home') to = 1;
    else if (e.key === 'End') to = pageCount;
    else return;
    e.preventDefault();
    go(to, e.currentTarget);
  };

  const prevDisabled = page <= 1;
  const nextDisabled = page >= pageCount;

  return (
    <nav {...rest} ref={ref} className={['nk-pg', className].filter(Boolean).join(' ')} aria-label={label} onKeyDown={onKeyDown}>
      {variant === 'prev-next' ? (
        <NockerlButton variant="tertiary" size="md" leadingIcon={IconPrev} text="Previous" onClick={() => go(page - 1)} disabled={prevDisabled} />
      ) : (
        <NockerlIconButton icon={IconPrev} label="Go to previous page" onClick={() => go(page - 1)} disabled={prevDisabled} />
      )}

      {variant === 'numbered' && (
        <ol className="nk-pg__list">
          {pageTokens(page, pageCount, siblings).map((tok, i) =>
            tok === 'gap' ? (
              <li key={`gap-${i}`} className="nk-pg__gap" aria-hidden="true">…</li>
            ) : (
              <li key={tok}>
                <NockerlButton
                  className={tok === page ? 'nk-pg__cell nk-pg__cell--open' : 'nk-pg__cell'}
                  variant="ghost"
                  size="md"
                  text={String(tok)}
                  onClick={() => go(tok)}
                  ariaLabel={tok === page ? `Page ${tok}, current page` : `Go to page ${tok}`}
                  {...(tok === page ? { 'aria-current': 'page' as const } : {})}
                />
              </li>
            ),
          )}
        </ol>
      )}

      {variant === 'compact' && (
        <span className={['nk-pg__count', tone === 'accent' && 'nk-pg__count--accent'].filter(Boolean).join(' ')} aria-live="polite">
          Page <b>{page}</b> of {pageCount}
        </span>
      )}

      {variant === 'prev-next' ? (
        <NockerlButton variant="tertiary" size="md" trailingIcon={IconNext} text="Next" onClick={() => go(page + 1)} disabled={nextDisabled} />
      ) : (
        <NockerlIconButton icon={IconNext} label="Go to next page" onClick={() => go(page + 1)} disabled={nextDisabled} />
      )}
      <ComponentStyles name="pagination" css={NOCKERL_PAGINATION_STYLES} />
    </nav>
  );
});

/** CONTAINER-ish: composes NockerlIconButton + NockerlButton for its controls; page cells come from
 *  page DATA (no component slots), so it exposes none. It renders no raw facsimile. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlPagination;
