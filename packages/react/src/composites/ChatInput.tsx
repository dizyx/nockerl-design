/**
 * NockerlChatInput: the canonical FLOATING PILL bottom-of-chat input, brought up from
 * the Android app (chat/ui/ChatInputBar.kt) as design-system truth. The
 * web mirror of the shipped Compose `NockerlChatInput`. Canonical truth is the native
 * component; this is 1:1 the same grammar.
 *
 * The praised design is KEPT verbatim: a large, fully-rounded pill that FLOATS above
 * the message cards: chrome plane + the design-laws §2 SIGNATURE floating border
 * (--border-width-floating in the full accent) + the Level3 lift, never a glow. It is laid
 * out `[attach] [text field] [send/mic]`.
 *
 * **The one refinement: a CLEAN send↔mic switch.** The trailing 48px accent
 * circle is a single toggle: SEND as soon as a text or a picture waits (auto), MIC before that; a
 * long-press flips a manual override (until the words change, or a send fires). Where the app
 * hard-swapped two same-color glyphs (busy, ambiguous), the glyph now CROSS-FADES +
 * scales between mic and send on the fast/standard motion tokens: one legible morph,
 * an interpolatable-props transition (design-laws §4), frozen under
 * prefers-reduced-motion. Tap fires the current mode.
 *
 * This is the DESIGN grammar (pill + attach + field + send/mic); the app's voice state
 * machine (recording/transcribing/streaming), attachments, and the attach dropdown
 * compose AROUND this, not baked in here (NockerlAttachmentPopover + the Recording HUD
 * ride ABOVE the pill as siblings).
 *
 * Platform note (unify brand expression, honor platform behavior): on web,
 * Enter SENDS (Shift+Enter inserts a newline), because the native pill has no hardware
 * return-to-send. The field is a real <textarea> that auto-grows to 5 lines (the
 * native OutlinedTextField maxLines = 5), transparent INSIDE the pill so it reads as
 * part of the pill, deliberately NOT the recessed NockerlTextArea well (a well-in-a-pill
 * would be a box-in-a-box; the native field is transparent for the same reason).
 *
 * TOKEN-REACTIVE: every color / radius / spacing / motion value is a var(--token);
 * literals remain only for pure geometry the ramp does not name. No backticks in STYLES.
 */
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { ChatAside, ChatHint, type NockerlChatAside } from '../behaviors/ChatAside.js';
import type { NockerlNotice } from '../behaviors/LineNotice.js';
import type { NockerlQuestion } from '../behaviors/LineQuestion.js';
import { MessageLine, type NockerlRunning } from '../behaviors/MessageLine.js';
import { endsAWord } from '../composing.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlAttachmentPopover, type NockerlAttachment } from './AttachmentPopover.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { IS_SOLID } from '../onTriangles.js';
import { focusIsLost } from '../opening.js';

/** What the round button does instead of sending or recording. */
export interface NockerlChatAction {
  /** Its sign, an svg. */
  icon: ReactNode;
  /** What a screen reader calls it: "Finish the recording". */
  label: string;
  /** Called when somebody clicks on the round button. */
  onClick: () => void;
}

export interface NockerlChatInputProps {
  /** The text in the field. */
  value: string;
  /** Called when the text changes. */
  onValueChange: (next: string) => void;
  /** Called when somebody sends: with the round button while it shows the arrow, or with Enter. */
  onSend: () => void;
  /** Called when somebody clicks on the round button while it shows the microphone. */
  onMic: () => void;
  /** Something else that the round button does right now, like finishing a recording, or trying again. Without it, the button sends or records. */
  action?: NockerlChatAction | undefined;
  /** Shown while the field is empty. */
  placeholder?: string | undefined;
  /** A sign and a few quiet words at the end of the field, as long as that is empty, like "No ZDR". The placeholder ends in front of them, in one line. */
  aside?: NockerlChatAside | undefined;
  /** What a screen reader calls the field. */
  ariaLabel?: string | undefined;
  /** Dims the pill and stops it from responding. */
  disabled?: boolean | undefined;
  /** Shows the attach button, and is called when somebody clicks on it. */
  onAttach?: (() => void) | undefined;
  /** The sign of that button. Without it, a plus. */
  attachIcon?: ReactNode;
  /** Another control in place of the attach button. */
  leadingAccessory?: ReactNode;
  /** Pictures that wait to be sent. They stand above the pill, as a `NockerlAttachmentPopover`. One of them is a message, also without a text. */
  attachments?: NockerlAttachment[] | undefined;
  /** Called with the place of a picture in the list, when somebody takes it away. */
  onRemoveAttachment?: ((index: number) => void) | undefined;
  /** Something between the pictures and the pill, like a chip or the recording HUD. */
  contextAccessory?: ReactNode;
  /** What still runs, also after the reply: a tag on the line of the pill, which opens a list. Without it, nothing is different. */
  running?: NockerlRunning | undefined;
  /** Something that Nockerl has to ask: a yellow tag on the line. When it comes, the box opens by itself with the question and its answers. */
  question?: NockerlQuestion | undefined;
  /** Something that somebody should know, like a recording that gave no text. Its tag stands in the place of `running`. */
  notice?: NockerlNotice | undefined;
  /** Shows "Stop" on the line of the pill, and is called when somebody clicks on it. Pass it while a reply is written, and leave it out when the reply is done. */
  onStop?: (() => void) | undefined;
  /** Somebody has stopped the reply, and it has not answered yet. The button is off then, and says "Stopping". */
  stopping?: boolean | undefined;
  /**
   * Called with how much higher the pill gets when something opens on its line, and with 0 when that closes. So the chat can end above a question. It is
   * called once at the beginning of the movement, with the height at its end, and again when another question or a narrower window changes that.
   */
  onOpenHeight?: ((height: number) => void) | undefined;
  /**
   * Whether Escape closes what is open on the line. With `false`, that key goes to the app, which closes it with `expanded` when it is its turn: first a photo
   * above the page, for example, and then the question.
   */
  closesOnEscape?: boolean | undefined;
  /** So many lines the field grows to before it scrolls. */
  maxLines?: number | undefined;
  /** Extra class on the frame around the pill, its line and what stands above them. So a width or a margin counts for all of it. */
  className?: string | undefined;
}

// The floating pill recipe. Chrome surface + the §2 signature accent floating border +
// the L3 neutral lift with a top catch-light (solid depth, no glow per design-laws §1).
// The field is transparent INSIDE the pill (part of the pill, never a box-in-a-box);
// the trailing send/mic circle is solid accent with an on-accent glyph. The send↔mic
// morph animates opacity + scale only (interpolatable props per §4) on the fast/standard
// motion tokens, frozen under reduced motion.
export const NOCKERL_CHAT_INPUT_STYLES = `
.nk-ci {
  ${IS_SOLID}
  /* The CONCENTRIC gap: at the single-line rest height (6 + 48 + 6 = 60)
     the 48px action circle keeps an EQUAL 6px gap against the pill's rounded end-cap
     (and top/bottom): the circle sits concentric with the end-cap. Leading stays 12
     (space-3) so the attach glyph breathes like the native start inset. */
  --nk-ci-gap: calc(var(--space-1) + var(--space-0-5));
  display: flex; align-items: center; width: 100%; box-sizing: border-box;
  /* align-items: CENTER (the native Row's CenterVertically): the input text sits
     vertically centered in the pill, and everything stays centered as the
     field grows to five lines. */
  padding: var(--nk-ci-gap) var(--nk-ci-gap) var(--nk-ci-gap) var(--space-3);
  gap: var(--space-1);
  background: var(--color-chrome-surface);
  border-radius: var(--radius-pill);
  /* design-laws §2, the SIGNATURE floating-over-content border on the pill CONTAINER:
     the ratified --border-width-floating in the full accent (the web echo of native
     ChatInputBar's BorderStroke(NockerlFloatingBorderWidth, accent)). */
  border: var(--border-width-floating) solid var(--color-accent-primary);
  /* Level3: floating chrome the message cards scroll UNDER; lit from above. */
  box-shadow: ${dropShadow('level3')},
              inset 0 var(--space-px) 0 var(--color-surface-highlight);
}
.nk-ci--disabled { opacity: .72; }
/* the leading attach button: muted ink (a quiet secondary affordance). Its hover wash
   is a CIRCLE inside the pill: the plain IconButton's default rounded-square
   wash reads as a foreign corner inside a stadium, so the pill rounds it fully. */
.nk-ci__attach.nk-ico { flex: 0 0 auto; color: var(--color-on-chrome-muted); }
.nk-ci__attach.nk-ico--plain { border-radius: var(--radius-pill); }

/* THE FIELD: transparent, part of the pill (never a recessed well-in-a-pill). Ink on
   the chrome on-tokens; caret is the accent; grows 1 -> 5 lines then scrolls. Its room
   can hold a second drawing of the words of the empty field, in the same place. */
.nk-ci__room { flex: 1 1 auto; min-width: 0; display: grid; }
.nk-ci__room > * { grid-area: 1 / 1; }
.nk-ci__field {
  box-sizing: border-box;
  width: 100%; min-width: 0; resize: none; border: 0; outline: 0; background: transparent;
  font: inherit; font-family: var(--font-family-sans); font-size: var(--font-size-14);
  line-height: var(--font-line-height-20); color: var(--color-on-chrome);
  caret-color: var(--color-accent-primary);
  padding: var(--space-2) var(--space-1);
  /* maxLines is a param: the cap rides a custom property (default 5). */
  max-height: calc(var(--font-line-height-20) * var(--nk-ci-max-lines, 5) + var(--space-4));
  overflow-y: auto; scrollbar-width: thin;
}
/* The frame around the pill and what stands above it: pictures that wait to be sent, and a chip or a recording. It is
   always there, also around a pill alone. If it came with the first picture, the field would get a new parent, and
   whoever is writing would lose the cursor.
   It is as wide as the chat above it, from the left side of a reply to the right side of what the user wrote, and stands in the middle. A class of the app can change that, so it is weaker than any class. */
.nk-ci-host { display: flex; flex-direction: column; gap: var(--space-2); }
:where(.nk-ci-host) { width: 100%; max-width: var(--size-chat-column-max); margin-inline: auto; }
.nk-ci-host > .nk-ap { align-self: flex-start; max-width: 100%; }
.nk-ci-host__ctx { display: flex; justify-content: center; }
.nk-ci__field::placeholder { color: var(--color-on-chrome-muted); }
.nk-ci__field:disabled { cursor: not-allowed; }
/* FIELD FOCUS reads on the pill's OWN §2 edge: the border BRIGHTENS to the accent-hi
   tone (an interpolatable border-color shift, §4) instead of drawing a second concentric
   ring that would double the signature edge (text fields always match :focus-visible, so
   an outline would halo on every click). The caret + the brightened edge carry focus;
   the attach + send controls keep their own :focus-visible outlines. */
.nk-ci { transition: border-color .12s var(--motion-easing-standard); }
.nk-ci:has(.nk-ci__field:focus) { border-color: var(--color-accent-primary-hi); }

/* THE SEND/MIC CIRCLE: a solid accent key (48px), lit from above; the glyph is
   knocked to on-accent. Feedback animates brightness/transform only (§4). */
.nk-ci__action {
  flex: 0 0 auto; position: relative; display: inline-flex; align-items: center; justify-content: center;
  width: var(--space-12); height: var(--space-12); border-radius: var(--radius-pill);
  border: 0; padding: 0; cursor: pointer;
  background: var(--color-accent-primary); color: var(--color-on-accent);
  box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-core-white) 28%, transparent);
  transition: filter .12s var(--motion-easing-standard), transform .12s var(--motion-easing-standard);
  touch-action: manipulation; -webkit-user-select: none; user-select: none;
}
.nk-ci__action:hover:not(:disabled) { filter: brightness(1.06); }
.nk-ci__action:active:not(:disabled) { transform: scale(.94); filter: brightness(.92); }
.nk-ci__action:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-ci__action:disabled { cursor: not-allowed; background: color-mix(in srgb, var(--color-accent-primary) 38%, transparent); }

/* the MORPH: both glyphs stack in one grid cell; the active one fades + scales IN
   (0.6 -> 1) as the other fades + scales OUT, on the fast/standard motion tokens.
   One legible morph instead of a same-color hard swap. */
.nk-ci__glyphs { display: grid; place-items: center; }
.nk-ci__glyph {
  grid-area: 1 / 1; display: inline-flex; opacity: 0; transform: scale(.6);
  transition: opacity var(--motion-duration-fast) var(--motion-easing-standard),
              transform var(--motion-duration-fast) var(--motion-easing-standard);
}
.nk-ci__glyph svg { display: block; width: var(--space-5); height: var(--space-5); }
.nk-ci__glyph--on { opacity: 1; transform: scale(1); }

@media (prefers-reduced-motion: reduce) {
  .nk-ci, .nk-ci__action, .nk-ci__glyph { transition: none; }
}
`;

// ─── glyphs (stroke icons on currentColor, the on-accent ink tints them) ──────
const IconPlus = <NockerlIcon path="M12 5v14M5 12h14" />;
// the SEND glyph, the Material filled send (aims RIGHT, exactly the
// Icons.AutoMirrored.Filled.Send the native circle draws). A FILLED path, so it stays a
// bespoke fill-based svg (the NockerlIcon shell is stroke-based), the same sanctioned
// inline-fill exception as the HUD's stop square. Material Icons: send.
const IconSend = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);
// the standard mic, which mirrors the native NockerlMicIcon path grammar. Lucide: mic.
const IconMic = (
  <NockerlIcon>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </NockerlIcon>
);

const LONG_PRESS_MS = 500;
const NO_PICTURES: NockerlAttachment[] = [];

/**
 * A single Nockerl chat input, the floating pill: [attach] [field] [send/mic]. The
 * action circle auto-picks SEND (text present) or MIC (empty); long-press flips a
 * manual override; Enter sends (Shift+Enter = newline); the field auto-grows to five
 * lines. Ride NockerlAttachmentPopover / the Recording HUD ABOVE the pill as siblings.
 */
export const NockerlChatInput = forwardRef<HTMLTextAreaElement, NockerlChatInputProps>(function NockerlChatInput(
  {
    value,
    onValueChange,
    onSend,
    onMic,
    action,
    placeholder = 'Message Nockerl…',
    aside,
    ariaLabel = 'Message',
    disabled = false,
    onAttach,
    attachIcon = IconPlus,
    leadingAccessory,
    attachments,
    onRemoveAttachment,
    contextAccessory,
    running,
    question,
    notice,
    onStop,
    stopping,
    onOpenHeight,
    closesOnEscape,
    maxLines = 5,
    className,
  },
  ref,
) {
  const hasWords = value.trim().length > 0;
  const hasAttachments = attachments != null && attachments.length > 0;
  // Auto mode: SEND when there's content, a text or a picture, and MIC when there is none. A long-press turns that
  // around, for the words that are there. So whoever has turned to the microphone, to say something about a picture,
  // can send as soon as his words have come.
  const [override, setOverride] = useState<{ sends: boolean; words: string } | null>(null);
  const sendMode = override?.words === value ? override.sends : hasWords || hasAttachments;
  // Its sign fades out when it is over, so it stays until then.
  const [lastAction, setLastAction] = useState(action);
  if (action && action !== lastAction) setLastAction(action);

  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const setFieldRef = useCallback(
    (el: HTMLTextAreaElement | null) => {
      fieldRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  // Auto-grow: 1 line at rest, up to the CSS max-height (5 lines), then scrolls.
  const grownAt = useRef(0);
  const grow = useCallback(() => {
    const el = fieldRef.current;
    if (!el) return;
    grownAt.current = el.clientWidth;
    if (el.getClientRects().length === 0) return;
    el.style.height = 'auto';
    el.style.height = String(el.scrollHeight) + 'px';
  }, []);
  useEffect(grow, [grow, value]);
  // In another width the lines break anew. As long as nobody sees the field it has no width at all, and keeps its height.
  useEffect(() => {
    const el = fieldRef.current!;
    let frame = 0;
    const sizes = new ResizeObserver(() => {
      if (el.clientWidth === 0 || el.clientWidth === grownAt.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(grow);
    });
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [grow]);

  const fireSend = useCallback(() => {
    setOverride(null);
    onSend();
  }, [onSend]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      // Web platform behavior: Enter sends, Shift+Enter breaks the line.
      if (e.key === 'Enter' && !e.shiftKey && !endsAWord(e.nativeEvent)) {
        e.preventDefault();
        // While the button does something else, like ending a recording, the words for a picture may still be on their way.
        if (!disabled && (hasWords || (hasAttachments && !action))) fireSend();
      }
    },
    [disabled, hasWords, hasAttachments, action, fireSend],
  );

  // Long-press on the action circle flips the send/mic override (the native
  // longPressPop gesture); the click that follows a long-press is swallowed.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const clearPress = useCallback(() => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }, []);
  const onPointerDown = useCallback(
    (_e: ReactPointerEvent) => {
      if (disabled || action) return;
      longPressed.current = false;
      clearPress();
      pressTimer.current = setTimeout(() => {
        longPressed.current = true;
        setOverride({ sends: !sendMode, words: value });
      }, LONG_PRESS_MS);
    },
    [disabled, action, sendMode, value, clearPress],
  );
  const onActionClick = useCallback(() => {
    if (longPressed.current) {
      longPressed.current = false; // the long-press already flipped the mode
      return;
    }
    if (action) action.onClick();
    else if (sendMode) fireSend();
    else onMic();
  }, [action, sendMode, fireSend, onMic]);
  useEffect(() => clearPress, [clearPress]);
  /** Whoever is writing goes on writing: a click on a button of the box leaves the cursor in the field. */
  const keepFocus = (e: MouseEvent): void => e.preventDefault();

  // Everything around it always stands in the same place, so that the field stays the same one while somebody writes.
  const pill = (
    <div
      className={['nk-ci', disabled && 'nk-ci--disabled', aside && 'nk-ci--aside'].filter(Boolean).join(' ')}
      style={maxLines !== 5 ? ({ ['--nk-ci-max-lines' as string]: String(maxLines) } as React.CSSProperties) : undefined}
    >
      {leadingAccessory ??
        (onAttach && (
          <NockerlIconButton
            icon={attachIcon}
            label="Attach"
            onMouseDown={keepFocus}
            onClick={onAttach}
            disabled={disabled}
            variant="plain"
            size={36}
            className="nk-ci__attach"
          />
        ))}
      <span className="nk-ci__room">
        <textarea
          ref={setFieldRef}
          className="nk-ci__field"
          rows={1}
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-description={aside && (aside.label ?? aside.words)}
          disabled={disabled}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={onKeyDown}
        />
        {aside && value === '' && <ChatHint words={placeholder} />}
      </span>
      {aside && <ChatAside aside={aside} isGone={value !== ''} field={fieldRef} />}
      <button
        type="button"
        className="nk-ci__action"
        aria-label={action?.label ?? (sendMode ? 'Send' : 'Voice input')}
        disabled={disabled}
        onMouseDown={keepFocus}
        onPointerDown={onPointerDown}
        onPointerUp={clearPress}
        onPointerLeave={clearPress}
        onPointerCancel={clearPress}
        onClick={onActionClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="nk-ci__glyphs" aria-hidden="true">
          <span className={'nk-ci__glyph' + (!action && sendMode ? ' nk-ci__glyph--on' : '')}>{IconSend}</span>
          <span className={'nk-ci__glyph' + (action || sendMode ? '' : ' nk-ci__glyph--on')}>{IconMic}</span>
          {lastAction && <span className={'nk-ci__glyph' + (action ? ' nk-ci__glyph--on' : '')}>{lastAction.icon}</span>}
        </span>
      </button>
      <ComponentStyles name="chat-input" css={NOCKERL_CHAT_INPUT_STYLES} />
    </div>
  );

  // Whoever takes the last picture away with the keyboard is in the field then.
  const wasAtPicture = useRef(false);
  const removeAttachment = (index: number): void => {
    wasAtPicture.current = document.activeElement?.closest('.nk-ap') != null;
    onRemoveAttachment?.(index);
  };
  useLayoutEffect(() => {
    if (!wasAtPicture.current) return;
    wasAtPicture.current = false;
    if (focusIsLost()) fieldRef.current?.focus();
  }, [hasAttachments]);
  return (
    <div className={className ? `nk-ci-host ${className}` : 'nk-ci-host'}>
      <NockerlAttachmentPopover attachments={attachments ?? NO_PICTURES} onRemove={removeAttachment} disabled={disabled} />
      {contextAccessory && <div className="nk-ci-host__ctx">{contextAccessory}</div>}
      <MessageLine running={running} question={question} notice={notice} onStop={onStop} stopping={stopping} onOpenHeight={onOpenHeight} closesOnEscape={closesOnEscape}>
        {pill}
      </MessageLine>
    </div>
  );
});

// LEAF: composes NockerlIconButton (the attach action) + NockerlAttachmentPopover (the
// attachments model). OWNS textarea + button:
// (1) the FIELD is deliberately a transparent-in-pill textarea, NOT the recessed
// NockerlTextArea well: the native field is transparent for the same reason (part of
// the pill, never a box-in-a-box), so wrapping the well primitive would re-skin it;
// (2) the send/mic circle is a stateful dual-mode morphing key (auto mode + long-press
// override + cross-fade glyphs) that NockerlIconButton (one static icon, no gesture
// machinery) cannot hold. `attachIcon` is a glyph, not a component slot.
export const compose = {
  tier: 'leaf',
  owns: ['textarea', 'button'],
} satisfies ComposeContract;

export default NockerlChatInput;
