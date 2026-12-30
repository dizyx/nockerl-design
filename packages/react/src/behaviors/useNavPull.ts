/**
 * useNavPull.ts: a finger or a mouse on the line of an app. The first movement decides what it does. Away from the line it pulls, and the tip of the peak is
 * where the finger is. Along the line it slides, and the tip comes out by itself, so that a thumb can stay at the line. While the names are there, it pushes
 * them back. Whoever does none of that has clicked.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, MouseEvent, PointerEvent, RefObject } from 'react';
import { LOGO } from '../navLine.js';
import type { NavMovement } from '../navMovement.js';
import { DECIDES, LEAST_PUSH, letsGoAt, PULLS, signAt, slidesOut, type NavFinger } from '../navPull.js';
import type { NavRoom } from '../navRoom.js';

export interface NavPullOptions {
  box: RefObject<HTMLElement | null>;
  line: RefObject<HTMLElement | null>;
  movement: RefObject<NavMovement | undefined>;
  room: NavRoom | undefined;
  isMirrored: boolean;
  /** The names are there, or the list with all projects. */
  isOut: boolean;
  /** The pages that are there. Whoever lets go at one of them does not want to go anywhere. */
  open: readonly (string | undefined)[];
  /** Somebody holds a project, so his finger does nothing else. */
  isHolding: () => boolean;
  /** He has let go at another sign, he wants all names, or he has pushed them back. */
  onSign: (id: string) => void;
  onNames: () => void;
  onBack: () => void;
}

interface Press {
  pointer: number;
  isMouse: boolean;
  from: { x: number; y: number };
  does: 'waits' | 'pulls' | 'slides' | 'pushes' | 'nothing';
  /** The sign at the finger, and how far it has pushed the names back. */
  sign: string | undefined;
  by: number;
}

/** What a finger feels at each sign that it passes, in milliseconds, on a device that can do that. */
const PASSES = 7;

export function useNavPull({ box, line, movement, room, isMirrored, isOut, open, isHolding, onSign, onNames, onBack }: NavPullOptions) {
  const press = useRef<Press>(undefined);
  /** Whoever has pulled the line and lets go has not clicked on it. */
  const isClick = useRef(true);
  const [isPulled, setIsPulled] = useState(false);
  /** Ends what the window hears for one press. */
  const hearsWindow = useRef<AbortController>(undefined);
  /** Everything that a finger can go to. There is no page behind the logo. */
  const signs = useMemo(() => new Map([...(room?.at ?? [])].filter(([id]) => id !== LOGO.id)), [room]);

  /** Where something is, seen from the line. */
  const onLine = ({ x, y }: { x: number; y: number }): NavFinger => {
    const { left, right, top } = box.current!.getBoundingClientRect();
    const [across, down] = [isMirrored ? right - x : x - left, y - top];
    return room!.isSide ? { along: down, away: across - room!.base } : { along: across, away: down - room!.base };
  };

  /** Everything is as it was before. */
  const cancel = useCallback((): void => {
    const does = press.current?.does;
    press.current = undefined;
    hearsWindow.current?.abort();
    setIsPulled(false);
    if (does === 'pulls' || does === 'slides') movement.current?.letsGo(false);
    if (does === 'pushes') movement.current?.push(undefined);
  }, [movement]);
  // In another window, or when the app brings the names itself, the finger has nothing in its hand any more.
  const isSide = room?.isSide;
  useLayoutEffect(() => cancel, [isSide, isOut, cancel]);
  useEffect(() => {
    if (!isPulled) return;
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isPulled, cancel]);

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    // A second finger changes nothing.
    if (!event.isPrimary) return;
    isClick.current = true;
    cancel();
    // In the list with all projects somebody writes and scrolls.
    if (!room || event.button !== 0 || (event.target as Element).closest('[data-part="all"]')) return;
    hears();
    press.current = { pointer: event.pointerId, isMouse: event.pointerType === 'mouse', from: { x: event.clientX, y: event.clientY }, does: 'waits', sign: undefined, by: 0 };
  };

  /** The first movement decides. */
  const decide = (now: Press, at: NavFinger): void => {
    const from = onLine(now.from);
    const [away, along] = [at.away - from.away, Math.abs(at.along - from.along)];
    if (Math.hypot(away, along) < DECIDES) return;
    if (isOut) now.does = -away > along ? 'pushes' : 'nothing';
    else now.does = away > 0 && away >= along * PULLS ? 'pulls' : 'slides';
    if (now.does === 'nothing') return;
    isClick.current = false;
    try {
      // From here on, everything that this finger does belongs to the line.
      line.current?.setPointerCapture(now.pointer);
    } catch {
      // It has just gone. Then its last event comes in a moment.
    }
    setIsPulled(!isOut);
  };
  const onMove = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId || !room) return;
    if (isHolding()) return cancel();
    const at = onLine({ x: event.clientX, y: event.clientY });
    if (now.does === 'waits') decide(now, at);
    if (now.does === 'pushes') movement.current?.push((now.by = Math.max(0, onLine(now.from).away - at.away)));
    if (now.does !== 'pulls' && now.does !== 'slides') return;
    // Farther away than the tip has come out by itself, the finger pulls it.
    const out = slidesOut(room.isSide);
    if (at.away > out) now.does = 'pulls';
    const sign = signAt(at.along, signs, now.sign);
    if (sign !== undefined && sign !== now.sign && !now.isMouse) navigator.vibrate?.(PASSES);
    now.sign = sign;
    movement.current?.pullTo(now.does === 'slides' ? { along: at.along, away: out } : at, sign);
  };
  const onUp = (event: globalThis.PointerEvent): void => {
    const now = press.current;
    if (now?.pointer !== event.pointerId) return;
    const isPull = now.does === 'pulls' || now.does === 'slides';
    const wants = room && isPull ? letsGoAt(onLine({ x: event.clientX, y: event.clientY }), now.sign, open, { isSide: room.isSide, slides: now.does === 'slides' }) : 'nothing';
    if (wants === 'names') {
      // The line goes on to where the names end, and does not swing back.
      press.current = undefined;
      movement.current?.letsGo(true);
    }
    cancel();
    if (wants === 'names') onNames();
    else if (wants === 'sign') onSign(now.sign!);
    else if (now.does === 'pushes' && now.by >= LEAST_PUSH) onBack();
  };
  const onLost = ({ pointerId }: { pointerId: number }): void => {
    if (press.current?.pointer === pointerId) cancel();
  };
  const latest = useRef({ onMove, onUp, onLost });
  useLayoutEffect(() => {
    latest.current = { onMove, onUp, onLost };
  });
  /** A quick mouse is beside the line before that hears anything of it. So as long as somebody presses, the whole window counts. */
  function hears(): void {
    const { signal } = (hearsWindow.current = new AbortController());
    window.addEventListener('pointermove', (event) => latest.current.onMove(event), { capture: true, signal });
    window.addEventListener('pointerup', (event) => latest.current.onUp(event), { capture: true, signal });
    window.addEventListener('pointercancel', (event) => latest.current.onLost(event), { capture: true, signal });
  }

  return {
    isPulled,
    hears: {
      onPointerDown,
      /** The browser needs the finger for something else. */
      onLostPointerCapture: (event: PointerEvent<HTMLElement>): void => {
        if (event.target === event.currentTarget) onLost(event);
      },
      onClickCapture: (event: MouseEvent<HTMLElement>): void => {
        if (isClick.current || event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      },
      /** A link or a picture would go on a journey of its own. */
      onDragStart: (event: DragEvent<HTMLElement>): void => {
        if (press.current) event.preventDefault();
      },
    },
  };
}
