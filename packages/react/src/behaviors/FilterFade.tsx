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
import { behindOf, fadeStrength } from '../filterFade.js';
import { FALLEN, type FilterMovement } from '../filterMovement.js';
import { hearGround, watchPaintInputs } from '../primitives/FacetedBackground.js';
import { pageAround } from './useFilterPage.js';

export interface FilterFadeProps {
  /** The filter itself. The strip goes up from it to find what lies behind the page. */
  root: RefObject<HTMLElement | null>;
  /** Where the pill is while it falls off the page. */
  movement: RefObject<FilterMovement | undefined>;
  /** Is called whenever something in the page has another size or another place. */
  placed: RefObject<(() => void) | undefined>;
}

/** The strip at the lower edge of the page, behind the pill and its card. */
export function FilterFade({ root, movement, placed }: FilterFadeProps) {
  const strip = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLCanvasElement>(null);
  useEffect(() => fade(strip.current!, field.current!, root.current!, movement, placed), [root, movement, placed]);

  return (
    <div className="nk-fp__fade" ref={strip} aria-hidden="true">
      <canvas ref={field} aria-hidden="true" />
    </div>
  );
}

/** What draws in a canvas, where there is something. */
function inkOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext('2d');
  } catch {
    return null;
  }
}

/** Copies the part of a ground that lies behind the strip, and fades it away towards its top. */
function copy(from: HTMLCanvasElement, paint: HTMLCanvasElement, ink: CanvasRenderingContext2D): void {
  const [area, whole] = [paint.getBoundingClientRect(), from.getBoundingClientRect()];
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
  const fades = ink.createLinearGradient(0, 0, 0, high);
  fades.addColorStop(0, 'transparent');
  fades.addColorStop(1, 'black');
  ink.fillStyle = fades;
  ink.fillRect(0, 0, wide, high);
  ink.globalCompositeOperation = 'source-over';
}

/** Keeps the strip filled with what lies behind the page, as strongly as it fades now. Answers how to stop. */
function fade(its: HTMLDivElement, paint: HTMLCanvasElement, own: HTMLElement, movement: RefObject<FilterMovement | undefined>, placed: RefObject<(() => void) | undefined>): () => void {
  const ink = inkOf(paint);
  // Without a canvas that can draw there is no strip at all.
  if (!ink) {
    its.style.display = 'none';
    return () => {};
  }
  const page = pageAround(own);
  const hears: EventTarget = page === document.scrollingElement ? window : page;
  let stopGround: (() => void) | undefined;
  /** How much of the pill stands at the lower edge: 1 while it does, and 0 when it has fallen off the page. */
  let stands = 1;
  let strength = 0;

  /** Puts what lies behind the page into the strip. */
  function show(): void {
    stopGround?.();
    stopGround = undefined;
    const behind = behindOf(own);
    const from = behind.kind === 'ground' ? behind.canvas : undefined;
    its.style.background = behind.kind === 'color' ? `linear-gradient(to bottom, transparent, ${behind.color})` : 'none';
    paint.style.visibility = from ? '' : 'hidden';
    if (!from) return;
    copy(from, paint, ink!);
    stopGround = hearGround(from, () => {
      if (strength > 0) copy(from, paint, ink!);
    });
  }

  /** Says how strongly the strip shows now. With nothing to show, nothing is copied. */
  function settle(): void {
    const next = fadeStrength(page.scrollHeight - page.clientHeight - page.scrollTop, stands, its.getBoundingClientRect().height);
    if (next === strength) return;
    const was = strength;
    strength = next;
    its.style.opacity = next.toFixed(3);
    if (was === 0) show();
  }

  /** Something in the page has another size or place, or what lies behind it has another color. */
  function again(): void {
    const was = strength;
    settle();
    if (was > 0 && strength > 0) show();
  }

  hears.addEventListener('scroll', settle, { passive: true });
  // Another theme, or another size. In forced colors the strip has none, and when they are over it has one again.
  const stopWatching = watchPaintInputs(paint, again);
  const stopMoving = movement.current?.hear((fallen) => {
    const now = 1 - Math.min(1, Math.max(0, fallen / FALLEN));
    if (now === stands) return;
    stands = now;
    settle();
  });
  placed.current = again;
  again();
  return () => {
    hears.removeEventListener('scroll', settle);
    stopWatching();
    stopMoving?.();
    stopGround?.();
    placed.current = undefined;
  };
}

/** Nothing of an app goes in here: it only shows what lies behind the page. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;
