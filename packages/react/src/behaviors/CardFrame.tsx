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
import { smallProse } from '../smallProse.js';
import { CardHead, NOTHING_CUT, type CardCut, type CardHeadProps } from './CardHead.js';
import { Unfolds } from './Unfolds.js';

export interface CardFrameProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The row at the top. */
  head: Omit<CardHeadProps, 'open' | 'onToggle' | 'onCut'>;
  /** Whether it lies on the ground without a shadow. */
  flat?: boolean | undefined;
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
.nk-frame { box-sizing: border-box; width: 100%; max-width: var(--size-chat-tool-card-max); min-width: 0; overflow: clip; color: var(--color-on-card); }
/* In a message it is as wide as the message. */
.nk-msg .nk-frame { max-width: none; }
.nk-frame__body { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--space-2); padding: calc(var(--space-2) + var(--space-0-5)) var(--space-3) var(--space-3); border-top: var(--space-px) solid var(--nk-frame-line, var(--color-card-hairline));
  font: var(--font-weight-light) var(--font-size-12)/1.5 var(--font-family-sans); }
.nk-frame__body > * { min-width: 0; }
.nk-frame__body > p { margin: 0; overflow-wrap: anywhere; }${smallProse('nk-frame__body')}
`;

export const CardFrame = forwardRef<HTMLElement, CardFrameProps>(function CardFrame({ head, flat = false, filled, expanded, defaultExpanded = false, onExpandedChange, className, children, ...rest }, ref) {
  const [cut, setCut] = useState(NOTHING_CUT);
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const more = filled || cut.line || cut.labels.length > 0 || cut.secondLine;
  const open = more && (expanded ?? ownOpen);
  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };
  return (
    <NockerlSurface {...rest} {...(!flat && { level: 1 })} ref={ref} variant="panel" className={['nk-frame', className].filter(Boolean).join(' ')}>
      <CardHead {...head} open={open} onToggle={more ? toggle : undefined} onCut={setCut} />
      <Unfolds open={open} can={more}>{() => <div className="nk-frame__body">{children(cut)}</div>}</Unfolds>
      <ComponentStyles name="card-frame" css={CARD_FRAME_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: the card takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default CardFrame;
