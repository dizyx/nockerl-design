/**
 * NockerlTooltip shows a few words about a button when somebody points at it, or comes to it with the keyboard. It is
 * text only, and nobody can click into it. For more than a sentence, or for a button in it, there is `NockerlPopover`.
 *
 * It has two forms:
 *   - around one button: `<NockerlTooltip text="Copy link"><NockerlIconButton … /></NockerlTooltip>`. The words stand
 *     above the whole page, so no column cuts them off.
 *   - with a function, for several triggers and a stage of their own that no tooltip leaves. A stage that is not used
 *     is no stage, and then these stand above the page, too.
 *
 * The bubble is the one surface of ours that is turned around: the color of the text is the ground, and the ground is
 * the color of the text. Its beak has the same color, so it reads as one shape. Only size and opacity move, and with
 * less motion nothing does. Every color, size and font is a token.
 *
 * No forwardRef: it has no element of its own. The button keeps its own ref.
 */
import type { CSSProperties, FocusEvent, MouseEvent, PointerEvent, ReactElement, ReactNode, Ref, RefObject } from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { passOn } from '../passOn.js';
import { follow, place as findPlace, type Side } from '../place.js';
import { Above } from './Above.js';

export type { Side };

/** The config a trigger declares (its hint text + preferred placement/sizing). */
export interface TooltipConfig {
  key: string;             // which trigger owns the open tip
  text: string;            // the (text-only) hint
  side: Side;              // preferred side (flips/clamps to fit)
  multiline: boolean;      // wrap vs. single-line
  width: number;           // max width hint (px)
}

/** The tooltip that is open. */
interface OpenTip extends Omit<TooltipConfig, 'width'> {
  width?: number | undefined;
  /** What it belongs to. */
  button: HTMLElement;
  /** Nobody gave it a stage. */
  above: boolean;
  /** Its button is the last one in its row. */
  last: boolean;
}

/** The props a trigger spreads to wire hover/focus → show, leave/blur → hide. */
export interface NockerlTooltipTriggerProps {
  'aria-describedby': string | undefined;
  onMouseEnter: (e: MouseEvent<HTMLElement>) => void;
  onMouseLeave: () => void;
  onFocus: (e: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
}

/** What the render-prop hands a consumer to mount its own stage + triggers. */
export interface NockerlTooltipRenderArgs {
  /** Ref for the STAGE that no tip leaves. Use it nowhere, and the tips stand above the whole page. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** Wire a trigger: hover + focus SHOW, leave + blur HIDE, plus aria-describedby. */
  triggerProps: (cfg: TooltipConfig) => NockerlTooltipTriggerProps;
  /** The tip itself. With a stage, render it as the LAST child inside of it. It shows nothing while nothing is open. */
  tip: ReactNode;
  /** How many times a tip has opened (the live-island proof counter). */
  shows: number;
}

export interface NockerlTooltipProps {
  /** The words. With them, `children` is the one button that they are about. Without any words, it is only the button. */
  text?: string | undefined;
  /** The side on which it stands, as long as there is room. `auto` is below, or what a trigger says for itself. */
  place?: 'auto' | Side | undefined;
  /** How long somebody has to point at the button, in milliseconds. `0` is at once. */
  delayMs?: number | undefined;
  /** The button. Or a function for several triggers, which gets `{ stageRef, triggerProps, tip, shows }`. */
  children: ReactElement | ((args: NockerlTooltipRenderArgs) => ReactNode);
}

// the TOOLTIP: an INVERTED, lit-from-above bubble (page text color becomes the
// surface; page bg becomes the text), neutral drop shadow + a top catch-light. The
// ARROW/beak wears the bubble's SAME inverted surface so it reads as a continuous
// tail off the edge. flash-free: only scale + opacity animate the appear, and it
// FREEZES (shows in place) under prefers-reduced-motion. Every visual value is a
// token; literals remain only for pure geometry (the beak's diagonal, the curves).
export const NOCKERL_TOOLTIP_STYLES = `
/* the TOOLTIP: an INVERTED, lit-from-above bubble (page text color becomes the
   surface; page bg becomes the text), neutral drop shadow + a top catch-light. */
.nk-tt-tip { position: absolute; z-index: 30; max-width: var(--nk-tt-w, var(--size-container-sm)); width: max-content; box-sizing: border-box; pointer-events: none; overflow-wrap: break-word; font-size: var(--font-size-12); font-weight: var(--font-weight-medium); line-height: var(--font-line-height-16); color: var(--color-canvas); background: var(--color-on-canvas); border-radius: var(--radius-control); padding: var(--space-1) var(--space-2); box-shadow: ${dropShadow('level3')}, inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-surface-highlight) 60%, transparent); transform: scale(.92); opacity: 0; transform-origin: var(--nk-tt-origin, top center); transition: transform .13s var(--motion-easing-standard), opacity .1s ease; }
.nk-tt-tip[data-shown="true"] { transform: scale(1); opacity: 1; }
.nk-tt-tip--multi { white-space: normal; }
/* the ARROW/nub is a small square wearing the bubble's SAME inverted surface, so it reads as a
   continuous tail off the bubble edge (not a separate dot). : its OUTER corners (the ones
   jutting past the bubble) are softened with the small track radius so the connector no longer
   reads as a sharp square against the rounded bubble; the inner corners merge into the bubble. */
.nk-tt-arrow { position: absolute; width: 10px; height: 10px; background: var(--color-on-canvas); }
.nk-tt-tip[data-side="bottom"] .nk-tt-arrow { top: -4px; left: var(--nk-tt-arrow, 50%); margin-left: -5px; border-top-left-radius: var(--radius-track); border-top-right-radius: var(--radius-track); }
.nk-tt-tip[data-side="top"] .nk-tt-arrow { bottom: -4px; left: var(--nk-tt-arrow, 50%); margin-left: -5px; border-bottom-left-radius: var(--radius-track); border-bottom-right-radius: var(--radius-track); }
.nk-tt-tip[data-side="right"] .nk-tt-arrow { left: -4px; top: var(--nk-tt-arrow, 50%); margin-top: -5px; border-top-left-radius: var(--radius-track); border-bottom-left-radius: var(--radius-track); }
.nk-tt-tip[data-side="left"] .nk-tt-arrow { right: -4px; top: var(--nk-tt-arrow, 50%); margin-top: -5px; border-top-right-radius: var(--radius-track); border-bottom-right-radius: var(--radius-track); }

@media (prefers-reduced-motion: reduce) {
  .nk-tt-tip { transition: none; }
  .nk-tt-tip { transform: scale(1); }   /* appear in place - no scale pop */
}
`;

/** How long it takes to go away. */
const GOES = 130;

/** Whether somebody came with the keyboard. A click gives a button the focus too, and nobody needs the words then. */
function cameByKey(button: Element): boolean {
  try {
    return button.matches(':focus-visible');
  } catch {
    return true; // a test without a real browser
  }
}

/**
 * A few words about a button, for the mouse and the keyboard:
 *
 * <NockerlTooltip text="Copy link">
 *   <NockerlIconButton icon={copy} label="Copy link" onClick={copyLink} />
 * </NockerlTooltip>
 *
 * It opens after a moment, on the side that has room, and goes when somebody leaves the button, presses it, scrolls,
 * or presses Escape. There is none for a finger. A button that is off can have one, and that is the place to say why.
 */
export function NockerlTooltip({ text, place = 'auto', delayMs = 600, children }: NockerlTooltipProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLElement>(null);
  const opens = useRef<number | undefined>(undefined);
  const goes = useRef<number | undefined>(undefined);
  const listens = useRef<AbortController | undefined>(undefined);
  const [open, setOpen] = useState<OpenTip | null>(null);
  const [shown, setShown] = useState(false);
  const [shows, setShows] = useState(0);
  const tipId = useId();

  const stop = useCallback(() => {
    window.clearTimeout(opens.current);
    window.clearTimeout(goes.current);
    listens.current?.abort();
  }, []);

  const hide = useCallback(() => {
    stop();
    setShown(false);
    goes.current = window.setTimeout(() => setOpen(null), GOES);
  }, [stop]);

  const show = useCallback((cfg: Omit<OpenTip, 'button' | 'above' | 'last'>, button: HTMLElement) => {
    window.clearTimeout(opens.current);
    listens.current?.abort();
    listens.current = new AbortController();
    // Escape takes it away and stays free for the page, because nobody presses it for a tooltip.
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); }, { signal: listens.current.signal });
    opens.current = window.setTimeout(() => {
      window.clearTimeout(goes.current); // the one before it, which is still on its way out
      setOpen({ ...cfg, side: place === 'auto' ? cfg.side : place, button, above: !stageRef.current, last: !button.nextElementSibling });
      setShows((n) => n + 1);
    }, delayMs);
  }, [place, delayMs, hide]);

  useEffect(() => stop, [stop]);

  // It is there first, and comes up in the next frame.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    const tip = tipRef.current;
    const room = open?.above ? layerRef.current : stageRef.current;
    if (!open || !tip || !room) return;
    const put = (): void => {
      const from = room.getBoundingClientRect();
      const { left, top, width, height } = open.button.getBoundingClientRect();
      const at = findPlace(
        { left: left - from.left, top: top - from.top, width, height },
        { width: tip.offsetWidth, height: tip.offsetHeight },
        from,
        { side: open.side, gap: 8, edge: 8, corner: 10, inStage: !open.above },
      );
      tip.style.left = `${at.left}px`;
      tip.style.top = `${at.top}px`;
      tip.dataset.side = at.side;
      tip.style.setProperty('--nk-tt-arrow', `${at.beak}px`);
      tip.style.setProperty('--nk-tt-origin', { top: 'bottom center', bottom: 'top center', left: 'center right', right: 'center left' }[at.side]);
    };
    put();
    if (!open.above) return; // a stage takes its tooltip along
    const gone = (e: Event): void => { if ((e.target as Node).contains(open.button)) hide(); };
    document.addEventListener('scroll', gone, true);
    const end = follow(open.button, put, hide);
    return () => {
      document.removeEventListener('scroll', gone, true);
      end();
    };
  }, [open, text, hide]);

  const Bubble = open?.above ? 'span' : 'div';
  const bubble = open && (
    <Bubble
      ref={tipRef as Ref<HTMLDivElement & HTMLSpanElement>} className={`nk-tt-tip${open.multiline ? ' nk-tt-tip--multi' : ''}`}
      id={tipId} role="tooltip" data-shown={shown} data-side={open.side}
      style={open.width === undefined ? undefined : ({ '--nk-tt-w': `${open.width}px` } as CSSProperties)}
    >
      <span className="nk-tt-arrow" aria-hidden="true" />
      {typeof children === 'function' ? open.text : text}
    </Bubble>
  );
  const tip = (
    <>
      {open?.above ? <Above inline layerRef={layerRef}>{bubble}</Above> : bubble}
      <ComponentStyles name="tooltip" css={NOCKERL_TOOLTIP_STYLES} />
    </>
  );

  if (typeof children === 'function') {
    const triggerProps = (cfg: TooltipConfig): NockerlTooltipTriggerProps => ({
      'aria-describedby': open?.key === cfg.key ? tipId : undefined,
      onMouseEnter: (e) => show(cfg, e.currentTarget),
      onMouseLeave: hide,
      onFocus: (e) => show(cfg, e.currentTarget),
      onBlur: hide,
    });
    return <>{children({ stageRef, triggerProps, tip, shows })}</>;
  }

  const cfg = { key: 'button', text: text ?? '', side: 'bottom', multiline: true } as const;
  const its = children.props as { text?: unknown; label?: unknown; 'aria-label'?: unknown; 'aria-describedby'?: unknown };
  // A screen reader reads a button as soon as the focus comes to it, and by then the words are not in the page yet. So the
  // button carries them itself. When it points at a description of its own, only that one counts, and ours goes behind it.
  const described = its['aria-describedby'] ? { 'aria-describedby': open ? tipId : undefined } : { 'aria-description': text };
  // Nobody has to hear the name of a button twice.
  const saysMore = ![its.text, its.label, its['aria-label']].includes(text);
  const button = text
    ? passOn(children, {
        ...(saysMore && described),
        onPointerEnter: (e: PointerEvent<HTMLElement>) => { if (e.pointerType !== 'touch') show(cfg, e.currentTarget); },
        onPointerLeave: hide,
        onPointerDown: hide,
        onClick: hide,
        onFocus: (e: FocusEvent<HTMLElement>) => { if (cameByKey(e.currentTarget)) show(cfg, e.currentTarget); },
        onBlur: hide,
      })
    : children;
  // A row often gives each of its children a margin, except the last one. So nothing may come behind the last one.
  // The button is always the second of three, or it would be a new one whenever the words come or go.
  return (
    <>
      {open && text && open.last && tip}
      {button}
      {open && text && !open.last && tip}
    </>
  );
}

// Around one button, or headless. It draws no button of its own, only the words → a bare leaf.
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlTooltip;
