// What only a browser can tell about the two small graphs: whether every number and every name has its room, what a click hits, and when the peaks move.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { GraphsGiven } from './graphs';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('graphs.tsx')));
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => scrollTo(0, 0));
});
/** Two pictures later, the line has heard how wide it is. */
const show = (next: GraphsGiven): Promise<void> =>
  page.evaluate(async (given) => {
    (globalThis as unknown as { put: (next: GraphsGiven) => void }).put(given);
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  }, next);
const opened = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as { opened: () => string[] }).opened());
/** How high the first peak is right now. */
const high = (): Promise<number> =>
  page.evaluate(() => {
    const ys = [...document.querySelector('.nk-pkc__line path')!.getAttribute('d')!.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => Number(y));
    return ys[0]! - Math.min(...ys);
  });

const named = (values: number[], name = (i: number): string => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'][i % 10]!) => values.map((value, i) => ({ id: `${i}`, label: name(i), value }));
const MANY: Record<string, GraphsGiven['peaks']> = {
  'a few': named([4, 41, 93, 32, 11], (i) => ['Urgent', 'High', 'Medium', 'Low', 'None'][i]!),
  'nearly the same': named([1380, 1440, 1441, 1390, 1200, 1401, 1395]),
  'the largest at the edge': named([98765, 3, 2]),
  'a thousand times as large': named([5, 5000, 0, 12]),
  'long names': named([5, 9, 7, 3], (i) => ['Internationalization', 'In progress', 'Waits for somebody', 'Low'][i]!),
  ten: named([10, 200, 30, 400, 50, 600, 70, 800, 90, 1000]),
  thirty: named(Array.from({ length: 30 }, (_, i) => (i === 29 ? 123456 : i * 40)), (i) => `${i + 1} December`),
};

test.each(Object.keys(MANY))('every number and every name has its room: %s', async (which) => {
  for (const wide of [160, 224, 395, 760]) {
    await show({ wide, peaks: MANY[which]! });
    const { numbers, touch, over, names } = await page.evaluate(() => {
      const box = document.querySelector('.nk-pkc')!.getBoundingClientRect();
      const boxes = (selector: string): DOMRect[] =>
        [...document.querySelectorAll<HTMLElement>(selector)].filter((one) => getComputedStyle(one).visibility !== 'hidden').flatMap((one) => {
          const range = document.createRange();
          range.selectNodeContents(one);
          return [...range.getClientRects()];
        });
      const [numbers, names] = [boxes('.nk-pkc__value'), boxes('.nk-pkc__names > span')];
      const all = [...numbers, ...names];
      const touch = all.filter((a, i) => all.some((b, k) => k > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length;
      return { numbers: numbers.length, names: document.querySelectorAll('.nk-pkc__names > span').length, touch, over: all.filter((one) => one.left < box.left - 1 || one.right > box.right + 1).length };
    });
    const count = MANY[which]!.length;
    expect({ touch, over, names }, `${wide}`).toEqual({ touch: 0, over: 0, names: count > 10 ? 2 : count });
    expect([1, count]).toContain(numbers);
    // With a lot of room, all of them are there.
    if (wide === 760 && count <= 10) expect(numbers).toBe(count);
  }
});

test('a click hits a row or a peak wherever somebody clicks, also between two of them', async () => {
  await show({ wide: 224, bars: MANY['a few']!, opens: true });
  const list = (await page.locator('.nk-bl__rows').boundingBox())!;
  const missed = await page.evaluate(({ x, y, height }) => Array.from({ length: Math.floor(height) }, (_, i) => document.elementFromPoint(x + 80, y + i)).filter((one) => !one?.closest('button')).length, list);
  expect(missed).toBe(0);
  await page.mouse.click(list.x + 80, list.y + list.height + 4);
  expect(await opened()).toEqual(['4']);

  await show({ wide: 224, peaks: MANY['a few']!, opens: true });
  const box = (await page.locator('.nk-pkc').boundingBox())!;
  for (const [i, y] of [[0, 3], [2, box.height / 2], [4, box.height - 3]] as const) await page.mouse.click(box.x + (i + 0.5) * (box.width / 5), box.y + y);
  expect(await opened()).toEqual(['0', '2', '4']);
});

test('with the keyboard, the ring stands around the whole row and around the whole room of a peak', async () => {
  await show({ wide: 224, bars: MANY['a few']!, peaks: MANY['a few']!, opens: true });
  // From the beginning of the page on, wherever the last click was.
  await page.evaluate(() => {
    document.body.tabIndex = -1;
    document.body.focus();
  });
  await page.keyboard.press('Tab');
  const ring = (pseudo?: string): Promise<string> => page.evaluate((what) => getComputedStyle(document.activeElement!, what).outlineStyle, pseudo);
  expect([await page.evaluate(() => document.activeElement!.className), await ring('::before')]).toEqual(['nk-bl__row', 'solid']);
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  expect([await page.evaluate(() => document.activeElement!.getAttribute('aria-label')), await ring()]).toEqual(['Urgent: 4', 'solid']);
});

test('the peaks rise as soon as somebody sees their line, and a value that changes moves', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const way = (): Promise<number[]> =>
    page.evaluate(async () => {
      const seen: number[] = [];
      const from = performance.now();
      while (performance.now() - from < 900) {
        const ys = [...document.querySelector('.nk-pkc__line path')!.getAttribute('d')!.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => Number(y));
        seen.push(ys[0]! - Math.min(...ys));
        await new Promise(requestAnimationFrame);
      }
      return seen;
    });
  // Only the bars at first, so the line is a new one.
  await show({ wide: 224, down: 2000, bars: [] });
  await show({ wide: 224, down: 2000, peaks: named([50, 100]) });
  // Not yet when only their tips would be there.
  for (const seen of [0, 100]) {
    await page.evaluate((pixels) => scrollBy(0, document.querySelector('.nk-pkc__line')!.getBoundingClientRect().top + pixels - innerHeight), seen);
    await page.waitForTimeout(300);
    expect(await high(), `${seen}`).toBe(0);
  }
  await page.evaluate(() => scrollBy(0, 40));
  const rises = await way();
  expect([rises[0]! < 20, rises.filter((one) => one > 10 && one < 100).length > 3, Math.round(rises.at(-1)!)]).toEqual([true, true, 114]);
  await show({ wide: 224, down: 2000, peaks: named([50, 100]).map((one) => ({ ...one, value: one.value * 10 })), height: 80 });
  // Another height of the whole drawing is no value, so it is simply there.
  expect(Math.round(await high())).toBe(62);
  await show({ wide: 224, down: 2000, peaks: named([0, 0]), height: 80 });
  const falls = await way();
  expect([falls.filter((one) => one > 5 && one < 55).length > 3, falls.at(-1)]).toEqual([true, 0]);
});

test('without motion they simply stand there, also far below', async () => {
  await show({ wide: 224, bars: [] });
  await show({ wide: 224, down: 3000, peaks: named([50, 100]) });
  expect(Math.round(await high())).toBe(114);
});
