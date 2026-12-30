/**
 * MessageSender says who has written a message that comes from somewhere else. It lies in the middle of the upper edge of its box: a sign, a name,
 * and the project that it belongs to. A click opens the chat of whoever wrote it. It is an inner part of NockerlMessage, and it is not published.
 */
import type { MouseEvent, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { isPlainClick, LINK_AS_BUTTON } from '../asLink.js';
import type { ComposeContract } from '../compose-contract.js';
import { TAG_LOOK } from './LineTag.js';

/** Who has written a message that comes neither from the user nor from the agent of this chat. */
export interface NockerlMessageSender {
  /** The name of the other chat, like "PM". When nobody knows it, say what it is: "A script". */
  name: string;
  /** The project that it belongs to, when that is another one. */
  of?: string | undefined;
  /** A sign in front of the name, 16px large, such as the one of its project. */
  icon?: ReactNode;
  /** The address of its chat. The name is a link then. */
  href?: string | undefined;
  /** Opens its chat. */
  onOpen?: (() => void) | undefined;
}

/** What a screen reader hears for it: "PM, Nockerl Design". */
export const nameOf = ({ name, of }: NockerlMessageSender): string => (of ? `${name}, ${of}` : name);

export const MESSAGE_SENDER_STYLES = `
/* As wide as the words below it, so a long name never reaches the corners. */
.nk-from { position: absolute; top: calc(-1 * var(--space-3) - var(--space-px)); left: var(--space-3); right: var(--space-3); display: flex; justify-content: center; pointer-events: none; }
.nk-from__tag { margin: 0; min-width: 0; ${TAG_LOOK} height: var(--space-6); gap: 7px; border: var(--space-px) solid color-mix(in srgb, var(--color-accent-warm) 62%, transparent); color: var(--color-on-other-card); font-weight: var(--font-weight-light); }
.nk-from__sign { flex: 0 0 auto; margin-left: calc(-1 * var(--space-0-5) - var(--space-px)); }
.nk-from__sign svg, .nk-from__sign img { display: block; width: var(--space-4); height: var(--space-4); }
.nk-from__name, .nk-from__of { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-from__name { font-weight: var(--font-weight-regular); }
/* It gives way before the name does. */
.nk-from__of { flex-shrink: 9999; color: var(--nk-msg-warm); }
:is(a, button).nk-from__tag { ${LINK_AS_BUTTON} cursor: pointer; pointer-events: auto; transition: background-color var(--motion-duration-fast); }
:is(a, button).nk-from__tag:hover { background: color-mix(in srgb, var(--color-on-chrome) 8%, var(--color-chrome-surface)); }
:is(a, button).nk-from__tag:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
/* A finger needs 48. Below it the words begin, so it reaches further up. */
:is(a, button).nk-from__tag::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4) - var(--space-px)) calc(-1 * var(--space-2) - var(--space-px)) calc(-1 * var(--space-2) - var(--space-px)); }
@media (prefers-reduced-motion: reduce) { :is(a, button).nk-from__tag { transition: none; } }
`;

export function MessageSender({ sender }: { sender: NockerlMessageSender }) {
  const { name, of, icon, href, onOpen } = sender;
  const words = (
    <>
      {icon && (
        <span className="nk-from__sign" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="nk-from__name">{name}</span>
      {of && <span className="nk-from__of">{of}</span>}
    </>
  );
  const label = `Open the chat of ${nameOf(sender)}`;
  const go = (event: MouseEvent): void => {
    if (!onOpen || !isPlainClick(event)) return;
    event.preventDefault();
    onOpen();
  };
  return (
    <span className="nk-from">
      {href ? (
        <a className="nk-from__tag" href={href} aria-label={label} onClick={go}>
          {words}
        </a>
      ) : onOpen ? (
        <button type="button" className="nk-from__tag" aria-label={label} onClick={() => onOpen()}>
          {words}
        </button>
      ) : (
        <span className="nk-from__tag">{words}</span>
      )}
      <ComponentStyles name="message-sender" css={MESSAGE_SENDER_STYLES} />
    </span>
  );
}

/** LEAF: a name on an edge. OWNS button and a: it has the edge that it lies on, and is no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default MessageSender;
