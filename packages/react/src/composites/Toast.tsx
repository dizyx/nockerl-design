/**
 * NockerlToast: the Tier-3 TRANSIENT floating-notifier composite. ONE home for a single
 * toast: a solid, lifted, EPHEMERAL floating card that never blocks, DISTINCT from the
 * inline NockerlBanner and the blocking modal NockerlDialog. It SHARES the alert family's
 * severity vocabulary (info / success / warning / error) plus the warm `notice` accent AND
 * the family SIGNATURE: a filled status ICON DISC (the shared NockerlStatusDisc coin, a
 * colored circle with a knockout glyph), here doing double duty as the countdown.
 *
 * It COMPOSES the real controls: NockerlSurface (variant="panel", the 12px panel radius +
 * the lit-from-above sheen), NockerlStatusDisc (the filled intent coin + knockout glyph,
 * shared with Banner / Callout), NockerlButton (the optional quiet ghost action), and
 * NockerlIconButton (the close X). This component supplies only the toast card chrome, the
 * disc's draining countdown RING, the pause-on-hover/focus timer, and the Esc-to-dismiss.
 * The corner and the stack are `NockerlToastHost`, and `nockerlToast()` shows one from
 * anywhere. NockerlToast is the single card, for whoever builds that by himself.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - surfaces are SOLID + dimensional: the toast is `--color-card-surface2` with a NEUTRAL
 *     sheet drop shadow + a top catch-light (lift), NO glow, NO colored shadow, NO status
 *     wash. The intent color lives ONLY in the leading filled DISC (glyph knocked out).
 *   - transparency is for STATE only (the countdown sweep, hover/exit). Status color for warm
 *     intents only; panel radius (rounded rect, never a pill).
 *   - flash-free: disc + surface static; enter/exit + countdown animate only transform /
 *     opacity / angle. The border is a WHISPER of intent, not a fill swap.
 *   - THE COUNTDOWN: the disc IS the timer (no generic bottom bar). A thin status-color RING
 *     wraps the leading disc and DRAINS clockwise (a conic sweep, full → empty) as auto-dismiss
 *     elapses. The ring is a masked conic gradient on an `@property`-registered <angle> so CSS
 *     truly TWEENS it (law 7, never a fill swap). Hover/focus FREEZE the angle; reduced-motion
 *     shows a STATIC full rim; a persistent toast keeps the pin marker and wears no ring.
 *
 * A11y: hover OR focus PAUSES the countdown; action + close are real focusable buttons with
 * focus-visible rings; Esc dismisses the focused toast; the toast announces via role
 * alert/status (assertive on error, polite otherwise); focus is NEVER stolen; reduced-motion
 * freezes the slide/fade (still times out).
 *
 * TOKEN-REACTIVE: every color / font / radius / spacing / type size is a var(--token).
 * Literals remain only for pure geometry (icon viewBox, transition curves).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ALERT_INTENT } from '../alertIntents.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlStatusDisc } from '../primitives/StatusDisc.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { spend } from '../layers.js';

export type NockerlToastIntent = 'info' | 'success' | 'warning' | 'error' | 'notice';
export interface NockerlToastProps {
  /** What it says, also to a screen reader. A text is shown exactly as it is. For a bold word or a link, pass JSX. */
  message: ReactNode;
  /** Called when its time is over, and when somebody closes it with the X or with Escape. */
  onClose: () => void;
  /** What kind of message it is. It gives the color and the sign, and says how soon a screen reader reads it. */
  intent?: NockerlToastIntent | undefined;
  /** A few words above the message, on one line. */
  title?: string | undefined;
  /** Whether its sign stands in front. It does by default. */
  icon?: boolean | undefined;
  /** The words of a small button for the one thing that somebody may want to do now, like "Undo". */
  actionLabel?: string | undefined;
  /** Called when somebody presses that button. */
  onAction?: (() => void) | undefined;
  /** How long it stays, in milliseconds. Without it, and with `0`, it stays until somebody closes it, and has a pin in place of the ring. */
  duration?: number | undefined;
}

/** Where a message of `nockerlToast` comes up. */
export type NockerlToastPlace = 'bottom' | 'top';

/** What `nockerlToast` takes: the options of the card, and these. */
export interface NockerlToastOptions extends Omit<NockerlToastProps, 'onClose'> {
  /** How long it stays, in milliseconds. 5000 by default. With `0` it stays until somebody closes it. */
  duration?: number | undefined;
  /** Another message with the same id takes the place of this one. */
  id?: string | undefined;
  /** `bottom` is the lower right corner, `top` the middle at the top. By default, it is where the host says. */
  place?: NockerlToastPlace | undefined;
}

// Each intent maps to ONE status token (cyan only for `info`). SINGLE-SOURCED from
// ALERT_INTENT (the one alert-family map) so Banner / Toast / Callout cannot drift. `info`
// resolves to the brand cyan; `notice` is the rare warm orange accent: a featured/heads-up
// announcement, NOT a status.
const INTENT_COLOR: Record<NockerlToastIntent, string> = {
  info: ALERT_INTENT.info.color, // cyan, the one place cyan is allowed
  success: ALERT_INTENT.success.color, // gray, and its title is as light as any other heading
  warning: ALERT_INTENT.warning.color,
  error: ALERT_INTENT.error.color,
  notice: ALERT_INTENT.notice.color, // the rare warm brand accent (orange)
};
// Errors interrupt (assertive); the rest are polite. Matches the banner's role map.
const INTENT_ASSERTIVE: Record<NockerlToastIntent, boolean> = { info: false, success: false, warning: false, error: true, notice: false };

// Styles for a SOLID, lifted, EPHEMERAL floating surface; the intent color rides in on --to-c,
// disc-only. NockerlSurface (variant="panel") supplies the 12px panel radius + the sheen var. The
// raised surface2 fill (one tier above NockerlSurface's surface1) and the intent-whisper border
// REPLACE NockerlSurface's flat surface1 + plain hairline, which takes both classes: .nk-to.nk-surface.
export const NOCKERL_TOAST_STYLES = `
/* Register the countdown angle as a real <angle> so the conic ring can TWEEN (law 7). An animation, because Safari does
   not draw a transition of it. */
@property --nk-to-sweep { syntax: "<angle>"; inherits: false; initial-value: 360deg; }
@keyframes nk-to-drain { from { --nk-to-sweep: 360deg; } to { --nk-to-sweep: 0deg; } }
/* the toast: a SOLID lifted floating card; intent color rides in on --to-c but lives
   ONLY in the leading disc. Neutral surface (never a wash); the border is a WHISPER of
   intent; depth = a NEUTRAL sheet drop shadow + a top catch-light (no glow, no tint). */
.nk-to {
  box-sizing: border-box;
  position: relative; display: flex; flex-direction: column; gap: var(--space-2);
  padding: var(--space-3); overflow: hidden;
  color: var(--color-on-card);
  font-size: var(--font-size-14); line-height: var(--font-line-height-20);
}
/* TEXT IS KING: the top row is the leading disc + the FULL-WIDTH
   message; the close X floats in the corner (out of flow) so the message reads wide, and any
   action drops to an OPT-IN second row. No shadow change (already the L4 sheet drop). */
.nk-to__row { display: flex; align-items: flex-start; gap: var(--space-3); }
.nk-to.nk-surface {
  background: var(--color-card-surface2);
  border: var(--space-px) solid color-mix(in srgb, var(--to-c) 20%, var(--color-card-hairline));
}
/* THE SIGNATURE + THE TIMER: the filled status DISC (shared with the banner) DOUBLES as
   the countdown: a colored coin (knockout glyph) wrapped by a thin status RING that drains
   as the toast times out. Frame = coin + a gutter for the ring; both centred to line 1. */
.nk-to__disc {
  flex: 0 0 auto; position: relative;
  width: calc(var(--space-6) + var(--space-2));
  height: calc(var(--space-6) + var(--space-2));
  margin-top: calc((var(--font-line-height-20) - var(--space-6) - var(--space-2)) / 2);
  display: inline-flex; align-items: center; justify-content: center;
}
/* the colored coin: the lit intent coin + knockout glyph lives in the NockerlStatusDisc
   primitive (.nk-disc), which the alert family shares. The Toast renders <NockerlStatusDisc>
   as the coin inside this frame; the ring below wraps it. The frame (.nk-to__disc) owns the
   first-line centring. The coin recipe (fill / radius / lift / knockout ink) is single-sourced. */
/* THE COUNTDOWN RING: a conic sweep masked to a thin annulus around the coin (reads in
   BOTH themes): a faint full TRACK (::before) under a brighter status ARC that shrinks to
   nothing as --nk-to-sweep tweens to 0. Only the angle animates (law 7), no flash, no glow. */
.nk-to__ring, .nk-to__ring::before {
  position: absolute; inset: 0; border-radius: var(--radius-pill);
  /* donut mask (#000 = mask channel, not a color): hide centre, keep a thin rim. */
  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - var(--space-1)), #000 calc(100% - var(--space-1)));
  mask: radial-gradient(closest-side, transparent calc(100% - var(--space-1)), #000 calc(100% - var(--space-1)));
}
.nk-to__ring { pointer-events: none; animation: nk-to-drain linear forwards;
  background: conic-gradient(var(--to-c) var(--nk-to-sweep, 360deg), transparent 0); }
.nk-to__ring::before { content: ""; z-index: -1; background: color-mix(in srgb, var(--to-c) 22%, transparent); }
/* A gray ring as strong as the colored ones is brighter than the coin in it. */
.nk-to--success .nk-to__ring { opacity: .4; }
/* text column: title (status color, semibold) over message (on-card / muted). */
.nk-to__body { box-sizing: border-box; flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5);
  padding-block: 1px; padding-right: var(--space-8); }   /* clear the floating corner X () */
.nk-to__title { font-size: var(--font-size-14); font-weight: var(--font-weight-label);
  line-height: var(--font-line-height-20); color: var(--to-c); }
.nk-to--success .nk-to__title { color: var(--color-on-card); }
.nk-to--error .nk-to__title { color: var(--color-on-card-error); }
.nk-to__msg { color: var(--color-on-card); word-break: break-word; }
.nk-to--titled .nk-to__msg { color: var(--color-on-card-muted); }
.nk-to__msg :is(b, strong) { color: var(--color-on-card); font-weight: var(--font-weight-medium); }
/* the close X (+ the persistent pin) float in the TOP-RIGHT CORNER, out of the message flow,
   so the message reads full-width. Composed from NockerlIconButton (recipe lives there). */
.nk-to__corner { position: absolute; top: var(--space-2); right: var(--space-2); z-index: 1;
  display: inline-flex; align-items: center; gap: var(--space-1); }
/* actions are OPT-IN (default off): a quiet ghost <NockerlButton> on a second row, right-aligned
   beneath the message in the reserved bottom-right space. */
.nk-to__actions { display: flex; justify-content: flex-end; }
/* PIN: the persistent marker shown in place of the ring (countdown lives on the disc). */
.nk-to__pin { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  width: var(--space-4); height: var(--font-line-height-20); color: var(--to-c); }
.nk-to__pin svg { display: block; width: 13px; height: 13px; }
@media (prefers-reduced-motion: reduce) {
  /* no draining ring: freeze a calm, static FULL rim (the toast still times out). */
  .nk-to__ring { animation: none; }
}
`;

// ─── Knockout glyphs (FILLED, a dark stencil cut from the colored disc) ──
// currentColor inherits the disc's knockout ink; identical set to the banner family.
const ICONS: Record<NockerlToastIntent, React.ReactNode> = {
  info: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 8.6a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm-1.05 2.05a1.05 1.05 0 0 1 2.1 0v5.7a1.05 1.05 0 0 1-2.1 0Z" />
    </svg>
  ),
  success: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m7.5 12.4 3 3 6-6.8" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M10.95 7.2a1.05 1.05 0 0 1 2.1 0v5.4a1.05 1.05 0 0 1-2.1 0Zm1.05 8.1a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 9-6 6M9 9l6 6" />
    </svg>
  ),
  // notice: a four-point spark/sparkle (featured, new, heads-up), knocked out of
  // the warm orange disc. Identical to the banner's notice mark (family-consistent).
  notice: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 4.5c.35 2.1.9 3.4 1.75 4.25C14.6 9.6 15.9 10.15 18 10.5c-2.1.35-3.4.9-4.25 1.75-.85.85-1.4 2.15-1.75 4.25-.35-2.1-.9-3.4-1.75-4.25C9.4 11.4 8.1 10.85 6 10.5c2.1-.35 3.4-.9 4.25-1.75C11.1 7.9 11.65 6.6 12 4.5Z" />
    </svg>
  ),
};
// Stroke glyphs (the canonical 0 0 24 24 / stroke-2 shell via the NockerlIcon primitive). IconX
// is sized by its <NockerlIconButton> host; .nk-to__pin svg sizes the pin. FILLED discs stay inline.
const IconX = <NockerlIcon path="M6 6l12 12M18 6 6 18" />;
const IconPin = <NockerlIcon path="M9 4h6M10 4l-1 7-3 2v1h12v-1l-3-2-1-7M12 17v3" />;

/** Without a countdown: until somebody closes it. */
export const staysForGood = (duration: number | undefined): boolean => !duration || duration < 0 || duration === Infinity;

function onVisibility(change: () => void): () => void {
  document.addEventListener('visibilitychange', change);
  return () => document.removeEventListener('visibilitychange', change);
}

/**
 * A single Nockerl toast, the unit the spec documents: a leading filled status DISC (glyph
 * knocked out) whose RING drains as the countdown, a title + message column, right-aligned
 * action + close (a pinned marker, no ring, when persistent). A solid, floating, lifted card:
 * never a glow, never a left rail.
 *
 * `onClose` fires when the timer elapses, Esc is pressed, or the close (X) is clicked;
 * `onAction` fires when the optional action button is clicked. Hover/focus pause the timer,
 * and so does a tab in the background. This is the single card, without a corner or a stack:
 * for those, see `NockerlToastHost`.
 *
 * No forwardRef (API convention): NockerlToast owns internal timer/ring refs and is placed by
 * a consumer's viewport wrapper: there is no single stable root element to forward a ref to.
 */
export function NockerlToast({
  message, onClose, intent = 'info', title, icon = true, actionLabel, onAction, duration,
}: NockerlToastProps) {
  const total = duration ?? 0;
  const persistent = staysForGood(duration); // no timeout (a pinned marker, waits for close)

  // The disc's RING drains full turn → empty over the time, then the toast closes.
  // Hover/focus PAUSE both, the ring and the timer; leaving RESUMES with the time left.
  const [held, setHeld] = useState(false);
  // Nobody sees it while the tab is in the background, so it waits there, too.
  const isHidden = useSyncExternalStore(onVisibility, () => document.hidden, () => false);
  const paused = held || isHidden;
  const remainingRef = useRef<number>(total);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (persistent || paused) return; // no timer: it waits for an explicit close, or to go on
    const startedAt = Date.now();
    const timer = window.setTimeout(() => closeRef.current(), remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      // Bank the time consumed so a resume continues from where it paused.
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
    };
  }, [paused, persistent, total]);

  return (
    <NockerlSurface
      variant="panel"
      level={4}
      role={INTENT_ASSERTIVE[intent] ? 'alert' : 'status'}
      aria-live={INTENT_ASSERTIVE[intent] ? 'assertive' : 'polite'}
      className={['nk-to', title ? 'nk-to--titled' : '', intent === 'success' || intent === 'error' ? `nk-to--${intent}` : ''].filter(Boolean).join(' ')}
      style={{ ['--to-c' as string]: INTENT_COLOR[intent] }}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocusCapture={() => setHeld(true)}
      onBlurCapture={(e: React.FocusEvent<HTMLDivElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false);
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Escape') {
          spend(e);
          onClose();
        }
      }}
    >
      <div className="nk-to__row">
        {icon && (
          <span className="nk-to__disc" aria-hidden="true">
            {/* the countdown ring wraps the coin, only present when the toast times out */}
            {!persistent && (
              <span className="nk-to__ring" style={{ animationDuration: `${total}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
            )}
            {/* the coin: every Toast intent is a 1:1 AlertIntent, so the NockerlStatusDisc fill
                (ALERT_INTENT[intent].color) equals the --to-c the ring reads: coin pixel-
                identical, ring unchanged. The frame owns the centring. */}
            <NockerlStatusDisc intent={intent}>{ICONS[intent]}</NockerlStatusDisc>
          </span>
        )}
        <div className="nk-to__body">
          {title && <span className="nk-to__title">{title}</span>}
          <span className="nk-to__msg">{message}</span>
        </div>
      </div>
      {/* actions are OPT-IN (default off): a second row, right-aligned beneath the message. */}
      {actionLabel && (
        <div className="nk-to__actions">
          <NockerlButton text={actionLabel} variant="ghost" size="sm" onClick={() => onAction?.()} />
        </div>
      )}
      {/* the close X (+ persistent pin) float in the corner, out of the message flow. */}
      <span className="nk-to__corner">
        {persistent && (
          <span className="nk-to__pin" aria-hidden="true" title="Persistent: stays until dismissed">
            {IconPin}
          </span>
        )}
        <NockerlIconButton icon={IconX} label="Dismiss notification" size={28} onClick={onClose} />
      </span>
      <ComponentStyles name="toast" css={NOCKERL_TOAST_STYLES} />
    </NockerlSurface>
  );
}

// LEAF (describes the Toast): composes NockerlSurface + NockerlStatusDisc + NockerlButton (action) + NockerlIconButton
// (close) internally, but exposes NO fillable component slots: `message`/`title` are text,
// `actionLabel` is a string (data), `icon` a boolean. No owns (role="alert|status" on NockerlSurface is
// connective). FLAG: composite with no slots, modeled leaf.
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlToast;
