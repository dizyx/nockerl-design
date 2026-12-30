/**
 * NockerlThinking is what an agent thinks before it answers. It is a quiet card with a title, and the text stands
 * inside. So the answer comes first, and whoever wants to know why can open it.
 *
 * The text may still be growing: an open card grows with it, and a closed one stays closed. It is plain, or it comes from
 * a parser, in a NockerlProse with bold words and lists.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CardFrame } from '../behaviors/CardFrame.js';
import { CopyCorner } from '../behaviors/CopyCorner.js';
import type { ComposeContract } from '../compose-contract.js';
import { isFilled } from '../isFilled.js';
import { SIGNS } from '../primitives/SignChip.js';

export interface NockerlThinkingProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'onCopy'> {
  /** The title. */
  label?: string | undefined;
  /** Behind the title, in gray and ready to read: "42 words". */
  detail?: string | undefined;
  /** What it thinks, as plain text or as any other content, like a `NockerlProse` with bold words and lists. Without it there is nothing to open. */
  text?: ReactNode;
  /** Whether the card is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Whether the card is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Called when somebody opens or closes the card. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Shows a button at the top right in the open card, and is called when somebody clicks on it. Write to the clipboard here. */
  onCopy?: (() => void | Promise<void>) | undefined;
}

export const NOCKERL_THINKING_STYLES = `
.nk-surface.nk-think { background: var(--color-card-alt); }
/* Quieter than the title of a subagent. */
.nk-think .nk-head__name--words { font-weight: var(--font-weight-light); }
p.nk-think__text { white-space: pre-wrap; tab-size: 4; }
.nk-think__text { --nk-copies-line: calc(var(--font-line-height-16) + var(--space-0-5)); }
/* A list in it is as quiet as the rest. */
.nk-think .nk-think__text .nk-prose { --nk-prose-point: "•  "; --nk-prose-point-ink: var(--color-on-card-muted); }
`;

/**
 * What an agent thinks.
 *
 * @example
 * <NockerlThinking detail="42 words" text={thoughts} onCopy={() => navigator.clipboard.writeText(thoughts)} />
 */
export const NockerlThinking = forwardRef<HTMLElement, NockerlThinkingProps>(function NockerlThinking({ label = 'Thinking', detail, text, expanded, defaultExpanded = false, onExpandedChange, onCopy, className, ...rest }, ref) {
  const thoughts = typeof text === 'string' ? text.trim() : text;
  const corner = onCopy && <CopyCorner about={label} onCopy={onCopy} />;
  return (
    <>
      <CardFrame
        {...rest}
        ref={ref}
        flat
        className={['nk-think', className].filter(Boolean).join(' ')}
        head={{ icon: SIGNS.brain, name: label, line: detail, letters: 'words', said: detail ? `${label}, ${detail}` : label }}
        filled={isFilled(thoughts)}
        expanded={expanded}
        defaultExpanded={defaultExpanded}
        onExpandedChange={onExpandedChange}
      >
        {() =>
          typeof thoughts === 'string' ? (
            <p className="nk-think__text">
              {corner}
              {thoughts}
            </p>
          ) : (
            <div className="nk-think__text">
              {corner}
              {thoughts}
            </div>
          )
        }
      </CardFrame>
      <ComponentStyles name="thinking" css={NOCKERL_THINKING_STYLES} />
    </>
  );
});

/** CONTAINER: its text can be any content, mostly a NockerlProse. */
export const compose = { slots: { text: { accepts: '*', required: false } } } satisfies ComposeContract;

export default NockerlThinking;
