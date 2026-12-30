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
const tip = async (isSide = true): Promise<number[]> => (await edge()).reduce((far, one) => (one[isSide ? 0 : 1] > far[isSide ? 0 : 1] ? one : far)).map((one, i) => Math.round(isSide === (i === 0) ? one - 0.1 : one));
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

test('at the open one, or at nothing, all names stay', async () => {
  await show();
  await pull([44, 200], [180, 90]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await tip(), await page.locator('.nk-nl--out').count()]).toEqual([[], [395, 84], 1]);
  // Above the page, a click beside them closes them.
  await page.mouse.click(700, 400);
  await rests();
  expect([await tip(), await page.locator('.nk-nl--out').count()]).toEqual([[71, 84], 0]);
  // Below the last sign there is nothing, so no name is large.
  await pull([44, 480], [200, 520]);
  expect(Object.values(await names()).filter(([, isCyan]) => isCyan)).toEqual([]);
  await page.mouse.up();
  await rests();
  expect(await page.locator('.nk-nl--out').count()).toBe(1);
});

test('a short pull means nothing, and neither does one that is taken back', async () => {
  await show();
  await pull([44, 228], [44 + 39, 232]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await tip(), await page.locator('.nk-nl--out').count()]).toEqual([[], [71, 84], 0]);
  await pull([44, 228], [300, 232]);
  await page.mouse.move(60, 232, { steps: 6 });
  await page.mouse.up();
  await rests();
  expect([await heard(), await tip()]).toEqual([[], [71, 84]]);
  await pull([44, 228], [300, 232]);
  await page.keyboard.press('Escape');
  await rests();
  expect(await tip()).toEqual([71, 84]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await page.locator('.nk-nl--out').count()]).toEqual([[], 0]);
});

test('whoever slides along the line stays at it, and the tip comes out by itself', async () => {
  await show();
  await pull([44, 90], [46, 276]);
  expect(await tip()).toEqual([364, 276]);
  expect((await names())['pond']![1]).toBe(true);
  await page.mouse.up();
  await rests();
  expect([await heard(), await tip()]).toEqual([['opens pond'], [71, 276]]);
  // Back at the open one, nothing has happened.
  await page.mouse.move(44, 372);
  await page.mouse.down();
  await page.mouse.move(44, 320, { steps: 4 });
  await page.mouse.move(44, 276, { steps: 4 });
  await page.mouse.up();
  await rests();
  expect([await heard(), await page.locator('.nk-nl--out').count()]).toEqual([[], 0]);
});

test('letting go at the plus brings the list with all projects', async () => {
  await show();
  const plus = await page.locator('[data-sign="nockerl:plus"]').boundingBox();
  await pull([44, 200], [200, plus!.y + 24]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await page.locator('.nk-nl__all input').count()]).toEqual([[], 1]);
  // Somebody marks what he has written there, and pushes nothing back with that.
  const base = (await tip())[0]! - 27;
  const field = (await page.locator('.nk-nl__all input').boundingBox())!;
  await pull([field.x + 120, field.y + field.height / 2], [field.x + 4, field.y + field.height / 2]);
  expect((await tip())[0]).toBe(base + 27);
  await page.mouse.up();
  await rests();
  expect(await page.locator('.nk-nl__all input').count()).toBe(1);
  // At the line it goes back, one step at a time.
  await pull([44, 500], [2, 500]);
  expect((await tip())[0]).toBe(base + 27 - 42);
  await page.mouse.up();
  await rests();
  expect([await tip(), await page.locator('.nk-nl__all input').count()]).toEqual([[71, 84], 0]);
});

/** The name in the peak across the top: what it says, how large it is, and where its middle and its upper edge are. */
const inPeak = (): Promise<[string, number, number, number] | undefined> =>
  page.evaluate(() => {
    const one = [...document.querySelectorAll<HTMLElement>('[data-in-peak] b')].find((name) => Number(name.style.opacity) > 0);
    if (!one) return undefined;
    const { x, y, width, height } = one.getBoundingClientRect();
    return [one.textContent!, Math.round((height / 38) * 32), Math.round(x + width / 2), Math.round(y)];
  });

test('across the top one name stands in the peak, and the pill of the open project is gone', async () => {
  await show(undefined, 411);
  const at = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('.nk-nl__signs > li')].map((one) => { const { x, width } = one.getBoundingClientRect(); return [one.dataset['sign']!, Math.round(x + width / 2)]; })));
  const x = at['pond']!;
  await pull([x, 27], [x + 4, 54 + 86]);
  expect(await tip(false)).toEqual([x + 4, 140]);
  expect((await inPeak())![0]).toBe('Pond');
  // It is large, and stands right above the finger.
  const [, size, middle, top] = (await inPeak())!;
  expect(size).toBeGreaterThan(28);
  expect([middle, top]).toEqual([x + 4, 64]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await inPeak(), await tip(false)]).toEqual([['opens pond'], undefined, [x, 81]]);
  // A thumb that only slides along the line has the name below it.
  await page.mouse.move(at['voice']!, 27);
  await page.mouse.down();
  await page.mouse.move(at['watering']!, 30, { steps: 6 });
  await rests();
  expect([await tip(false), (await inPeak())!.slice(0, 2)]).toEqual([[at['watering']!, 212], ['Watering', 32]]);
  await page.mouse.up();
  await rests();
  expect(await heard()).toEqual(['opens watering']);
  // At the dots, all names come.
  await pull([at['voice']!, 27], [at['nockerl:dots']!, 140]);
  expect((await inPeak())![0]).toBe('All names');
  await page.mouse.up();
  await rests();
  expect([await heard(), await page.locator('.nk-nl--out').count()]).toEqual([[], 1]);
});

test('the names can be pushed back, and stay when that was too short', async () => {
  await show({}, 1500, 800);
  expect(await tip()).toEqual([395, 84]);
  await pull([300, 500], [270, 502]);
  expect(await tip()).toEqual([365, 84]);
  await page.mouse.up();
  await rests();
  expect([await tip(), await heard()]).toEqual([[395, 84], []]);
  await pull([300, 228], [200, 232]);
  await page.mouse.up();
  await rests();
  // The page has all the room again, and nobody has clicked on the name below the mouse.
  expect([await tip(), await heard(), await page.evaluate(() => Math.round(document.querySelector('.nk-np')!.getBoundingClientRect().x))]).toEqual([[71, 84], ['in'], 76]);
});

test('with a finger it is the same, and it feels each sign that it passes', async () => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  await show(undefined, 800);
  const ticks = await page.evaluateHandle(() => {
    const all: number[] = [];
    navigator.vibrate = (time) => all.push(Number(time)) > 0;
    return all;
  });
  await touch('touchStart', [44, 90]);
  for (let i = 1; i <= 12; i++) await touch('touchMove', [44 + 14 * i, 90 + 12 * i]);
  await rests();
  expect(await tip()).toEqual([212, 234]);
  await touch('touchEnd');
  await rests();
  expect([await heard(), await tip()]).toEqual([['opens weather'], [71, 228]]);
  // One, and each of the three behind it.
  expect(await ticks.evaluate((all) => all.splice(0))).toEqual([7, 7, 7, 7]);
  // Across the top, pushed up again.
  await show(undefined, 411);
  await page.locator('[data-sign="nockerl:dots"] .nk-nl-stop').click();
  await rests();
  const [, low] = await tip(false);
  await touch('touchStart', [200, 200]);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [200, 200 - 12 * i]);
  await rests();
  expect(await tip(false)).toEqual([(await tip(false))[0]!, low! - 72]);
  await touch('touchEnd');
  await rests();
  expect([await heard(), await page.locator('.nk-nl--out').count()]).toEqual([[], 0]);
});

test('from right to left it is mirrored, and with less motion everything is there at once', async () => {
  await show(undefined, 800, 800, 'rtl');
  await pull([800 - 44, 300], [800 - 260, 232]);
  const left = (await edge()).reduce((far, one) => (one[0] < far[0] ? one : far));
  expect(left.map(Math.round)).toEqual([540, 232]);
  expect((await names())['weather']![1]).toBe(true);
  await page.mouse.up();
  await rests();
  expect(await heard()).toEqual(['opens weather']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show();
  await page.mouse.move(44, 300);
  await page.mouse.down();
  await page.mouse.move(260, 232, { steps: 4 });
  await rests();
  expect(await tip()).toEqual([260, 232]);
  await page.mouse.up();
  expect([await heard(), await tip()]).toEqual([['opens weather'], [71, 228]]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('nothing jumps: the tip comes to the finger, and the line swings back from where it was let go', async () => {
  await show();
  /** Where the tip is in each of the next pictures, and how far it goes at most in a sixtieth of a second. A busy browser draws fewer pictures. */
  const film = (): Promise<{ first: number; last: number; least: number; step: number }> =>
    page.evaluate(async () => {
      const at = (): [number, number] => document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/-?[\d.]+ -?[\d.]+/g)!.map((one) => one.split(' ').map(Number) as [number, number]).reduce((far, one) => (one[0] > far[0] ? one : far));
      const all = [at()];
      let [step, before] = [0, performance.now()];
      for (const end = before + 750; before < end; ) {
        const now = await new Promise<number>((done) => requestAnimationFrame(done));
        const [[x, y], last] = [at(), all.at(-1)!];
        step = Math.max(step, Math.hypot(x - last[0], y - last[1]) / Math.max(1, ((now - before) * 60) / 1000));
        all.push([x, y]);
        before = now;
      }
      const away = all.map(([one]) => one);
      return { first: Math.round(away[0]!), last: Math.round(away.at(-1)!), least: Math.min(...away), step };
    });
  // The peak is at the open one, far above the finger. It runs there, while the finger already pulls it.
  await page.mouse.move(44, 380);
  await page.mouse.down();
  const [comes] = await Promise.all([film(), page.mouse.move(60, 384)]);
  expect(comes.first).toBe(72);
  expect(comes.step).toBeLessThan(90);
  await page.mouse.move(240, 372, { steps: 10 });
  await rests();
  const [goes] = await Promise.all([film(), page.mouse.up()]);
  expect(goes.last).toBe(72);
  // It is a string: it swings back a little too far, and comes to rest.
  expect(goes.least).toBeLessThan(71);
  expect(goes.step).toBeLessThan(80);
});

test('with a second page, its peak makes room for the one at the finger', async () => {
  await show({ beside: 'inbox', opensBeside: true, defaultOut: false }, 1280);
  const deep = async (): Promise<number[]> => (await edge()).filter(([x]) => x > 60).map(([x]) => Math.round(x - 0.1));
  expect(await deep()).toEqual([71, 71]);
  const inbox = (await page.locator('[data-sign="inbox"]').boundingBox())!.y + 24;
  // Far away from it, both are there, and close to it only the one at the finger.
  await pull([44, 200], [110, 180]);
  expect(await deep()).toEqual([110, 71]);
  await page.mouse.move(200, inbox - 30, { steps: 6 });
  await rests();
  expect(await deep()).toEqual([200]);
  // Both pages are there already, so all names stay.
  await page.mouse.up();
  await rests();
  expect([await heard(), await page.locator('.nk-nl--out').count()]).toEqual([['out'], 1]);
});
