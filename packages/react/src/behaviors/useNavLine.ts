/**
 * useNavLine.ts: what the line at the side of an app knows about itself: how much room it has, who stands on it, whether all names are there, and where the
 * keyboard is. navMovement.ts moves all of it.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, PointerEvent } from 'react';
import { keepGone, type Kept } from '../kept.js';
import { lift, spend } from '../layers.js';
import { DOTS, dotsFor, LOGO, PLUS, signsOf, type NavSign, type NockerlNavGroup, type NockerlNavStop } from '../navLine.js';
import { navMovement, type NavMovement } from '../navMovement.js';
import { roomOn, WIDE_FOR_BOTH, type NavRoom } from '../navRoom.js';
import { focusIsLost } from '../opening.js';

export interface NavLineOptions {
  projects: readonly NockerlNavStop[];
  places: readonly NockerlNavStop[];
  groups: readonly NockerlNavGroup[];
  open: string;
  onOpen: (id: string) => void;
  defaultOut: boolean | undefined;
  onOutChange: ((isOut: boolean) => void) | undefined;
}

interface Size {
  width: number;
  height: number;
  isMirrored: boolean;
}

/** Everything that has a place on the line, from its beginning to its end. */
function whoStands({ projects, places }: { projects: readonly NavSign[]; places: readonly NavSign[] }, room: NavRoom): NavSign[] {
  return [LOGO, ...projects, dotsFor(room.hidden, !room.isSide), PLUS, ...places].filter(({ id }) => room.at.has(id));
}

export function useNavLine({ projects, places, groups, open, onOpen, defaultOut, onOutChange }: NavLineOptions) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const movement = useRef<NavMovement>(undefined);

  // How much room there is. Until somebody has looked, there is no line.
  const [size, setSize] = useState<Size>();
  /** Beside the page the names stay for as long as somebody wants that, and above it only for a moment. */
  const [stays, setStays] = useState(defaultOut);
  const [isAbove, setIsAbove] = useState(false);
  useLayoutEffect(() => {
    const one = box.current!;
    const look = (): void => {
      const next = { width: one.clientWidth, height: one.clientHeight, isMirrored: getComputedStyle(one).direction === 'rtl' };
      setSize((before) => (before && before.width === next.width && before.height === next.height && before.isMirrored === next.isMirrored ? before : next));
    };
    look();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(look);
    sizes.observe(one);
    return () => sizes.disconnect();
  }, []);
  // In a window that gets wider or narrower, nothing lies above the page any more. A keyboard on the screen only makes it lower.
  const width = size?.width;
  const [wasWide, setWasWide] = useState(width);
  if (wasWide !== width) {
    setWasWide(width);
    setIsAbove(false);
  }

  const on = useMemo(() => signsOf(projects, places, groups), [projects, places, groups]);
  const room = useMemo(() => size && size.width > 0 && size.height > 0 ? roomOn(on, size.width, size.height, open) : undefined, [on, size, open]);
  const isOut = !!room && (room.isBeside ? (stays ?? room.width >= WIDE_FOR_BOTH) : isAbove);
  /** The names lie above the page. */
  const liesAbove = isOut && !room.isBeside;

  const goOut = useCallback(
    (next: boolean): void => {
      if (!room || next === isOut) return;
      if (!room.isBeside) return setIsAbove(next);
      setStays(next);
      onOutChange?.(next);
    },
    [room, isOut, onOutChange],
  );

  // Who is seen. Whoever goes is still there for a moment.
  const stands = useMemo(() => (room ? whoStands(on, room) : []), [on, room]);
  const [state, setState] = useState<{ stands: readonly NavSign[]; seen: readonly Kept<NavSign>[] }>({ stands, seen: [] });
  let { seen } = state;
  if (state.stands !== stands) setState({ stands, seen: (seen = keepGone(seen, stands)) });

  useLayoutEffect(() => {
    if (!room) return;
    movement.current ??= navMovement(line.current!, page.current!, () =>
      setState((now) => (now.seen.some(({ gone }) => gone) ? { ...now, seen: now.seen.filter(({ gone }) => !gone) } : now)),
    );
    movement.current.show({ room, signs: seen, open, isOut, isMirrored: size!.isMirrored });
  });
  useEffect(() => () => movement.current?.stop(), []);

  /** A click on a sign, or on a name in the list. At the open one there is nowhere to go, so the names come, or they go. */
  const go = (sign: NavSign): void => {
    if (!room) return;
    if (sign.kind !== 'project' && sign.kind !== 'place') return goOut(!isOut);
    if (sign.id !== open) {
      movement.current?.choose(sign.id);
      onOpen(sign.id);
    } else if (!isOut) return goOut(true);
    // Whatever lies above the page has done its work with that.
    if (!room.isBeside) goOut(false);
  };

  const close = useRef(() => {});
  useLayoutEffect(() => {
    close.current = () => goOut(false);
  });
  useLayoutEffect(() => (liesAbove ? lift({ element: line.current!, close: () => close.current(), isDialog: false }) : undefined), [liesAbove]);

  // ── The keyboard. Tab comes to the line once, to the sign with the peak, and the next one leads into the page. From there the arrows go along the line ──
  const [reached, setReached] = useState<string>();
  const first = room && (room.at.has(open) ? open : (room.at.has(DOTS.id) ? DOTS.id : stands[0]?.id));
  /** Whether Tab comes to this sign. When the one where the keyboard was has gone, it comes to the open one again. */
  const isReached = (id: string): boolean => id === (reached !== undefined && room?.at.has(reached) ? reached : first);

  // Across the top the names have links of their own. The keyboard goes there with them, and comes back.
  const hasList = liesAbove && !room.isSide;
  const hadList = useRef(false);
  useEffect(() => {
    if (hasList === hadList.current) return;
    hadList.current = hasList;
    const [names, signs] = ['.nk-nn--list', '.nk-nl__signs'].map((one) => line.current?.querySelector(one));
    const goal = hasList ? (names?.querySelector<HTMLElement>('[aria-current]') ?? names?.querySelector<HTMLElement>('.nk-nl-stop')) : focusIsLost() ? signs?.querySelector<HTMLElement>('[tabindex="0"]') : null;
    goal?.focus({ preventScroll: true });
  }, [hasList]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (!room || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      if (!isOut) return;
      goOut(false);
      return spend(event);
    }
    const around = line.current!.querySelector(hasList ? '.nk-nn--list' : '.nk-nl__signs')!;
    const stops = [...around.querySelectorAll<HTMLElement>('.nk-nl-stop:not(:disabled)')].filter((one) => !one.closest('[inert]'));
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const [forward, backward] = size!.isMirrored ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const isDown = room.isSide || hasList;
    const [next, before] = isDown ? ['ArrowDown', 'ArrowUp'] : [forward, backward];
    const [toPage, away] = room.isSide ? [forward, backward] : ['ArrowDown', 'ArrowUp'];
    const to = { [next!]: at + 1, [before!]: at - 1, Home: 0, End: stops.length - 1 }[event.key];
    // In the list, the upward arrow pushes the line back from the first name.
    if (to !== undefined && !(hasList && to < 0)) stops[to]?.focus();
    else if (event.key === toPage) goOut(true);
    else if (event.key === away) {
      if (!event.repeat) goOut(false);
    } else return;
    event.preventDefault();
  };

  const onFocus = (event: FocusEvent<HTMLElement>): void => setReached(event.target.closest<HTMLElement>('[data-sign]')?.dataset['sign']);
  const onBlur = (event: FocusEvent<HTMLElement>): void => {
    const to = event.relatedTarget;
    if (to instanceof Node && line.current!.contains(to)) return;
    setReached(undefined);
    // Whatever lies above the page closes when somebody goes on to that.
    if (to && liesAbove) goOut(false);
  };

  /** Where a mouse is, the signs are larger. It does not have to press anything for that. */
  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    if (!room || event.pointerType !== 'mouse') return;
    const { left, right, top } = box.current!.getBoundingClientRect();
    movement.current?.mouseAt(room.isSide ? event.clientY - top : size!.isMirrored ? right - event.clientX : event.clientX - left);
  };
  const onPointerLeave = (): void => movement.current?.mouseAt(undefined);

  return {
    refs: { box, line, page },
    /** What React draws of it. Without any room there is nothing yet. */
    now: room && {
      on,
      room,
      seen,
      isOut,
      liesAbove,
      isMirrored: size!.isMirrored,
      /** So far from the side the page begins, when it has room beside the line. */
      pageAt: room.strip + (isOut ? room.outBase - room.base : 0),
    },
    go,
    goOut,
    isReached,
    hears: { onKeyDown, onFocus, onBlur, onPointerMove, onPointerLeave },
  };
}
