/**
 * box.ts: what the tests of the message box have in common. Their page is running.tsx, and each of them has it for itself.
 */
import { afterAll, afterEach, beforeAll, beforeEach } from 'bun:test';
import type { Given } from './running';
import { open } from './serve';

/** A narrow phone. */
export const PHONE = { width: 411, height: 900 };
export let page: Awaited<ReturnType<typeof open>>['page'];

/** Opens the page for the tests of this file. Without motion, so whatever changes is at its end at once. `hold` brings it back. */
export function useBox(): void {
  let close: () => Promise<void>;
  beforeAll(async () => {
    ({ page, close } = await open('running.tsx', [], { viewport: PHONE }));
    await page.clock.install();
  });
  afterAll(() => close());
  beforeEach(async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(PHONE);
  });
  afterEach(() => page.clock.resume());
}

export type OnPage = { show: (given?: Given, text?: string) => Promise<void>; change: (given: Given) => Promise<void>; drawn: () => Promise<void>; called: string[] };
export const show = (given?: Given, text = ''): Promise<void> => page.evaluate(([one, words]) => (globalThis as unknown as OnPage).show(one, words), [given, text] as const);
export const change = (given: Given): Promise<void> => page.evaluate((one) => (globalThis as unknown as OnPage).change(one), given);
export const drawn = (): Promise<void> => page.evaluate(() => (globalThis as unknown as OnPage).drawn());
export const called = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).called);
/** Clicks on a tag. */
export const click = (tag = 'running'): Promise<void> => page.locator(`.nk-ci-tag[data-tag=${tag}]`).click();
export const count = (selector: string): Promise<number> => page.locator(selector).count();
export const boxOf = async (selector: string): Promise<{ x: number; y: number; width: number; height: number }> => (await page.locator(selector).first().boundingBox())!;

export const job = (id: string, more: Partial<Given['jobs'][number]> = {}): Given['jobs'][number] => ({ id, line: `Job ${id}`, time: '4m 12s', stops: true, ...more });
export const TWO: Given = { line: '2 running', time: '3:30 PM', jobs: [job('a'), job('b')] };

/** From now on, the clock of the page only goes on when a test says so, and nobody has anything against motion. */
export const hold = async (): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
};
/** What one sees in so many pictures of the screen, one after the other. */
export const pictures = async (howMany: number): Promise<{ above: number; chip: number; row: number; tag: number; list: number; slot: number }[]> => {
  const all = [];
  for (let i = 0; i < howMany; i++) {
    await page.clock.runFor(16);
    all.push(
      await page.evaluate(() => {
        const top = (selector: string): number => document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
        const row = top('.nk-ci-line');
        const tag = document.querySelector('.nk-ci-tag')?.getBoundingClientRect();
        const slot = document.querySelector('.nk-ci-line__slot')?.getBoundingClientRect();
        const chip = document.querySelector('.nk-ci-host__ctx')?.getBoundingClientRect();
        return { above: top('.nk-msg'), chip: chip ? row - chip.bottom : 0, row, tag: tag ? row - tag.top - tag.height / 2 : 0, list: row - top('.nk-ci-line__list'), slot: slot ? row - slot.bottom : 0 };
      }),
    );
  }
  return all;
};

/** All tags in this moment, from the left end of the box: where they begin and end, how high their middle stands above its upper edge, and whether the line goes through it. One that comes begins as a piece of the line. */
export type Tag = { id: string; left: number; right: number; high: number; onLine: boolean; isPiece: boolean };
export const tags = (): Promise<Tag[]> =>
  page.evaluate(() => {
    const box = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
    const edge = document.querySelector<SVGPathElement>('.nk-ci-line__edge');
    return [...document.querySelectorAll('.nk-ci-tag')].map((tag) => {
      const at = tag.getBoundingClientRect();
      const [left, right, high] = [at.left - box.left, at.right - box.left, box.top - (at.top + at.bottom) / 2];
      // The middle of the line lies three quarters of a pixel below its upper edge. A tag that comes begins there, and at the end its own middle lies on that edge.
      const onLine = edge ? [0, 0.4, 0.75].some((below) => edge.isPointInStroke(new DOMPoint((left + right) / 2, below - high))) : Math.abs(high) < 1;
      return { id: tag.getAttribute('data-tag')!, left, right, high, onLine, isPiece: at.height < 6 };
    });
  });
/** What `look` finds in so many pictures of the screen, one after the other. */
export async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < howMany; i++) {
    await page.clock.runFor(16);
    all.push(await look());
  }
  return all;
}
export const of = (id: string) => (all: Tag[]) => all.find((tag) => tag.id === id)!;
