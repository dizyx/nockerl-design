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
}

/** How many lines it has at the beginning says its `rows`. */
export function useGrowsWithText(field: RefObject<HTMLTextAreaElement | null>, text: string, { most = Infinity, typed }: Growing = {}): void {
  const grownAt = useRef<number | undefined>(undefined);
  const moves = useRef<{ high: Moving; stop: () => void } | undefined>(undefined);

  const grow = useCallback(
    (softly: boolean) => {
      const el = field.current;
      if (!el) return;
      const before = moves.current;
      before?.stop();
      moves.current = undefined;
      const isNew = grownAt.current === undefined;
      grownAt.current = el.clientWidth;
      // As long as nobody sees it, it has no height at all, and keeps the one that it had.
      if (el.getClientRects().length === 0) return;
      const from = el.offsetHeight;
      el.style.height = 'auto';
      const whole = el.scrollHeight;
      const to = Math.min(whole, most);
      const end = (): void => {
        moves.current = undefined;
        el.style.height = `${to}px`;
        el.style.overflowY = '';
        if (softly) el.scrollTop = whole;
      };
      if (!softly || isNew || from === to || wantsLessMotion()) return end();
      const high: Moving = { at: from, speed: before?.high.speed ?? 0 };
      const draw = (): void => {
        el.style.height = `${high.at}px`;
        // What was there already stays where it is, unless not all of it has room.
        el.scrollTop = whole > to ? whole : 0;
      };
      const step = (): boolean => {
        pull(high, to, GROWS);
        return isStill(high, to, 1);
      };
      el.style.overflowY = 'hidden';
      draw();
      moves.current = { high, stop: play(step, draw, end) };
    },
    [field, most],
  );
  useLayoutEffect(() => grow(typed !== undefined && typed.current !== text), [grow, typed, text]);

  // In another width the lines break anew.
  useEffect(() => {
    const el = field.current!;
    let frame = 0;
    const sizes = new ResizeObserver(() => {
      if (el.clientWidth === 0 || el.clientWidth === grownAt.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => grow(false));
    });
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      cancelAnimationFrame(frame);
      moves.current?.stop();
    };
  }, [field, grow]);
}
