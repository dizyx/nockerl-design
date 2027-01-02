/**
 * useNavLine.ts: what the line at the side of an app knows about itself: how much room it has, who stands on it, whether all names or all projects are
 * there, and where the keyboard is. navMovement.ts moves all of it.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, PointerEvent } from 'react';
import { keepGone, type Kept } from '../kept.js';
import { isEscape, lift, spendEscape } from '../layers.js';
import type { NavFound } from '../navFind.js';
import { DOTS, dotsFor, LOGO, PLUS, signsOf, type NavSign, type NockerlNavGroup, type NockerlNavStop } from '../navLine.js';
import type { NavAbout, NavFrame } from '../navFrame.js';
import { navMovement, type NavMovement } from '../navMovement.js';
import { AROUND_SECOND, hasTwoPages, leadsToAll, roomOn, secondWidth, WIDE_FOR_BOTH, type NavRoom } from '../navRoom.js';
import { seenOf } from '../navHold.js';
import { focusIsLost } from '../opening.js';
import { useNavHold } from './useNavHold.js';
import { useNavPull } from './useNavPull.js';

export interface NavLineOptions {
  projects: readonly NockerlNavStop[];
  places: readonly NockerlNavStop[];
  groups: readonly NockerlNavGroup[];
  open: string;
  beside: string | undefined;
  onOpen: (id: string) => void;
  onAdd: ((id: string) => void) | undefined;
  onClose: ((id: string) => void) | undefined;
  onMove: ((ids: string[]) => void) | undefined;
  defaultOut: boolean | undefined;
  onOutChange: ((isOut: boolean) => void) | undefined;
  isAdding: boolean | undefined;
  onAddingChange: ((isAdding: boolean) => void) | undefined;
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

export function useNavLine({ projects, places, groups, open: main, beside: other, onOpen, onAdd, onClose, onMove, defaultOut, onOutChange, isAdding, onAddingChange }: NavLineOptions) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const movement = useRef<NavMovement>(undefined);

  // How much room there is. Until somebody has looked, there is no line.
  const [size, setSize] = useState<Size>();
  /** Beside the page the names stay for as long as somebody wants that, and above it only for a moment. */
  const [stays, setStays] = useState(defaultOut);
  const [isAbove, setIsAbove] = useState(false);
  /** The list with all projects is there. It always lies above the page, and goes back to where it came from. */
  const [isAll, setIsAll] = useState(false);
  /** What the app has said about that list last. It opens and closes it, too, and the plus of the line still does the same. */
  const [asked, setAsked] = useState<boolean>();
  if (asked !== isAdding) {
    setAsked(isAdding);
    if (isAdding !== undefined && onAdd) setIsAll(isAdding);
  }
  const told = useRef(false);
  useEffect(() => {
    if (told.current === isAll) return;
    told.current = isAll;
    if (isAll !== isAdding) onAddingChange?.(isAll);
  }, [isAll, isAdding, onAddingChange]);
  useLayoutEffect(() => {
    const one = box.current!;
    const look = (): void => {
      const { clientWidth: width, clientHeight: height } = one;
      // Whoever hides it for a moment gets the same line back, with everything as it was.
      if (width === 0 || height === 0) return;
      const isMirrored = getComputedStyle(one).direction === 'rtl';
      setSize((before) => (before?.width === width && before.height === height && before.isMirrored === isMirrored ? before : { width, height, isMirrored }));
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
    if (wasWide !== undefined) {
      setIsAbove(false);
      setIsAll(false);
    }
  }

  const [canAdd, canClose] = [!!onAdd, !!onClose];
  const on = useMemo(() => signsOf(projects, places, groups, { add: canAdd, close: canClose }), [projects, places, groups, canAdd, canClose]);
  const both = other === undefined || other === main ? undefined : other;
  const room = useMemo(() => size && roomOn(on, size.width, size.height, ...[main, both].filter((id) => id !== undefined)), [on, size, main, both]);
  const isOut = !!room && (room.isBeside ? (stays ?? room.width >= WIDE_FOR_BOTH) : isAbove);
  /** Which page stands there first, and which one beside it. Without room for two only the second one is there, because it came later. */
  const hasRoom = !!room && hasTwoPages(room, isOut);
  const [open, second] = both === undefined || !room || hasRoom ? [main, room && both] : [both, undefined];
  /** The names lie above the page, or the list with all projects does. */
  const liesAbove = !!room && (isAll || (isOut && !room.isBeside));

  /** What each page says a click on its open name beside the names does. Keyed by page id so a leaving page never blocks the next one. */
  const [abouts, setAbouts] = useState<ReadonlyMap<string, NavAbout>>(() => new Map());
  const setAboutFirst = useCallback(
    (one: NavAbout) => {
      setAbouts((all) => (all.get(open) === one ? all : new Map(all).set(open, one)));
      return () =>
        setAbouts((all) => {
          if (all.get(open) !== one) return all;
          const next = new Map(all);
          next.delete(open);
          return next;
        });
    },
    [open],
  );
  const focusOpen = useCallback(() => {
    line.current?.querySelector<HTMLElement>(`.nk-nl__signs [data-sign="${CSS.escape(open)}"] .nk-nl-stop`)?.focus({ preventScroll: true });
  }, [open]);
  const openAbout = abouts.get(open);

  const goOut = useCallback(
    (next: boolean): void => {
      if (!room || next === isOut) return;
      if (!room.isBeside) return setIsAbove(next);
      setStays(next);
      onOutChange?.(next);
    },
    [room, isOut, onOutChange],
  );

  // Who is seen. Whoever goes is still there for a moment, and so is the list with all projects.
  const stands = useMemo(() => (room ? whoStands(on, room) : []), [on, room]);
  const [state, setState] = useState<{ stands: readonly NavSign[]; seen: readonly Kept<NavSign>[]; hasAll: boolean; hasSecond: boolean }>({ stands, seen: [], hasAll: false, hasSecond: false });
  let { seen, hasAll, hasSecond } = state;
  const isTwo = second !== undefined;
  if (state.stands !== stands || (isAll && !hasAll) || (isTwo && !hasSecond)) setState({ stands, seen: (seen = keepGone(seen, stands)), hasAll: (hasAll ||= isAll), hasSecond: (hasSecond ||= isTwo) });

  /** The project whose whole row somebody holds. When he lets go, it is up until it lies in its place. */
  const [raised, setRaised] = useState<string>();
  const isThere = useRef({ hasAll: isAll, hasSecond: isTwo, raised });
  const isMirrored = size?.isMirrored;
  useEffect(() => () => movement.current?.stop(), []);

  /** One step back: from all projects to where they came from, and from the names to the page. */
  const pushBack = (): void => (isAll ? setIsAll(false) : goOut(false));
  /** Nothing lies above the page any more. It has done its work, and nobody wants to go back to where he was. */
  const clear = (): void => {
    cameFrom.current = undefined;
    setIsAll(false);
    if (!room?.isBeside) goOut(false);
  };

  /** A click on a sign, or on a name in the list. At the open one there is nowhere to go, so the names come, or they go. */
  const go = (sign: NavSign): void => {
    if (!room) return;
    const { kind, id } = sign;
    if (kind === 'plus' || (kind === 'dots' && room.isSide)) return setIsAll(!isAll);
    if (isAll && (id === open || kind === 'logo')) return setIsAll(false);
    if (kind === 'logo' || kind === 'dots') return goOut(!isOut);
    // The page beside another one goes with a second click. The app does that, so it only hears which one it was.
    if (id === second) onOpen(id);
    else if (id !== open) {
      movement.current?.choose(id);
      onOpen(id);
    } else if (!isOut) return goOut(true);
    // Beside the names, the open one opens what the page says the project is, or puts it away.
    else if (kind === 'project' && room.isBeside && openAbout) return openAbout.toggle();
    clear();
  };

  /** A click in the list with all projects. Whoever is not on the line yet comes there, and the app opens it. */
  const choose = ({ sign: { id }, kind }: NavFound): void => {
    if (kind === 'new') onAdd?.(id);
    else if (id !== open && id !== second) {
      movement.current?.choose(id);
      onOpen(id);
    }
    clear();
  };

  /** Takes one off the line. The app then opens another one. Whoever has done that with the keyboard is there then. */
  const isClosing = useRef(false);
  const close = ({ id }: Pick<NavSign, 'id'>): void => {
    isClosing.current = true;
    onClose?.(id);
  };
  useEffect(() => {
    if (!isClosing.current) return;
    isClosing.current = false;
    if (focusIsLost()) line.current?.querySelector<HTMLElement>('.nk-nl__signs [tabindex="0"], .nk-nn--list [aria-current]')?.focus({ preventScroll: true });
  }, [on]);

  // The keyboard was in the second page, and that is gone. So it goes back to its sign.
  const hadSecond = useRef(second);
  useEffect(() => {
    const before = hadSecond.current;
    hadSecond.current = second;
    if (before === undefined || second !== undefined || open === before || !focusIsLost()) return;
    line.current?.querySelector<HTMLElement>(`.nk-nl__signs [data-sign="${before}"] .nk-nl-stop`)?.focus({ preventScroll: true });
  }, [open, second]);

  /** Somebody can hold a project: its sign, as long as the line is where it belongs, and its whole row with all names at the side. */
  const hasRows = !!room?.isSide && isOut;
  const { heldId, isHolding, putBack, said, moves, hears: hearsHold } = useNavHold({
    ...{ box, line, movement, room, projects: on.projects, onMove },
    isMirrored: !!size?.isMirrored,
    comesUp: isAll ? undefined : hasRows ? 'row' : isOut ? undefined : 'sign',
    onClose: on.hasCrosses ? (id) => close({ id }) : undefined,
  });
  const heldRow = hasRows ? heldId : undefined;
  if (heldRow !== undefined && raised !== heldRow) setRaised(heldRow);

  const { isPulled, hears: hearsPull } = useNavPull({
    ...{ box, line, movement, room, isHolding },
    isMirrored: !!size?.isMirrored,
    isOut: isOut || isAll,
    open: [open, second],
    onSign: (id) => {
      const sign = stands.find((one) => one.id === id);
      if (sign) go(sign);
    },
    onNames: () => goOut(true),
    onBack: pushBack,
  });

  // Only when something of it has changed, and not whenever the app draws: it looks at each sign and each name, with the whole chat around them.
  useLayoutEffect(() => {
    isThere.current = { hasAll: isAll, hasSecond: isTwo, raised: heldRow };
    if (!room) return;
    movement.current ??= navMovement(line.current!, page.current!, () => {
      const { hasAll: all, hasSecond: two, raised: up } = isThere.current;
      setRaised(up);
      setState((now) => {
        const isDone = now.hasAll === all && now.hasSecond === two && !now.seen.some(({ gone }) => gone);
        return isDone ? now : { ...now, seen: now.seen.filter(({ gone }) => !gone), hasAll: all, hasSecond: two };
      });
    });
    movement.current.show({ room, signs: seen, open, second, isOut, isAll, isMirrored: isMirrored! });
  }, [room, seen, open, second, isOut, isAll, isMirrored, isTwo, heldRow, raised, hasAll, hasSecond, isPulled]);

  /** A click on the line itself, on its peak, or on the name of the open project above its page. */
  const toggle = (): void => (isAll || isOut ? pushBack() : goOut(true));
  /** What Escape does. A row in somebody's hand goes back first, and the names stay. */
  const stepBack = (): void => {
    if (!putBack()) pushBack();
  };
  const back = useRef(() => {});
  const toggles = useRef(() => {});
  useLayoutEffect(() => {
    back.current = stepBack;
    toggles.current = toggle;
  });
  /** What a page knows about the line. */
  const [frameWidth, isAcross, hasNames] = [room?.width, !!room && !room.isSide, isOut && !!room?.isBeside];
  /** How wide the second page is, when it is there. The first one has less room then. */
  const wide = room && isTwo ? secondWidth(room.width, room.strip + (isOut ? room.outBase - room.base : 0)) : 0;
  const itsLetters = JSON.stringify([...on.groups.flatMap((group) => group.projects), ...on.projects].flatMap(({ id, letters }) => (letters ? [[id, letters]] : [])));
  const letters = useMemo(() => new Map(JSON.parse(itsLetters) as [string, string][]), [itsLetters]);
  const frames = useMemo<{ first: NavFrame; second: NavFrame } | undefined>(() => {
    if (frameWidth === undefined) return undefined;
    const all = { isAcross, hasNames, letters, toggleNames: () => toggles.current() };
    return { first: { ...all, width: frameWidth - (wide && wide + 2 * AROUND_SECOND), setAbout: setAboutFirst, focusOpen }, second: { ...all, width: wide } };
  }, [frameWidth, isAcross, hasNames, letters, wide, setAboutFirst, focusOpen]);
  useLayoutEffect(() => (liesAbove ? lift({ element: line.current!, close: () => back.current(), isDialog: false }) : undefined), [liesAbove]);

  // ── The keyboard. Tab comes to the line once, to the sign with the peak, and the next one leads into the page. From there the arrows go along the line ──
  const [reached, setReached] = useState<string>();
  const first = room && (room.at.has(open) ? open : (room.at.has(DOTS.id) ? DOTS.id : stands[0]?.id));
  /** Whether Tab comes to this sign. When the one where the keyboard was has gone, it comes to the open one again. */
  const isReached = (id: string): boolean => id === (reached !== undefined && room?.at.has(reached) ? reached : first);

  // The keyboard comes back from the list with all projects: to where it was on the page when the app has opened it, to the sign that leads there, or to the
  // open one when somebody has chosen a project.
  const cameFrom = useRef<HTMLElement>(undefined);
  const comesBackTo = useRef<string>(undefined);
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (isAll && at instanceof HTMLElement && at !== document.body && !line.current!.contains(at)) cameFrom.current = at;
  }, [isAll]);
  useEffect(() => {
    if (isAll) return;
    const [from, id] = [cameFrom.current, comesBackTo.current];
    cameFrom.current = comesBackTo.current = undefined;
    if (from && focusIsLost()) from.focus({ preventScroll: true });
    const to = id === undefined ? undefined : `[data-sign="${id}"] .nk-nl-stop`;
    if (focusIsLost()) line.current?.querySelector<HTMLElement>(`.nk-nl__signs ${to ?? '[tabindex="0"]'}`)?.focus({ preventScroll: true });
  }, [isAll]);

  // Across the top the names have links of their own. The keyboard goes there with them, and comes back.
  const hasList = !!room && !room.isSide && isOut && !isAll;
  const hadList = useRef(false);
  useEffect(() => {
    if (hasList === hadList.current) return;
    hadList.current = hasList;
    const [names, signs] = ['.nk-nn--list', '.nk-nl__signs'].map((one) => line.current?.querySelector(one));
    const goal = hasList ? (names?.querySelector<HTMLElement>('[aria-current]') ?? names?.querySelector<HTMLElement>('.nk-nl-stop')) : focusIsLost() ? signs?.querySelector<HTMLElement>('[tabindex="0"]') : null;
    goal?.focus({ preventScroll: true });
  }, [hasList]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (!room || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
    /** Which project the keyboard is at. */
    const atKeys = (): string | undefined => (document.activeElement as HTMLElement).closest<HTMLElement>('[data-sign], [data-name]')?.dataset[hasList ? 'name' : 'sign'];
    if (event.altKey) {
      const ids = on.projects.map(({ id }) => id);
      if (moves(event, atKeys(), hasList ? ids : seenOf(ids, room.at))) event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      if ((!isOut && !isAll) || !isEscape(event.nativeEvent)) return;
      if (isAll) comesBackTo.current = leadsToAll(room);
      stepBack();
      return spendEscape(event);
    }
    const around = line.current!.querySelector(hasList ? '.nk-nn--list' : '.nk-nl__signs')!;
    const stops = [...around.querySelectorAll<HTMLElement>('.nk-nl-stop:not(:disabled)')].filter((one) => !one.closest('[inert]'));
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const [forward, backward] = size!.isMirrored ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const isDown = room.isSide || hasList;
    const [next, before] = isDown ? ['ArrowDown', 'ArrowUp'] : [forward, backward];
    const [toPage, away] = room.isSide ? [forward, backward] : ['ArrowDown', 'ArrowUp'];
    if (event.key === 'Delete' || event.key === 'Backspace') {
      const its = atKeys();
      const sign = on.projects.find(({ id }) => id === its);
      if (!sign || !on.hasCrosses) return;
      event.preventDefault();
      return close(sign);
    }
    const to = { [next!]: at + 1, [before!]: at - 1, Home: 0, End: stops.length - 1 }[event.key];
    // In the list, the upward arrow pushes the line back from the first name.
    if (to !== undefined && !(hasList && to < 0)) stops[to]?.focus();
    else if (event.key === toPage) goOut(true);
    else if (event.key === away) {
      if (!event.repeat) pushBack();
    } else return;
    event.preventDefault();
  };

  const onFocus = (event: FocusEvent<HTMLElement>): void => setReached(event.target.closest<HTMLElement>('[data-sign]')?.dataset['sign']);
  const onBlur = (event: FocusEvent<HTMLElement>): void => {
    const to = event.relatedTarget;
    if (to instanceof Node && line.current!.contains(to)) return;
    setReached(undefined);
    // Whatever lies above the page closes when somebody goes on to that.
    if (to && liesAbove) clear();
  };

  /** Where a mouse is, the signs are larger. It does not have to press anything for that. */
  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    hearsHold.onPointerMove(event);
    if (!room || event.pointerType !== 'mouse') return;
    const { left, right, top } = box.current!.getBoundingClientRect();
    movement.current?.mouseAt(room.isSide ? event.clientY - top : size!.isMirrored ? right - event.clientX : event.clientX - left);
  };
  const onPointerLeave = (): void => {
    hearsHold.onPointerLeave();
    movement.current?.mouseAt(undefined);
  };
  /** Holding and pulling begin in the same way, so both hear all of it. */
  const hearBoth = <E,>(one: (event: E) => void, other: (event: E) => void) => (event: E): void => {
    one(event);
    other(event);
  };

  return {
    refs: { box, line, page },
    /** What React draws of it. Without any room there is nothing yet. */
    now: room && {
      on,
      room,
      seen,
      isOut,
      isAll,
      hasAll,
      hasSecond,
      liesAbove,
      raised: hasRows && !isAll ? raised : undefined,
      isMirrored: size!.isMirrored,
      /** So far from the side somebody can click on the line itself: as far as the page begins, when it has room beside the line. */
      pageAt: room.strip + (isOut && !isAll ? room.outBase - room.base : 0),
      /** What the page at the open one says a click on its name does. */
      about: openAbout,
    },
    go,
    choose,
    close,
    toggle,
    pushBack,
    open,
    second,
    frames,
    isReached,
    heldId,
    isPulled,
    said,
    hears: {
      ...{ onKeyDown, onFocus, onBlur, onPointerMove, onPointerLeave },
      onPointerDown: hearBoth(hearsHold.onPointerDown, hearsPull.onPointerDown),
      onPointerUp: hearsHold.onPointerUp,
      onPointerCancel: hearsHold.onPointerCancel,
      onLostPointerCapture: hearBoth(hearsHold.onLostPointerCapture, hearsPull.onLostPointerCapture),
      onClickCapture: hearBoth(hearsHold.onClickCapture, hearsPull.onClickCapture),
      onDragStart: hearBoth(hearsHold.onDragStart, hearsPull.onDragStart),
      onContextMenu: hearsHold.onContextMenu,
    },
  };
}
