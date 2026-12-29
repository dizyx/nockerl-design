/**
 * LineQuestion is what stands in the message box while Nockerl asks something: what it asks, what it is about, and the answers. It is
 * an inner part of NockerlChatInput, and it is not published.
 *
 * What it is about scrolls when it has no room. The question, what gets lost, and the answers are always in view.
 */
import { useId, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { softInk } from '../softInk.js';
import { unseen } from '../unseen.js';

/** Something that Nockerl has to ask before it goes on. */
export interface NockerlQuestion {
  /** Another one is another question. Most of them have the same title, so only this says it. */
  id: string;
  /** The words of the tag: "1 question". */
  line: string;
  /** What it asks: "Run this command?" */
  title: string;
  /** Which of several questions this is, counted from 1. */
  at?: number | undefined;
  /** How many of them wait. With more than one, "1 of 3" stands beside the title. */
  of?: number | undefined;
  /** Shows two small arrows beside that, and is called with the place that somebody wants to see. */
  onMove?: ((at: number) => void) | undefined;
  /** What it is about, as it would happen: a code box, a few facts, something to choose from. It scrolls when it has no room. */
  content?: ReactNode;
  /** What gets lost, in a few words. It stands above the answers, in orange, and is always in view. */
  riskNote?: string | undefined;
  /** The answers: `NockerlApprovalActions`. They are always in view, and do nothing in the first 0.7 seconds. */
  actions: ReactNode;
  /** Whether the box is open for it, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when the box opens or closes for it, also by itself: when it comes, and when it is answered. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

/** So long the answers do nothing. Whoever was about to click on something else has not read the question yet. */
export const NOT_YET = 700;

export const LINE_QUESTION_STYLES = `
.nk-ci-ask { box-sizing: border-box; padding: calc(var(--space-2) + var(--space-0-5)) 0 var(--space-3); color: var(--color-on-chrome); }
.nk-ci-ask__head { display: flex; align-items: center; gap: calc(var(--space-2) + var(--space-px)); }
.nk-ci-ask__hand { flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: var(--radius-pill); background: var(--color-status-warning); color: var(--color-core-black); }
.nk-ci-ask__hand svg, .nk-ci-ask__risk svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-ci-ask__title { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; font: var(--font-weight-label) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-ci-ask__place { flex: 0 0 auto; display: flex; align-items: center; gap: var(--space-1); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); white-space: nowrap; }
.nk-ci-ask__arrow { all: unset; position: relative; border-radius: var(--space-1); cursor: pointer; }
.nk-ci-ask__arrow::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-3)); }
.nk-ci-ask__arrow:hover { color: var(--color-on-chrome); }
.nk-ci-ask__arrow:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-ci-ask__arrow:disabled { opacity: .35; color: inherit; cursor: default; }
.nk-ci-ask__arrow svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-ci-ask__content { margin-top: calc(var(--space-2) + var(--space-0-5)); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; border-radius: var(--space-2); }
.nk-ci-ask__content:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-ci-ask__risk { display: flex; align-items: flex-start; gap: calc(var(--space-2) - var(--space-px)); margin: calc(var(--space-2) + var(--space-px)) 0 0; color: ${softInk('var(--color-accent-warm)', 'var(--color-on-chrome)')}; font: var(--font-weight-label) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-ci-ask__risk svg { flex: 0 0 auto; margin-top: var(--space-px); color: var(--color-accent-warm); }
.nk-ci-ask__answers { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-2); margin-top: var(--space-3); }
`;

/** A click on one of these takes no focus away from the field, so whoever writes goes on writing. */
const keepsFocus = { onMouseDown: (event: MouseEvent) => event.preventDefault() };

export function LineQuestion({ id, title, at = 1, of = 1, onMove, content, riskNote, actions, isOpen }: NockerlQuestion & { isOpen: boolean }) {
  // The clock begins again with each question, and each time the box opens.
  const since = useRef(0);
  useLayoutEffect(() => void (since.current = performance.now()), [id, isOpen]);
  const waits = (event: MouseEvent): void => {
    if (performance.now() - since.current >= NOT_YET) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const name = useId();
  const arrow = (to: number, icon: 'chevronLeft' | 'chevronRight', label: string) =>
    onMove && (
      <button type="button" className="nk-ci-ask__arrow" aria-label={label} disabled={to < 1 || to > of} {...keepsFocus} onClick={() => onMove(to)}>
        <NockerlIcon name={icon} />
      </button>
    );
  return (
    <div className="nk-ci-ask" role="group" aria-labelledby={name}>
      <div className="nk-ci-ask__head">
        <span className="nk-ci-ask__hand" aria-hidden="true">
          {SIGNS.hand}
        </span>
        <span id={name} className="nk-ci-ask__title">
          {unseen(title)}
        </span>
        {of > 1 && (
          <span className="nk-ci-ask__place">
            {arrow(at - 1, 'chevronLeft', 'The question before')}
            {`${at} of ${of}`}
            {arrow(at + 1, 'chevronRight', 'The next question')}
          </span>
        )}
      </div>
      {content !== undefined && content !== null && (
        <div className="nk-ci-ask__content" role="group" aria-labelledby={name}>
          <div>{content}</div>
        </div>
      )}
      {riskNote && (
        <p className="nk-ci-ask__risk">
          {SIGNS.risk}
          <span>{unseen(riskNote)}</span>
        </p>
      )}
      <div className="nk-ci-ask__answers" onClickCapture={waits} {...keepsFocus}>
        {actions}
      </div>
      <ComponentStyles name="line-question" css={LINE_QUESTION_STYLES} />
    </div>
  );
}

/** CONTAINER: what it is about, and the answers. OWNS button: the two small arrows. */
export const compose = { slots: { content: { accepts: '*', required: false }, actions: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default LineQuestion;
