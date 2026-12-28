/**
 * CardFrame is a card that opens: the frame, the row at the top (CardHead), and what stands below it. The card
 * of a tool and the one for Thinking are made of it. It is an inner part, and it is not published.
 *
 * What is inside is only created while the card is open. So a long conversation with many closed cards stays fast.
 */
import { forwardRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { CardHead, NOTHING_CUT, type CardCut, type CardHeadProps } from './CardHead.js';

export interface CardFrameProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The row at the top. */
  head: Omit<CardHeadProps, 'open' | 'onToggle' | 'onCut'>;
  /** Whether it lies on the ground without a shadow. */
  flat?: boolean;
  /** Whether something is inside, apart from the words that have no room in the row. */
  filled: boolean;
  /** Whether it is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  defaultExpanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** What is inside. It hears what has no room in the row, to show that in full. */
  children: (cut: CardCut) => ReactNode;
}

export const CARD_FRAME_STYLES = `
.nk-frame { width: 100%; max-width: var(--size-chat-tool-card-max); min-width: 0; overflow: clip; color: var(--color-on-card); }
/* In a message it is as wide as the message. */
.nk-msg .nk-frame { max-width: none; }
.nk-frame__body { --nk-frame-gap: calc(var(--space-2) + var(--space-0-5)); display: flex; flex-direction: column; gap: var(--nk-frame-gap); padding: var(--nk-frame-gap) var(--space-3) var(--space-3); border-top: var(--space-px) solid var(--nk-frame-line, var(--color-card-hairline));
  font: var(--font-weight-light) var(--font-size-12)/1.5 var(--font-family-sans); }
.nk-frame__body > * { min-width: 0; }
.nk-frame__body > p { margin: 0; overflow-wrap: anywhere; }
/* Text from a parser has small letters here, too. */
.nk-frame__body .nk-prose--compact { --nk-prose-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-prose-text: var(--font-size-12)/var(--nk-prose-line); --nk-prose-h1: var(--font-size-14)/var(--font-line-height-20);
  --nk-prose-gap: var(--space-2); --nk-prose-above: var(--space-3); }
`;

export const CardFrame = forwardRef<HTMLElement, CardFrameProps>(function CardFrame({ head, flat = false, filled, expanded, defaultExpanded = false, onExpandedChange, className, style, children, ...rest }, ref) {
  const [cut, setCut] = useState(NOTHING_CUT);
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const more = filled || cut.line || cut.labels.length > 0 || cut.secondLine;
  const open = more && (expanded ?? ownOpen);
  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };
  return (
    <NockerlSurface {...rest} {...(style && { style })} {...(!flat && { level: 1 })} ref={ref} variant="panel" className={['nk-frame', className].filter(Boolean).join(' ')}>
      <CardHead {...head} open={open} onToggle={more ? toggle : undefined} onCut={setCut} />
      {open && <div className="nk-frame__body">{children(cut)}</div>}
      <ComponentStyles name="card-frame" css={CARD_FRAME_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: the card takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default CardFrame;
