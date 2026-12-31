import { useEffect, useState, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { useAnnounce } from './announce.js';
import { hasRing } from './opening.js';

type Handlers = Pick<HTMLAttributes<HTMLElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerLeave' | 'onPointerCancel' | 'onKeyDown' | 'onFocus' | 'onBlur'>;

interface Pointing {
  /** So many there are, from left to right. */
  many: number;
  /** The drawing. A finger beside the element around it means nobody any more. */
  box: RefObject<HTMLElement | null>;
  /** The list with a button for each of them, when there is one. */
  rooms: RefObject<HTMLElement | null>;
  /** Which one stands at `x`, in pixels from the left edge of the drawing. */
  find: (x: number) => number | undefined;
  /** What a screen reader hears about one of them. */
  said: (index: number) => string;
}

interface Pointed {
  chosen: number | undefined;
  /** The one that Tab goes to. The arrows go on from there. */
  stop: number;
  /** For the element around the drawing. What the app does with the same events comes first. */
  handlers: (theirs: Handlers) => Handlers;
}

const buttonsOf = (list: HTMLElement): HTMLElement[] => [...list.querySelectorAll('button')];

/** What the part does, and what the app does with the same event. */
const both =
  <E,>(ours: (event: E) => unknown, theirs?: (event: E) => void) =>
  (event: E): void => {
    theirs?.(event);
    ours(event);
  };

/** Which one of many small things in a drawing somebody means: with the mouse, with a finger, or with the arrows. In front of the last one, the keyboard begins there. */
export function usePointed({ many, box, rooms, find, said }: Pointing): Pointed {
  const announce = useAnnounce();
  const last = many - 1;
  const [over, setOver] = useState<number>();
  const [on, setOn] = useState<number>();
  const one = over ?? on;
  const chosen = one === undefined || last < 0 ? undefined : Math.min(one, last);

  const point = ({ clientX }: PointerEvent): void => {
    const { left, width } = box.current!.getBoundingClientRect();
    setOver(find(((clientX - left) * box.current!.clientWidth) / width));
  };
  const go = (event: KeyboardEvent): void => {
    const from = chosen ?? last;
    const to = new Map([['ArrowLeft', from - 1], ['ArrowRight', from + 1], ['Home', 0], ['End', last]]).get(event.key);
    if (to === undefined || last < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, to));
    setOver(undefined);
    setOn(next);
    if (rooms.current) buttonsOf(rooms.current)[next]!.focus();
    else if (next !== on) announce(said(next));
  };
  const isOver = over !== undefined;
  useEffect(() => {
    if (!isOver) return;
    const elsewhere = ({ target }: Event): void => void (box.current?.parentElement?.contains(target as Node) || setOver(undefined));
    document.addEventListener('pointerdown', elsewhere, true);
    return () => document.removeEventListener('pointerdown', elsewhere, true);
  }, [box, isOver]);

  return {
    chosen,
    stop: Math.min(on ?? last, last),
    handlers: (theirs) => ({
      onPointerDown: both(point, theirs.onPointerDown),
      onPointerMove: both(point, theirs.onPointerMove),
      // A finger that has gone leaves the words there. They go when it touches something else, and when it scrolls.
      onPointerLeave: both(({ pointerType }) => pointerType !== 'touch' && setOver(undefined), theirs.onPointerLeave),
      onPointerCancel: both(() => setOver(undefined), theirs.onPointerCancel),
      onKeyDown: both(go, theirs.onKeyDown),
      onFocus: both(({ target }: FocusEvent) => hasRing(target) && setOn((was) => (rooms.current ? buttonsOf(rooms.current).indexOf(target as HTMLElement) : (was ?? last))), theirs.onFocus),
      onBlur: both(() => setOn(undefined), theirs.onBlur),
    }),
  };
}
