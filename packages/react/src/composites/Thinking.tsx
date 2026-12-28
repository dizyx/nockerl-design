/**
 * NockerlThinking is what an agent thinks before it answers. It is a quiet card with a title, and the text stands
 * inside. So the answer comes first, and whoever wants to know why can open it.
 *
 * It is purple, and nothing else is. The text may still be growing: an open card grows with it, and a closed one
 * stays closed.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CardFrame } from '../behaviors/CardFrame.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';

export interface NockerlThinkingProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The title. */
  label?: string;
  /** Behind the title, in gray and ready to read: "42 words". */
  detail?: string;
  /** What it thinks, as plain text. Without it there is nothing to open. */
  text?: string;
  /** Whether the card is open, when the caller keeps track of it. */
  expanded?: boolean;
  /** Whether the card is open in the beginning. */
  defaultExpanded?: boolean;
  /** Called when somebody opens or closes the card. */
  onExpandedChange?: (expanded: boolean) => void;
}

export const NOCKERL_THINKING_STYLES = `
.nk-surface.nk-think { --nk-frame-line: color-mix(in srgb, var(--color-thinking) 22%, var(--color-card-hairline)); border-color: var(--nk-frame-line); background: color-mix(in srgb, var(--color-thinking) 8%, var(--color-card-alt)); }
/* Quieter than the title of a subagent. */
.nk-think .nk-head__name--words { font-weight: var(--font-weight-light); }
.nk-think__text { white-space: pre-wrap; }
`;

const BRAIN = (
  <NockerlIcon path="M12 18V5M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4M17.7 6.3A3 3 0 1 0 12 5a3 3 0 1 0-5.7 1.3M18 5.1a4 4 0 0 1 2.5 5.8M18 18a4 4 0 0 0 2-7.5M20 17.5a4 4 0 1 1-8 .5 4 4 0 1 1-8-.5M6 18a4 4 0 0 1-2-7.5M6 5.1a4 4 0 0 0-2.5 5.8" />
);

/**
 * What an agent thinks.
 *
 * @example
 * <NockerlThinking detail="42 words" text={thoughts} />
 */
export const NockerlThinking = forwardRef<HTMLElement, NockerlThinkingProps>(function NockerlThinking({ label = 'Thinking', detail, text = '', expanded, defaultExpanded = false, onExpandedChange, className, ...rest }, ref) {
  const thoughts = text.trim();
  return (
    <>
      <CardFrame
        {...rest}
        ref={ref}
        flat
        className={['nk-think', className].filter(Boolean).join(' ')}
        head={{ color: 'var(--color-thinking)', icon: BRAIN, name: label, line: detail, letters: 'words', said: detail ? `${label}, ${detail}` : label }}
        filled={thoughts !== ''}
        expanded={expanded}
        defaultExpanded={defaultExpanded}
        onExpandedChange={onExpandedChange}
      >
        {() => <p className="nk-think__text">{thoughts}</p>}
      </CardFrame>
      <ComponentStyles name="thinking" css={NOCKERL_THINKING_STYLES} />
    </>
  );
});

/** LEAF: it takes only text. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlThinking;
