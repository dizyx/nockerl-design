/**
 * growsWithText.ts: a field for several lines is as high as its text, until it has as many lines as it may have. After that it scrolls.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';

/** As something moves that opens below a field. */
const GROWS: Spring = { stiffness: 380, damping: 0.9 };

interface Growing {
  /** How high it gets, in pixels. Without it, the styles say that, with a `max-height`. */
  most?: number | undefined;
  /**
   * What somebody has typed himself. Every other text comes from the app, like words that he has said. So many come at once, and with this the field gets
   * higher little by little and shows the last ones.
   */
  typed?: RefObject<string | undefined> | undefined;
  /** How high it is while nobody writes in it, in pixels. Without it, it is as high as its words. */
  rest?: number | undefined;
  /** Says that it is small and that its words are longer than that, so that a sign can lie over them. */
  onRest?: ((resting: boolean) => void) | undefined;
}

/** How many lines it has at the beginning says its `rows`. */
export function useGrowsWithText(
  field: RefObject<HTMLTextAreaElement | null>,
  text: string,
  { most = Infinity, typed, rest, onRest }: Growing = {},
): void {
  const grownAt = useRef<number | undefined>(undefined);
  const lastText = useRef<string>(text);
  const minHeight = useRef<number | undefined>(undefined);
  const lastHeight = useRef<number | undefined>(undefined);
  const moves = useRef<{ high: Moving; stop: () => void } | undefined>(undefined);
  const wasResting = useRef(false);
  const wasTold = useRef(false);
  const tell = useRef(onRest);
  tell.current = onRest;

  const grow = useCallback(
    (softly: boolean, nextText?: string) => {
      const el = field.current;
      if (!el) return;
      const prev = lastText.current;
      if (nextText !== undefined) lastText.current = nextText;
      const isNew = grownAt.current === undefined;
      const resting = rest !== undefined;
      const isTurn = wasResting.current !== resting;
      // Fast path while typing: if width, resting state and line count did not change and text only grew
      // (or the field is already at its minimum height), avoid toggling height to 'auto' and forcing a reflow.
      if (
        !isNew &&
        !isTurn &&
        !resting &&
        !moves.current &&
        nextText !== undefined &&
        el.clientWidth === grownAt.current &&
        el.clientWidth > 0 &&
        el.scrollHeight <= el.clientHeight &&
        (nextText.startsWith(prev) || (minHeight.current !== undefined && lastHeight.current === minHeight.current))
      ) {
        return;
      }
      const before = moves.current;
      before?.stop();
      moves.current = undefined;
      grownAt.current = el.clientWidth;
      // As long as nobody sees it, it has no height at all, and keeps the one that it had.
      if (el.getClientRects().length === 0) return;
      const from = el.offsetHeight;
      el.style.height = 'auto';
      const whole = el.scrollHeight;
      if (minHeight.current === undefined && (nextText ?? prev) === '') minHeight.current = whole;
      // Rest and focus change the height by themselves, and that goes in both directions with the spring as well.
      wasResting.current = resting;
      const to = resting ? Math.min(whole, most, rest) : Math.min(whole, most);
      const clips = resting && whole > rest;
      const say = (next: boolean): void => {
        if (wasTold.current === next) return;
        wasTold.current = next;
        tell.current?.(next);
      };
      // The sign goes in the moment in which it begins to grow, and comes when it has got small again.
      if (!clips) say(false);
      const end = (): void => {
        moves.current = undefined;
        el.style.height = `${to}px`;
        lastHeight.current = to;
        el.style.overflowY = resting ? 'hidden' : '';
        if (resting || isTurn) el.scrollTop = 0;
        else if (softly) el.scrollTop = whole;
        say(clips);
      };
      if ((!softly && !isTurn) || isNew || from === to || wantsLessMotion()) return end();
      const high: Moving = { at: from, speed: before?.high.speed ?? 0 };
      const draw = (): void => {
        el.style.height = `${high.at}px`;
        // What was there already stays where it is, unless not all of it has room.
        if (resting || isTurn) el.scrollTop = 0;
        else if (softly) el.scrollTop = whole > to ? whole : 0;
      };
      const step = (): boolean => {
        pull(high, to, GROWS);
        return isStill(high, to, 1);
      };
      el.style.overflowY = 'hidden';
      draw();
      moves.current = { high, stop: play(step, draw, end) };
    },
    [field, most, rest],
  );
  useLayoutEffect(() => grow(typed !== undefined && typed.current !== text, text), [grow, typed, text]);

  // In another width the lines break anew.
  const latest = useRef(grow);
  latest.current = grow;
  useEffect(() => {
    const el = field.current!;
    let frame = 0;
    const sizes = new ResizeObserver(() => {
      if (el.clientWidth === 0 || el.clientWidth === grownAt.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => latest.current(false));
    });
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      cancelAnimationFrame(frame);
      moves.current?.stop();
    };
  }, [field]);
}
