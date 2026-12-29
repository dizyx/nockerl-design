/**
 * MoreButton is a line of words with an arrow behind them, which opens something below or above itself: "Show the whole
 * result". It is an inner part, and it is not published.
 */
import { forwardRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from './Icon.js';

export interface MoreButtonProps {
  words: string;
  /** What a screen reader hears, when the words alone do not say it. */
  label?: string | undefined;
  open: boolean;
  onClick: () => void;
}

export const MORE_BUTTON_STYLES = `
/* What a mouse or a finger hits reaches further than the words, and takes no room. */
.nk-more { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); padding: var(--space-1); margin: 0 calc(-1 * var(--space-1)) calc(-1 * var(--space-1));
  border-radius: var(--radius-small); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); transition: background-color var(--motion-duration-fast); }
.nk-more:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-more:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); }
.nk-more svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--icon-sm); color: var(--color-on-card-muted); transition: transform var(--motion-duration-fast); }
.nk-more[aria-expanded="true"] svg { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .nk-more, .nk-more svg { transition: none; } }
`;

export const MoreButton = forwardRef<HTMLButtonElement, MoreButtonProps>(function MoreButton({ words, label, open, onClick }, ref) {
  return (
    <button ref={ref} type="button" className="nk-more" aria-expanded={open} aria-label={label} onClick={onClick}>
      {words}
      <NockerlIcon name="chevronDown" />
      <ComponentStyles name="more-button" css={MORE_BUTTON_STYLES} />
    </button>
  );
});

/** LEAF: a line of words with an arrow. OWNS button: it has no edge and no ground, and is no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default MoreButton;
