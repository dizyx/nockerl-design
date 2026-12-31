/**
 * LineNotice is what stands in the message box when somebody opens a notice: all of it, in his own time. It is an inner part of
 * NockerlChatInput, and it is not published. There is nothing to answer, so nothing here is a button.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { unseen } from '../unseen.js';

/** Something that somebody should know before he goes on, like a recording that gave no text. */
export interface NockerlNotice {
  /** In a few words: "The recording gave no text". */
  line: string;
  /** All of it: what has happened, and what somebody can do now. With it, a click on the tag opens the box, and there it stands. */
  fullText?: string | undefined;
  /** Its sign, an svg. An error has one of its own. */
  icon?: ReactNode;
  /** Something went wrong. Its tag is red then. */
  isError?: boolean | undefined;
  /** Shows a small cross, and is called when somebody clicks on it. While the box is open for it, an arrow stands in that place. */
  onDismiss?: (() => void) | undefined;
  /** Whether the box is open for it, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when the box opens or closes for it, also when it closes because the notice is gone. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
}

export const LINE_NOTICE_STYLES = `
.nk-ci-note { box-sizing: border-box; display: flex; align-items: flex-start; gap: calc(var(--space-2) + var(--space-px)); padding: calc(var(--space-2) + var(--space-0-5)) 0 var(--space-3); color: var(--color-on-chrome); }
/* The coin of a question, in the color of what it says. Black can be read on red in both themes. */
.nk-ci-note__coin { flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--color-on-chrome) 14%, transparent); }
.nk-ci-note__coin--error { background: var(--color-status-error); color: var(--color-core-black); }
.nk-ci-note__coin svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
/* Its first line stands beside the middle of the coin. */
.nk-ci-note__text { box-sizing: border-box; flex: 1 1 0; min-width: 0; margin: 0; padding-top: var(--space-0-5); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); white-space: pre-wrap; overflow-wrap: anywhere; }
`;

/** Something went wrong. In a coin the line is thicker, or nobody would see it. */
const FAILED = <NockerlIcon name="x" strokeWidth={2.6} />;

export function LineNotice({ fullText = '', icon, isError = false }: NockerlNotice) {
  const sign = isError ? FAILED : icon;
  return (
    <div className="nk-ci-note">
      {sign && (
        <span className={isError ? 'nk-ci-note__coin nk-ci-note__coin--error' : 'nk-ci-note__coin'} aria-hidden="true">
          {sign}
        </span>
      )}
      <p className="nk-ci-note__text">{unseen(fullText.trim())}</p>
      <ComponentStyles name="line-notice" css={LINE_NOTICE_STYLES} />
    </div>
  );
}

/** LEAF: a sign and a text. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default LineNotice;
