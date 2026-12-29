/**
 * useHold.ts: a long press, the right button of the mouse, and the menu key. All of them ask for the same, for what one can do with something.
 */
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

/** Where a menu belongs. `openAt` of `NockerlMenu` takes it. */
export interface NockerlHoldPlace {
  x: number;
  y: number;
  /** What somebody has held. It gets the focus back when the menu closes. */
  element: HTMLElement;
  /** It came from the keyboard, so the menu begins with its first entry. */
  byKey: boolean;
}

/** As long as on Android, in milliseconds. */
const LONG = 500;
/** A finger never lies quite still. Farther than this, it wants to scroll. */
const STILL = 8;

interface Press {
  x: number;
  y: number;
  timer: ReturnType<typeof setTimeout> | undefined;
  held: boolean;
}

/** The events for the element that somebody can hold. Without `onHold` there are none, and the browser shows its own menu. */
export function useHold(onHold: ((at: NockerlHoldPlace) => void) | undefined) {
  const press = useRef<Press | undefined>(undefined);
  // A browser does not say who has asked for a menu. So it is whoever was there last, a pointer or a key.
  const keys = useRef(false);
  const leave = (): void => clearTimeout(press.current?.timer);
  useEffect(() => leave, []);
  if (!onHold) return {};

  const hold = (at: NockerlHoldPlace): void => {
    leave();
    if (press.current) press.current.held = true;
    onHold(at);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>): void => {
      leave();
      keys.current = false;
      const { clientX: x, clientY: y, currentTarget: element, pointerType, isPrimary } = event;
      const waits = pointerType !== 'mouse' && isPrimary;
      press.current = { x, y, held: false, timer: waits ? setTimeout(() => hold({ x, y, element, byKey: false }), LONG) : undefined };
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent<HTMLElement>): void => {
      if (press.current && Math.hypot(clientX - press.current.x, clientY - press.current.y) > STILL) leave();
    },
    onKeyDown: (_: KeyboardEvent<HTMLElement>): void => void (keys.current = true),
    onPointerUp: leave,
    onPointerCancel: leave,
    onContextMenu: (event: MouseEvent<HTMLElement>): void => {
      event.preventDefault();
      const { clientX: x, clientY: y, currentTarget: element } = event;
      if (keys.current) {
        const { left, bottom } = element.getBoundingClientRect();
        return onHold({ x: left, y: bottom, element, byKey: true });
      }
      // A phone sends this after a long press, too, a little before the timer or after it.
      if (!press.current?.held) hold({ x, y, element, byKey: false });
    },
    /** Whoever has held something and lets go has not tapped it. */
    onClickCapture: (event: MouseEvent<HTMLElement>): void => {
      if (!press.current?.held || event.detail === 0) return;
      press.current.held = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
