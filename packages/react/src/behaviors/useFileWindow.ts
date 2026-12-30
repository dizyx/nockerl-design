/**
 * useFileWindow.ts: how the window for a file grows out of the name of the file, and goes back into it. It can turn around at any moment. It is the moving
 * half of NockerlFileViewer, and the numbers are in fileWindow.ts.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent, RefObject } from 'react';
import { inItsPlace, onItsWay, placeIn } from '../fileWindow.js';
import type { Box } from '../photoZoom.js';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from '../spring.js';

const GROWS: Spring = { stiffness: 380, damping: 0.9 };
/** So far a finger has to go until it pulls the window, and so quick it has to be to close it, in pixels for each thousandth of a second. */
const [CLEAR, QUICK] = [8, 0.5];
/** A finger that has not moved for so long before it lets go is not quick any more. And the window is never quicker than that, in pixels for each second. */
const [RESTS, QUICKEST] = [80, 4000];

const still = (at: number): Moving => ({ at, speed: 0 });

/** Where the name is now. One that breaks stands there in several pieces, and the widest one counts. */
function boxOf(name: HTMLElement | null | undefined): Box | undefined {
  const pieces = name?.isConnected ? [...name.getClientRects()] : [];
  const [widest] = pieces.sort((a, b) => b.width - a.width);
  return widest && widest.width > 0 ? { x: widest.x, y: widest.y, width: widest.width, height: widest.height } : undefined;
}

/** Whether somebody can see its middle: it is in the window of the browser, and in every box that scrolls. */
function isSeen(name: HTMLElement, { x, y, width, height }: Box): boolean {
  const [across, down] = [x + width / 2, y + height / 2];
  const isIn = ({ left, top, right, bottom }: { left: number; top: number; right: number; bottom: number }): boolean => across >= left && across <= right && down >= top && down <= bottom;
  if (!isIn({ left: 0, top: 0, right: innerWidth, bottom: innerHeight })) return false;
  for (let box = name.parentElement; box && box !== document.body; box = box.parentElement) if (getComputedStyle(box).overflow !== 'visible' && !isIn(box.getBoundingClientRect())) return false;
  return true;
}

export interface FileWindow {
  /** Where the name of the file is. */
  nameOf: () => HTMLElement | null | undefined;
  /** A finger has pulled it down. */
  onPulled: () => void;
}

export function useFileWindow(stage: RefObject<HTMLElement | null>, latest: RefObject<FileWindow>) {
  /** `grown` is 0 in the name and 1 as the window, and `down` is how far a finger has pulled it. `from` is where the name was last, when it comes out of one. */
  const look = useRef({ grown: still(0), down: still(0), from: undefined as Box | undefined });
  const stop = useRef<(() => void) | undefined>(undefined);

  const draw = useCallback((): void => {
    const all = stage.current;
    if (!all) return;
    const { grown, down, from } = look.current;
    const one = (name: string): CSSStyleDeclaration => all.querySelector<HTMLElement>(`.nk-fv__${name}`)!.style;
    const place = placeIn({ width: all.clientWidth, height: all.clientHeight });
    if (!from) {
      const { scale, seen } = inItsPlace(grown.at);
      Object.assign(one('window'), { width: `${place.width}px`, height: `${place.height}px`, transform: `translate(${place.x}px, ${place.y + down.at}px) scale(${scale})`, opacity: `${seen}` });
    }
    const now = onItsWay(from ? grown.at : 1, from ?? place, place, down.at);
    if (from) {
      const { x, y, width, height } = now.box;
      Object.assign(one('window'), { width: `${width}px`, height: `${height}px`, transform: `translate(${x}px, ${y}px)`, opacity: '' });
    }
    one('window').borderRadius = `${now.round}px`;
    for (const name of ['ground', 'edge', 'head', 'page'] as const) one(name).opacity = `${now[name]}`;
    one('line').opacity = `${now.ground}`;
    // What stands in the middle of the page is in the middle of the window all the way. A text on a phone begins at its left, as always.
    const [aside, up] = [(now.box.width - place.width) / 2, (now.box.height - place.height) / 2];
    for (const middle of all.querySelectorAll<HTMLElement>('[data-middle]')) {
      const isBoth = middle.dataset['middle'] === 'both';
      middle.style.transform = aside || up ? `translate(${isBoth || place.y > 0 ? aside : 0}px, ${isBoth ? up : 0}px)` : '';
    }
    one('dark').opacity = `${from ? now.dark : now.dark * grown.at}`;
  }, [stage]);

  /** Lets it come to rest: `to` says whether it stands there then, or is back in the name. */
  const settle = useCallback(
    (to: 0 | 1, onEnd?: () => void): void => {
      const now = look.current;
      const name = latest.current.nameOf();
      // It takes the same way to the end, also when it turns around.
      if (now.grown.at === 1 - to) {
        const box = boxOf(name);
        now.from = box && isSeen(name!, box) ? box : undefined;
      }
      const end = (): void => {
        stop.current = undefined;
        Object.assign(now, { grown: still(to), down: still(0) });
        draw();
        onEnd?.();
      };
      stop.current?.();
      if (wantsLessMotion()) return end();
      draw();
      const { clientHeight: height } = stage.current!;
      stop.current = play(
        () => {
          pull(now.grown, to, GROWS);
          pull(now.down, 0, GROWS);
          return isStill(now.grown, to, height) && isStill(now.down, 0, 1);
        },
        () => {
          // The page behind it may have moved meanwhile.
          if (now.from) now.from = boxOf(latest.current.nameOf()) ?? now.from;
          draw();
        },
        end,
      );
    },
    [draw, latest, stage],
  );
  useEffect(() => () => stop.current?.(), []);
  useLayoutEffect(() => {
    const sizes = new ResizeObserver(draw);
    sizes.observe(stage.current!);
    return () => sizes.disconnect();
  }, [draw, stage]);

  /** What a finger does at its head: where it began, and its last place and time, and how quick it was there. */
  const finger = useRef<{ id: number; y: number; last: number; time: number; quick: number; pulls: boolean } | undefined>(undefined);
  const onPointerDown = ({ pointerId: id, pointerType, clientY: y, timeStamp: time }: PointerEvent<HTMLElement>): void => {
    if (pointerType === 'touch' && !finger.current && look.current.grown.at > 0.99) finger.current = { id, y, last: y, time, quick: 0, pulls: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    const its = finger.current;
    if (its?.id !== event.pointerId) return;
    const down = event.clientY - its.y;
    if (!its.pulls) {
      if (down < CLEAR) return;
      its.pulls = true;
      event.currentTarget.setPointerCapture?.(its.id);
      stop.current?.();
      look.current.grown = still(1);
    }
    Object.assign(its, { quick: (event.clientY - its.last) / Math.max(1, event.timeStamp - its.time), last: event.clientY, time: event.timeStamp });
    look.current.down = still(Math.max(0, down));
    draw();
  };
  const letGo = (event: PointerEvent<HTMLElement>, isTaken: boolean): void => {
    const its = finger.current;
    if (its?.id !== event.pointerId) return;
    finger.current = undefined;
    if (!its.pulls) return;
    const quick = event.timeStamp - its.time > RESTS ? 0 : its.quick;
    const { down } = look.current;
    // It goes on as quickly as the finger was.
    down.speed = Math.min(QUICKEST, Math.max(-QUICKEST, 1000 * quick));
    const isFar = quick > QUICK || (down.at > stage.current!.clientHeight / 4 && quick > -QUICK);
    settle(1);
    if (isFar && !isTaken) latest.current.onPulled();
  };
  const hands = { onPointerDown, onPointerMove, onPointerUp: (event: PointerEvent<HTMLElement>) => letGo(event, false), onPointerCancel: (event: PointerEvent<HTMLElement>) => letGo(event, true) };

  return { settle, hands };
}
