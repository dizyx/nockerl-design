/**
 * NockerlMessage is one message of a conversation, and the line below it.
 *
 * What the user wrote ends at the right and is only as wide as its words. A reply begins at the left and always
 * has the same width, from its first word on, so nothing moves while it is being written. Until that word comes,
 * a thin line stands in its place. Neither of them reaches the other side, however long it is, so one always
 * sees where a message comes from.
 *
 * Whatever comes from somewhere else, such as another chat or a script, stands in the middle and reaches neither side.
 * It is warm, says in its upper edge who has written it, and shows three lines of it at first.
 *
 * Everything ABOUT a message stands below the bubble and never in it: whether it arrived, when, by which
 * model, and what can be done about it. So the words always stay, also when something went wrong. The line
 * is one row, and breaks where there is no room for that.
 *
 * It brings its space along, 16px above it, or 8 inside a run. So put it into a list that leaves nothing
 * free between its items.
 */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { useAnnounce } from '../announce.js';
import { BELOW, FirstLine, useFirstWord, WIDEST } from '../behaviors/FirstWord.js';
import { MessageNote } from '../behaviors/MessageNote.js';
import { MessageSender, nameOf, type NockerlMessageSender } from '../behaviors/MessageSender.js';
import { MessageWaits, Waits, WAITS, type NockerlMessageWaits } from '../behaviors/MessageWaits.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { softInk } from '../softInk.js';

/** Who wrote a message: the user, the agent of this chat, or somebody else. It decides the side, the color, and where the small corners are. */
export type NockerlMessageFrom = 'user' | 'agent' | 'other';
/** Where a message stands in a run, which is several in a row from the same side. */
export type NockerlMessagePosition = 'alone' | 'first' | 'middle' | 'last';
/** How a message is doing. The first four are for what somebody has sent, the last four for a reply. */
export type NockerlMessageStatus = 'sending' | 'sent' | 'unsure' | 'notSent' | 'working' | 'needsAnswer' | 'stopped' | 'failed';

/** Something that can be done about a message, like "Retry". */
export interface NockerlMessageAction {
  /** The word for it. */
  label: string;
  /** The sign in front of the word, an svg. */
  icon?: ReactNode;
  onClick: () => void;
  /** It cannot be used right now. */
  disabled?: boolean | undefined;
}

export interface NockerlMessageProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'onCopy'> {
  /** Who wrote it. With `other` it needs a `sender`, too. */
  from: NockerlMessageFrom;
  /** Only for `other`: who has written it, as `{ name, of, icon, href, onOpen }`. It stands in the upper edge of the first message of a run, and a click opens the chat of whoever it was. */
  sender?: NockerlMessageSender | undefined;
  /** What a screen reader says before the message, such as the name of the agent. By default "You", "Reply", or "Message from" and the name of the `sender`. */
  fromLabel?: string | undefined;
  /** Where it stands in a run, which is several in a row from the same side. It decides the corners and the space above. */
  position?: NockerlMessagePosition | undefined;
  /** How it is doing, as a sign and a word below it. For the user `sending`, `sent`, `unsure` or `notSent`, and for the agent `working`, `needsAnswer`, `stopped` or `failed`. With `working` and nothing in it yet, a thin line stands in the place of its box, and it stays there with `needsAnswer`. */
  status?: NockerlMessageStatus | undefined;
  /** Other words for `status` or `waits`, such as "Not sent: no connection". */
  statusText?: string | undefined;
  /** Not for a reply: it has not been read yet, because one is still being written, and this is when it will be. It stands in the place of `status`. With `now`, its dot pulses until the message has been read. */
  waits?: NockerlMessageWaits | undefined;
  /** For one that waits for something else than a reply, together with `waits`: until when, ready to read, such as "Sunday, 11 PM". The words are "Waits until Sunday, 11 PM" then, and the only other way is "Now". */
  waitsUntil?: string | undefined;
  /** Why it can't be read earlier, in a few words that begin small, such as "subagents still work". They stand behind the word of `waits`: "Next step: subagents still work". With `now` they don't. */
  waitsReason?: string | undefined;
  /** Shows the other two as small buttons, and is called with the one that somebody has clicked on. */
  onWaitsChange?: ((when: NockerlMessageWaits) => void) | undefined;
  /** Shows "Take back" behind them, as long as nobody has read it. The app takes the message out of the chat then, and puts its words into the message box again. */
  onTakeBack?: (() => void) | undefined;
  /** What else there is to say about it, ready to read: the time, the model, how long it took. */
  meta?: string[] | undefined;
  /** Shows a copy button at the start of the line. Write to the clipboard in here, and give back its promise. */
  onCopy?: (() => void | Promise<void>) | undefined;
  /** What can be done about it, at the end of the line: `{ label, icon, onClick, disabled }`. */
  actions?: NockerlMessageAction[] | undefined;
  /** Draws a thin cyan line around the bubble. */
  selected?: boolean | undefined;
  /** Photos and the like, above the text. */
  media?: ReactNode;
  /** Props for the bubble alone, for example an `onContextMenu` that opens a menu. */
  bubbleProps?: HTMLAttributes<HTMLDivElement> | undefined;
  /** The message itself. Its parts stand below each other. As long as there is nothing, a reply has no box. From `other`, one sees three lines of it, and a button that shows the rest. */
  children?: ReactNode;
}

const tone = (color: string): string => `--nk-msg-tone: ${color}; --nk-msg-word: ${softInk(color, 'var(--color-on-canvas)')};`;

export const NOCKERL_MESSAGE_STYLES = `
/* All of the width belongs to it, also where other things are only as wide as their words. Its side says who has written it.
   Layout and style containment keeps work inside one message from rippling through a long conversation. */
.nk-msg { box-sizing: border-box; align-self: stretch; display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-1); min-width: 0; padding-top: var(--space-4);
  contain: layout style;
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
.nk-msg--middle, .nk-msg--last { padding-top: var(--space-2); }
.nk-msg--user { align-items: flex-end; }
/* It reaches neither side. */
.nk-msg--other { --nk-msg-warm: color-mix(in srgb, var(--color-accent-warm) 62%, var(--color-on-other-card)); align-items: center; }
/* Half of the name lies above the box, and half of it in there. */
.nk-msg--other:is(.nk-msg--alone, .nk-msg--first) { --nk-msg-top: calc(var(--space-4) + var(--space-0-5)); padding-top: calc(var(--space-6) + var(--space-0-5)); }

.nk-msg__bubble { ${IS_SOLID} box-sizing: border-box; max-width: ${WIDEST}; display: flex; flex-direction: column; gap: 10px;
  padding: var(--space-3); border: var(--space-px) solid; border-radius: var(--radius-bubble); overflow-wrap: break-word;
  /* the smallest one is as high as one with a single line of text */
  min-height: calc(var(--type-body-medium-line-height) + 2 * var(--space-3) + 2 * var(--space-px));
  box-shadow: ${dropShadow('level2')}, inset 0 var(--space-px) 0 var(--color-surface-highlight);
  transition: opacity var(--motion-duration-fast), filter var(--motion-duration-fast); }
.nk-msg__bubble > * { min-width: 0; max-width: 100%; }
.nk-msg__bubble > p { margin: 0; }
.nk-msg--agent .nk-msg__bubble { background: var(--color-card-alt); color: var(--color-on-card-alt); border-color: var(--color-alt-hairline); }
.nk-msg--user .nk-msg__bubble { background: linear-gradient(180deg, var(--color-user-card2), var(--color-user-card)); color: var(--color-on-user-card);
  /* a little darker than the lower end of the fill, so that the two do not read as one light line */
  border-color: color-mix(in srgb, var(--color-user-card) 72%, var(--color-shadow-tint)); }
.nk-msg--other .nk-msg__bubble { position: relative; background: linear-gradient(180deg, var(--color-other-card2), var(--color-other-card)); color: var(--color-on-other-card); border-color: color-mix(in srgb, var(--color-other-card) 72%, var(--color-shadow-tint)); }
/* A short one is as wide as a long one. Without this line it is only as wide as its words. */
.nk-msg:is(.nk-msg--agent, .nk-msg--other) .nk-msg__bubble { width: 100%; }
/* Both sides have the space that the other two have on one. */
.nk-msg--other .nk-msg__bubble { max-width: min(84%, calc(2 * var(--size-chat-bubble-max) - var(--size-chat-column-max))); }
.nk-msg--other:is(.nk-msg--alone, .nk-msg--first) .nk-msg__bubble { padding-top: var(--nk-msg-top); }
/* With nothing in it, there is no box. In its place stands the line of FirstWord.tsx, or nothing, when the reply has ended without a word. */
.nk-msg--agent .nk-msg__bubble:is(:empty, [data-empty]) { height: 0; min-height: 0; margin-bottom: ${BELOW}px; padding-block: 0; border-block-width: 0; box-shadow: none; overflow: clip; }
/* It waits for somebody, so nothing moves. */
.nk-msg--asks .nk-first__strip { animation-play-state: paused; }
/* With its first word it opens down from that line, as round as its height allows. What is in it stands still, below a curtain that goes away. */
.nk-msg--first-word { isolation: isolate; }
.nk-msg__bubble[data-opens] { position: relative; isolation: isolate; height: var(--nk-first-high); min-height: 0; padding-top: clamp(0px, var(--nk-first-high) - 2 * var(--space-px), var(--space-3)); padding-bottom: 0;
  border-block-width: min(var(--space-px), var(--nk-first-high) / 2); margin-bottom: var(--nk-first-below); overflow: clip; }
.nk-msg__bubble[data-opens]::after { content: ""; position: absolute; inset: 0; z-index: 9; background: inherit; opacity: var(--nk-first-curtain); }

/* The small corner is on the side of the one who wrote it, at the top. In a run, the first message has none, and one in the middle has two. */
.nk-msg--agent:not(.nk-msg--first) .nk-msg__bubble { border-top-left-radius: var(--radius-bubble-tail); }
.nk-msg--user:not(.nk-msg--first) .nk-msg__bubble { border-top-right-radius: var(--radius-bubble-tail); }
.nk-msg--agent.nk-msg--middle .nk-msg__bubble { border-bottom-left-radius: var(--radius-bubble-tail); }
.nk-msg--user.nk-msg--middle .nk-msg__bubble { border-bottom-right-radius: var(--radius-bubble-tail); }

.nk-msg--sending .nk-msg__bubble { opacity: .82; filter: brightness(.92); }
/* Its buttons have gone, and the focus is on the message itself. */
.nk-msg[tabindex="-1"]:focus { outline: none; }
.nk-msg[tabindex="-1"]:focus-visible .nk-msg__bubble { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-msg--selected .nk-msg__bubble { outline-offset: var(--space-0-5);
  outline: var(--border-width-selection) solid color-mix(in srgb, var(--color-accent-primary) calc(var(--border-opacity-selection) * 100%), transparent); }

/* The line below. Each row of it is 20px high: 16 for the words, and 2 above and below. Words may reach the other side, so that they need only one row on a phone, too. */
.nk-msg__line { box-sizing: border-box; display: flex; align-items: flex-start; gap: 10px; max-width: min(100%, var(--size-chat-column-max)); padding: 0 var(--space-2);
  font: var(--type-body-small-font-weight) var(--type-body-small-font-size)/var(--type-body-small-line-height) var(--type-body-small-font-family);
  color: var(--color-on-canvas-muted); overflow-wrap: anywhere; }
.nk-msg__words, .nk-msg__about { display: flex; flex-wrap: wrap; min-width: 0; }
.nk-msg__words { gap: var(--space-1) var(--space-4); }
.nk-msg__about { gap: 0 6px; }
.nk-msg--user :is(.nk-msg__words, .nk-msg__about) { justify-content: flex-end; }
.nk-msg--other :is(.nk-msg__words, .nk-msg__about) { justify-content: center; }
.nk-msg__status, .nk-msg__meta { box-sizing: border-box; padding: var(--space-0-5) 0; min-width: 0; }
.nk-msg__status { display: inline-flex; gap: 6px; color: var(--nk-msg-word); font-weight: var(--font-weight-label); }
/* As high as the first line, so that the sign stays beside it when the words break. */
.nk-msg__sign { flex: 0 0 auto; display: inline-flex; align-items: center; height: var(--type-body-small-line-height); }
:is(.nk-msg__sign, .nk-msg__action) svg { flex: 0 0 auto; display: block; width: 13px; height: 13px; }
.nk-msg__dot { width: 7px; height: 7px; border-radius: var(--radius-pill); background: var(--nk-msg-tone);
  animation: nk-msg-pulse var(--motion-duration-pulse) ease-in-out infinite alternate; }
@keyframes nk-msg-pulse { from { opacity: 1; } to { opacity: .3; } }
/* It can wait for minutes, so its dot stands still. */
.nk-msg__status--waits:not([data-now]) .nk-msg__dot { animation: none; }

.nk-msg__status--sending, .nk-msg__status--waits, .nk-msg__status--stopped { ${tone('var(--color-on-canvas-muted)')} }
/* It has arrived, so it is as quiet as the time beside it. */
.nk-msg__status--sent { --nk-msg-word: var(--color-on-canvas-muted); }
.nk-msg__status--unsure, .nk-msg__status--needsAnswer { ${tone('var(--color-status-warning)')} }
.nk-msg__status--needsAnswer .nk-msg__sign { color: var(--nk-msg-tone); }
.nk-msg__status--notSent, .nk-msg__status--failed { ${tone('var(--color-status-error)')} }
.nk-msg__status--working { ${tone('var(--color-accent-primary)')} }

/* An action takes only the room of its sign and its word. What a mouse or a finger hits is 24px high, and
   the part of it that is larger lies over the free space around. */
.nk-msg__action { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; min-height: var(--space-6);
  margin: calc(-1 * var(--space-0-5)) calc(-1 * var(--space-2)); padding: 0 var(--space-2); border-radius: var(--radius-small);
  color: var(--color-on-canvas); font-weight: var(--font-weight-regular); transition: background-color var(--motion-duration-fast); }
.nk-msg__action:hover:not(:disabled) { background: color-mix(in srgb, var(--color-on-canvas) 8%, transparent); }
.nk-msg__action:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); }
.nk-msg__action:disabled { cursor: not-allowed; opacity: .45; }
.nk-ico.nk-msg__copy { margin: calc(-1 * var(--space-0-5)) -5.5px; }

@media (prefers-reduced-motion: reduce) {
  .nk-msg__bubble, .nk-msg__action { transition: none; }
  .nk-msg__dot { animation: none; }
}
`;

/** It is on its way, or in line. */
const dot = <span className="nk-msg__dot" />;

const STATUS: Record<NockerlMessageStatus, { word: string; sign: ReactNode }> = {
  sending: { word: 'Sending', sign: dot },
  sent: { word: 'Sent', sign: <NockerlIcon name="check" /> },
  unsure: { word: 'May not have sent', sign: SIGNS.risk },
  notSent: { word: 'Not sent', sign: SIGNS.x },
  working: { word: 'Working', sign: SIGNS.ring },
  needsAnswer: { word: 'Waits for you', sign: SIGNS.hand },
  stopped: { word: 'Stopped', sign: SIGNS.square },
  failed: { word: 'Reply failed', sign: SIGNS.x },
};

/** A change to one of these is read out. Somebody who can't see it would wait for nothing otherwise. */
const WORTH_HEARING: NockerlMessageStatus[] = ['unsure', 'notSent', 'needsAnswer', 'stopped', 'failed'];

/**
 * One message.
 *
 * @example
 * <NockerlMessage from="user" status="sent" meta={['10:25 AM']}>Do the tests pass?</NockerlMessage>
 * <NockerlMessage from="agent" onCopy={copy} meta={['10:26 AM', 'Large 2.1', '4s']}>Yes, all 48.</NockerlMessage>
 * <NockerlMessage from="other" sender={{ name: 'Releases', of: 'Bookshop', onOpen: openIt }} meta={['10:31 AM']}>Version 2.4 is out.</NockerlMessage>
 */
export const NockerlMessage = forwardRef<HTMLElement, NockerlMessageProps>(function NockerlMessage({
  from,
  sender,
  fromLabel,
  position = 'alone',
  status: given,
  statusText,
  waits: wanted,
  waitsUntil,
  waitsReason,
  onWaitsChange,
  onTakeBack,
  meta = [],
  onCopy,
  actions = [],
  selected = false,
  media,
  bubbleProps,
  className,
  children,
  ...rest
}, ref) {
  const waits = from === 'agent' ? undefined : wanted;
  const status = waits ? undefined : given;
  const state = waits ?? status;
  const words = status && (statusText ?? STATUS[status].word);
  const [until, reason] = waits === 'now' ? [] : [waitsUntil, waitsReason];

  // Only a change while the message is on the page is news. One from yesterday says it when it is its turn.
  const announce = useAnnounce();
  const why = statusText || [until && `Waits until ${until}`, reason].filter(Boolean).join(': ');
  const before = useRef({ state, why });
  useEffect(() => {
    const isNew = state !== before.current.state;
    const isSaid = !!why && why !== before.current.why;
    before.current = { state, why };
    if (waits) {
      if (isNew || isSaid) announce(statusText ?? (until ? why : WAITS[waits].news + (reason ? `: ${reason}` : '')));
    } else if (isNew && status && words && WORTH_HEARING.includes(status)) announce(words);
  }, [announce, reason, state, status, statusText, until, waits, why, words]);

  // When the buttons of a message that waits go with the focus on them, it stays at the message.
  const article = useRef<HTMLElement>(null);
  useImperativeHandle(ref, () => article.current!, []);
  const focusLost = useRef(false);
  useLayoutEffect(() => {
    if (!focusLost.current) return;
    focusLost.current = false;
    if (!article.current!.hasAttribute('tabindex')) article.current!.tabIndex = -1;
    article.current!.focus({ preventScroll: true });
  });

  const bubble = useRef<HTMLDivElement>(null);
  const firstWord = useFirstWord(bubble, from === 'agent', status === 'working' || status === 'needsAnswer');

  const cls = ['nk-msg', `nk-msg--${from}`, `nk-msg--${position}`, firstWord.isThere ? 'nk-msg--first-word' : '', waits || status === 'sending' ? 'nk-msg--sending' : '', status === 'needsAnswer' ? 'nk-msg--asks' : '', selected ? 'nk-msg--selected' : '', className];
  const about = !!state || meta.length > 0;
  const said = fromLabel ?? (from === 'user' ? 'You' : from === 'agent' ? 'Reply' : `Message from ${sender ? nameOf(sender) : 'somewhere else'}`);
  return (
    <article {...rest} ref={article} className={cls.filter(Boolean).join(' ')} aria-label={selected ? `${said}, selected` : said}>
      {firstWord.isThere && <FirstLine lineRef={firstWord.line} />}
      <div {...bubbleProps} ref={bubble} className={['nk-msg__bubble', bubbleProps?.className].filter(Boolean).join(' ')}>
        {from === 'other' && sender && (position === 'alone' || position === 'first') && <MessageSender sender={sender} />}
        {media}
        {from === 'other' && children ? <MessageNote about={sender?.name}>{children}</MessageNote> : children}
      </div>
      {(about || onCopy || actions.length > 0) && (
        <div className="nk-msg__line">
          {onCopy && <NockerlCopyButton className="nk-msg__copy" size={24} iconSize={13} label="Copy message" onCopy={onCopy} />}
          {(about || actions.length > 0) && (
            <div className="nk-msg__words">
              {about && (
                <div className="nk-msg__about">
                  {state && (
                    <span className={`nk-msg__status nk-msg__status--${waits ? 'waits' : status}`} data-now={waits === 'now' ? '' : undefined}>
                      <span className="nk-msg__sign" aria-hidden="true">
                        {status ? STATUS[status].sign : dot}
                      </span>
                      {waits ? statusText ?? <Waits when={waits} until={until} reason={reason} /> : words}
                    </span>
                  )}
                  {state && meta.length > 0 && ' '}
                  {meta.length > 0 && <span className="nk-msg__meta">{meta.join(' · ')}</span>}
                </div>
              )}
              {waits && <MessageWaits waits={waits} until={until} onChange={onWaitsChange} onTakeBack={onTakeBack} focusLostRef={focusLost} />}
              {actions.map(({ label, icon, onClick, disabled = false }) => (
                <button key={label} type="button" className="nk-msg__action" disabled={disabled} onClick={onClick}>
                  {icon}
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <ComponentStyles name="message" css={NOCKERL_MESSAGE_STYLES} />
    </article>
  );
});

/** CONTAINER: the message takes any parts, and so does the room above it. OWNS button: the small actions
 *  in the line below, a sign and a word in one row of 12px text, are no NockerlButton. */
export const compose = {
  slots: { default: { accepts: '*' }, media: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlMessage;
