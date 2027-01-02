/**
 * NockerlCutCard is one card cut into parts by slanted lines (3 degrees everywhere). A closed part
 * shows only its name and its sign along the slant; tapping it opens the part in place, turning its
 * name and sign straight and cyan with a 2px cyan edge around its cut shape.
 *
 * Switches between stacked (below each other) and side-by-side (beside each other) at 980px of its
 * own width, never the window width. In a flex column, it grows to fill what is left of the page
 * when stacked, and lets the page scroll when an open part needs more room.
 *
 * Only one part is open at a time. Closed content is not mounted at all and unmounts after the
 * closing motion finishes.
 */
import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import {
  CUT_AT_THE_SIDE,
  CUT_COMES_WAIT_MS,
  CUT_GOES,
  CUT_SIGN_DELAY_MS,
  createStripMotion,
  stepStripMotion,
  still,
  type StripMotion,
} from '../cutCardMotion.js';
import { wayIntoView } from '../edgeScroll.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';
import { scrollerOf } from '../unfolds.js';
import { measureCutCardTargets, paintCutCard, type CutCardNodes } from './cutCardLayout.js';
import { NOCKERL_CUT_CARD_STYLES } from './cutCardStyles.js';

export { NOCKERL_CUT_CARD_STYLES } from './cutCardStyles.js';

export interface NockerlCutPart {
  /** Stable identifier passed to `open` and `onOpenChange`. */
  id: string;
  /** The name of the part. */
  name: string;
  /** A sign (drawn 48px at stroke 1) or a photo (like `NockerlAvatar`), which turns with the name. */
  sign: ReactNode;
  /** What stands in the part while it is open. Not rendered while closed. */
  content: ReactNode | (() => ReactNode);
}

export interface NockerlCutCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The parts of the card, in order. */
  parts: readonly NockerlCutPart[];
  /** Controlled open part id, or `null` when all parts are closed. Omit to let the card manage its own state. */
  open?: string | null | undefined;
  /** Called with the opened part's `id`, or `null` when the open part is closed. */
  onOpenChange?: ((next: string | null) => void) | undefined;
  /** The part that starts open when uncontrolled. */
  defaultOpen?: string | null | undefined;
  /** Heading level for each part's heading (`2` to `6`, default `2`). */
  headingLevel?: 2 | 3 | 4 | 5 | 6 | undefined;
}

/**
 * To measure, everything gets its final size for a moment. A page that is shorter then scrolls up by
 * itself, so this remembers where it was, and `back` puts it there as soon as the sizes of now are back.
 */
function placeOf(box: HTMLElement): { back: () => void } {
  const scroller = scrollerOf(box);
  const { scrollTop } = scroller;
  return {
    back: () => {
      if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
    },
  };
}

interface ScrollReveal {
  scroller: Element;
  left: Moving;
  by: number;
  to: number;
  at: number;
}

/**
 * One card cut into parts by slanted lines. Closed parts show their name and sign along the slant;
 * tapping a part opens it in place, straightening its name and sign in cyan and revealing its content.
 */
export const NockerlCutCard = forwardRef<HTMLDivElement, NockerlCutCardProps>(function NockerlCutCard(
  { parts, open: controlledOpen, onOpenChange, defaultOpen = null, headingLevel = 2, className, style, ...rest },
  forwardedRef,
) {
  const reactId = useId();
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState<string | null>(defaultOpen);
  const rawOpen = isControlled ? controlledOpen : internalOpen;
  const open = rawOpen != null && parts.some((p) => p.id === rawOpen) ? rawOpen : null;

  // Track closing parts so their content stays mounted while fading out, then unmounts on rest.
  const [closing, setClosing] = useState<string[]>([]);
  const [measured, setMeasured] = useState({ wide: 0, isBeside: false, isRtl: false });

  const boxRef = useRef<HTMLDivElement | null>(null);
  const stripRefs = useRef<(HTMLElement | null)[]>([]);
  const wordsRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const signRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rowsRefs = useRef<(HTMLDivElement | null)[]>([]);

  const motionsRef = useRef<Map<string, StripMotion>>(new Map());
  const cardHighRef = useRef<Moving>(still(0));
  const cardHighToRef = useRef<number>(0);
  const scrollRef = useRef<ScrollReveal | undefined>(undefined);
  const stopRef = useRef<(() => void) | undefined>(undefined);
  const prevOpenRef = useRef<string | null | undefined>(undefined);
  const prevBesideRef = useRef<boolean | undefined>(undefined);
  const animatingRef = useRef(false);

  const setBoxRef = useCallback(
    (el: HTMLDivElement | null) => {
      boxRef.current = el;
      if (typeof forwardedRef === 'function') forwardedRef(el);
      else if (forwardedRef) forwardedRef.current = el;
    },
    [forwardedRef],
  );

  const toggle = (id: string): void => {
    const next = id === open ? null : id;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  // Keep previous open id in `closing` during transitions so its content fades before unmounting.
  if (prevOpenRef.current !== undefined && prevOpenRef.current !== open) {
    const was = prevOpenRef.current;
    if (was != null && !closing.includes(was) && parts.some((p) => p.id === was)) {
      setClosing((list) => (list.includes(was) ? list : [...list, was]));
    }
  }

  const getNodes = (): CutCardNodes | null => {
    const box = boxRef.current;
    if (!box) return null;
    return {
      box,
      strips: stripRefs.current,
      words: wordsRefs.current,
      signs: signRefs.current,
      rows: rowsRefs.current,
    };
  };

  /** Snaps all motion state directly to resting layout without animation. */
  const snapToRest = useCallback(
    (isBeside: boolean, wide: number, isRtl: boolean) => {
      stopRef.current?.();
      stopRef.current = undefined;
      animatingRef.current = false;
      scrollRef.current = undefined;
      const nodes = getNodes();
      if (!nodes) return;
      const ids = parts.map((p) => p.id);
      const place = placeOf(nodes.box);
      const t = measureCutCardTargets(nodes, ids, open, isBeside, wide, isRtl);
      if (!t) return;
      cardHighRef.current = still(t.cardHigh);
      cardHighToRef.current = t.cardHigh;
      const next = new Map<string, StripMotion>();
      ids.forEach((id, i) => {
        next.set(id, createStripMotion(t.sizes[i]!, t.poses[i]!, id === open));
      });
      motionsRef.current = next;
      paintCutCard(nodes, ids, next, t.cardHigh, isBeside, false);
      place.back();
    },
    [open, parts],
  );

  // Animate on `open` change (or snap on first mount / mode flip / reduced motion).
  // Runs BEFORE the ResizeObserver effect so `open` changes start from the previous rendered state.
  useLayoutEffect(() => {
    const nodes = getNodes();
    if (!nodes) return;
    const wide = nodes.box.clientWidth;
    if (wide <= 0) return;
    const isBeside = wide >= CUT_AT_THE_SIDE;
    const isRtl = getComputedStyle(nodes.box).direction === 'rtl';
    nodes.box.classList.toggle('nk-cc--beside', isBeside);
    setMeasured((prev) =>
      prev.wide === wide && prev.isBeside === isBeside && prev.isRtl === isRtl
        ? prev
        : { wide, isBeside, isRtl },
    );

    const firstRun = prevOpenRef.current === undefined;
    const modeChanged = prevBesideRef.current !== undefined && prevBesideRef.current !== isBeside;
    const openChanged = prevOpenRef.current !== open;
    prevOpenRef.current = open;
    prevBesideRef.current = isBeside;

    if (firstRun || modeChanged || !openChanged) {
      if (!animatingRef.current) snapToRest(isBeside, wide, isRtl);
      return;
    }

    stopRef.current?.();
    stopRef.current = undefined;

    const existing = motionsRef.current;
    const ids = parts.map((p) => p.id);
    const place = placeOf(nodes.box);
    const t = measureCutCardTargets(nodes, ids, open, isBeside, wide, isRtl);
    if (!t) return;

    // Where the page has to be at the end. While everything has its final size, it can already have moved there by itself.
    let goal: { scroller: Element; to: number } | undefined;
    if (open !== null && !isBeside && t.openIdx >= 0) {
      const scroller = scrollerOf(nodes.box);
      const by = wayIntoView(scroller, t.openTop, t.openBottom);
      if (Math.abs(by) > 0.5) goal = { scroller, to: scroller.scrollTop + by };
    }

    if (wantsLessMotion()) {
      snapToRest(isBeside, wide, isRtl);
      goal?.scroller.scrollTo({ top: goal.to, behavior: 'instant' });
      setClosing([]);
      return;
    }

    cardHighToRef.current = t.cardHigh;
    if (cardHighRef.current.at <= 0) cardHighRef.current = still(t.cardHigh);

    const nextMap = new Map<string, StripMotion>();
    ids.forEach((id, i) => {
      const isOpen = id === open;
      const hasContent = isOpen || closing.includes(id);
      const prev = existing.get(id);
      const m = prev
        ? { ...prev, sizeTo: t.sizes[i]!, poseTo: t.poses[i]!, isOpen, hasContent }
        : createStripMotion(t.sizes[i]!, t.poses[i]!, isOpen);
      if (prev && prev.isOpen !== isOpen) {
        m.signWait = isBeside ? 0 : CUT_SIGN_DELAY_MS;
        if (isOpen) {
          m.content = prev.hasContent ? prev.content : 0;
          m.contentWait = prev.hasContent && prev.content > 0 ? 0 : CUT_COMES_WAIT_MS;
        } else {
          m.contentWait = 0;
        }
      }
      nextMap.set(id, m);
    });
    motionsRef.current = nextMap;
    animatingRef.current = true;

    paintCutCard(nodes, ids, nextMap, cardHighRef.current.at, isBeside, true);
    place.back();
    const at = goal?.scroller.scrollTop ?? 0;
    scrollRef.current = goal && { ...goal, left: still(1), by: goal.to - at, at };

    const step = (): boolean => {
      let done = true;
      if (isBeside) {
        pull(cardHighRef.current, cardHighToRef.current, CUT_GOES);
        done &&= isStill(cardHighRef.current, cardHighToRef.current, 1);
      }
      for (const m of motionsRef.current.values()) {
        done = stepStripMotion(m, isBeside) && done;
      }
      const s = scrollRef.current;
      if (s) {
        pull(s.left, 0, CUT_GOES);
        done &&= isStill(s.left, 0, Math.abs(s.by));
      }
      return done;
    };

    const draw = (): void => {
      const cur = getNodes();
      if (cur) paintCutCard(cur, ids, motionsRef.current, cardHighRef.current.at, isBeside, true);
      const s = scrollRef.current;
      if (s) {
        const moved = Math.abs(s.scroller.scrollTop - s.at);
        const atLimit = s.scroller.scrollTop + s.scroller.clientHeight >= s.scroller.scrollHeight - 1.5;
        if (moved > 1.5 && !atLimit) {
          scrollRef.current = undefined;
        } else {
          s.scroller.scrollTo({ top: s.to - s.by * s.left.at, behavior: 'instant' });
          s.at = s.scroller.scrollTop;
        }
      }
    };

    const end = (): void => {
      const s = scrollRef.current;
      if (s) s.scroller.scrollTo({ top: s.to, behavior: 'instant' });
      scrollRef.current = undefined;
      animatingRef.current = false;
      stopRef.current = undefined;
      setClosing([]);
      const cur = boxRef.current;
      if (cur) snapToRest(isBeside, cur.clientWidth, getComputedStyle(cur).direction === 'rtl');
    };

    stopRef.current = play(step, draw, end);
  }, [closing, measured.isBeside, measured.isRtl, measured.wide, open, parts, snapToRest]);

  // Observe container width, parent height, and open content size for live rest-state reflow.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const check = (): void => {
      const wide = box.clientWidth;
      if (wide <= 0) return;
      const isBeside = wide >= CUT_AT_THE_SIDE;
      const isRtl = getComputedStyle(box).direction === 'rtl';
      box.classList.toggle('nk-cc--beside', isBeside);
      setMeasured((prev) =>
        prev.wide === wide && prev.isBeside === isBeside && prev.isRtl === isRtl
          ? prev
          : { wide, isBeside, isRtl },
      );
      if (!animatingRef.current) snapToRest(isBeside, wide, isRtl);
    };
    const ro = new ResizeObserver(check);
    ro.observe(box);
    if (box.parentElement) ro.observe(box.parentElement);
    const openIdx = parts.findIndex((p) => p.id === open);
    const openRows = openIdx >= 0 ? rowsRefs.current[openIdx] : null;
    if (openRows) ro.observe(openRows);
    return () => ro.disconnect();
  }, [open, parts, snapToRest]);

  useEffect(() => () => stopRef.current?.(), []);

  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

  return (
    <div
      {...rest}
      ref={setBoxRef}
      className={['nk-cc', measured.isBeside ? 'nk-cc--beside' : '', className].filter(Boolean).join(' ')}
      data-has-open={open !== null ? 'true' : 'false'}
      style={{ visibility: measured.wide > 0 ? undefined : 'hidden', ...style }}
    >
      {parts.map((part, i) => {
        const isOpen = part.id === open;
        const showContent = isOpen || closing.includes(part.id);
        const headId = `${reactId}-head-${part.id}`;
        const panelId = `${reactId}-panel-${part.id}`;
        return (
          <section
            key={part.id}
            ref={(el) => {
              stripRefs.current[i] = el;
            }}
            className="nk-cc__strip"
            data-id={part.id}
            data-open={isOpen ? 'true' : 'false'}
          >
            <div className="nk-cc__cut">
              <div className="nk-cc__in">
                <div className="nk-cc__stage">
                  <Heading className="nk-cc__heading">
                    <button
                      id={headId}
                      type="button"
                      className="nk-cc__head"
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? panelId : undefined}
                      onClick={() => toggle(part.id)}
                    >
                      <span
                        ref={(el) => {
                          wordsRefs.current[i] = el;
                        }}
                        className="nk-cc__words"
                      >
                        {part.name}
                      </span>
                      <span
                        ref={(el) => {
                          signRefs.current[i] = el;
                        }}
                        className="nk-cc__sign"
                        aria-hidden="true"
                      >
                        {part.sign}
                      </span>
                    </button>
                  </Heading>
                  {showContent && (
                    <div
                      ref={(el) => {
                        rowsRefs.current[i] = el;
                      }}
                      id={panelId}
                      role="region"
                      aria-labelledby={headId}
                      inert={!isOpen || undefined}
                      className="nk-cc__rows"
                    >
                      {typeof part.content === 'function' ? part.content() : part.content}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })}
      <ComponentStyles name="cut-card" css={NOCKERL_CUT_CARD_STYLES} />
    </div>
  );
});

/** CONTAINER: parts hold any design component in `content` and any icon or photo in `sign`; owns its head buttons. */
export const compose = {
  slots: { default: { accepts: '*' } },
  owns: ['button'],
} satisfies ComposeContract;

export default NockerlCutCard;
