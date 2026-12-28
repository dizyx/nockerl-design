/**
 * CutText shows the first lines of a text, with a button below that shows all of it. It is an inner part of the
 * list of facts and of the cards for subagents, and it is not published.
 *
 * It cuts only when the button is there, too. So nothing is hidden without a way to see it, also while the
 * letters are still loading.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';

export interface CutTextProps {
  /** So many lines are shown at first. */
  lines: number;
  /** What the button says, and what it says when everything is shown. */
  more?: string;
  less?: string;
  /** Which text it is. A screen reader hears it behind the words of the button. */
  about?: string;
  children: ReactNode;
}

export const CUT_TEXT_STYLES = `
.nk-cut { flex: 1 1 auto; min-width: 0; scroll-margin: var(--space-4); }
/* Every space stays, also at the beginning and several in a row. */
.nk-cut__text { white-space: pre-wrap; tab-size: 4; overflow-wrap: anywhere; }
.nk-cut__text--cut { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--nk-cut-lines); overflow: hidden; }
/* What a mouse or a finger hits reaches further than the words, and takes no room. */
.nk-cut__more { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); padding: var(--space-1); margin: 0 calc(-1 * var(--space-1)) calc(-1 * var(--space-1));
  border-radius: var(--space-2); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); transition: background-color var(--motion-duration-fast); }
.nk-cut__more:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-cut__more:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); }
.nk-cut__more svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--icon-sm); color: var(--color-on-card-muted); transition: transform var(--motion-duration-fast); }
.nk-cut__more[aria-expanded="true"] svg { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .nk-cut__more, .nk-cut__more svg { transition: none; } }
`;

export function CutText({ lines, more = 'Show all', less = 'Show less', about, children }: CutTextProps) {
  const box = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  const [open, setOpen] = useState(false);
  const comesBack = useBackIntoView(box, open);
  useLayoutEffect(() => {
    const text = box.current!.firstElementChild!;
    const look = (): void => setTall(text.scrollHeight > lines * parseFloat(getComputedStyle(text).lineHeight) + 1);
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(text);
    return () => sizes.disconnect();
  }, [children, lines]);
  const word = open ? less : more;

  return (
    <div ref={box} className="nk-cut" style={{ '--nk-cut-lines': lines } as CSSProperties}>
      <div className={tall && !open ? 'nk-cut__text nk-cut__text--cut' : 'nk-cut__text'}>{children}</div>
      {tall && (
        <button
          type="button"
          className="nk-cut__more"
          aria-expanded={open}
          aria-label={about && `${word}: ${about}`}
          onClick={() => {
            comesBack();
            setOpen(!open);
          }}
        >
          {word}
          <NockerlIcon name="chevronDown" />
        </button>
      )}
      <ComponentStyles name="cut-text" css={CUT_TEXT_STYLES} />
    </div>
  );
}

/** LEAF: a text. OWNS button: it is a line of words with an arrow, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default CutText;
