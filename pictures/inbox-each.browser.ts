// A row for several messages, in a real browser: what stays below a finger while something above it comes, folds up or unfolds, and how the line rises.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('inbox-each.tsx', [], { viewport: { width: 600, height: 800 } })));
afterAll(() => close());

interface Shown {
  hours: number[];
  fresh?: number;
  turn?: number;
}
interface OnPage {
  show: (next: Shown) => void;
  film: (find: string) => Promise<(number | undefined)[]>;
  opened: string[];
}
const FIFTEEN = [0.1, 1.2, 1.7, 3.2, 5.4, 9.1, 9.3, 9.6, 12.5, 13.1, 13.4, 15.2, 20.1, 20.6, 23.9];
const show = (next: Shown): Promise<void> => page.evaluate((to) => (globalThis as unknown as OnPage).show(to), next);
const rest = (find = '.nk-ibr__head') => page.evaluate((one) => (globalThis as unknown as OnPage).film(one), find);
/** Does something, and says how far something else has moved meanwhile, at most. */
async function during(find: string, does: () => Promise<unknown>): Promise<number> {
  const before = await page.locator(find).evaluate((one) => one.getBoundingClientRect().top);
  const film = rest(find);
  await does();
  return Math.max(...(await film).map((top) => Math.abs((top ?? Infinity) - before)));
}
const line = (i: number) => page.locator('.nk-ibe__one:not([inert]) .nk-ibe__name', { hasText: new RegExp(`^Report ${i}$`) });
const names = (): Promise<string[]> => page.locator('.nk-ibe__one:not([inert]) .nk-ibe__name').allTextContents();
const peak = (): Promise<number> => page.locator('.nk-ibe__line svg').evaluate((svg) => 42 - Math.min(...[...svg.querySelectorAll('path')].flatMap((path) => [...path.getAttribute('d')!.matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y)))));
/** The row is open, and all of it has come to rest. */
let turn = 0;
async function begin(hours: number[], fresh = 2): Promise<void> {
  await show({ hours, fresh, turn: ++turn });
  await page.locator('.nk-ibr__head').first().click();
  await rest();
}

beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.mouse.move(590, 790);
});

test('one opens at a time, and the line that somebody has pressed stays below the finger', async () => {
  await begin(FIFTEEN);
  await line(13).click();
  await rest();
  await page.locator('.nk-ib__scrolls').evaluate((one) => void (one.scrollTop = 150));
  // The one above it folds up meanwhile.
  expect(await during('.nk-ibe__one:nth-child(5) .nk-ibe__head', () => line(10).click())).toBeLessThanOrEqual(1);
  expect(await page.locator('.nk-ibe__head[aria-expanded="true"]').allTextContents()).toEqual(['Report 105 hours']);
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).opened)).toEqual(['reports 13', 'reports 10']);
});

test('one more comes while another one is open, and nothing below the finger moves', async () => {
  await begin(FIFTEEN);
  await page.locator('.nk-ib__scrolls').evaluate((one) => void (one.scrollTop = 100));
  await line(11).click();
  await rest();
  expect(await during('.nk-ibe__head[aria-expanded="true"]', () => show({ hours: [0, ...FIFTEEN], fresh: 3, turn }))).toBeLessThanOrEqual(1);
  expect(await names()).toEqual([15, 14, 13, 12, 11, 10, 9, 8, 7].map((i) => `Report ${i}`));
  expect(await page.locator('.nk-more').textContent()).toBe('Show all 16');
});

test('"Show all" unfolds the rest below the others, and folds it up again', async () => {
  await begin(FIFTEEN);
  expect((await names()).length).toBe(8);
  expect(await during('.nk-ibe__one:nth-child(8)', () => page.locator('.nk-more').click())).toBeLessThanOrEqual(1);
  expect((await names()).length).toBe(15);
  await page.locator('.nk-more', { hasText: 'Show less' }).click();
  await rest();
  expect((await names()).length).toBe(8);
  expect(await page.locator('.nk-ibe [style*="height"]').count()).toBe(0);
});

test('from five on there is a line, and its peaks rise out of it', async () => {
  await begin([0.1, 1, 2, 3]);
  expect(await page.locator('.nk-ibe__day').count()).toBe(0);
  await begin([3, 3, 3, 3, 3]);
  expect(await page.locator('.nk-ibe__day').count()).toBe(0);
  await show({ hours: FIFTEEN, turn: ++turn });
  await page.locator('.nk-ibr__head').first().click();
  // One picture later they have hardly begun.
  expect(await peak()).toBeLessThan(30);
  await rest();
  expect(await peak()).toBe(39);
  expect(await page.locator('.nk-ibe__cyan').count()).toBe(1);
});

test('for somebody who wants less motion, all of it is simply there', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ hours: FIFTEEN, turn: ++turn });
  await page.locator('.nk-ibr__head').first().click();
  expect(await peak()).toBe(39);
  await line(13).click();
  expect(await page.locator('.nk-ibe [style*="height"]').count()).toBe(0);
});

test('what was new stays new until somebody folds up the row', async () => {
  await begin(FIFTEEN);
  await show({ hours: FIFTEEN, fresh: 0, turn });
  expect(await page.locator('.nk-ibe__one--new').count()).toBe(2);
  for (let i = 0; i < 2; i++) {
    await page.locator('.nk-ibr__head').first().click();
    await rest();
  }
  expect(await page.locator('.nk-ibe__one--new').count()).toBe(0);
});
