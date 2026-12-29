/**
 * NockerlThinking is what an agent thinks before it answers. It is a quiet card with a title, and the text stands
 * inside. So the answer comes first, and whoever wants to know why can open it.
 *
 * No other card is purple. The text may still be growing: an open card grows with it, and a closed one stays closed.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CardFrame } from '../behaviors/CardFrame.js';
import type { ComposeContract } from '../compose-contract.js';
import { SIGNS } from '../primitives/SignChip.js';

export interface NockerlThinkingProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The title. */
  label?: string | undefined;
  /** Behind the title, in gray and ready to read: "42 words". */
  detail?: string | undefined;
  /** What it thinks, as plain text. Without it there is nothing to open. */
  text?: string | undefined;
  /** Whether the card is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Whether the card is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Called when somebody opens or closes the card. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export const NOCKERL_THINKING_STYLES = `
.nk-surface.nk-think { --nk-frame-line: color-mix(in srgb, var(--color-thinking) 22%, var(--color-card-hairline)); border-color: var(--nk-frame-line); background: color-mix(in srgb, var(--color-thinking) 8%, var(--color-card-alt)); }
/* The only tile with a color, so its sign is dark. */
.nk-think .nk-head__tile { background: var(--color-thinking); color: var(--color-core-black); }
/* Quieter than the title of a subagent. */
.nk-think .nk-head__name--words { font-weight: var(--font-weight-light); }
.nk-think__text { white-space: pre-wrap; tab-size: 4; }
`;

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
        head={{ icon: SIGNS.brain, name: label, line: detail, letters: 'words', said: detail ? `${label}, ${detail}` : label }}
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
