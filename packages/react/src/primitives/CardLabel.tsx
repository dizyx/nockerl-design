/**
 * CardLabel is a short fact in the first row of a card for a tool or a subagent: "in 10 min", "local". It is an inner
 * part of these cards, and it is not published. Everywhere else there is NockerlBadge.
 *
 * It is only for the eye. A screen reader hears it in the sentence of the card.
 */
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { softInk } from '../softInk.js';
import { unseen } from '../unseen.js';

export interface CardLabelProps {
  text: string;
  /** Cyan instead of gray, for something that somebody should notice. */
  accent?: boolean | undefined;
}

export const CARD_LABEL_STYLES = `
.nk-label { box-sizing: border-box; min-width: 0; padding: var(--space-px) calc(var(--space-2) - var(--space-px)); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--color-on-card) 7%, transparent); color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-10)/var(--font-line-height-14) var(--font-family-mono); overflow-wrap: anywhere; }
.nk-label--accent { border-color: color-mix(in srgb, var(--color-accent-primary) 30%, transparent); background: color-mix(in srgb, var(--color-accent-primary) 14%, transparent); color: ${softInk('var(--color-accent-primary)')}; }
`;

export function CardLabel({ text, accent = false }: CardLabelProps) {
  return (
    <span className={accent ? 'nk-label nk-label--accent' : 'nk-label'} aria-hidden="true">
      {unseen(text)}
      <ComponentStyles name="card-label" css={CARD_LABEL_STYLES} />
    </span>
  );
}

/** LEAF: a few words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default CardLabel;
