/**
 * usePhotoLook.ts: how a photo grows out of its place on the page until it is as large as the window, how one photo takes the place of
 * another one, and how somebody goes closer. It is the moving half of NockerlPhotoViewer. The numbers are in photoZoom.ts, and what the
 * mouse and the fingers do is in usePhotoHands.ts.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { between, FAR, fitted, held, type Box, type Room, type Zoom } from '../photoZoom.js';
import { isStill, play, pull, rises, wantsLessMotion, type Moving, type Spring } from '../spring.js';

const GROWS: Spring = { stiffness: 260, damping: 0.86 };
const GOES: Spring = { stiffness: 420, damping: 0.95 };
const SLIDES: Spring = { stiffness: 300, damping: 1 };
/** Free between two photos while one takes the place of the other. */
export const APART = 20;
/** The corners of a photo in its place. */
const ROUND = 10;

interface Look {
  /** 0 in its place on the page, and 1 as large as the window. */
  grown: Moving;
  /** How far the photos are moved to the side and down, in pixels. A finger does that, and a photo that takes the place of another one. */
  side: Moving;
  down: Moving;
  /** How close somebody is, and from where he goes there. */
  zoom: Zoom;
  from: Zoom;
  near: Moving;
}
const still = (at: number): Moving => ({ at, speed: 0 });
/** How close it is in this moment. */
const zoomOf = ({ zoom, from, near }: Look): Zoom => ({ scale: from.scale + (zoom.scale - from.scale) * near.at, x: from.x + (zoom.x - from.x) * near.at, y: from.y + (zoom.y - from.y) * near.at });

/** Where the photo is seen on the page, and how large all of it would be there. In a strip, one may see only a piece. */
function placed(place: HTMLElement | null | undefined): { piece: Box; whole: Box } | undefined {
  const box = (one: Element): Box => (({ x, y, width, height }) => ({ x, y, width, height }))(one.getBoundingClientRect());
  if (!place?.isConnected) return undefined;
  const piece = box(place);
  return piece.width > 0 ? { piece, whole: box(place.querySelector('[data-whole]') ?? place) } : undefined;
}

export interface Shown {
  id: string;
  /** -1 for the one before, 0 for the one that is shown, and 1 for the next one. */
  offset: number;
}

export function usePhotoLook(stage: RefObject<HTMLElement | null>, shown: RefObject<Shown[]>, sizeOf: (id: string) => Room, placeOf: (id: string) => HTMLElement | null | undefined) {
  const look = useRef<Look>({ grown: still(0), side: still(0), down: still(0), zoom: FAR, from: FAR, near: still(1) });
  const stop = useRef<(() => void) | undefined>(undefined);
  const room = useCallback((): Room => ({ width: stage.current!.clientWidth, height: stage.current!.clientHeight }), [stage]);
  /** How large the photo in front is, as long as nobody goes closer. */
  const photo = useCallback((): Room => fitted(sizeOf(shown.current.find(({ offset }) => offset === 0)!.id), room()), [room, shown, sizeOf]);

  const draw = useCallback((): void => {
    const box = stage.current;
    if (!box) return;
    const { grown, side, down, zoom } = look.current;
    const [all, part, now] = [room(), grown.at, zoomOf(look.current)];
    /** Closer: everything goes away from the middle of the window. */
    const closer = ({ x, y, width, height }: Box): Box => ({
      x: all.width / 2 + (x - all.width / 2) * now.scale + now.x,
      y: all.height / 2 + (y - all.height / 2) * now.scale + now.y,
      width: width * now.scale,
      height: height * now.scale,
    });
    for (const one of box.querySelectorAll<HTMLElement>('.nk-view__photo')) {
      const { id, offset } = shown.current.find(({ id: name }) => name === one.dataset['photo'])!;
      const isFront = offset === 0;
      const full = fitted(sizeOf(id), all);
      const place = isFront ? placed(placeOf(id)) : undefined;
      const [piece, whole] = place ? [between(place.piece, full, part), between(place.whole, full, part)] : [full, full];
      const [outer, inner] = isFront ? [closer(piece), closer(whole)] : [piece, whole];
      const [x, y] = [side.at + offset * (all.width + APART), isFront ? down.at : 0];
      // Without a place on the page, it comes and goes in the middle.
      Object.assign(one.style, { width: `${outer.width}px`, height: `${outer.height}px`, transform: `translate(${outer.x + x}px, ${outer.y + y}px)`, borderRadius: `${place ? ROUND * Math.max(0, 1 - part) : 0}px`, opacity: place || part >= 1 ? '' : `${rises(part, 0, 0.6)}` });
      const content = one.firstElementChild as HTMLElement;
      Object.assign(content.style, { width: `${inner.width}px`, height: `${inner.height}px`, transform: `translate(${inner.x - outer.x}px, ${inner.y - outer.y}px)` });
      content.toggleAttribute('data-near', isFront && zoom.scale > 1);
    }
    const pulled = Math.min(1, Math.max(0, down.at) / (all.height || 1));
    box.querySelector<HTMLElement>('.nk-view__ground')!.style.opacity = `${rises(part, 0, 0.75) * (1 - pulled)}`;
    box.querySelector<HTMLElement>('.nk-view__tools')!.style.opacity = `${rises(part, 0.8, 1) * (1 - Math.min(1, 4 * pulled))}`;
  }, [placeOf, room, shown, sizeOf, stage]);

  /** Lets everything come to rest: `to` says whether the photo is large then, or back in its place. */
  const settle = useCallback(
    (to: 0 | 1, onEnd?: () => void): void => {
      const now = look.current;
      const end = (): void => {
        stop.current = undefined;
        Object.assign(now, { grown: still(to), side: still(0), down: still(0), from: now.zoom, near: still(1) });
        draw();
        onEnd?.();
      };
      stop.current?.();
      if (to === 0) Object.assign(now, { from: zoomOf(now), zoom: FAR, near: still(0) });
      if (wantsLessMotion()) return end();
      draw();
      const { height } = room();
      stop.current = play(
        () => {
          pull(now.grown, to, to ? GROWS : GOES);
          pull(now.side, 0, SLIDES);
          pull(now.down, 0, to ? SLIDES : GOES);
          pull(now.near, 1, to ? SLIDES : GOES);
          return isStill(now.grown, to, height) && isStill(now.side, 0, 1) && isStill(now.down, 0, 1) && isStill(now.near, 1, height);
        },
        draw,
        end,
      );
    },
    [draw, room],
  );
  useEffect(() => () => stop.current?.(), []);

  /** From now on, somebody moves it directly. */
  const take = useCallback((): Look => {
    stop.current?.();
    stop.current = undefined;
    const zoom = zoomOf(look.current);
    return Object.assign(look.current, { grown: still(1), zoom, from: zoom, near: still(1) });
  }, []);
  /** Closer or further away, at once or in one movement. */
  const zoomTo = useCallback(
    (next: Zoom, isSmooth = false): void => {
      const now = take();
      if (isSmooth) {
        Object.assign(now, { zoom: next, near: still(0) });
        return settle(1);
      }
      Object.assign(now, { zoom: next, from: next });
      draw();
    },
    [draw, settle, take],
  );
  /** While it still grows, nobody can aim at anything. A second click on a photo that has just been opened means nothing. */
  const isUp = useCallback((): boolean => look.current.grown.at > 0.99, []);

  // In another window, no edge of a close one comes in. It ends together with the viewer: an effect that ends a moment later would still hear that it has gone.
  useLayoutEffect(() => {
    const sizes = new ResizeObserver(() => {
      look.current.zoom = held(look.current.zoom, photo(), room());
      draw();
    });
    sizes.observe(stage.current!);
    return () => sizes.disconnect();
  }, [draw, photo, room, stage]);

  return { look, room, photo, draw, settle, take, zoomTo, isUp };
}
