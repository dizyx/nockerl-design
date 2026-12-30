// What only a browser can tell about a part with little room: a long word breaks, and an icon button stays as wide as it is. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('narrow.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

type OnPage = { parts: string[]; runsOut: (name: string) => Promise<string[]>; dots: (name: string) => Promise<{ cut: number; wrong: string[] }>; widths: (sizes: number[]) => Promise<number[]> };

test('a long path breaks and never runs out of a part, or is cut off with dots', async () => {
  const names = await page.evaluate(() => (globalThis as unknown as OnPage).parts);
  const wrong: Record<string, string[]> = {};
  for (const name of names) {
    const found = await page.evaluate((one) => (globalThis as unknown as OnPage).runsOut(one), name);
    if (found.length > 0) wrong[name] = found;
  }
  expect(wrong).toEqual({});
}, 60_000);

test('the three dots of a cut line have the color of the words that they cut', async () => {
  const names = await page.evaluate(() => (globalThis as unknown as OnPage).parts);
  const wrong: Record<string, string[]> = {};
  let all = 0;
  for (const name of names) {
    const found = await page.evaluate((one) => (globalThis as unknown as OnPage).dots(one), name);
    all += found.cut;
    if (found.wrong.length > 0) wrong[name] = found.wrong;
  }
  expect(wrong).toEqual({});
  expect(all).toBeGreaterThan(20);
}, 60_000);

test('an icon button is as wide as its size, also in a row without room', async () => {
  const sizes = [28, 32, 40];
  expect(await page.evaluate((all) => (globalThis as unknown as OnPage).widths(all), sizes)).toEqual(sizes);
});
