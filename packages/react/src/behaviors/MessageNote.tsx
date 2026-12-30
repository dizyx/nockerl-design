/**
 * MessageNote is the text of a message that comes from somewhere else: its first three lines, and a button that shows all of it. One wants to know
 * that it came, and seldom reads it to the end. It is an inner part of NockerlMessage, and it is not published.
 *
 * It takes any parts, and they look the same folded up. In a table or in code no browser can put three dots behind a line, so there the end of
 * the third one fades.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { firstLines, type FirstLines } from '../firstLines.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { useUnfolds } from '../unfolds.js';

/** So many lines are shown at first. */
const LINES = 3;
/** The button takes so much room. What would save no more than that is shown whole. */
const BUTTON = 26;

export const MESSAGE_NOTE_STYLES = `
.nk-note { box-sizing: border-box; scroll-margin: var(--space-4); }
/* It begins at the edge of the box, with the name that lies there. So the two come back into view together. */
:where(.nk-from + .nk-note) { margin-top: calc(-1 * var(--nk-msg-top)); padding-top: var(--nk-msg-top); }
.nk-note__text { display: flow-root; }
.nk-note__text > p { margin: 0; }
.nk-note__text > p + p { margin-top: var(--space-2); }
.nk-note__text--cut { height: var(--nk-note-high); overflow: hidden; }
.nk-note__text--dots { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: ${LINES}; }
.nk-note__text--fades { mask: linear-gradient(black, black) 0 0 / 100% calc(100% - var(--space-5)) no-repeat, linear-gradient(to right, black 60%, transparent) 0 100% / 100% var(--space-5) no-repeat; }
.nk-note .nk-more { margin-top: var(--space-1); color: var(--nk-msg-warm); font-weight: var(--font-weight-regular); }
.nk-note .nk-more svg { color: inherit; }
`;

export interface MessageNoteProps {
  /** Who has written it. A screen reader hears it behind the words of the button. */
  about?: string | undefined;
  children: ReactNode;
}

export function MessageNote({ about, children }: MessageNoteProps) {
  const frame = useRef<HTMLDivElement>(null);
  /** Where it is cut, when there is more of it. */
  const [cut, setCut] = useState<FirstLines | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const { there, box } = useUnfolds<HTMLDivElement>(open, { can: !!cut, closed: () => cut?.end ?? 0, button: (text) => text.nextElementSibling });
  const comesBack = useBackIntoView(frame, there);
  useLayoutEffect(() => {
    const text = box.current!;
    const look = (): void => {
      const lines = firstLines(text, LINES);
      const next = lines && text.scrollHeight - lines.end > BUTTON ? lines : undefined;
      setCut((was) => (was?.end === next?.end && was?.plain === next?.plain ? was : next));
    };
    look();
    const sizes = new ResizeObserver(look);
    // While it is cut, the text itself stays as high as it is, whatever happens in it.
    for (const one of [text, ...text.children]) sizes.observe(one);
    return () => sizes.disconnect();
  }, [children, box]);

  const toggle = (): void => {
    comesBack();
    setOpen(!open);
  };
  // The keyboard has reached something that nobody sees.
  const onFocus = ({ target }: FocusEvent): void => {
    const text = box.current!;
    if (cut && !open && target.getBoundingClientRect().bottom + text.scrollTop > text.getBoundingClientRect().top + cut.end) setOpen(true);
  };
  const word = open ? 'Show less' : 'Show all';
  const className = ['nk-note__text', cut && !there && `nk-note__text--cut nk-note__text--${cut.plain ? 'dots' : 'fades'}`];
  return (
    <div ref={frame} className="nk-note">
      <div ref={box} className={className.filter(Boolean).join(' ')} style={{ '--nk-note-high': `${cut?.end ?? 0}px` } as CSSProperties} onFocus={onFocus}>
        {children}
      </div>
      {cut && <MoreButton words={word} label={about && `${word}: ${about}`} open={open} onClick={toggle} />}
      <ComponentStyles name="message-note" css={MESSAGE_NOTE_STYLES} />
    </div>
  );
}

/** CONTAINER: it takes any parts. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default MessageNote;
