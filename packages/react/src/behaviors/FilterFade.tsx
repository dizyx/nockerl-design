/**
 * FilterFade.tsx: the strip that makes the cards of a page fainter as they come towards its filter.
 *
 * A mask on the box with the cards would be simpler. But on the web the pill is the last child inside what scrolls, so a mask there would take the pill along, and
 * the cards belong to the app. So a strip lies between the cards and the pill and shows what lies behind the page at its lower edge: the ground at the same
 * place, or the colour of a box that has one. At the lower edge it is as strong as that is, and from the top of the strip on there is nothing of it, so nobody
 * can tell it from a mask.
 */
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { behindOf, fadeStrength, type Behind } from '../filterFade.js';
import { FALLEN, type FilterMovement } from '../filterMovement.js';
import { hearGround } from '../primitives/FacetedBackground.js';
import { pageAround } from './useFilterPage.js';

export interface FilterFadeProps {
  /** The filter itself. The strip goes up from it to find what lies behind the page. */
  root: RefObject<HTMLElement | null>;
  /** Where the pill is while it falls off the page. */
  movement: RefObject<FilterMovement | undefined>;
}

/** The strip at the lower edge of the page, behind the pill and its card. */
export function FilterFade({ root, movement }: FilterFadeProps) {
  const strip = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const its = strip.current;
    const paint = field.current;
    const own = root.current;
    return its && paint && own ? fade(its, paint, own, movement) : undefined;
  }, [root, movement]);

  return (
    <div className="nk-fp__fade" ref={strip} aria-hidden="true">
      <canvas className="nk-fp__fade-ground" ref={field} aria-hidden="true" />
    </div>
  );
}

/** Keeps the strip filled with what lies behind the page, as strongly as it fades now. Answers how to stop. */
function fade(its: HTMLDivElement, paint: HTMLCanvasElement, own: HTMLElement, movement: RefObject<FilterMovement | undefined>): () => void {
  let ink: CanvasRenderingContext2D | null = null;
  try {
    ink = paint.getContext('2d');
  } catch {
    ink = null;
  }
  // Without a canvas that can draw there is no strip at all.
  if (!ink) {
    its.style.display = 'none';
    return () => {};
  }
  const forced = typeof window.matchMedia === 'function' ? window.matchMedia('(forced-colors: active)') : undefined;
  const page = pageAround(own);
  const hears: EventTarget = page === document.scrollingElement ? window : page;
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(() => remeasure()) : undefined;
  let behind: Behind | undefined;
  let stopGround: (() => void) | undefined;
  let watched: HTMLCanvasElement | undefined;
  /** How much of the pill stands at the lower edge: 1 while it does, and 0 when it has fallen off the page. */
  let stands = 1;
  let strength = 0;

  /** Copies the part of the ground that lies behind the strip, and fades it away towards its top. */
  function copy(from: HTMLCanvasElement): void {
    if (!ink) return;
    const [area, whole] = [its.getBoundingClientRect(), from.getBoundingClientRect()];
    if (!(area.width > 0 && area.height > 0 && whole.width > 0 && whole.height > 0)) return;
    const [across, down] = [from.width / whole.width, from.height / whole.height];
    const [wide, high] = [Math.max(1, Math.round(area.width * across)), Math.max(1, Math.round(area.height * down))];
    if (paint.width !== wide) paint.width = wide;
    if (paint.height !== high) paint.height = high;
    // Counted from the lower edge, so that the lowest row of the strip is the row that the ground has at that place.
    const left = Math.round((area.left - whole.left) * across);
    const top = from.height - Math.round((whole.bottom - area.bottom) * down) - high;
    const [x0, x1] = [Math.max(0, left), Math.min(from.width, left + wide)];
    const [y0, y1] = [Math.max(0, top), Math.min(from.height, top + high)];
    ink.clearRect(0, 0, wide, high);
    if (x1 > x0 && y1 > y0) ink.drawImage(from, x0, y0, x1 - x0, y1 - y0, x0 - left, y0 - top, x1 - x0, y1 - y0);
    ink.globalCompositeOperation = 'destination-in';
    const fadeUp = ink.createLinearGradient(0, 0, 0, high);
    fadeUp.addColorStop(0, 'transparent');
    fadeUp.addColorStop(1, 'black');
    ink.fillStyle = fadeUp;
    ink.fillRect(0, 0, wide, high);
    ink.globalCompositeOperation = 'source-over';
  }

  /** Keeps an eye on the size of the ground that is copied now. */
  function watch(canvas: HTMLCanvasElement | undefined): void {
    if (watched === canvas) return;
    if (watched) sizes?.unobserve(watched);
    watched = canvas;
    if (watched) sizes?.observe(watched);
  }

  /** Puts what lies behind the page into the strip, when there is something to fade. */
  function show(): void {
    stopGround?.();
    stopGround = undefined;
    if (forced?.matches) {
      its.style.display = 'none';
      return;
    }
    its.style.display = '';
    if (strength <= 0) return;
    behind = behindOf(own);
    if (behind.kind === 'color') {
      watch(undefined);
      paint.style.display = 'none';
      its.style.background = `linear-gradient(to bottom, transparent, ${behind.color})`;
      return;
    }
    its.style.background = 'none';
    paint.style.display = '';
    const from = behind.canvas;
    watch(from);
    stopGround = hearGround(from, () => {
      if (strength > 0) copy(from);
    });
    copy(from);
  }

  /** Says how strongly the strip shows now. With nothing to show, nothing is copied. */
  function settle(): void {
    const rest = page.scrollHeight - page.clientHeight - page.scrollTop;
    const next = fadeStrength(rest, stands, its.getBoundingClientRect().height);
    if (next === strength) return;
    const was = strength;
    strength = next;
    its.style.opacity = next.toFixed(3);
    if (was === 0 && next > 0) show();
  }

  /** The page, the window or a box around the filter has changed size. */
  function remeasure(): void {
    const was = strength;
    settle();
    if (strength > 0 && was === strength) show();
  }

  const onScroll = (): void => settle();
  const onResize = (): void => remeasure();
  // In forced colors there is no strip, and when they are over it comes back.
  const onForced = (): void => {
    show();
    remeasure();
  };
  const stopMove = movement.current?.hear((fallen) => {
    stands = 1 - Math.min(1, Math.max(0, fallen / FALLEN));
    settle();
  });
  hears.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  forced?.addEventListener('change', onForced);
  sizes?.observe(its);
  remeasure();
  return () => {
    stopMove?.();
    stopGround?.();
    sizes?.disconnect();
    hears.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    forced?.removeEventListener('change', onForced);
  };
}

/** Nothing of an app goes in here: it only shows what lies behind the page. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;
