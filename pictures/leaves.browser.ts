// Whoever goes to another page leaves no error behind: every scene of the pictures goes, and in that moment everything comes that its parts still wait for. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  scenes: { name: string; wide: number }[];
  leave: (name: string) => Promise<void>;
  faults: () => string[];
}
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('leaves.tsx'));
});
afterAll(() => close());

test('a part that has gone with its page hears nothing any more that it could not take', async () => {
  const scenes = await page.evaluate(() => (globalThis as unknown as OnPage).scenes);
  expect(scenes.length).toBeGreaterThan(100);
  for (const { name, wide } of scenes) {
    await page.setViewportSize({ width: wide, height: 900 });
    await page.evaluate((its) => (globalThis as unknown as OnPage).leave(its), name);
  }
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).faults())).toEqual([]);
}, 120_000);
