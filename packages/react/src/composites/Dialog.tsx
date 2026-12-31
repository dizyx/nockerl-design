/**
 * NockerlDialog is the Tier-3 CENTERED-modal-dialog composite. ONE home for the lifted card
 * in the middle of the window, over a flat scrim: title (left) → body (text and/or a form
 * field) → right-aligned action row (Cancel/ghost + Confirm/primary|destructive). It is the
 * platform-neutral confirm / short-form surface, distinct from the edge-anchored
 * NockerlBottomSheet (grip, slides from the bottom) and the edge NockerlDrawer.
 *
 * It COMPOSES the real controls: NockerlOverlay (the scrim + mount/shown/unmount lifecycle +
 * focus TRAP + Esc + initial focus and the way back), NockerlSurface (the card hairline + 16px
 * card radius), NockerlButton (Cancel + Confirm), NockerlIconButton (the close X), and, for the
 * optional header mark, the shared NockerlStatusDisc coin. This component supplies only the
 * centered card, its scale-in motion (keyed off NockerlOverlay's data-shown), and the
 * Enter=confirm shortcut. With a `stage` it stays inside of that element, for a live example.
 *
 * Design laws encoded here (do not re-derive in a demo):
 *   - the CARD LIFTS: card-surface ground + neutral drop shadow + top catch-light
 *     (radius.card 16; NEVER a glow / colored shadow); the SCRIM (owned by NockerlOverlay) is a
 *     flat --color-scrim dim, opacity-only.
 *   - flash-free motion animates TRANSFORM (scale) + OPACITY only, never the fill;
 *     prefers-reduced-motion freezes both (appear in place).
 *   - the form field is a RECESSED WELL (the NockerlTextField primitive), the inverse of the card.
 *   - actions are OUTLINE, never a filled CTA: a lifted modal spends its emphasis on
 *     the card lift, so Confirm is tertiary (outline cyan) | destructive (outline red) and
 *     Cancel is ghost (the emphasis budget). Cyan is still the only accent; destructive rides
 *     warm --color-status-error (color + icon + text, never color alone).
 *   - BOTH header icons (destructive AND fork) are the shared NockerlStatusDisc coin rendered
 *     INSET: a recessed well (soft wash + whisper border + intent-color glyph) that
 *     SINKS into the lifted card. ONE circular grammar with Banner / Callout / Toast (the
 *     recessed member); the intent color rides the coin (destructive = error red, fork = info
 *     cyan). No bespoke square plate.
 *
 * A11y: every action is a real <button>; role="dialog" aria-modal + aria-labelledby (title) +
 * aria-describedby (body); opening focuses a sensible control (the field, else the confirm, or
 * Cancel when something would be gone); Esc cancels; Enter confirms from a field, and on a button
 * it presses that button; focus is trapped (Tab cycles) and restored to the opener. TOKEN-REACTIVE:
 * every color/font/radius/spacing is a var(--token); literals remain only for pure geometry.
 */
import { useCallback, useId, useLayoutEffect, useRef } from 'react';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlStatusDisc } from '../primitives/StatusDisc.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { NockerlOverlay } from '../behaviors/Overlay.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { endsAWord } from '../composing.js';
import { betweenFields } from '../fields.js';
import type { ComposeContract } from '../compose-contract.js';
import { awake } from '../layers.js';

export interface NockerlDialogProps {
  /** Whether it is open. */
  open: boolean;
  /** Called when somebody says no: with "Cancel", the X, Escape, or a click beside it. */
  onDismiss: () => void;
  /** Called when somebody says yes: with the main button, or with Enter in a field. */
  onConfirm: () => void;
  /** What it asks. A screen reader says it when the dialog opens. */
  title: string;
  /** The words on the main button. */
  confirmLabel?: string | undefined;
  /** The words on the other button. `null` leaves it out, for a dialog that only says something. */
  cancelLabel?: string | null | undefined;
  /** `destructive` makes the main button red, for something that can't be taken back. The keyboard begins on the other button then, so one Enter too many does nothing. */
  tone?: 'primary' | 'destructive' | undefined;
  /** A sign in front of the title: `warning` in red, or `fork` in cyan, for a session that gets a copy. */
  icon?: 'warning' | 'fork' | undefined;
  /** Turns the main button off, and Enter with it, like for as long as a field is empty. */
  confirmDisabled?: boolean | undefined;
  /** Shows a turning ring on the main button, and nobody can press it again. "Cancel", the X and Escape still call `onDismiss`. */
  loading?: boolean | undefined;
  /** Other words on the main button while it works, like "Saving…". With them, it has the same width in both states. */
  loadingText?: string | undefined;
  /** Leave it out, and the dialog lies above the whole page. With an element it stays inside of it. `null` shows nothing yet. */
  stage?: HTMLElement | null | undefined;
  /** What stands between the title and the buttons: a text, or fields. */
  children: React.ReactNode;
}

// The card LIFTS off the dimmed ground; the scrim is a flat dim (owned by NockerlOverlay);
// motion is scale + opacity only. The form field is a recessed WELL. Every value is a token.
// NockerlSurface (default card variant, level 4) supplies the hairline, the 16px card radius and the
// shadow; the gradient fill REPLACES its flat surface1, which takes both classes: .nk-dlg-card.nk-surface.
export const NOCKERL_DIALOG_STYLES = `
.nk-dlg-card {
  pointer-events: auto; position: relative; width: 100%; max-width: var(--size-container-lg); display: flex; flex-direction: column;
  color: var(--color-on-card);
  transform: scale(.94); opacity: 0; will-change: transform, opacity;
  transition: transform .22s var(--motion-easing-standard), opacity .18s ease;
}
/* While the main button works, the focus waits here. The ring is for something that one can press. */
.nk-dlg-card:focus { outline: none; }
.nk-dlg-card.nk-surface { background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); }
.nk-dlg-card[data-shown="true"] { transform: scale(1); opacity: 1; }
/* HEADER: optional leading mark + left-aligned title; close (X) NockerlIconButton trails.
   A header icon (destructive OR fork) renders the shared NockerlStatusDisc coin, ONE
   circular grammar with the alert family (Banner / Callout / Toast); the intent color
   rides only in the coin (error = red, fork = info cyan). No bespoke square plate. */
.nk-dlg-head { box-sizing: border-box; display: flex; align-items: flex-start; gap: var(--space-3); padding: var(--space-5) var(--space-5) var(--space-2); }
.nk-dlg-head__txt { box-sizing: border-box; flex: 1 1 auto; min-width: 0; padding-top: var(--space-0-5); }
.nk-dlg-title { margin: 0; font-size: var(--font-size-18); font-weight: var(--font-weight-medium); line-height: var(--font-line-height-24); color: var(--color-on-card); }
/* BODY: supporting copy + optional form field, title-aligned (left). */
.nk-dlg-body { box-sizing: border-box; padding: 0 var(--space-5) var(--space-2); display: flex; flex-direction: column; gap: var(--space-3); }
/* A paragraph has the same distance as everything else, and not the one of the browser on top of it. */
.nk-dlg-body > p { margin: 0; }
${betweenFields('nk-dlg-body', 'var(--space-3)')}
/* ACTIONS: right-aligned row of Cancel (ghost) + Confirm OUTLINE (tertiary cyan | destructive
   red). A lifted modal keeps OUTLINE actions (the emphasis budget), never a filled CTA. */
.nk-dlg-actions { box-sizing: border-box; display: flex; justify-content: flex-end; align-items: center; gap: var(--space-2); padding: var(--space-3) var(--space-5) var(--space-5); }
/* Above the page, it is never higher than the window: the middle scrolls, and the head and the buttons stay. The
   step up gives the ring around a first field its room. */
.nk-above .nk-dlg-card { max-height: 100%; }
.nk-above .nk-dlg-body { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin-top: calc(-1 * var(--space-1)); padding-top: var(--space-1); }
@media (prefers-reduced-motion: reduce) {
  .nk-dlg-card { transition: none; transform: scale(1); }   /* no scale pop: appear in place */
}
`;

// The destructive header WARNING glyph is the alert family's FILLED exclamation, cut as a
// dark stencil out of the NockerlStatusDisc coin (currentColor inherits the disc's knockout ink,
// --color-canvas). Verbatim the Banner / Callout / Toast warning mark so the coin reads
// pixel-identical wherever it appears (never a bespoke Dialog glyph).
const IconWarnKnockout = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M10.95 7.2a1.05 1.05 0 0 1 2.1 0v5.4a1.05 1.05 0 0 1-2.1 0Zm1.05 8.1a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" />
  </svg>
);
// The `fork` header glyph is knocked out of the SAME NockerlStatusDisc coin the destructive
// header uses (info-intent, cyan). A stroke fork drawn in currentColor, which the disc
// recipe (.nk-disc svg) inherits as the dark canvas ink: a dark-on-color stencil,
// identical grammar to IconWarnKnockout. One coin family; no bespoke square plate.
const IconForkKnockout = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="6" cy="5" r="2.4" /><circle cx="18" cy="5" r="2.4" /><circle cx="12" cy="19" r="2.4" />
    <path d="M6 7.4v3.1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7.4M12 13.5v3.1" />
  </svg>
);

/** The fields in which Enter has no meaning of its own. */
const ENTER_CONFIRMS = 'input:not([type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"])';

/**
 * A single Nockerl centered modal dialog: a lifted card in the middle of the window, over
 * a flat scrim, with a left-aligned title (+ optional NockerlStatusDisc coin), body text and/or a
 * form field, and a right-aligned action row (Cancel ghost + Confirm primary|destructive).
 * The SCRIM + open/close lifecycle + focus-trap + Esc + focus in and back are the shared
 * NockerlOverlay primitive; this component supplies the centered card, its scale-in motion, and
 * the Enter=confirm shortcut.
 *
 * No forwardRef (API convention): NockerlDialog composes NockerlOverlay via a render-prop (which owns
 * the panel ref), so there is no single root element a forwarded ref could point to.
 */
export function NockerlDialog({
  open, onDismiss, onConfirm, title, confirmLabel = 'Confirm', cancelLabel = 'Cancel',
  tone = 'primary', icon, confirmDisabled = false, loading = false, loadingText, stage, children,
}: NockerlDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const isDestructive = tone === 'destructive';

  // A button that is off has no focus. So the focus waits at the dialog while the main button works, and when nothing has come
  // of it, the button gets it back, and Enter tries once more.
  const waits = useRef(false);
  useLayoutEffect(() => {
    const button = confirmRef.current;
    const card = button?.closest<HTMLElement>('.nk-dlg-card');
    if (loading && document.activeElement === button) {
      waits.current = true;
      card?.focus({ preventScroll: true });
    } else if (!loading && waits.current) {
      waits.current = false;
      if (document.activeElement === card) button?.focus({ preventScroll: true });
    }
  }, [loading]);

  // Enter confirms from a field, and when nothing in the dialog has the focus, unless something would be gone then. On anything
  // else it does what it always does: Cancel cancels, and a list opens. NockerlOverlay owns Esc and the focus trap.
  const onEnter = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented || endsAWord(e.nativeEvent) || confirmDisabled || loading) return;
      const at = e.target as HTMLElement;
      if (at === e.currentTarget ? isDestructive : !at.matches(ENTER_CONFIRMS)) return;
      e.preventDefault();
      awake(onConfirm);
    },
    [onConfirm, confirmDisabled, loading, isDestructive],
  );

  return (
    <NockerlOverlay
      open={open}
      onDismiss={onDismiss}
      stage={stage}
      placement="center"
      closeDurationMs={240}
      onKeyDown={onEnter}
      initialFocus="input, textarea, select"
      initialFocusRef={isDestructive ? cancelRef : confirmRef}
    >
      {({ panelRef, panelProps }) => (
        <NockerlSurface
          level={4}
          ref={panelRef}
          className="nk-dlg-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={bodyId}
          {...panelProps}
        >
          <div className="nk-dlg-head">
            {icon === 'warning' ? (
              // The STATUS header is the shared NockerlStatusDisc coin, error-intent, rendered
              // INSET: a recessed well (soft wash + whisper border; the intent color
              // rides the GLYPH) that sinks into the lifted card so nothing competes with the
              // card lift (the emphasis budget). One grammar with Banner / Callout / Toast.
              // The nudge aligns the coin to the title.
              <NockerlStatusDisc intent="error" inset lineNudge="var(--space-1)">
                {IconWarnKnockout}
              </NockerlStatusDisc>
            ) : (
              icon === 'fork' && (
                // The `fork` header is the SAME NockerlStatusDisc coin, info-intent (cyan), also
                // rendered INSET: a recessed well with the fork glyph in the intent
                // color. One circular grammar with the destructive header + the alert family.
                <NockerlStatusDisc intent="info" inset lineNudge="var(--space-1)">
                  {IconForkKnockout}
                </NockerlStatusDisc>
              )
            )}
            <div className="nk-dlg-head__txt">
              <h2 className="nk-dlg-title" id={titleId}>
                {title}
              </h2>
            </div>
            <NockerlIconButton
              icon={<NockerlIcon path="M18 6 6 18M6 6l12 12" />}
              label="Close"
              onClick={() => awake(onDismiss)}
              variant="plain"
              size={32}
            />
          </div>

          <div className="nk-dlg-body" id={bodyId}>
            {children}
          </div>

          <div className="nk-dlg-actions">
            {cancelLabel !== null && (
              <NockerlButton ref={cancelRef} text={cancelLabel} variant="ghost" onClick={() => awake(onDismiss)} />
            )}
            {/* The confirm CTA is FLAT/OUTLINE, never a filled primary: `tertiary`
                (outline cyan) for the default tone, `destructive` (outline red) for the
                destructive tone. A lifted modal spends its emphasis on the card lift, so the
                actions stay outline (the emphasis budget); Cancel is ghost. */}
            <NockerlButton
              ref={confirmRef}
              text={confirmLabel}
              variant={isDestructive ? 'destructive' : 'tertiary'}
              onClick={() => awake(onConfirm)}
              disabled={confirmDisabled}
              loading={loading}
              loadingText={loadingText}
            />
          </div>
          <ComponentStyles name="dialog" css={NOCKERL_DIALOG_STYLES} />
        </NockerlSurface>
      )}
    </NockerlOverlay>
  );
}

// CONTAINER: composes NockerlOverlay (scrim/focus-trap) + NockerlSurface + NockerlButton (Cancel/Confirm) + NockerlIconButton (close) + NockerlTextField (body). `title` is plain text (not a slot); `icon` is a glyph key (not a slot). Body is arbitrary content (text + NockerlTextField), so slot `default` accepts '*'. No owns, because the action buttons are real Buttons.
export const compose = {
  slots: { default: { accepts: '*', required: true } },
} satisfies ComposeContract;

export default NockerlDialog;
