/**
 * ChatAside is a sign and a few quiet words at the end of the field of a NockerlChatInput, for as long as that is empty: "No ZDR". The words of the empty
 * field end in front of it. It goes with the first letter, and whoever writes has the whole field. It is an inner part, and it is not published.
 */
import type { MouseEvent, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

/** What stands at the end of the empty field. */
export interface NockerlChatAside {
  /** Two or three words. They always stand there whole, and the placeholder ends in front of them. */
  words: string;
  /** A sign in front of them, an svg. */
  icon?: ReactNode;
  /** What a screen reader says for them when it comes to the field. Without it, it reads the `words`. */
  label?: string | undefined;
}

export const CHAT_ASIDE_STYLES = `
/* 12 in front of the round button, and 12 behind the words of the empty field. The pill and the field have some of that already. */
.nk-ca { box-sizing: border-box; flex: 0 0 auto; align-self: stretch; display: flex; align-items: center; justify-content: flex-end; padding-inline: var(--space-1) var(--space-2); cursor: text; -webkit-user-select: none; user-select: none; transition: opacity .12s var(--motion-easing-standard); }
.nk-ca__words { flex: 0 0 auto; display: flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); white-space: nowrap; color: var(--color-on-chrome-muted);
  font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-ca__words svg { display: block; width: var(--icon-sm); height: var(--icon-sm); stroke-width: 1.75; }
/* While it fades it takes no room any more, so the field has all of it from the first letter on. The words hang out at the left, and stay where they were. */
.nk-ca--gone { width: 0; padding-inline-start: 0; margin-inline-start: calc(-1 * var(--space-3)); opacity: 0; pointer-events: none; }
/* The words of the empty field are one line then, and give way. They are drawn once more above the ones of the field: as long as the cursor is in there, a browser
   cuts its own in the middle of a letter. */
.nk-ci--aside .nk-ci__field::placeholder { color: transparent; white-space: nowrap; overflow: hidden; }
.nk-ca-hint { box-sizing: border-box; min-width: 0; padding: var(--space-2) var(--space-1); font: inherit; font-family: var(--font-family-sans); font-size: var(--font-size-14); line-height: var(--font-line-height-20);
  letter-spacing: normal; word-spacing: normal; text-align: start; text-indent: 0; text-transform: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-chrome-muted);
  pointer-events: none; -webkit-user-select: none; user-select: none; }
@media (prefers-reduced-motion: reduce) { .nk-ca { transition: none; } }
`;

export function ChatAside({ aside: { icon, words }, isGone, field }: { aside: NockerlChatAside; isGone: boolean; field: RefObject<HTMLTextAreaElement | null> }) {
  /** It is no button. Whoever clicks there wants to write. */
  const goToField = (event: MouseEvent): void => {
    event.preventDefault();
    field.current?.focus();
  };
  return (
    // A screen reader hears it with the field.
    <span className={isGone ? 'nk-ca nk-ca--gone' : 'nk-ca'} aria-hidden="true" onMouseDown={goToField}>
      <span className="nk-ca__words">
        {icon}
        {words}
      </span>
      <ComponentStyles name="chat-aside" css={CHAT_ASIDE_STYLES} />
    </span>
  );
}

/** The words of the empty field. A screen reader has them from the field itself. */
export const ChatHint = ({ words }: { words: string }) => (
  <span className="nk-ca-hint" aria-hidden="true">
    {words}
  </span>
);

/** LEAF: a sign and its words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default ChatAside;
