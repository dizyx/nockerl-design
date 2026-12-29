/**
 * usePhotoHands.ts: what the mouse, a trackpad and the fingers do with a photo that is as large as the window. To the side they lead to the
 * next one, down they close it, and two of them go closer. NockerlPhotoViewer has the photo, and usePhotoLook.ts moves it.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, RefObject } from 'react';
import { closer, held, zoomed, type Room, type Zoom } from '../photoZoom.js';
import type { usePhotoLook } from './usePhotoLook.js';

type Way = 1 | -1;
export interface Hands {
  /** Whether there is another photo on that side. */
  isThere: (way: Way) => boolean;
  go: (way: Way) => void;
  dismiss: () => void;
  /** How many pixels the photo has. */
  pixels: () => Room;
  /** Whether the buttons have faded, because nobody has done anything for a while. */
  isQuiet: boolean;
  /** Called whenever somebody does something. */
  wake: () => void;
}

interface Point {
  x: number;
  y: number;
}
/** What the fingers do right now, and where it began. */
interface Grip {
  does: 'nothing' | 'side' | 'down' | 'pan' | 'pinch';
  start: Point;
  /** Where the photo was. A finger can catch it on its way. */
  photo: Point;
  zoom: Zoom;
  apart: number;
  /** The last place and time, and how quick it was there, in pixels for each thousandth of a second. */
  last: Point & { time: number };
  quick: Point;
}

/** So far a finger has to go until it is clear where it wants to go, and until it has gone on or closed the photo. A quick one needs less. */
const [CLEAR, FAR_ENOUGH, QUICK] = [8, 90, 0.5];
/** A finger that has not moved for so long before it lets go is not quick any more. And a photo is never quicker than that, in pixels for each second. */
const [RESTS, QUICKEST] = [80, 4000];
/** So far a trackpad has to go for the next photo, and so long it has to rest before another one. */
const [WHEEL_FAR, WHEEL_RESTS] = [40, 180];
/** How far one notch of a wheel counts, for going closer. */
const NOTCH = 40;
/** Two taps so soon after each other, and so near, are a double tap. */
const [SOON, NEAR] = [300, 30];

const pointOf = ({ clientX: x, clientY: y }: { clientX: number; clientY: number }): Point => ({ x, y });

export function usePhotoHands(stage: RefObject<HTMLElement | null>, { look, room, photo, draw, settle, take, zoomTo, isUp }: ReturnType<typeof usePhotoLook>, hands: Hands) {
  const latest = useRef(hands);
  useLayoutEffect(() => void (latest.current = hands));
  const fingers = useRef(new Map<number, Point>());

  // A trackpad and a wheel. The browser would go one page back with some of it, or make the whole page larger.
  useEffect(() => {
    const box = stage.current!;
    let [far, isDone, rests] = [0, false, 0];
    const onWheel = (event: globalThis.WheelEvent): void => {
      event.preventDefault();
      latest.current.wake();
      if (!isUp()) return;
      const { zoom } = look.current;
      if (event.ctrlKey) return zoomTo(zoomed(zoom, zoom.scale * Math.exp(-Math.min(NOTCH, Math.max(-NOTCH, event.deltaY)) / 100), pointOf(event), photo(), room()));
      if (zoom.scale > 1) return zoomTo(held({ ...zoom, x: zoom.x - event.deltaX, y: zoom.y - event.deltaY }, photo(), room()));
      window.clearTimeout(rests);
      rests = window.setTimeout(() => void ([far, isDone] = [0, false]), WHEEL_RESTS);
      far += event.deltaX;
      if (isDone || Math.abs(far) < WHEEL_FAR) return;
      isDone = true;
      latest.current.go(far > 0 ? 1 : -1);
    };
    // Safari has events of its own for two fingers on a trackpad.
    let from: Zoom | undefined;
    const onGesture = (event: Event): void => {
      event.preventDefault();
      latest.current.wake();
      if (event.type === 'gesturestart') from = look.current.zoom;
      const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
      if (from && isUp()) zoomTo(zoomed(from, from.scale * scale, { x: clientX, y: clientY }, photo(), room()));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    for (const name of ['gesturestart', 'gesturechange']) box.addEventListener(name, onGesture, { passive: false });
    return () => {
      window.clearTimeout(rests);
      box.removeEventListener('wheel', onWheel);
      for (const name of ['gesturestart', 'gesturechange']) box.removeEventListener(name, onGesture);
    };
  }, [isUp, look, photo, room, stage, zoomTo]);

  const grip = useRef<Grip | undefined>(undefined);
  /** From then on it is no click any more. */
  const hasMoved = useRef(false);
  /** The middle of all fingers, and how far the first two are apart. */
  const both = (): { middle: Point; apart: number } => {
    const [a, b = a] = [...fingers.current.values()] as [Point, Point?];
    return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, apart: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const begin = (does: Grip['does'], time: number): void => {
    const { middle, apart } = both();
    const { zoom, side, down } = take();
    grip.current = { does, start: middle, photo: { x: side.at, y: down.at }, zoom, apart, last: { ...middle, time }, quick: { x: 0, y: 0 } };
  };

  /** A finger has touched a button that has faded. Nobody has seen it there, so that only brings it back. */
  const onlyWakes = useRef(false);
  const onClickCapture = (event: MouseEvent<HTMLElement>): void => {
    if (onlyWakes.current) event.stopPropagation();
    onlyWakes.current = false;
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    onlyWakes.current = event.pointerType === 'touch' && latest.current.isQuiet && (event.target as HTMLElement).closest('button') !== null;
    latest.current.wake();
    tapped.current.isTouch = event.pointerType === 'touch';
    hasMoved.current = false;
    if (event.button !== 0 || !isUp() || (event.target as HTMLElement).closest('button')) return;
    fingers.current.set(event.pointerId, pointOf(event));
    begin(fingers.current.size > 1 ? 'pinch' : look.current.zoom.scale > 1 ? 'pan' : 'nothing', event.timeStamp);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'mouse' && event.buttons === 0) latest.current.wake();
    const now = grip.current;
    if (!now || !fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, pointOf(event));
    const { middle, apart } = both();
    const [x, y] = [middle.x - now.start.x, middle.y - now.start.y];
    if (!hasMoved.current) {
      if (now.does !== 'pinch' && Math.hypot(x, y) <= CLEAR) return;
      hasMoved.current = true;
      // It goes on outside of the window, too.
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const passed = Math.max(1, event.timeStamp - now.last.time);
    now.quick = { x: (middle.x - now.last.x) / passed, y: (middle.y - now.last.y) / passed };
    now.last = { ...middle, time: event.timeStamp };

    if (now.does === 'pinch' || now.does === 'pan') {
      const next = now.does === 'pan' ? now.zoom : zoomed(now.zoom, (now.zoom.scale * apart) / Math.max(1, now.apart), now.start, photo(), room());
      return zoomTo(held({ ...next, x: next.x + x, y: next.y + y }, photo(), room()));
    }
    // A mouse has the arrows for that.
    if (event.pointerType === 'mouse') return;
    if (now.does === 'nothing') now.does = Math.abs(x) > Math.abs(y) ? 'side' : 'down';
    // Where there is no other photo, it follows only a little.
    look.current.side.at = now.photo.x + (now.does === 'down' || latest.current.isThere(x < 0 ? 1 : -1) ? x : x / 4);
    look.current.down.at = now.photo.y + (now.does === 'down' ? y : 0);
    draw();
  };

  /** A finger lets go, or the browser has taken it away. */
  const letGo = (event: PointerEvent<HTMLElement>, isTaken: boolean): void => {
    const now = grip.current;
    if (!fingers.current.delete(event.pointerId) || !now) return;
    if (fingers.current.size > 0) return begin('pan', event.timeStamp);
    grip.current = undefined;
    // It may have been caught on its way, also by a tap.
    if (now.does !== 'side' && now.does !== 'down') return settle(1);
    const quick = event.timeStamp - now.last.time > RESTS ? { x: 0, y: 0 } : now.quick;
    // The photo goes on as quickly as the finger was.
    const speed = (one: number): number => Math.min(QUICKEST, Math.max(-QUICKEST, one * 1000));
    look.current.side.speed = speed(quick.x);
    look.current.down.speed = now.does === 'down' ? speed(quick.y) : 0;
    const [x, y] = [now.last.x - now.start.x, now.last.y - now.start.y];
    const isFar = (far: number, by: number): boolean => !isTaken && (Math.abs(far) > FAR_ENOUGH || (Math.abs(by) > QUICK && far * by > 0));
    const way = x < 0 ? 1 : -1;
    if (now.does === 'down' && y > 0 && isFar(y, quick.y)) return latest.current.dismiss();
    if (now.does === 'side' && isFar(x, quick.x) && latest.current.isThere(way)) return latest.current.go(way);
    settle(1);
  };

  // A click with the mouse goes closer, and so does a double tap. A click beside the photo closes it, as with a dialog.
  const tapped = useRef({ isTouch: false, time: 0, x: 0, y: 0 });
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest('button') || hasMoved.current || !isUp()) return;
    if (!target.closest('.nk-view__photo')) return latest.current.dismiss();
    const [point, last] = [pointOf(event), tapped.current];
    const isSecond = event.timeStamp - last.time < SOON && Math.hypot(point.x - last.x, point.y - last.y) < NEAR;
    tapped.current = { ...last, ...point, time: isSecond ? 0 : event.timeStamp };
    if (!last.isTouch || isSecond) zoomTo(closer(look.current.zoom, point, latest.current.pixels(), photo(), room()), true);
  };

  return { onClickCapture, onPointerDown, onPointerMove, onPointerUp: (event: PointerEvent<HTMLElement>) => letGo(event, false), onPointerCancel: (event: PointerEvent<HTMLElement>) => letGo(event, true), onClick };
}
