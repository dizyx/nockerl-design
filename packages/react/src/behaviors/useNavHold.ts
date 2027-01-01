/**
 * useNavHold.ts: somebody stays on a project of the line until it comes up. Then it is at his finger, or at his mouse: along the line the others make room
 * for it, and far away from the line, letting go takes it off. With all names at the side its whole row comes up, and only goes up and down. With the
 * keyboard, Alt with up and down puts it one place on.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, MouseEvent, PointerEvent, RefObject } from 'react';
import { HOLDS_AFTER, isOffAt, orderAt, placedAt, rowAt, STILL, type NavHeld } from '../navHold.js';
import type { NavSign } from '../navLine.js';
import type { NavMovement } from '../navMovement.js';
import type { NavRoom } from '../navRoom.js';

export interface NavHoldOptions {
  box: RefObject<HTMLElement | null>;
  line: RefObject<HTMLElement | null>;
  movement: RefObject<NavMovement | undefined>;
  room: NavRoom | undefined;
  isMirrored: boolean;
  /** All projects, in the order of the app. */
  projects: readonly NavSign[];
  /** What comes up when somebody holds a project. Without it, nobody can. */
  comesUp: 'sign' | 'row' | undefined;
  onMove: ((ids: string[]) => void) | undefined;
  /** Without this, nobody can take one off. */
  onClose: ((id: string) => void) | undefined;
}

/** Somebody has pressed on a sign. It waits until he has stayed there long enough. */
interface Press {
  id: string;
  pointer: number;
  isMouse: boolean;
  /** Where that was, and where he is now. */
  from: { x: number; y: number };
  x: number;
  y: number;
  /** So far below the middle of its row that was. */
  below: number;
  timer: ReturnType<typeof setTimeout>;
}

/** What a finger feels, in milliseconds, on a device that can do that: it has the project, it has passed a place, and it has left the line or come back. */
const COMES_UP = 16;
const PASSES = 7;
const LEAVES = 12;

export function useNavHold({ box, line, movement, room, isMirrored, projects, comesUp, onMove, onClose }: NavHoldOptions) {
  const ids = useMemo(() => projects.map(({ id }) => id), [projects]);
  const press = useRef<Press>(undefined);
  const [heldId, setHeldId] = useState<string>();
  const held = useRef<NavHeld>(undefined);
  /** Whoever has held something and lets go has not clicked on it. */
  const isClick = useRef(true);
  const isRow = comesUp === 'row';
  const canHold = !!room && !!comesUp && (!!onMove || (!isRow && !!onClose));

  /** What it means that the finger is there. */
  const holds = useRef((_id: string, _x: number, _y: number) => {});
  useLayoutEffect(() => {
    holds.current = (id, x, y) => {
      if (!room) return;
      const { left, right, top } = box.current!.getBoundingClientRect();
      const [across, down] = [isMirrored ? right - x : x - left, y - top];
      const [along, away] = isRow ? [rowAt(ids, room.at, down - press.current!.below), 0] : room.isSide ? [down, across - room.base] : [across, down - room.base];
      const isOff = !!onClose && isOffAt(away);
      const order = onMove || isOff ? orderAt(ids, room.at, id, along, isOff) : ids;
      const before = held.current;
      movement.current?.hold((held.current = { id, along, away, order, isOff, isRow }));
      if (press.current?.isMouse !== false) return;
      if (!before) navigator.vibrate?.(COMES_UP);
      else if (before.isOff !== isOff) navigator.vibrate?.(LEAVES);
      else if (before.order.join() !== order.join()) navigator.vibrate?.(PASSES);
    };
  });

  /** It goes to its place. With `isDone`, that is the one where he has let go. */
  const letGo = useCallback((): void => {
    clearTimeout(press.current?.timer);
    press.current = held.current = undefined;
    setHeldId(undefined);
  }, []);
  const cancel = useCallback((): void => {
    if (held.current) movement.current?.letGo(undefined);
    letGo();
  }, [letGo, movement]);
  // At once, because the line that he holds it on has gone already when a later effect ends.
  useLayoutEffect(() => letGo, [letGo]);
  /** Puts back what he holds. Whether there was something. */
  const putBack = (): boolean => {
    const is = held.current !== undefined;
    if (is) cancel();
    return is;
  };

  // While somebody holds one, the app goes on. Another order of its own counts, and one that it takes away is gone.
  useLayoutEffect(() => {
    const [now, at] = [held.current, press.current];
    if (!now || !at) return;
    if (canHold && ids.includes(now.id)) holds.current(now.id, at.x, at.y);
    else cancel();
  }, [ids, room, canHold, cancel]);

  // Escape puts it back.
  useEffect(() => {
    if (heldId === undefined) return;
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [heldId, cancel]);

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    // A second finger changes nothing.
    if (!event.isPrimary) return;
    isClick.current = true;
    const target = event.target as HTMLElement;
    const id = target.closest<HTMLElement>('[data-sign]')?.dataset['sign'];
    // The x at the end of a row is a button of its own.
    if (!canHold || event.button !== 0 || id === undefined || !ids.includes(id) || target.closest('.nk-nx')) return;
    const { pointerId: pointer, pointerType, clientX: x, clientY: y } = event;
    clearTimeout(press.current?.timer);
    const hasIt = (): void => {
      isClick.current = false;
      try {
        // From here on, everything that this finger does belongs to the line.
        line.current?.setPointerCapture(pointer);
      } catch {
        // It has just gone. Then its last event comes in a moment.
      }
      setHeldId(id);
      holds.current(id, press.current!.x, press.current!.y);
    };
    const below = y - box.current!.getBoundingClientRect().top - (room.at.get(id) ?? 0);
    press.current = { id, pointer, isMouse: pointerType === 'mouse', from: { x, y }, x, y, below, timer: setTimeout(hasIt, HOLDS_AFTER) };
  };
  const onPointerMove = ({ pointerId, clientX: x, clientY: y }: PointerEvent<HTMLElement>): void => {
    const now = press.current;
    if (now?.pointer !== pointerId) return;
    Object.assign(now, { x, y });
    if (held.current) holds.current(now.id, x, y);
    // A finger never lies quite still. When it goes so far, he wants something else.
    else if (Math.hypot(x - now.from.x, y - now.from.y) >= STILL) letGo();
  };
  const onPointerUp = ({ pointerId }: PointerEvent<HTMLElement>): void => {
    if (press.current?.pointer !== pointerId) return;
    const now = held.current;
    if (!now) return letGo();
    const isMoved = !now.isOff && now.order !== ids;
    movement.current?.letGo(isMoved ? now.order : undefined);
    letGo();
    if (now.isOff) onClose?.(now.id);
    else if (isMoved) onMove?.([...now.order]);
  };
  const onPointerCancel = ({ pointerId }: PointerEvent<HTMLElement>): void => {
    if (press.current?.pointer === pointerId) cancel();
  };
  /** The browser needs the finger for something else, and says no more than that. What the sign itself loses when it comes up does not count. */
  const onLostPointerCapture = ({ target, currentTarget, pointerId }: PointerEvent<HTMLElement>): void => {
    if (target === currentTarget && press.current?.pointer === pointerId) cancel();
  };
  /** A mouse that has left the line before anything came up says nothing any more. */
  const onPointerLeave = (): void => {
    if (!held.current) letGo();
  };
  const onClickCapture = (event: MouseEvent<HTMLElement>): void => {
    if (isClick.current || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  };

  /** Somebody has done that with the keyboard, so a screen reader says where it is now. */
  const moved = useRef<{ id: string; from: number }>(undefined);
  const [said, setSaid] = useState('');
  useEffect(() => {
    const at = projects.findIndex(({ id }) => id === moved.current?.id);
    // Not before the app has taken the new order.
    if (at < 0 || at === moved.current!.from) return;
    moved.current = undefined;
    setSaid(`${projects[at]!.stop.name}, ${at + 1} of ${projects.length}`);
  }, [projects]);
  /** Puts the project at the keyboard one place on, among those that are `seen`. Whether there is one. */
  const moves = ({ key }: KeyboardEvent<HTMLElement>, id: string | undefined, seen: readonly string[]): boolean => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[key];
    if (!by || !onMove || id === undefined || !seen.includes(id)) return false;
    const to = seen.indexOf(id) + by;
    const order = to < 0 || to >= seen.length ? ids : placedAt(ids, seen, id, to);
    if (order !== ids) {
      moved.current = { id, from: ids.indexOf(id) };
      onMove([...order]);
    }
    return true;
  };

  return {
    heldId,
    isHolding: (): boolean => held.current !== undefined,
    putBack,
    said,
    moves,
    hears: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
      onPointerLeave,
      onClickCapture,
      /** A link or a picture would go on a journey of its own. */
      onDragStart: (event: DragEvent<HTMLElement>): void => {
        if (press.current) event.preventDefault();
      },
      /** A phone brings the menu of a link when somebody stays on it. */
      onContextMenu: (event: MouseEvent<HTMLElement>): void => {
        if (press.current) event.preventDefault();
      },
    },
  };
}
