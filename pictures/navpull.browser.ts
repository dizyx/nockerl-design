// The line of an app that somebody pulls, with a mouse and with a finger: to another project, to all names, and back. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { Shown } from './navline';
import { open } from './serve';

setDefaultTimeout(20_000);
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('navline.tsx', [], { hasTouch: true })));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown = { moves: true, closes: true, adds: true }, width = 800, height = 800, dir = 'ltr'): Promise<void> {
  await page.mouse.move(width - 1, height - 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((way) => void (document.documentElement.dir = way), dir);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
  await heard();
}
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const look = (): string => [...document.querySelectorAll<HTMLElement>('.nk-nl__edge, .nk-nl__signs *, .nk-nn__row, .nk-nn__row *')].map((one) => `${one.getAttribute('d')}${one.style.cssText}`).join('') + document.querySelectorAll('.nk-np__page').length;
    for (let still = 0, before = ''; still < 6; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });
/** The points of the line: how far from the side and from the top. */
const edge = (): Promise<[number, number][]> =>
  page.evaluate(() => document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/-?[\d.]+ -?[\d.]+/g)!.map((one) => one.split(' ').map(Number) as [number, number]));
/** Its tip: the point that is farthest away from the side, or from the top. A sharp line stands half a pixel farther away. */
const tip = async (isSide = true): Promise<number[]> => (await edge()).reduce((far, one) => (one[isSide ? 0 : 1] > far[isSide ? 0 : 1] ? one : far)).map((one) => Math.round(one - 0.1));
/** Every name that one can see at the side, with its size in pixels and whether it is cyan. */
const names = (): Promise<Record<string, [number, boolean]>> =>
  page.evaluate(() => {
    const isSeen = getComputedStyle(document.querySelector('[data-part="names"]')!).visibility === 'visible';
    const cyan = getComputedStyle(document.querySelector('.nk-nl__edge')!).stroke;
    return Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>('[data-row]')].filter(() => isSeen).map((row) => {
        const name = row.querySelector('b')!;
        const size = parseFloat(getComputedStyle(name).fontSize) * (name.getBoundingClientRect().height / name.offsetHeight);
        return [row.dataset['row']!, [Math.round(size * 10) / 10, getComputedStyle(name).color === cyan]];
      }),
    );
  });
async function pull(from: [number, number], to: [number, number], steps = 8): Promise<void> {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps });
  await rests();
}

test('the tip of the line is where the mouse is, and the names come with it', async () => {
  await show();
  await pull([44, 300], [260, 232]);
  expect(await tip()).toEqual([260, 232]);
  const { weather, voice, pond, seeds } = await names();
  expect(weather![1]).toBe(true);
  expect(weather![0]).toBeGreaterThan(31);
  expect([voice![1], pond![1]]).toEqual([false, false]);
  expect(voice![0]).toBeLessThan(23);
  expect(seeds![0]).toBe(16);
  await page.mouse.up();
  await rests();
  expect(await heard()).toEqual(['opens weather']);
  expect(await tip()).toEqual([71, 228]);
});
