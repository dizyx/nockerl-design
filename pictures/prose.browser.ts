// A table that is wider than the screen of a phone. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('prose.tsx'));
  await page.setViewportSize({ width: 411, height: 900 });
});
afterAll(() => close());

const show = (columns: number): Promise<void> => page.evaluate((count) => (globalThis as unknown as { show: (columns: number) => Promise<void> }).show(count), columns);

test('a table that fits is no stop for the keyboard', async () => {
  await show(2);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('a wide one scrolls sideways with the keyboard, and the page does not', async () => {
  await show(12);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.nk-prose-table')!.scrollLeft > 0);
  const { name, wide } = await page.evaluate(() => ({ name: document.activeElement!.getAttribute('aria-label'), wide: document.documentElement.scrollWidth > innerWidth }));
  expect([name, wide]).toEqual(['Files', false]);
});
