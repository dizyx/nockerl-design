/**
 * opensBelow.ts: fields that open something below themselves, one of them at a time. Whatever opens gets its room little by little, and what stands
 * below moves along. When one takes the place of another, the room goes straight from the one height to the other, and the old one has gone before
 * the new one appears.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';

const OPENS: Spring = { stiffness: 380, damping: 0.9 };
/** From this part of its height on one sees something: when it comes or goes alone, when it comes after another one, and when it makes room for one. */
const ALONE = 0.25;
const COMES = 0.4;
const GOES = 2 / 3;
/** The ring of the keys reaches so far beyond a field. */
const RING = 4;

interface Room extends Moving {
  seen: number;
  /** How high all of it is. */
  high: number;
}

export interface OpensBelow<T> {
  /** The grid. Each field is followed by its room, with the name of the field in `data-below`, and that has one child with all that is in it. */
  grid: RefObject<T | null>;
  /** Whether the room of a field is there, also while it closes. */
  isThere: (id: string) => boolean;
}

export function useOpensBelow<T extends HTMLElement>(open: string | null): OpensBelow<T> {
  const [{ now, closing }, turn] = useState<{ now: string | null; closing: string[] }>({ now: open, closing: [] });
  if (now !== open) turn({ now: open, closing: [...closing, now ?? ''].filter((id) => id !== '' && id !== open) });
  const grid = useRef<T>(null);
  // Open from the beginning, it is simply there.
  const rooms = useRef(new Map<string, Room>(open === null ? [] : [[open, { at: 1, speed: 0, seen: ALONE, high: 0 }]]));
  const was = useRef(open);
  const stop = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    const before = was.current;
    was.current = open;
    if (before === open) return;
    stop.current?.();
    const all = rooms.current;
    const old = before === null ? undefined : all.get(before);
    if (old) old.seen = open === null ? ALONE : GOES;
    if (open !== null) all.set(open, { at: 0, speed: 0, high: 0, ...all.get(open), seen: before === null ? ALONE : COMES });

    const places = [...grid.current!.querySelectorAll<HTMLElement>(':scope > [data-below]')].map((place) => ({
      place,
      field: place.previousElementSibling as HTMLElement,
      inside: place.firstElementChild as HTMLElement,
      room: all.get(place.dataset.below!)!,
    }));
    // Whoever has chosen something in it is on the field again, and not lost.
    const left = places.find(({ place }) => place.dataset.below !== open && place.contains(document.activeElement));
    left?.field.focus({ preventScroll: true });

    const draw = (): void => {
      const rows = places.map(({ field }) => field.offsetTop);
      for (const { room, inside } of places) room.high = inside.offsetHeight;
      let lift = 0;
      places.forEach(({ place, inside, room }, i) => {
        // Two fields beside each other open in the same place, so the second one lies over the first one.
        if (rows[i] !== rows[i - 1]) lift = 0;
        const high = Math.max(0, room.high * room.at);
        place.style.height = `${high}px`;
        place.style.clipPath = `inset(${-lift}px ${-RING}px 0)`;
        inside.style.transform = `translateY(${-lift}px)`;
        inside.style.opacity = String(Math.min(1, Math.max(0, (room.at - room.seen) / (1 - room.seen))));
        lift += high;
      });
    };
    const end = (): void => {
      for (const { place, inside } of places) {
        // React takes the others away a moment later. Until then they keep their height, which is nothing.
        if (place.dataset.below !== open) continue;
        for (const name of ['height', 'clip-path']) place.style.removeProperty(name);
        for (const name of ['transform', 'opacity']) inside.style.removeProperty(name);
      }
      all.clear();
      if (open !== null) all.set(open, { at: 1, speed: 0, seen: ALONE, high: 0 });
      turn({ now: open, closing: [] });
    };
    const step = (): boolean => {
      let isOver = true;
      for (const [id, room] of all) {
        const goal = id === open ? 1 : 0;
        pull(room, goal, OPENS);
        isOver &&= isStill(room, goal, room.high);
      }
      return isOver;
    };
    draw();
    if (wantsLessMotion()) {
      for (const [id, room] of all) room.at = id === open ? 1 : 0;
      draw();
      return end();
    }
    stop.current = play(step, draw, end);
  }, [open]);
  useEffect(() => () => stop.current?.(), []);

  return { grid, isThere: (id) => id === open || closing.includes(id) };
}
