/**
 * InboxWords is what stands in a message of the inbox. A long one shows its first twelve lines, and a button below them shows the rest. While the app
 * still loads it, there are three gray lines. It is an inner part of the inbox, and it is not published.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { NockerlSkeleton, NockerlSkeletonGroup } from '../primitives/Skeleton.js';
import { endOfLine, useUnfolds } from '../unfolds.js';
import { Unfolds } from './Unfolds.js';

export const INBOX_WORDS_STYLES = `
.nk-ibw { box-sizing: border-box; padding-top: var(--space-3); scroll-margin: var(--space-4); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-ibw__cut { max-height: var(--nk-ibw-end); overflow: clip; }
.nk-ibw__text { display: flow-root; }
.nk-ibw__text > p { margin: 0; }
.nk-ibw__text > * + p { margin-top: var(--space-4); }
/* Text from Markdown has the lines of the words around it. */
.nk-ibw .nk-prose.nk-prose { --nk-prose-line: var(--font-line-height-24); }
.nk-ibw .nk-more.nk-more { margin-top: var(--space-1); color: var(--color-on-card-muted); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-ibw .nk-more.nk-more svg { width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
/* Three gray lines are as high as three lines of words. */
.nk-ibw__gray.nk-sk-lines { box-sizing: border-box; gap: var(--space-3); padding-block: 6px; }
`;

const LINES = 12;

function Cut({ about, children }: { about: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  /** Where the twelfth line ends, when there are more. */
  const [end, setEnd] = useState<number>();
  const [open, setOpen] = useState(false);
  const isLong = end !== undefined;
  const { there, box } = useUnfolds<HTMLDivElement>(open, { can: isLong, closed: () => end ?? 0, button: (text) => text.nextElementSibling });
  const comesBack = useBackIntoView(frame, there);
  useLayoutEffect(() => {
    const text = box.current!.firstElementChild as HTMLElement;
    const look = (): void => setEnd(endOfLine(text, LINES));
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(text);
    return () => sizes.disconnect();
  }, [children, box]);
  const isCut = isLong && !there;
  // Whoever goes to a link below the twelfth line with a key sees it.
  const onFocus = (event: FocusEvent): void => {
    if (isCut && event.target.getBoundingClientRect().bottom > box.current!.getBoundingClientRect().bottom) setOpen(true);
  };
  const word = open ? 'Show less' : 'Show all';
  return (
    <div ref={frame} className="nk-ibw">
      <div ref={box} onFocus={onFocus} className={isCut ? 'nk-ibw__cut' : undefined} style={{ '--nk-ibw-end': `${end}px` } as CSSProperties}>
        <div className="nk-ibw__text">{children}</div>
      </div>
      {isLong && (
        <MoreButton
          words={word}
          label={`${word}: ${about}`}
          open={open}
          onClick={() => {
            comesBack();
            setOpen(!open);
          }}
        />
      )}
    </div>
  );
}

/** `about` is the name of the message, for whoever hears "Show all". */
export function InboxWords({ about, children }: { about: string; children: ReactNode }) {
  const loads = children === undefined;
  return (
    <>
      <Unfolds open={loads || (children !== null && children !== false && children !== '')} holds={loads ? 'gray lines' : 'words'}>
        {() =>
          loads ? (
            <NockerlSkeletonGroup label="Loading the message" className="nk-ibw">
              <NockerlSkeleton lines={3} className="nk-ibw__gray" />
            </NockerlSkeletonGroup>
          ) : (
            <Cut about={about}>{children}</Cut>
          )
        }
      </Unfolds>
      <ComponentStyles name="inbox-words" css={INBOX_WORDS_STYLES} />
    </>
  );
}

/** CONTAINER: what stands in a message is up to the app. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default InboxWords;
