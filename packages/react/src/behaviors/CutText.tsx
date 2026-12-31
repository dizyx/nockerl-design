/**
 * CutText shows the first lines of a text, with a button below that shows all of it. Where there is little room, the
 * text itself is the button, and "Show less" stands below it when it is open. It is an inner part of the list of facts
 * and of the cards for subagents, and it is not published.
 *
 * It cuts only when there is a button, too. So nothing is hidden without a way to see it, also while the letters are
 * still loading. And there is only a button when something is hidden.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useBackIntoView } from '../backIntoView.js';
import type { ComposeContract } from '../compose-contract.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { endOfLine, linesHigh, useUnfolds } from '../unfolds.js';
import { comesAlong } from './CopyCorner.js';

export interface CutTextProps {
  /** So many lines are shown at first. */
  lines: number;
  /** What the button says. It can say how many lines there are. */
  more?: string | ((lines: number) => string) | undefined;
  /** And what it says when everything is shown. */
  less?: string | undefined;
  /** Which text it is. A screen reader hears it behind the words of the button. */
  about?: string | undefined;
  /** No button below while it is closed. The text itself is what somebody clicks on. */
  quiet?: boolean | undefined;
  /**
   * What stands in its top right corner: a `CopyCorner`. A short text goes around it. A long one is narrower, so that no word moves when it opens. In a
   * `quiet` one it is only there while the text is open, so a short one has none.
   */
  corner?: ReactNode;
  children: ReactNode;
}

const CUT = 'nk-cut__text--cut';

export const CUT_TEXT_STYLES = `
.nk-cut { flex: 1 1 auto; min-width: 0; scroll-margin: var(--space-4); }
/* Every space stays, also at the beginning and several in a row. */
.nk-cut__text { white-space: pre-wrap; tab-size: 4; overflow-wrap: anywhere; }
.${CUT} { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--nk-cut-lines); overflow: hidden; }
.nk-cut--corner { position: relative; }
.nk-cut--corner > .nk-cut__text { box-sizing: border-box; padding-right: calc(var(--space-6) + var(--space-1)); }
.nk-cut--corner > .nk-cut__text > .nk-ico { position: absolute; top: 0; right: 0; }
/* The text is the button. It lies over the words and does not contain them. */
.nk-cut--quiet { position: relative; }
.nk-cut__all { all: unset; position: absolute; inset: 0 calc(-1 * var(--space-1)); cursor: pointer; border-radius: var(--space-1); transition: background-color var(--motion-duration-fast); }
.nk-cut__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-cut__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-px)); }
@media (prefers-reduced-motion: reduce) { .nk-cut__all { transition: none; } }
`;

/**
 * Whether anything of a text lies below the lines that one sees of it. The height alone does not say it: there is room between two paragraphs, too, and
 * that is no line. So the text is asked while it is cut, unless somebody reads all of it right now.
 */
function hasMore(text: HTMLElement, lines: number, isOpen: boolean): boolean {
  if (isOpen) return endOfLine(text, lines) !== undefined;
  const isCut = text.classList.contains(CUT);
  text.classList.add(CUT);
  const hidden = text.scrollHeight - text.clientHeight;
  text.classList.toggle(CUT, isCut);
  return hidden > 1;
}

export function CutText({ lines, more = 'Show all', less = 'Show less', about, quiet = false, corner, children }: CutTextProps) {
  const frame = useRef<HTMLDivElement>(null);
  /** How many lines the text has, as one sees them. */
  const [count, setCount] = useState(0);
  const tall = count > lines;
  const [open, setOpen] = useState(false);
  const { there, box } = useUnfolds<HTMLDivElement>(open, { can: tall, closed: (text) => Math.max(linesHigh(text, lines), endOfLine(text, lines) ?? 0), button: (text) => text.nextElementSibling, along: quiet ? comesAlong : undefined });
  const comesBack = useBackIntoView(frame, there);
  useLayoutEffect(() => {
    const text = box.current!;
    // `scrollHeight` is a whole number, and can be one too many.
    const look = (): void => {
      const high = Math.ceil((text.scrollHeight - 1) / parseFloat(getComputedStyle(text).lineHeight));
      setCount(high > lines && !hasMore(text, lines, there) ? lines : high);
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(text);
    return () => sizes.disconnect();
  }, [children, box, lines, there]);
  // The button at the text and the one below it take turns, and the keyboard goes along.
  const button = useRef<HTMLButtonElement>(null);
  const moves = useRef(false);
  useLayoutEffect(() => {
    if (moves.current) button.current?.focus({ preventScroll: true });
    moves.current = false;
  }, [open]);
  const toggle = (): void => {
    comesBack();
    moves.current = quiet;
    setOpen(!open);
  };
  const word = open ? less : typeof more === 'string' ? more : more(count);
  const label = about && `${word}: ${about}`;

  return (
    <div ref={frame} className={['nk-cut', quiet && 'nk-cut--quiet', tall && corner && 'nk-cut--corner'].filter(Boolean).join(' ')} style={{ '--nk-cut-lines': lines } as CSSProperties}>
      <div ref={box} className={tall && !there ? `nk-cut__text ${CUT}` : 'nk-cut__text'}>
        {(!quiet || there) && corner}
        {children}
      </div>
      {tall && (quiet && !open ? <button ref={button} type="button" className="nk-cut__all" aria-expanded={false} aria-label={label ?? word} onClick={toggle} /> : <MoreButton ref={button} words={word} label={label} open={open} onClick={toggle} />)}
      <ComponentStyles name="cut-text" css={CUT_TEXT_STYLES} />
    </div>
  );
}

/** LEAF: a text. OWNS button: the text itself can be one. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default CutText;
