/**
 * NockerlPopover is a panel at a button, for anything that is no list: a profile, a small form, a filter. A beak points at
 * the button.
 *
 * It has two forms:
 *   - around one button: `<NockerlPopover label="Cluster" content={<Cluster />}><NockerlButton … /></NockerlPopover>`. It
 *     lies above the whole page, so no column cuts it off, and it does the rest by itself.
 *   - with a `handleRef`, for several buttons, or for a boundary of its own that it never leaves. Without a `boundaryRef`,
 *     this form lies above the page, too.
 *
 * For a list of things to do there is `NockerlMenu`, for a few words `NockerlTooltip`, and for a question that has to be
 * answered first `NockerlDialog`.
 *
 * It is raised, with a neutral shadow and a light edge at the top, and the beak has the same ground and edge. Only size and
 * opacity move, and with less motion nothing does. Every color, size and font is a token.
 *
 * Tab goes round in it, Escape closes it, and the focus goes back to the button.
 *
 * No forwardRef: it has no element of its own while it is closed. The button keeps its own ref.
 */
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from 'react';
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { spend } from '../layers.js';
import { useOpening } from '../opening.js';
import { beside, passOn } from '../passOn.js';
import { follow, place as findPlace, type Side } from '../place.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { AboveAll } from './Above.js';

export type { Side };

/** The popover that is open, and where its button is, measured from the corner of its room. */
export interface OpenState {
  id: string;
  side: Side;
  ax: number;
  ay: number;
  aw: number;
  ah: number;
  viaKeyboard: boolean;
}

/** What `handleRef` gets, to open the popover from several buttons. */
export interface NockerlPopoverHandle {
  /** Opens it at a button, on that side as long as there is room. With a key, the focus begins in the first field. */
  open: (id: string, side: Side, el: HTMLElement, viaKeyboard: boolean) => void;
  /** Closes it. With `false`, the focus stays where it is. */
  close: (restore?: boolean) => void;
  /** Which one is open, for the `aria-expanded` of its button. */
  openId: string | null;
}

export interface NockerlPopoverProps {
  /** What is in it, for the form around one button. A function gets `close`, for a button like "Save". */
  content?: ReactNode | ((close: () => void) => ReactNode);
  /** Its name for a screen reader. Without one, it has the name of its button. */
  label?: string | undefined;
  /** The one button that it belongs to. */
  children?: ReactElement | undefined;
  /** The side on which it stands, as long as there is room. `auto` is below, or what `handleRef` says. */
  place?: 'auto' | Side | undefined;
  /** `false` takes the beak away. */
  arrow?: boolean | undefined;
  /** `false` leaves the focus where it is, for something that takes care of it by itself, like a calendar. */
  autoFocus?: boolean | undefined;
  /** Only the panel, without a space inside, a beak or a role. For a list or a calendar that brings all of that. */
  bare?: boolean | undefined;
  /** How wide it is, as a length in CSS. The `id` is the one that you opened, or the `label`. */
  getWidth?: ((id: string) => string | undefined) | undefined;
  /** Called with the `id` when it opens, and with `null` when it is gone. */
  onOpenChange?: ((id: string | null) => void) | undefined;
  /** Opens and closes it by hand, from several buttons. */
  handleRef?: RefObject<NockerlPopoverHandle | null> | undefined;
  /** What is in it when you open it with `handleRef`. Give the `titleId` to its heading, and a screen reader reads that as its name. */
  renderContent?: ((id: string, titleId: string) => ReactNode) | undefined;
  /** An element that it never leaves. Without it, the popover lies above the whole page. */
  boundaryRef?: RefObject<HTMLElement | null> | undefined;
}

// The POPOVER surface: an elevated, lit-from-above PANEL (card gradient + neutral shadow +
// catch-light, NO glow). NockerlSurface (variant="panel", level 3) supplies the hairline, the 12px
// panel radius and the shadow; the gradient fill REPLACES its flat surface1. The ARROW is the same
// surface + hairline so the beak reads as part of the panel. flash-free: the fill is static; only
// scale/opacity/transform animate the open. Every visual value is a token; literals remain only for
// pure geometry (icon px, the arrow's diagonal size, transition curves).
export const NOCKERL_POPOVER_STYLES = `
/* the POPOVER surface: an elevated, lit-from-above PANEL (card gradient + neutral shadow + catch-light, NO glow).
   NockerlSurface (variant="panel", level 3) supplies the hairline, the 12px panel radius and the shadow.
   The gradient fill REPLACES its flat surface1, which takes both classes. */
.nk-pp-pop { box-sizing: border-box; position: absolute; z-index: 30; width: var(--nk-pp-w, var(--size-container-md)); color: var(--color-on-card);
  padding: var(--space-4); transform: scale(.96); opacity: 0; transform-origin: var(--nk-pp-origin, top center); transition: transform .16s var(--motion-easing-standard), opacity .13s ease; }
.nk-pp-pop.nk-surface { background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1)); }
.nk-pp-pop[data-shown="true"] { transform: scale(1); opacity: 1; }
/* BARE: the consumer's content owns the shell padding (an edge-to-edge listbox / calendar / dial). The lift + surface stay. */
.nk-pp-pop--bare { padding: 0; }
/* What is in it only gets a box of its own when it is higher than there is room. Then it scrolls, up to the edge of the panel,
   and the beak stays outside. */
.nk-pp-in { display: contents; }
.nk-pp-pop[data-scrolls="true"] { display: flex; flex-direction: column; }
.nk-pp-pop[data-scrolls="true"] > .nk-pp-in { box-sizing: border-box; display: block; flex: 0 1 auto; min-height: 0; overflow-y: auto; margin: calc(-1 * var(--space-4)); padding: var(--space-4); border-radius: inherit; }
.nk-pp-pop--bare[data-scrolls="true"] > .nk-pp-in { margin: 0; padding: 0; }
/* the ARROW/beak is a rotated square wearing the panel's TOP surface + a hairline on its
   two OUTWARD faces, so it reads as a continuous beak off the panel edge (not a separate dot). */
.nk-pp-arrow { box-sizing: border-box; position: absolute; width: 12px; height: 12px; background: var(--color-card-surface2); transform: rotate(45deg); border: var(--space-px) solid var(--color-card-hairline); }
.nk-pp-pop[data-side="bottom"] .nk-pp-arrow { top: calc(-6px - var(--space-px)); left: var(--nk-pp-arrow, 50%); margin-left: -6px; border-right: 0; border-bottom: 0; }
.nk-pp-pop[data-side="top"] .nk-pp-arrow { bottom: calc(-6px - var(--space-px)); left: var(--nk-pp-arrow, 50%); margin-left: -6px; border-left: 0; border-top: 0; }
.nk-pp-pop[data-side="right"] .nk-pp-arrow { left: calc(-6px - var(--space-px)); top: var(--nk-pp-arrow, 50%); margin-top: -6px; border-right: 0; border-top: 0; }
.nk-pp-pop[data-side="left"] .nk-pp-arrow { right: calc(-6px - var(--space-px)); top: var(--nk-pp-arrow, 50%); margin-top: -6px; border-left: 0; border-bottom: 0; }

/* ── rich content blocks (free-form, the whole point of a popover) ── */
.nk-pp-title { margin: 0; font-size: var(--font-size-14); font-weight: var(--font-weight-semibold); color: var(--color-on-card); line-height: var(--font-line-height-20); }
.nk-pp-body { margin: var(--space-2) 0 0; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
/* profile card header: avatar + name/role */
.nk-pp-id { display: flex; align-items: center; gap: var(--space-3); }
.nk-pp-id__face { box-sizing: border-box; width: var(--space-10); height: var(--space-10); flex: 0 0 auto; border-radius: var(--radius-pill); display: inline-flex; align-items: center; justify-content: center; background: linear-gradient(150deg, var(--color-card-surface3), var(--color-card-surface2)); color: var(--color-on-card); font-size: var(--font-size-14); font-weight: var(--font-weight-bold); border: var(--space-px) solid var(--color-card-hairline); box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight); }
.nk-pp-id__name { min-width: 0; }
.nk-pp-id__name strong { display: block; font-size: var(--font-size-14); font-weight: var(--font-weight-semibold); color: var(--color-on-card); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-pp-id__name span { display: block; font-size: var(--font-size-12); color: var(--color-on-card-muted); }
.nk-pp-meta { box-sizing: border-box; display: flex; gap: var(--space-4); margin-top: var(--space-3); padding-top: var(--space-3); border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-pp-meta div { font-size: var(--font-size-12); color: var(--color-on-card-muted); }
.nk-pp-meta b { display: block; font-size: var(--font-size-14); font-weight: var(--font-weight-semibold); color: var(--color-on-card); }
/* the ACTION ROW is right-aligned (the confirm convention) */
.nk-pp-actions { display: flex; justify-content: flex-end; align-items: center; gap: var(--space-2); margin-top: var(--space-4); }
.nk-pp-actions--split { justify-content: space-between; }
.nk-pp-sectionlbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-semibold); margin: 0 0 var(--space-1); }

/* SCRIM: invisible click-catcher that closes on an outside click (NO dim; a popover is non-modal). */
.nk-pp-scrim { position: absolute; inset: 0; z-index: 20; border: 0; padding: 0; margin: 0; background: transparent; cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .nk-pp-pop { transition: none; transform: scale(1); }   /* appear in place, no scale pop */
}
`;

interface Opened extends OpenState {
  /** The `id` of its button. */
  buttonId: string;
  /** Its button is the last one in its row. */
  isLast: boolean;
  /** Each one is a new one, also when the same popover opens again while it still goes away. */
  key: number;
}
let count = 0;

const FIRST = 'input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [href], [tabindex]';
const REACHED = 'input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])';

/**
 * A panel at a button:
 *
 * <NockerlPopover label="Cluster" content={<Cluster />}>
 *   <NockerlButton text="Cluster" />
 * </NockerlPopover>
 *
 * It opens below the button, or on another side that has room, and scrolls when there is none anywhere. The page behind it
 * holds still, and a click beside it only closes it.
 */
export function NockerlPopover({
  content, label, children, place = 'auto', arrow = true, autoFocus = true, bare = false, getWidth, onOpenChange, handleRef, renderContent, boundaryRef,
  ...fromAround
}: NockerlPopoverProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const insideRef = useRef<HTMLDivElement>(null);
  const { open, shown, leaves, button, show, hide } = useOpening<Opened>();
  const [panelId, titleId, buttonId] = [useId(), useId(), useId()];

  const close = useCallback((restore = true) => hide(restore ? [popRef.current!].filter(Boolean) : null), [hide]);
  const openPop = useCallback((id: string, side: Side, el: HTMLElement, viaKeyboard: boolean) => {
    const boundary = boundaryRef?.current;
    if (boundaryRef && !boundary) return;
    const from = boundary?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const { left, top, width, height } = el.getBoundingClientRect();
    show({ id, side: place === 'auto' ? side : place, ax: left - from.left, ay: top - from.top, aw: width, ah: height, viaKeyboard, buttonId: el.id, isLast: !el.nextElementSibling, key: ++count }, el);
  }, [boundaryRef, place, show]);

  const openId = open ? open.id : null;
  useImperativeHandle(handleRef, () => ({ open: openPop, close, openId }), [openPop, close, openId]);
  useEffect(() => {
    onOpenChange?.(openId);
  }, [openId, onOpenChange]);

  // In a boundary, Escape closes it from everywhere. Above the page, `layers.ts` does that.
  useEffect(() => {
    if (!open || !boundaryRef) return;
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, boundaryRef, close]);

  useLayoutEffect(() => {
    const [pop, inside, el] = [popRef.current, insideRef.current, button.current];
    const room = boundaryRef ? boundaryRef.current : layerRef.current;
    if (!open || !pop || !inside || !room || !el) return;
    const put = (): void => {
      const from = room.getBoundingClientRect();
      // Above the page, it goes along with its button. A boundary takes it along by itself.
      const at = boundaryRef ? { left: open.ax, top: open.ay, width: open.aw, height: open.ah } : el.getBoundingClientRect();
      const wish = { side: open.side, gap: 12, edge: 10, corner: 14, inStage: !!boundaryRef };
      // How high it would like to be, also when it is lower at the moment.
      const high = pop.dataset['scrolls'] === 'true' ? inside.scrollHeight + pop.offsetHeight - pop.clientHeight : pop.offsetHeight;
      let its = findPlace(at, { width: pop.offsetWidth, height: high }, from, wish);
      const scrolls = !boundaryRef && high > its.high;
      if (scrolls) its = findPlace(at, { width: pop.offsetWidth, height: its.high }, from, { ...wish, side: its.side });
      pop.dataset['scrolls'] = String(scrolls);
      pop.style.maxHeight = scrolls ? `${its.high}px` : '';
      pop.style.left = `${its.left}px`;
      pop.style.top = `${its.top}px`;
      pop.dataset['side'] = its.side;
      pop.style.setProperty('--nk-pp-arrow', `${its.beak}px`);
      pop.style.setProperty('--nk-pp-origin', { top: 'bottom center', bottom: 'top center', left: 'center right', right: 'center left' }[its.side]);
    };
    put();
    if (!boundaryRef) return follow(el, pop, put, () => close(false));
  }, [open, boundaryRef, button, close]);

  useLayoutEffect(() => {
    if (!open || !autoFocus) return;
    const pop = popRef.current;
    if (open.viaKeyboard) (pop?.querySelector<HTMLElement>(FIRST) ?? pop)?.focus();
    else pop?.focus({ focusVisible: false });
  }, [open, autoFocus]);

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || !popRef.current) return; // somebody inside has used it
    if (e.key === 'Escape') {
      spend(e);
      close();
      return;
    }
    const all = [...popRef.current.querySelectorAll<HTMLElement>(REACHED)];
    const [first, last, now] = [all[0], all.at(-1), document.activeElement];
    if (e.key !== 'Tab' || !first || !last) return;
    const to = e.shiftKey && (now === first || now === popRef.current) ? last : !e.shiftKey && now === last ? first : null;
    if (!to) return;
    e.preventDefault();
    to.focus();
  };

  // A tooltip around it gives us what is for the button.
  const child = children ? passOn(children, fromAround) : null;
  const name = label !== undefined ? { 'aria-label': label } : { 'aria-labelledby': child ? open?.buttonId : titleId };
  const panel = open && (
    <NockerlSurface
      variant="panel" level={3} ref={popRef} id={panelId} className={`nk-pp-pop${bare ? ' nk-pp-pop--bare' : ''}`} data-shown={shown}
      {...(bare ? {} : { role: 'dialog', 'aria-modal': 'false' as const, ...name })}
      tabIndex={-1} onKeyDown={onKeyDown} style={{ '--nk-pp-w': getWidth?.(open.id) } as CSSProperties}
    >
      {arrow && !bare && <span className="nk-pp-arrow" aria-hidden="true" />}
      <div ref={insideRef} className="nk-pp-in">
        {child ? (typeof content === 'function' ? content(() => close()) : content) : renderContent?.(open.id, titleId)}
      </div>
    </NockerlSurface>
  );
  const popover = open && (boundaryRef ? (
    <>
      <button type="button" className="nk-pp-scrim" tabIndex={-1} aria-hidden="true" onPointerDown={(e) => e.preventDefault()} onClick={() => close()} />
      {panel}
    </>
  ) : (
    <AboveAll key={open.key} layerRef={layerRef} buttonRef={button} open={!leaves} onDismiss={close}>{panel}</AboveAll>
  ));
  const styles = <ComponentStyles name="popover" css={NOCKERL_POPOVER_STYLES} />;

  if (!child) return <>{popover}{styles}</>;

  const isUp = !!open && !leaves;
  const opener = passOn(child, {
    id: buttonId, 'aria-haspopup': 'dialog', 'aria-expanded': isUp, 'aria-controls': isUp ? panelId : undefined,
    // With Enter and Space, a browser says that there were no clicks at all.
    onClick: (e: MouseEvent<HTMLElement>) => (isUp ? close() : openPop(label ?? 'button', 'bottom', e.currentTarget, e.detail === 0)),
  });
  return beside(opener, open && <>{popover}{styles}</>, !!open?.isLast);
}

// It draws the panel, and what is in it comes as a prop. A LEAF that owns the click beside it, in a boundary.
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlPopover;
