// What scrolls up and down stays still sideways. As soon as something in a box reaches beyond its side, a browser lets a finger move all of it there, too: once a
// whole list of tasks went to and fro by 8 pixels. Every scene of the pictures, in every width. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Scene } from './scene';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('reset.tsx')));
afterAll(() => close());

type OnPage = { scenes: Pick<Scene, 'name' | 'widths' | 'high' | 'waitFor'>[]; show: (name: string, theme: string) => Promise<void> };

/** Whoever wants to see all of a long line of code, or the last one in a row, moves it. */
const MOVES = '.nk-code__scroll, .nk-scb__scroll, .nk-tb__list';

test('what scrolls up and down stays still sideways, and no size is missing', async () => {
  const moves = new Set<string>();
  const unknown = new Set<string>();
  let boxes = 0;
  for (const { name, widths, high = 800, waitFor } of await page.evaluate(() => (globalThis as unknown as OnPage).scenes)) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: high });
      await page.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark'), name);
      if (waitFor) await page.waitForSelector(waitFor);
      const found = await page.evaluate((meant) => {
        // Whatever says that it scrolls one way may scroll the other way as well, unless it says no to that.
        const all = [...document.body.querySelectorAll('*')].filter((one) => {
          const { overflowX, overflowY } = getComputedStyle(one);
          return [overflowX, overflowY].every((way) => /auto|scroll/.test(way)) && !one.matches(meant);
        });
        // A size that nobody knows yet is left out. As `undefinedpx` the browser would have to read it, and everybody who looks at the page with its tools finds it.
        const missing = [...document.body.querySelectorAll('[style*="undefined"], [style*="NaN"]')].map((one) => `${one.className}: ${one.getAttribute('style')}`);
        return { missing, many: all.length, moving: all.filter((one) => one.scrollWidth > one.clientWidth).map((one) => `${one.className} by ${one.scrollWidth - one.clientWidth}`) };
      }, MOVES);
      boxes += found.many;
      for (const one of found.moving) moves.add(`${name} ${width}: ${one}`);
      for (const one of found.missing) unknown.add(`${name} ${width}: ${one}`);
    }
  }
  expect(boxes).toBeGreaterThan(40);
  expect([...moves]).toEqual([]);
  expect([...unknown]).toEqual([]);
}, 120_000);
