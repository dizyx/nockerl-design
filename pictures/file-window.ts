/**
 * file-window.ts: what file.browser.ts and file-content.browser.ts have in common: the page with names of files, and what stands in the window that opens there.
 */
import { afterAll, afterEach, beforeAll, beforeEach } from 'bun:test';
import type { NockerlFileContent } from '../packages/react/src/index';
import { open } from './serve';

export let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
export const WINDOW = { width: 1000, height: 700 };
export const PHONE = { width: 443, height: 900 };

/** Opens the page for the tests of a file. */
export function withFiles(): void {
  beforeAll(async () => {
    ({ page, close } = await open('file.tsx', [], { viewport: WINDOW, hasTouch: true }));
    await page.clock.install();
  });
  afterAll(() => close());
  beforeEach(async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(WINDOW);
  });
  afterEach(async () => {
    await page.clock.resume();
    await page.mouse.move(1, 1);
  });
}

export type OnPage = { show: (late: string[], isStrict: boolean) => Promise<void>; called: string[]; code: (lines: number) => string; give: (path: string, content?: NockerlFileContent) => void; push: (height: number) => void; take: () => void };
export const show = async (late: string[] = [], isStrict = false): Promise<void> => {
  await page.evaluate(([all, strict]) => (globalThis as unknown as OnPage).show(all, strict), [late, isStrict] as const);
  await page.evaluate(() => scrollTo(0, 0));
};
export const give = (path: string, content?: NockerlFileContent): Promise<void> => page.evaluate(([where, what]) => (globalThis as unknown as OnPage).give(where, what), [path, content] as const);
/** The clock of the page only goes on when a test says so, and nobody has anything against motion. */
export const hold = async (): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
};
export const wait = (ms: number): Promise<void> => page.clock.runFor(ms);
export async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < howMany; i++) {
    await wait(16);
    all.push(await look());
  }
  return all;
}
export const name = (path: string) => page.locator('.nk-fl', { hasText: path }).first();
export const isOpen = async (): Promise<boolean> => (await page.locator('.nk-fv').count()) > 0;
export const press = (key: string): Promise<void> => page.keyboard.press(key);
export type Box = { x: number; y: number; width: number; height: number };
export const SIDES = ['x', 'y', 'width', 'height'] as const;
export const boxOf = async (selector: string): Promise<Box> => (await page.locator(selector).first().boundingBox())!;
/** Whether two boxes are the same, or nearly. */
export const near = (a: Box, b: Box, far = 0.6): boolean => SIDES.every((side) => Math.abs(a[side] - b[side]) < far);
/** Out of this box it grows. */
export const around = ({ x, y, width, height }: Box): Box => ({ x: x - 3, y: y - 3, width: width + 6, height: height + 6 });
/** The window in this moment, and how much one sees of its parts. */
export const drawn = () =>
  page.evaluate(() => {
    const seen = (part: string): number => Math.round(Number(getComputedStyle(document.querySelector(`.nk-fv__${part}`)!).opacity) * 100) / 100;
    const { x, y, width, height } = document.querySelector('.nk-fv__window')!.getBoundingClientRect();
    return { box: { x, y, width, height }, round: parseFloat(getComputedStyle(document.querySelector('.nk-fv__window')!).borderTopLeftRadius), all: seen('window'), ground: seen('ground'), edge: seen('edge'), head: seen('head'), page: seen('page'), dark: seen('dark') };
  });
export type Drawn = Awaited<ReturnType<typeof drawn>>;
/** It stands there and nothing of its way is left. */
export const THERE = { all: 1, ground: 1, edge: 0, head: 1, page: 1, dark: 1 };
/** Every picture until it is gone. */
export async function goes(): Promise<Drawn[]> {
  const all: Drawn[] = [];
  for (let i = 0; i < 80 && (await isOpen()); i++) {
    all.push(await drawn());
    await wait(16);
  }
  return all;
}
export const focused = (): Promise<string> =>
  page.evaluate(() => {
    const one = document.activeElement!;
    return `${one.getAttribute('aria-label') ?? one.textContent!.slice(0, 40)}${one.matches(':focus-visible') ? ', with its ring' : ''}`;
  });
