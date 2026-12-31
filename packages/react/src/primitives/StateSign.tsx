/**
 * StateSign is the sign of a state, the same one everywhere: a check is done, a ring runs, a yellow hand waits for somebody, and a red x has failed. It is an inner
 * part of the widgets, and it is not published. A word beside it says the same to a screen reader.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlWidgetState } from '../widget.js';
import { SIGNS } from './SignChip.js';

const SIGN: Record<NockerlWidgetState, ReactNode> = { done: SIGNS.check, runs: SIGNS.ring, waits: SIGNS.hand, failed: SIGNS.x };

/** As large as the style sheet around it says, or 18. The ring is a little smaller than its box, as the other signs are in theirs. */
export const STATE_SIGN_STYLES = `
.nk-state { box-sizing: border-box; flex: none; display: grid; width: var(--nk-state, var(--icon-lg)); height: var(--nk-state, var(--icon-lg)); color: var(--color-on-card-muted); }
.nk-state svg { display: block; width: 100%; height: 100%; stroke-width: 1.5; }
.nk-state--waits { color: var(--color-status-warning); }
.nk-state--failed { color: var(--color-status-error); }
.nk-state--runs { padding: 5.5%; }
.nk-state--runs > .nk-spin { display: block; }
.nk-state--runs .nk-spin circle { stroke-width: 2.25; }
`;

export function StateSign({ state }: { state: NockerlWidgetState }) {
  return (
    <span className={`nk-state nk-state--${state}`} aria-hidden="true">
      {SIGN[state]}
      <ComponentStyles name="state-sign" css={STATE_SIGN_STYLES} />
    </span>
  );
}

/** The color of words that say how something is doing. On white, yellow is too pale for a word, so it gets some of the ink there. What is done has no color. */
export const stateWords = (words: string): string => `
${words}--runs { color: var(--color-accent-primary); }
${words}--waits { color: color-mix(in srgb, var(--color-status-warning) 80%, var(--color-on-card)); }
:where(.dark, :root[data-theme='dark']) ${words}--waits { color: var(--color-status-warning); }
${words}--failed { color: var(--color-on-card-error); }`;

/** LEAF: a sign. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default StateSign;
