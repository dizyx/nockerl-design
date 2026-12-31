/**
 * useFilterHands.ts: a finger or a mouse on the filter of a page. Whoever stays on something sees it on the page, and sliding goes from one to the next. Letting
 * go keeps it, and beside everything it leaves all as it was. Holding a project takes it as well as the others. Whoever begins on nothing pulls the card
 * down, and that closes it.
 *
 * The keyboard and a screen reader only click, and that means the same.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { DragEvent, MouseEvent, PointerEvent, RefObject } from 'react';
import { hasSeveral, isKind, isProject, type NockerlFilterValue } from '../filter.js';
import type { FilterMovement } from '../filterMovement.js';

export interface FilterHandsOptions {
  card: RefObject<HTMLElement | null>;
  movement: RefObject<FilterMovement | undefined>;
  isOpen: boolean;
  value: NockerlFilterValue;
  /** He rests on something, or on nothing any more. */
  onRest: (pick: string | undefined) => void;
  /** He takes it. `adds` is for one more project. */
  onChoose: (pick: string, adds: boolean) => void;
  /** He has clicked on the pill, or pulled the card down. */
  onToggle: () => void;
}

interface Press {
  pointer: number;
  isMouse: boolean;
  /** What he has pressed, and what he is on now. Without one, he pulls. */
  pick: string | undefined;
  at: string | undefined;
  /** He is on the upper row. From there, down is a pull and sideways is a choice. */
  isOnTop: boolean;
  from: { x: number; y: number };
  hasMoved: boolean;
  /** He has held it, and it is taken. */
  isDone: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** Where he was a moment ago, and how fast he is, in pixels for each thousandth of a second. */
  y: number;
  when: number;
  speed: number;
}

/** So far a finger moves before it means something. */
const MOVES = 8;
/** Holding a project for so long adds it. */
const HOLDS = 400;
/** The card closes after so many pixels down, or when somebody pulls that fast. */
const FAR = 80;
const FAST = 0.5;
/** Whoever has stopped before he lets go has not thrown it. */
const RESTS = 80;
/** Between two things, the last one still counts for so many pixels. */
const NEAR = 20;
/** What a finger feels, in thousandths of a second, on a device that can do that: it is on something, it has taken it, and it has held it. */
const TICKS = { on: 4, takes: 10, holds: 18 };

const adds = (event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }): boolean => event.shiftKey || event.metaKey || event.ctrlKey;
const pickOn = (target: Element | null): string | undefined => target?.closest<HTMLElement>('[data-pick]')?.dataset['pick'];

export function useFilterHands({ card, movement, isOpen, value, onRest, onChoose, onToggle }: FilterHandsOptions) {
  const press = useRef<Press>(undefined);
  /** What the click after a press means, which comes a moment later: nothing, because the press has said it already. */
  const spent = useRef({ until: 0 });
  const hearsWindow = useRef<AbortController>(undefined);

  const feel = (now: Press, ms: number): void => {
    if (!now.isMouse) navigator.vibrate?.(ms);
  };

  const end = useCallback((): void => {
    clearTimeout(press.current?.timer);
    press.current = undefined;
    hearsWindow.current?.abort();
    movement.current?.press(false);
  }, [movement]);
  useEffect(() => end, [end]);

  /** What is at his finger now. It has to be of the same sort as what he has pressed: a kind, or whose it is. */
  const under = (now: Press, x: number, y: number): string | undefined => {
    const its = document.elementFromPoint(x, y);
    const pick = card.current?.contains(its) ? pickOn(its) : undefined;
    if (pick !== undefined && isKind(pick) === isKind(now.pick!)) return pick;
    const last = now.at === undefined ? undefined : card.current?.querySelector(`[data-pick="${CSS.escape(now.at)}"]`)?.getBoundingClientRect();
    return last && x > last.left - NEAR && x < last.right + NEAR && y > last.top - NEAR && y < last.bottom + NEAR ? now.at : undefined;
  };
  /** With several projects, a finger on one of them only adds it or takes it away. */
  const isOnlySwitch = (pick: string): boolean => isProject(pick) && hasSeveral(value);

  const onMove = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId || now.isDone) return;
    const { clientX: x, clientY: y, timeStamp } = event;
    const [aside, down] = [x - now.from.x, y - now.from.y];
    if (!now.hasMoved) {
      if (Math.hypot(aside, down) <= MOVES) return;
      now.hasMoved = true;
      clearTimeout(now.timer);
      movement.current?.press(false);
      if (now.pick !== undefined && now.isOnTop && down > Math.abs(aside)) {
        now.pick = now.at = undefined;
        onRest(undefined);
      }
    }
    if (now.pick === undefined) {
      if (!isOpen) return;
      if (timeStamp > now.when) now.speed = (y - now.y) / (timeStamp - now.when);
      [now.y, now.when] = [y, timeStamp];
      return movement.current?.pullTo(down);
    }
    const at = under(now, x, y);
    if (at === now.at) return;
    now.at = at;
    if (isOnlySwitch(now.pick)) return;
    if (at !== undefined) feel(now, TICKS.on);
    onRest(at);
  };

  const onUp = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId) return;
    end();
    const isPull = now.pick === undefined;
    if (!isPull || now.hasMoved) spent.current.until = event.timeStamp + 700;
    if (isPull) {
      if (!now.hasMoved || !isOpen) return;
      const isThrown = now.speed > FAST && event.timeStamp - now.when < RESTS;
      if (event.clientY - now.from.y > FAR || isThrown) onToggle();
      else movement.current?.pullTo(undefined);
      return;
    }
    onRest(undefined);
    if (now.isDone || now.at === undefined || (isOnlySwitch(now.pick!) && now.at !== now.pick)) return;
    feel(now, TICKS.takes);
    onChoose(now.at, adds(event));
  };

  /** The browser needs the finger for something else, like scrolling. */
  const onCancel = ({ pointerId }: { pointerId: number }): void => {
    if (press.current?.pointer !== pointerId) return;
    end();
    onRest(undefined);
    movement.current?.pullTo(undefined);
  };

  const latest = useRef({ onMove, onUp, onCancel, onChoose });
  useLayoutEffect(() => {
    latest.current = { onMove, onUp, onCancel, onChoose };
  });

  const begin = (event: PointerEvent<HTMLElement>, pick: string | undefined): void => {
    // A second finger changes nothing.
    if (!event.isPrimary || event.button !== 0) return;
    end();
    spent.current.until = 0;
    const { pointerId: pointer, clientX: x, clientY: y, timeStamp: when } = event;
    const isOnTop = !!(event.target as Element).closest('.nk-fc__top, .nk-fc__head');
    const now: Press = { pointer, isMouse: event.pointerType === 'mouse', pick, at: pick, isOnTop, from: { x, y }, hasMoved: false, isDone: false, timer: undefined, y, when, speed: 0 };
    press.current = now;
    if (pick !== undefined) {
      feel(now, TICKS.on);
      if (!isOnlySwitch(pick)) onRest(pick);
      if (isProject(pick)) {
        now.timer = setTimeout(() => {
          now.isDone = true;
          feel(now, TICKS.holds);
          onRest(undefined);
          latest.current.onChoose(pick, true);
        }, HOLDS);
      }
    }
    // A quick mouse is beside it before that hears anything. So as long as somebody presses, the whole window counts.
    const { signal } = (hearsWindow.current = new AbortController());
    window.addEventListener('pointermove', (next) => latest.current.onMove(next), { signal });
    window.addEventListener('pointerup', (next) => latest.current.onUp(next), { signal });
    window.addEventListener('pointercancel', (next) => latest.current.onCancel(next), { signal });
  };

  const isSpent = (event: MouseEvent): boolean => event.detail !== 0 && event.timeStamp < spent.current.until;
  const calm = {
    /** A finger that stays would bring the menu of the browser. */
    onContextMenu: (event: MouseEvent): void => {
      if (press.current) event.preventDefault();
    },
    /** A picture would go on a journey of its own. */
    onDragStart: (event: DragEvent): void => event.preventDefault(),
  };

  return {
    ofCard: {
      ...calm,
      onPointerDown: (event: PointerEvent<HTMLElement>): void => {
        if ((event.target as Element).closest('[data-part="find"]')) return;
        begin(event, pickOn(event.target as Element));
      },
      onClickCapture: (event: MouseEvent<HTMLElement>): void => {
        if (isSpent(event)) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const pick = pickOn(event.target as Element);
        if (pick !== undefined) onChoose(pick, adds(event));
      },
    },
    ofPill: {
      ...calm,
      onPointerDown: (event: PointerEvent<HTMLElement>): void => {
        begin(event, undefined);
        if (press.current && !isOpen) movement.current?.press(true);
      },
      onClick: (event: MouseEvent<HTMLElement>): void => {
        if (isSpent(event)) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        // The mountain begins where he has tapped.
        movement.current?.tapAt(event.detail === 0 ? 0 : event.clientX - left - width / 2);
        onToggle();
      },
    },
  };
}
