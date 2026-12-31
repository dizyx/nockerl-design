/**
 * usePullDown.ts: something that has come from below, like a sheet. Whoever takes it at its grip or at its head pulls it down, and that closes it. It follows
 * his hand, and not up. When the app leaves it open, it goes back to its place.
 *
 * Only its `translate` moves here. It comes and goes with its `transform`, so whoever has pulled it down sees it go on from there.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { awake } from '../layers.js';
import { closesIt, handAt, moveHand, type Hand } from '../pulledDown.js';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from '../spring.js';

const BACK: Spring = { stiffness: 380, damping: 0.9 };
/** So far a hand goes down before it pulls. Until then it may still press a button there. */
const MOVES = 8;
/** The click after a pull comes a moment later, and means nothing. */
const CLICKS = 700;

/** The panel, and how far down it is. */
function movable(panel: HTMLElement) {
  const one: Moving = { at: 0, speed: 0 };
  let stop: (() => void) | undefined;
  const draw = (): void => void (panel.style.translate = one.at > 0 ? `0 ${one.at.toFixed(2)}px` : '');
  const hold = (): number => {
    stop?.();
    stop = undefined;
    return one.at;
  };
  const pullTo = (down: number): void => {
    hold();
    Object.assign(one, { at: Math.max(0, down), speed: 0 });
    draw();
  };
  const goesBack = (): void => {
    hold();
    if (one.at === 0 || !panel.isConnected || wantsLessMotion()) return pullTo(0);
    stop = play(
      () => {
        pull(one, 0, BACK);
        // Above its place there would be a gap below it.
        return one.at <= 0 || isStill(one, 0, 1);
      },
      draw,
      () => pullTo(0),
    );
  };
  return { panel, hold, pullTo, goesBack };
}

interface Press {
  pointer: number;
  from: { x: number; y: number };
  /** So far down it was when he took it, on its way back. */
  at: number;
  hand: Hand;
  pulls: boolean;
}

export interface PullDownOptions {
  open: boolean;
  onDismiss: () => void;
  /** Whether it stands at the lower edge now, for one that can also stand in the middle. */
  isBelow?: ((panel: HTMLElement) => boolean) | undefined;
}

/** The small bar at its upper edge, for a `::after`. `ink` is the color of the quiet words on that ground. */
export const grip = (ink: string): string => `content: ""; width: 42px; height: 5px; border-radius: var(--radius-pill); background: color-mix(in srgb, ${ink} 40%, transparent);`;

/** For each part of the panel at which one can take it. The browser must not scroll there (`touch-action`). */
export function usePullDown({ open, onDismiss, isBelow }: PullDownOptions) {
  const its = useRef<ReturnType<typeof movable>>(undefined);
  const press = useRef<Press>(undefined);
  const spentUntil = useRef(0);
  const hearsWindow = useRef<AbortController>(undefined);
  const latest = useRef({ open, onDismiss });
  useLayoutEffect(() => {
    latest.current = { open, onDismiss };
  });

  const end = useCallback((): void => {
    press.current = undefined;
    hearsWindow.current?.abort();
  }, []);
  // Whoever opens it again while it still goes away finds it at its place. And what has closed is in nobody's hand.
  useLayoutEffect(() => (open ? its.current?.goesBack() : end()), [open, end]);
  useEffect(
    () => () => {
      end();
      its.current?.hold();
    },
    [end],
  );

  const onMove = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId) return;
    moveHand(now.hand, event.clientY, event.timeStamp);
    const [aside, down] = [Math.abs(event.clientX - now.from.x), event.clientY - now.from.y];
    // Sideways he may want something else there, like another tab.
    if (!now.pulls && (down <= MOVES || down <= aside)) return;
    now.pulls = true;
    its.current!.pullTo(now.at + down - MOVES);
  };

  const onUp = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId) return;
    end();
    if (now.pulls) spentUntil.current = event.timeStamp + CLICKS;
    if (!now.pulls || !closesIt(now.hand, now.at + event.clientY - now.from.y, event.timeStamp)) return its.current!.goesBack();
    awake(latest.current.onDismiss);
    // By the next picture the app has closed it, or it stays.
    requestAnimationFrame(() => {
      if (latest.current.open) its.current!.goesBack();
    });
  };

  /** The browser needs the finger for something else. */
  const onCancel = (event: globalThis.PointerEvent): void => {
    if (press.current?.pointer !== event.pointerId) return;
    end();
    its.current!.goesBack();
  };

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>): void => {
      spentUntil.current = 0;
      const panel = event.currentTarget.closest<HTMLElement>('[role="dialog"]')!;
      // A second finger changes nothing.
      if (!event.isPrimary || event.button !== 0 || !open || (isBelow && !isBelow(panel))) return;
      end();
      if (its.current?.panel !== panel) its.current = movable(panel);
      const { pointerId: pointer, clientX: x, clientY: y, timeStamp } = event;
      press.current = { pointer, from: { x, y }, at: its.current.hold(), hand: handAt(y, timeStamp), pulls: false };
      // It can leave the grip before that hears anything. So as long as somebody presses, the whole window counts.
      const { signal } = (hearsWindow.current = new AbortController());
      window.addEventListener('pointermove', onMove, { signal });
      window.addEventListener('pointerup', onUp, { signal });
      window.addEventListener('pointercancel', onCancel, { signal });
    },
    onClickCapture: (event: MouseEvent<HTMLElement>): void => {
      if (event.detail === 0 || event.timeStamp >= spentUntil.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
