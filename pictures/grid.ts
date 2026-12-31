/** grid.ts: the page with widgets that the tests of the grid share, and what they ask it. */
import { afterAll, beforeAll, setDefaultTimeout } from 'bun:test';
import { open } from './serve';
import type { GridGiven } from './widget-grid';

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

export type Box = [x: number, y: number, wide: number, high: number];
type OnPage = { put: (next: GridGiven) => void; places: () => Record<string, Box>; order: () => string; calls: () => string[]; given: () => GridGiven };
/** Where each card is, from the corner of the grid. One that fades is "a gone", and the last place is "+". */
export const places = (): Promise<Record<string, Box>> => page.evaluate(() => (globalThis as unknown as OnPage).places());
/** All cards in the order of the page. */
export const order = (): Promise<string> => page.evaluate(() => (globalThis as unknown as OnPage).order());
/** What the app has heard since the last time. */
export const calls = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).calls());
export const lifted = (): Promise<string | undefined> => page.evaluate(() => document.querySelector('[data-lifted] .nk-wdg__title')?.textContent);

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
export const change = (next: Partial<GridGiven>): Promise<void> =>
  page.evaluate((more) => {
    const all = globalThis as unknown as OnPage;
    all.put({ ...all.given(), ...more });
  }, next);
/** A page of its own, from the beginning and at rest. */
export async function show(next: GridGiven): Promise<void> {
  await page.setViewportSize({ width: next.wide + 80, height: (next.high ?? 700) + 40 });
  await page.mouse.move(next.wide + 70, 2);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.getElementById('page')!.scrollTop = 0;
  });
  await change({ shown: undefined, can: undefined, isDeaf: undefined, isMirrored: undefined, letters: undefined, isStill: undefined, fails: undefined, ...next } as GridGiven);
  await rests();
  await calls();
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
