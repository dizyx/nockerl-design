/**
 * LineTag is a small label on the cyan line of the message box: "2 running" opens the list, "1 question" the question, "Stop" stops the
 * reply, and a notice says something, and opens when there is more of it. It is an inner part, and it is not published.
 *
 * It lies on the line and covers the piece behind it. While the line moves, lineDrawing.ts gives it its place and its size.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { softInk } from '../softInk.js';
import { unseen, unseenSaid } from '../unseen.js';

export interface LineTagProps {
  /** Which one it is, for whoever moves it. */
  id: string;
  /** In front of the words: a dot for something that runs, or a sign. */
  sign?: 'dot' | ReactNode;
  words: string;
  /** Behind the words. */
  time?: string | undefined;
  /** What a screen reader hears. */
  said: string;
  /** A question has yellow, an error red, and what comes later a gray sign. */
  tone?: 'question' | 'error' | 'later' | undefined;
  /** Whether the box is open for it. Leave it out for a tag that opens nothing. */
  open?: boolean | undefined;
  /** The id of what it opens. */
  controls?: string | undefined;
  /** There is nothing to press right now. */
  off?: boolean | undefined;
  /** It goes back into the line, and nobody can reach it any more. */
  gone: boolean;
  /** It says something. Nobody has to press it, and it can have a cross. */
  isNotice?: boolean | undefined;
  /** Only a notice can be without it. */
  onClick?: (() => void) | undefined;
  /** Shows a small cross at the end of a notice. While the box is open for it, the arrow stands there. */
  onDismiss?: (() => void) | undefined;
}

const RED = 'var(--color-status-error)';
/** How a small label looks that lies on a cyan line, here and in the edge of a pill. The edge around it is drawn over it. */
export const TAG_LOOK = `box-sizing: border-box; position: relative; display: flex; align-items: center; height: calc(var(--space-5) + var(--space-0-5)); padding: 0 calc(var(--space-3) - var(--space-px)); border-radius: var(--radius-pill); background: var(--color-chrome-surface); color: var(--color-on-chrome);
  font: var(--font-weight-label) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); white-space: nowrap;`;
export const LINE_TAG_STYLES = `
.nk-ci-tag { all: unset; flex: 0 0 auto; ${TAG_LOOK} cursor: pointer; }
/* A finger needs 48. When the box is open, something else begins right below the tag, so it reaches further up. */
:is(.nk-ci-tag:not(.nk-ci-tag--notice), .nk-ci-tag__all)::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-1)) calc(-1 * var(--space-2) - var(--space-0-5)); }
.nk-ci-line--open :is(.nk-ci-tag:not(.nk-ci-tag--notice), .nk-ci-tag__all)::before { top: calc(-1 * var(--space-6) - var(--space-0-5)); bottom: 0; }
/* What stands above the box begins 8 above the tags, and has buttons of its own. A finger on the lower edge of "Cancel" would stop the reply otherwise. */
:is(.nk-ci-host__ctx, .nk-ap) + .nk-ci-line :is(.nk-ci-tag:not(.nk-ci-tag--notice), .nk-ci-tag__all)::before { top: calc(-1 * var(--space-2)); }
.nk-ci-tag::after { content: ""; box-sizing: border-box; position: absolute; inset: 0; border: var(--border-width-floating) solid var(--nk-ci-tone, var(--color-accent-primary)); border-radius: inherit; pointer-events: none; }
:is(.nk-ci-tag, .nk-ci-tag__all, .nk-ci-tag__cross):focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(var(--space-0-5) + var(--space-px)); }
.nk-ci-tag:disabled { cursor: default; color: var(--color-on-chrome-muted); }
/* A question is yellow, and the line that it lies on stays cyan. */
.nk-ci-tag--question { --nk-ci-tone: var(--color-status-warning); }
.nk-ci-tag--question .nk-ci-tag__sign { color: var(--nk-ci-tone); }
.nk-ci-tag--notice { cursor: default; }
/* A notice that opens is no button, because the cross in it is one. This one lies over its words. */
.nk-ci-tag__all { all: unset; position: absolute; inset: 0; border-radius: inherit; cursor: pointer; }
:is(.nk-ci-tag--notice, .nk-ci-tag--later) .nk-ci-tag__sign { color: var(--color-on-chrome-muted); }
.nk-ci-tag--error { --nk-ci-tone: ${RED}; }
.nk-ci-tag--error, .nk-ci-tag--error .nk-ci-tag__sign { color: ${softInk(RED, 'var(--color-on-chrome)')}; }
.nk-ci-tag__words { box-sizing: border-box; display: flex; align-items: center; min-width: 0; max-width: var(--nk-ci-most, none); }
.nk-ci-tag__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* Only the number of the words, for very little room, and then nothing. */
.nk-ci-line[data-tight="number"] .nk-ci-tag__words[data-number] > .nk-ci-tag__text { display: none; }
.nk-ci-line[data-tight="number"] .nk-ci-tag__words[data-number]::after { content: attr(data-number); }
.nk-ci-line[data-tight="none"]:not([data-moves]) .nk-ci-tag--counts { display: none; }
.nk-ci-tag__dot { flex: 0 0 auto; width: calc(var(--space-2) - var(--space-px)); height: calc(var(--space-2) - var(--space-px)); margin-right: var(--space-2); border-radius: var(--radius-pill); background: var(--color-accent-primary); }
.nk-ci-tag__sign { flex: 0 0 auto; margin-right: calc(var(--space-1) + var(--space-0-5)); }
.nk-ci-tag__sign svg, .nk-ci-tag__arrow svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
.nk-ci-tag__sign .nk-ci-tag__failed { width: var(--icon-sm); height: var(--icon-sm); }
.nk-ci-tag__sign .nk-ts { width: var(--space-5); height: auto; transform: translateY(calc(-1 * var(--space-px))); }
.nk-ci-tag[data-tag="plan"] .nk-ci-tag__text { font-variant-numeric: tabular-nums; }
.nk-ci-tag__time { flex: 0 0 auto; color: var(--color-on-chrome-muted); font-family: var(--font-family-mono); }
.nk-ci-tag__words + .nk-ci-tag__time { margin-left: calc(var(--space-2) + var(--space-px)); }
.nk-ci-line:is([data-tight="no-time"], [data-tight="number"], [data-tight="none"]) .nk-ci-tag.nk-ci-tag .nk-ci-tag__words + .nk-ci-tag__time { display: none; }
.nk-ci-tag__arrow { display: none; flex: 0 0 auto; color: var(--color-on-chrome-muted); }
/* Open, an arrow stands in the place of the time, or of the cross, when there is room for it. */
.nk-ci-tag--open:not([data-no-arrow]) { padding-right: calc(var(--space-2) + var(--space-px)); }
.nk-ci-tag--open:not([data-no-arrow]) .nk-ci-tag__arrow { display: block; margin-left: calc(var(--space-3) + var(--space-px)); }
.nk-ci-tag--open:not([data-no-arrow]) :is(.nk-ci-tag__words + .nk-ci-tag__time, .nk-ci-tag__cross) { display: none; }
.nk-ci-tag--open[data-no-arrow] .nk-ci-tag__cross { pointer-events: none; }
/* The cross is as small as a letter, and can be hit like something of 32 by 48. */
.nk-ci-tag__cross { all: unset; position: relative; flex: 0 0 auto; margin-left: var(--space-2); color: var(--color-on-chrome-muted); cursor: pointer; }
.nk-ci-tag__cross::before { content: ""; position: absolute; inset: calc(-1 * var(--space-5)) calc(-1 * var(--space-3)) calc(-1 * var(--space-4)) calc(-1 * var(--space-2) - var(--space-px)); }
:is(.nk-ci-host__ctx, .nk-ap) + .nk-ci-line .nk-ci-tag__cross::before { top: calc(-1 * var(--space-3) - var(--space-0-5)); }
.nk-ci-tag__cross:hover { color: var(--color-on-chrome); }
.nk-ci-tag__cross svg { display: block; width: calc(var(--space-3) - var(--space-px)); height: calc(var(--space-3) - var(--space-px)); }
/* While it moves all of it is there, and what stands behind the words hangs on the right end. */
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag { position: absolute; padding: 0; overflow: hidden; }
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag > :first-child { position: absolute; left: calc(var(--space-3) - var(--space-px)); }
.nk-ci-line[data-moves][data-tight=""] .nk-ci-tag.nk-ci-tag .nk-ci-tag__words + .nk-ci-tag__time { display: block; position: absolute; right: calc(var(--space-3) - var(--space-px)); margin: 0; }
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag .nk-ci-tag__arrow { display: block; position: absolute; right: calc(var(--space-2) + var(--space-px)); margin: 0; }
.nk-ci-line[data-moves] .nk-ci-tag.nk-ci-tag .nk-ci-tag__cross { display: block; position: absolute; right: calc(var(--space-3) - var(--space-px)); margin: 0; }
`;

export function LineTag({ id, sign, words, time, said, tone, open, controls, off = false, gone, isNotice = false, onClick, onDismiss }: LineTagProps) {
  // Only what says how many there are may be shorter than its words.
  const number = sign === 'dot' ? /\d+/.exec(words)?.[0] : undefined;
  const className = ['nk-ci-tag', tone && `nk-ci-tag--${tone}`, number && 'nk-ci-tag--counts', isNotice && 'nk-ci-tag--notice', open && 'nk-ci-tag--open'].filter(Boolean).join(' ');
  // Whoever writes goes on writing: a click takes no focus away from the field, and the keyboard of a phone stays.
  const keepsFocus = { onMouseDown: (event: React.MouseEvent) => event.preventDefault() };
  const inside = (
    <>
      <span className="nk-ci-tag__words" data-number={number} aria-hidden={(isNotice && !!onClick) || undefined}>
        {sign === 'dot' ? <span className="nk-ci-tag__dot" /> : sign && <span className="nk-ci-tag__sign">{sign}</span>}
        <span className="nk-ci-tag__text">{unseen(words)}</span>
      </span>
      {time && <span className="nk-ci-tag__time">{time}</span>}
      {open !== undefined && (
        <span className="nk-ci-tag__arrow">
          <NockerlIcon name="chevronDown" />
        </span>
      )}
      <ComponentStyles name="line-tag" css={LINE_TAG_STYLES} />
    </>
  );
  const press = { type: 'button' as const, 'aria-expanded': open, 'aria-controls': controls, 'aria-label': unseenSaid(said), disabled: off, ...keepsFocus, onClick };
  if (!isNotice)
    return (
      <button className={className} data-tag={id} inert={gone} {...press}>
        {inside}
      </button>
    );
  return (
    <div className={className} data-tag={id} title={words} inert={gone}>
      {inside}
      {onClick && <button className="nk-ci-tag__all" {...press} />}
      {onDismiss && (
        <button type="button" className="nk-ci-tag__cross" aria-label={unseenSaid(`Dismiss: ${said}`)} tabIndex={open ? -1 : undefined} aria-hidden={open || undefined} {...keepsFocus} onClick={onDismiss}>
          <NockerlIcon name="x" />
        </button>
      )}
    </div>
  );
}

/** LEAF: a few words on a line. OWNS button: it has the edge of the box that it lies on, and is no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default LineTag;
