/**
 * NockerlOverlay: the Tier-2 MODAL-overlay shell primitive. ONE home for the machinery that
 * Dialog / Drawer(modal) / BottomSheet hand-rolled three times: the flat dimming SCRIM,
 * the mount -> next-frame "shown" -> (close) fade-out -> unmount lifecycle, the FOCUS
 * TRAP (Tab cycles within the panel) + Esc-to-dismiss, the initial focus move, and the way
 * back for the focus. Composes ONLY tokens.
 *
 * It lies above the whole page, and the page behind it is asleep meanwhile. With a `stage` it
 * stays inside of that element and leaves the rest of the page alone, for a live example.
 *
 * What NockerlOverlay OWNS (identical across every modal): the scrim (flat --color-scrim dim,
 * opacity-only fade, NEVER a blur/glow), the open/close LIFECYCLE, the focus TRAP + Esc,
 * the initial focus and the way back, aria plumbing hooks, and the reduced-motion freeze of the scrim.
 *
 * What the CONSUMER owns (the divergence the system HAS): the PANEL element + its
 * positioning (centered card / bottom sheet / side drawer) and its ENTER TRANSFORM
 * (scale+opacity / slideY / slideX), kept in the consumer's own panel CSS, keyed off the
 * `data-shown` the NockerlOverlay hands back. The consumer also supplies role/aria-modal/
 * aria-labelledby on its panel, and adds any consumer-specific keys (e.g. Dialog's
 * Enter=confirm) via `onKeyDown`.
 *
 * Render-prop API: `children` receives { shown, panelRef, panelProps }. Spread
 * `panelProps` (data-shown + tabIndex + the trap onKeyDown) onto the panel and put
 * `ref={panelRef}` on it so the trap + initial focus can find the focusables inside.
 *
 * No forwardRef (API convention §9): NockerlOverlay is a controller. It renders a scrim + wrap
 * while the consumer supplies the panel via the render-prop (and receives `panelRef`), so
 * there is no single root element a forwarded ref could point to. Deliberate exemption.
 *
 * Laws: the scrim is a flat palette dim (NO blur halo, NO glow); motion animates
 * transform/opacity only (the consumer's panel), the fill never tweens; reduced-motion
 * makes the scrim appear in place. Every value is a token.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { awake, spend } from '../layers.js';
import { AboveAll } from './Above.js';

/** Where the panel sits in the stage. Sets the wrap layout; the consumer's CSS supplies the matching enter transform. */
export type NockerlOverlayPlacement = 'center' | 'bottom' | 'left' | 'right';

/** What the render-prop hands the consumer to wire onto its panel. */
export interface NockerlOverlayRenderApi {
  /** True once mounted + the next frame has flipped (drives the panel's enter transform). */
  shown: boolean;
  /** Put on the panel element so the trap + initial-focus can query the focusables inside. */
  panelRef: RefObject<HTMLElement | null>;
  /** Spread onto the panel: the data-shown flag, a -1 tabindex fallback target, and the trap keydown. */
  panelProps: {
    'data-shown': boolean;
    tabIndex: number;
    onKeyDown: (e: ReactKeyboardEvent) => void;
  };
}

export interface NockerlOverlayProps {
  /** Whether it is there. */
  open: boolean;
  /** Called by Escape, and by a click beside the panel. The focus goes back by itself, unless the app puts it somewhere here. */
  onDismiss: () => void;
  /** Leave it out, and the overlay lies above the whole page. With an element it stays inside of it. `null` shows nothing yet. */
  stage?: HTMLElement | null | undefined;
  /** Where the panel stands: in the middle, or at an edge of the screen. */
  placement?: NockerlOverlayPlacement | undefined;
  /** How long the panel needs to go away, in milliseconds. It is taken from the page after that. */
  closeDurationMs?: number | undefined;
  /** Hears every key first, like Enter for the main button. After `event.preventDefault()`, Escape and Tab do nothing else. */
  onKeyDown?: ((e: ReactKeyboardEvent) => void) | undefined;
  /** Which element in the panel gets the focus, as a CSS selector. Without it, the panel itself. */
  initialFocus?: string | undefined;
  /** The element that gets the focus when `initialFocus` finds nothing. */
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  /** What a screen reader calls the dark ground, which is a button. */
  scrimLabel?: string | undefined;
  /** `false` leaves the page as bright as it is. A click beside the panel still closes it. */
  dim?: boolean | undefined;
  /** Draws the panel. `panelRef` and `panelProps` go to its outermost element, and `shown` says when it may come in. */
  children: (api: NockerlOverlayRenderApi) => ReactNode;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** What the styles have hidden takes no focus. A test without a real browser may not know that question. */
const isSeen = (one: HTMLElement): boolean => one.checkVisibility?.({ visibilityProperty: true }) ?? true;

// NockerlOverlay owns the scrim + the centering/edge WRAP; the panel + its enter transform live
// in the consumer's CSS (keyed off data-shown). The scrim is a flat dim, opacity only.
export const NOCKERL_OVERLAY_STYLES = `
/* SCRIM: a flat palette dim (never a blur halo / glow). Fades opacity only. */
.nk-ov-scrim { position: absolute; inset: 0; z-index: 5; border: 0; padding: 0; margin: 0; cursor: pointer;
  background: var(--color-scrim); opacity: 0; transition: opacity .24s var(--motion-easing-standard); }
.nk-ov-scrim--clear { background: transparent; cursor: default; }
.nk-ov-scrim[data-shown="true"] { opacity: 1; }
/* WRAP: positions the panel inside the stage; clicks pass through to the scrim (the panel re-enables pointer events). */
.nk-ov-wrap { box-sizing: border-box; position: absolute; inset: 0; z-index: 6; display: flex; pointer-events: none; }
.nk-ov-wrap > * { pointer-events: auto; }
.nk-ov-wrap--center { align-items: center; justify-content: center; padding: var(--space-5); }
.nk-ov-wrap--bottom { align-items: flex-end; justify-content: center; }
.nk-ov-wrap--left { align-items: stretch; justify-content: flex-start; }
.nk-ov-wrap--right { align-items: stretch; justify-content: flex-end; }
@media (prefers-reduced-motion: reduce) { .nk-ov-scrim { transition: none; } }
`;

/**
 * The shared modal-overlay shell: scrim + lifecycle + focus-trap + Esc + focus in and back,
 * with the panel supplied by the consumer via the render-prop. It lies above the whole page,
 * or inside of a `stage`. Reduced-motion freezes the scrim fade.
 */
export function NockerlOverlay({
  open,
  onDismiss,
  stage,
  placement = 'center',
  closeDurationMs = 240,
  onKeyDown,
  initialFocus,
  initialFocusRef,
  scrimLabel = 'Dismiss',
  dim = true,
  children,
}: NockerlOverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);

  // Mount -> next frame flips "shown" (the consumer's panel animates in); on close, drop
  // "shown" then unmount after the exit animation.
  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), closeDurationMs);
    return () => clearTimeout(t);
  }, [open, closeDurationMs]);

  // On closing, the focus goes back to where it was, unless somebody has put it somewhere else meanwhile.
  const isLost = useCallback((): boolean => {
    const now = document.activeElement;
    const wrap = wrapRef.current;
    return !now || now === document.body || !!wrap?.contains(now) || now === wrap?.previousElementSibling; // the scrim
  }, []);
  // Where it was has to be known at once. A moment later the page behind it is asleep, and the browser has taken the focus away
  // there. That is so whenever it opens without a click, like after something has loaded.
  const beforeRef = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (open) beforeRef.current = document.activeElement;
  }, [open]);
  useEffect(() => {
    if (!open) return;
    return () => {
      const before = beforeRef.current;
      if (isLost() && before instanceof HTMLElement && before !== document.body) before.focus({ preventScroll: true });
    };
  }, [open, isLost]);

  // Move focus INTO the panel once shown: the preferred selector (e.g. a field), else the
  // explicit ref (e.g. a confirm button), else the panel itself (role=dialog, tabIndex -1).
  //
  // One that is open from its first moment on can be two things. A page can begin with it, and nobody has clicked or typed
  // anything there yet. Then the focus stays where it is, or a ring would come out of nowhere. Or somebody has just opened it,
  // because most people write `{task && <NockerlDialog open />}`. Then it takes the focus like any other, because the page
  // behind it is asleep. In a stage the page stays awake, and a live example takes the focus from nobody who reads there.
  const isNewRef = useRef(open);
  useEffect(() => {
    if (!shown || !panelRef.current) return;
    const beginsOpen = isNewRef.current;
    isNewRef.current = false;
    if (beginsOpen && (stage || !navigator.userActivation?.hasBeenActive)) return;
    const panel = panelRef.current;
    const target =
      (initialFocus ? panel.querySelector<HTMLElement>(initialFocus) : null) ??
      initialFocusRef?.current ??
      panel;
    // preventScroll: moving focus INTO the panel must NOT scroll an ancestor to reveal the
    // target. A panel anchored to a far edge (esp. a RIGHT drawer, whose focusables sit toward
    // the right/bottom) would otherwise make the browser jump the page to bring it into view,
    // the "open makes the background shift/shake" defect. The panel is already positioned; the
    // scrim covers the page; nothing needs scrolling. (Tab-trap focus below keeps default scroll.)
    target.focus({ preventScroll: true });
    // A main button that is off takes no focus.
    if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, [shown, stage, initialFocus, initialFocusRef]);

  // The panel keydown: let the consumer act first (Enter=confirm etc.); if it did not
  // consume the event, run the built-in Esc-dismiss + Tab focus-trap.
  const trapKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        spend(e);
        awake(onDismiss);
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isSeen);
      if (nodes.length === 0) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onKeyDown, onDismiss],
  );

  if (!mounted || stage === null) return null;

  const overlay = (
    <>
      <button
        type="button"
        className={`nk-ov-scrim${dim ? '' : ' nk-ov-scrim--clear'}`}
        data-shown={shown}
        aria-label={scrimLabel}
        tabIndex={-1}
        onClick={() => awake(onDismiss)}
      />
      <div ref={wrapRef} className={`nk-ov-wrap nk-ov-wrap--${placement}`}>
        {children({ shown, panelRef, panelProps: { 'data-shown': shown, tabIndex: -1, onKeyDown: trapKeyDown } })}
      </div>
      <ComponentStyles name="overlay" css={NOCKERL_OVERLAY_STYLES} />
    </>
  );
  if (stage) return overlay;
  return <AboveAll layerRef={layerRef} open={open} onDismiss={onDismiss}>{overlay}</AboveAll>;
}

// The modal-shell CONTAINER. Its `children` render-prop returns the PANEL: arbitrary
// component content (any Dialog / Drawer / BottomSheet body), so `default` accepts '*'
// (its consumers restate it required at their own tier). It OWNS the dimming SCRIM it
// renders as a raw <button> (the tap-to-dismiss control); the panel + its enter transform
// belong to the consumer.
export const compose = {
  slots: { default: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlOverlay;
