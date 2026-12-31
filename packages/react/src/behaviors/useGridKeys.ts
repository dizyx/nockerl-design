/**
 * useGridKeys.ts: a card of a page with widgets that somebody moves with the keyboard. "Move" in its menu lifts it, the arrows take it from place to place, Enter keeps it
 * and Escape puts it back. A screen reader hears where it is.
 */
import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import { useAnnounce } from '../announce.js';
import { comeIntoView } from '../edgeScroll.js';
import { onPage, putDown, type GridNow } from '../gridHold.js';
import { isEscape, spend, spendEscape } from '../layers.js';
import { gridRoom, placesIn, stepAmong, type GridStep } from '../widgetGrid.js';

const STEPS: Record<string, GridStep> = { ArrowLeft: 'back', ArrowRight: 'on', ArrowUp: 'up', ArrowDown: 'down', Home: 'first', End: 'last' };
const MIRRORED: Record<string, GridStep> = { ArrowLeft: 'on', ArrowRight: 'back' };

/** One that somebody moves: at which place it was, at which one it is, and what gets the focus afterwards. */
interface Moves {
  id: string;
  from: number;
  to: number;
  back: HTMLElement | null;
}

export function useGridKeys(now: () => GridNow, listOf: () => HTMLElement | null) {
  const announce = useAnnounce();
  const moves = useRef<Moves>(undefined);
  /** The `id` of the one that has the keyboard. */
  const [taken, setTaken] = useState<string>();

  const goTo = (to: number): void => {
    const [{ shown, size, movement }, one, list] = [now(), moves.current, listOf()];
    if (!one || one.to === to) return;
    one.to = to;
    const order = onPage(shown, one.id, to);
    movement?.hold(one.id, order, undefined);
    announce(`${to + 1} of ${shown.length}`);
    if (!size || !list) return;
    // Where it goes, and not where it is right now.
    const shapes = order.map((id) => shown.find((its) => its.id === id)!.shape);
    const { many, gap } = gridRoom(size.wide);
    const top = list.getBoundingClientRect().top + placesIn(shapes, many)[to]!.down * (size.high + gap);
    comeIntoView(list, top, top + (shapes[to] === 'tall' ? 2 * size.high + gap : size.high));
  };
  /** It stays there, or it goes back. With `givesBack`, the focus is where it was before. */
  const end = (isKept: boolean, givesBack = true): void => {
    const one = moves.current;
    if (!one) return;
    moves.current = undefined;
    setTaken(undefined);
    if (givesBack) one.back?.focus({ preventScroll: true });
    if (!isKept && one.to !== one.from) announce(`Back to ${one.from + 1} of ${now().shown.length}`);
    putDown(now(), one.id, isKept ? one.to : one.from);
  };
  // A page that goes away takes nothing along.
  useEffect(() => () => void (moves.current = undefined), []);

  return {
    taken,
    isMoving: (): boolean => moves.current !== undefined,
    start(id: string): void {
      const { shown, movement } = now();
      const from = shown.findIndex((one) => one.id === id);
      if (from < 0) return;
      moves.current = { id, from, to: from, back: document.activeElement as HTMLElement | null };
      setTaken(id);
      movement?.hold(id, onPage(shown, id, from), undefined);
    },
    /** The page has other cards now. */
    again(): void {
      const [{ shown, movement }, one] = [now(), moves.current];
      if (!one) return;
      one.from = shown.findIndex(({ id }) => id === one.id);
      if (one.from < 0) {
        moves.current = undefined;
        return setTaken(undefined);
      }
      one.to = Math.min(one.to, shown.length - 1);
      movement?.hold(one.id, onPage(shown, one.id, one.to), undefined);
    },
    /** For what has the focus meanwhile. */
    hears: {
      onKeyDown(event: KeyboardEvent<HTMLElement>): void {
        const one = moves.current;
        if (!one || event.altKey || event.ctrlKey || event.metaKey) return;
        if (isEscape(event.nativeEvent)) {
          spendEscape(event);
          return end(false);
        }
        const { shown, size } = now();
        const step = (size?.isMirrored ? MIRRORED[event.key] : undefined) ?? STEPS[event.key];
        if (!step && event.key !== 'Enter' && event.key !== ' ') return;
        spend(event);
        if (!step) return end(true);
        const others = shown.flatMap(({ id, shape }) => (id === one.id ? [] : [shape]));
        goTo(stepAmong(others, size ? gridRoom(size.wide).many : 1, one.to, step));
      },
      /** Somebody has gone on to something else. In another window, it only waits. */
      onBlur(_: FocusEvent<HTMLElement>): void {
        if (document.hasFocus()) end(true, false);
      },
    },
    /** For the whole grid. A click on another card puts it there, for whoever has no arrows. The focus stays where it is until then. */
    onMouseDownCapture(event: MouseEvent<HTMLElement>): void {
      if (moves.current) event.preventDefault();
    },
    /** Whether that click was for this. */
    clicks(event: MouseEvent<HTMLElement>): boolean {
      const [{ idOf, shown }, one] = [now(), moves.current];
      if (!one) return false;
      spend(event);
      const to = onPage(shown, one.id, one.to).indexOf(idOf(event.target as Element) ?? one.id);
      if (to >= 0) goTo(to);
      end(true);
      return true;
    },
  };
}
