/** grid.ts: the page with widgets that the tests of the grid share, and what they ask it. */
import { afterAll, beforeAll, setDefaultTimeout } from 'bun:test';
import { open } from './serve';
import type { Box, GridGiven } from './widget-grid';

export type { Box };

export let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

/** For the tests of one file: opens the page before them, and closes it afterwards. */
export function useGrid(): void {
  // Some of them hold a card several times, and a busy computer needs more than five seconds for that.
  setDefaultTimeout(30_000);
  beforeAll(async () => {
    ({ page, close } = await open('widget-grid.tsx', [], { hasTouch: true }));
    page.setDefaultTimeout(6000);
    await page.evaluate(() => (globalThis as unknown as { fonts: Promise<unknown> }).fonts);
  });
  afterAll(() => close());
}

type OnPage = { put: (next: GridGiven) => void; places: () => Record<string, Box>; order: () => string; calls: () => string[]; given: () => GridGiven; began?: WeakMap<Animation, number> | undefined };
/** Where each card is, from the corner of the grid. One that fades is "a gone", and the last place is "+". */
export const places = (): Promise<Record<string, Box>> => page.evaluate(() => (globalThis as unknown as OnPage).places());
/** All cards in the order of the page. */
export const order = (): Promise<string> => page.evaluate(() => (globalThis as unknown as OnPage).order());
/** What the app has heard since the last time. */
export const calls = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).calls());
export const lifted = (): Promise<string | undefined> => page.evaluate(() => document.querySelector('[data-lifted] .nk-wdg__title')?.textContent);

/** What the open menu offers. */
export const menu = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.nk-mn-menu[data-shown="true"] .nk-mn-item')].map((one) => one.textContent!.trim()));
export const hasMenu = (): Promise<unknown> => page.waitForSelector('.nk-mn-menu[data-shown="true"]');
export const noMenu = (): Promise<unknown> => page.waitForFunction(() => !document.querySelector('.nk-mn-menu'));
/** Whose card has the focus, and on what. */
export const focused = (): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement!;
    return `${at.closest('.nk-wg__cell')?.querySelector('.nk-wdg__title')?.textContent ?? '-'} ${at.getAttribute('aria-label') ?? at.textContent}`;
  });

/** Until nothing moves any more: no card, and nothing that comes or goes. */
export const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const comes = (): boolean => document.getAnimations().some(({ effect, playState }) => playState === 'running' && effect?.getComputedTiming().endTime !== Infinity);
    for (let still = 0; still < 4; ) {
      await new Promise((done) => requestAnimationFrame(done));
      still = document.querySelector('[data-moves], [data-new], .nk-wg__cell[inert]') || comes() ? 0 : still + 1;
    }
  });

/** Something else on the same page. It says nothing about when it is there. */
type Other = { [K in keyof GridGiven]?: GridGiven[K] | undefined };
export const change = (next: Other): Promise<void> =>
  page.evaluate((more) => {
    const all = globalThis as unknown as OnPage;
    all.put({ ...all.given(), ...more } as GridGiven);
    // While a film runs, what the browser moves by itself waits for the clock of the film.
    if (all.began) for (const one of document.getAnimations()) one.pause();
  }, next);
/** A page of its own, from the beginning and at rest. */
export async function show(next: GridGiven): Promise<void> {
  await page.setViewportSize({ width: next.wide + 80, height: (next.high ?? 700) + 40 });
  await page.mouse.move(next.wide + 70, 2);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.getElementById('page')!.scrollTop = 0;
  });
  await change({ shown: undefined, can: undefined, isDeaf: undefined, isMirrored: undefined, letters: undefined, isStill: undefined, isLast: undefined, hasTables: undefined, fails: undefined, isGone: undefined, ...next });
  await rests();
  await calls();
}

/** What somebody sees at one moment: how far the page is scrolled, and of each card its upper corner in the window, how much one sees of it, and how large it is. A card gets larger and smaller around its middle, and that moves nothing. */
export interface Picture {
  at: number;
  scrolled: number;
  cards: Record<string, { x: number; y: number; seen: number; size: number }>;
}
const look = (at: number): Promise<Picture> =>
  page.evaluate((time) => {
    const scrolled = document.getElementById('page')!.scrollTop;
    // What the browser moves by itself has a clock of its own, so it is told the time.
    const began = ((globalThis as unknown as OnPage).began ??= new WeakMap());
    for (const one of document.getAnimations()) {
      if (!began.has(one)) began.set(one, time);
      const its = time - began.get(one)!;
      if (its >= Number(one.effect?.getComputedTiming().endTime)) one.finish();
      else Object.assign(one, { currentTime: its }).pause();
    }
    const cards = [...document.querySelectorAll<HTMLElement>('.nk-wg__cell')].map((cell) => {
      const [{ left, top, width, height }, { opacity, scale }] = [cell.getBoundingClientRect(), getComputedStyle(cell)];
      return [cell.querySelector('.nk-wdg__title')?.textContent ?? '+', { x: left + (width - cell.offsetWidth) / 2, y: top + (height - cell.offsetHeight) / 2, seen: Number(opacity), size: scale === 'none' ? 1 : Number(scale) }] as const;
    });
    return { at: time, scrolled, cards: Object.fromEntries(cards) };
  }, at);
let hasClock = false;
/** One picture for each sixtieth of a second, on a clock that only runs from one to the next: so a busy computer makes the same film. The first one is from before `act`. */
export async function film(act: () => Promise<unknown>, forMs = 900): Promise<Picture[]> {
  if (!hasClock) await page.clock.install();
  hasClock = true;
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5000);
  const pictures = [await look(-1)];
  await act();
  // The browser says the size of the grid when it has drawn once.
  await page.evaluate(() => new Promise<void>((done) => new ResizeObserver(() => done()).observe(document.body)));
  for (let at = 0; at <= forMs; at += 16) {
    pictures.push(await look(at));
    await page.clock.runFor(16);
  }
  await page.evaluate(() => ((globalThis as unknown as OnPage).began = undefined));
  await page.clock.resume();
  return pictures;
}
/** The largest part of its whole way that a card goes from one picture to the next. The spring goes an eighth at most, and a jump is all of it. One that somebody pulls goes where he goes, so it can stay out of this. */
export function leap(pictures: readonly Picture[], except?: string): number {
  const far = (one: { x: number; y: number }, other: { x: number; y: number }): number => Math.hypot(one.x - other.x, one.y - other.y);
  const each = new Set(pictures.flatMap(({ cards }) => Object.keys(cards)).filter((id) => id !== except));
  return Math.max(
    ...[...each].map((id) => {
      const its = pictures.flatMap(({ cards }) => cards[id] ?? []);
      const way = Math.max(...its.map((one) => far(one, its[0]!)));
      return way < 4 ? 0 : Math.max(...its.slice(1).map((one, i) => far(one, its[i]!))) / way;
    }),
  );
}

/** The middle of something in the window. */
export async function middleOf(selector: string): Promise<[number, number]> {
  const { x, y, width, height } = (await page.locator(selector).first().boundingBox())!;
  return [x + width / 2, y + height / 2];
}
/** A point of a card in the window, a little below its number. */
export async function on(id: string): Promise<[number, number]> {
  const its = await page.evaluate((name) => {
    const card = [...document.querySelectorAll('.nk-wg__cell:not([inert])')].find((one) => one.querySelector('.nk-wdg__title')?.textContent === name)!;
    const { left, top, width } = card.getBoundingClientRect();
    return [left + width / 2, top + 150] as [number, number];
  }, id);
  return its;
}
