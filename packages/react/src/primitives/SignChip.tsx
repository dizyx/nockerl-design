/**
 * SignChip says how something is doing: a sign, a word, and how long it took, on a wash of its color. It is
 * an inner part of the cards for tools and subagents, and it is not published.
 *
 * It is only for the eye. What a screen reader hears comes from the card, in one sentence.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { softInk } from '../softInk.js';
import { NockerlIcon } from './Icon.js';

export interface SignChipProps {
  /** The color of the wash. Its words have half of it, so that they can be read. */
  tone: string;
  sign?: ReactNode;
  word?: string;
  /** Ready to read: "6s". */
  time?: string;
}

export const SIGN_CHIP_STYLES = `
.nk-sign { display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); padding: var(--space-0-5) var(--space-2); border-radius: var(--radius-control);
  background: color-mix(in srgb, var(--nk-sign-tone) 14%, transparent); color: ${softInk('var(--nk-sign-tone)')};
  font: var(--font-weight-medium) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-sign svg { flex: 0 0 auto; display: block; width: 13px; aspect-ratio: 1; }
.nk-sign__time { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); white-space: nowrap; }
.nk-sign__dot { flex: 0 0 auto; width: 7px; aspect-ratio: 1; border-radius: var(--radius-pill); background: var(--nk-sign-tone);
  animation: nk-sign-pulse var(--motion-duration-pulse) ease-in-out infinite alternate; }
@keyframes nk-sign-pulse { from { opacity: 1; } to { opacity: .3; } }
@media (prefers-reduced-motion: reduce) { .nk-sign__dot { animation: none; } }
`;

/** The signs, all from the same set of drawings. */
export const SIGNS = {
  dot: <span className="nk-sign__dot" />,
  check: <NockerlIcon name="check" />,
  x: <NockerlIcon name="x" />,
  clock: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </NockerlIcon>
  ),
  square: (
    <NockerlIcon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </NockerlIcon>
  ),
  hand: (
    <NockerlIcon path="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  ),
  ban: (
    <NockerlIcon>
      <circle cx="12" cy="12" r="10" />
      <path d="M4.9 4.9 19.1 19.1" />
    </NockerlIcon>
  ),
};

export function SignChip({ tone, sign, word, time }: SignChipProps) {
  return (
    <span className="nk-sign" style={{ '--nk-sign-tone': tone } as CSSProperties}>
      {sign}
      {word && <span>{word}</span>}
      {time && <span className="nk-sign__time">{time}</span>}
      <ComponentStyles name="sign-chip" css={SIGN_CHIP_STYLES} />
    </span>
  );
}

/** LEAF: a sign and a few words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default SignChip;
