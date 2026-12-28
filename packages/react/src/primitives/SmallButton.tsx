/**
 * SmallButton is a button with a thin edge in a card for a subagent: "Stop", "Refresh". It is smaller than a
 * NockerlButton can be, because it stands in a row of small words. It is an inner part, and it is not published.
 */
import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export interface SmallButtonProps {
  word: string;
  /** In front of the word, an svg. */
  sign?: ReactNode;
  /** What a screen reader hears, when the word alone does not say it. */
  label?: string | undefined;
  disabled?: boolean | undefined;
  onClick: () => void;
}

export const SMALL_BUTTON_STYLES = `
.nk-small { all: unset; position: relative; box-sizing: border-box; cursor: pointer; flex: 0 0 auto; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-px)); height: calc(var(--space-5) + var(--space-0-5)); padding: 0 var(--space-2);
  border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--space-2); color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); white-space: nowrap; transition: background-color var(--motion-duration-fast); }
/* A finger or a mouse needs 24. */
.nk-small::after { content: ""; position: absolute; inset: calc(-1 * var(--space-0-5)); }
.nk-small:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-small:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); }
.nk-small:disabled { cursor: default; background: none; color: var(--color-on-card-muted); }
.nk-small svg { flex: 0 0 auto; width: calc(var(--space-3) - var(--space-px)); height: auto; aspect-ratio: 1; }
@media (prefers-reduced-motion: reduce) { .nk-small { transition: none; } }
`;

export const SmallButton = forwardRef<HTMLButtonElement, SmallButtonProps>(function SmallButton({ word, sign, label, disabled = false, onClick }, ref) {
  return (
    <button ref={ref} type="button" className="nk-small" aria-label={label} disabled={disabled} onClick={onClick}>
      {sign}
      {word}
      <ComponentStyles name="small-button" css={SMALL_BUTTON_STYLES} />
    </button>
  );
});

/** LEAF: a sign and a word. OWNS button: it is smaller than a NockerlButton can be. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default SmallButton;
