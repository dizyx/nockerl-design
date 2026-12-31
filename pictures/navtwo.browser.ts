// Two pages beside each other, on the line at the side of an app. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Room, Shown } from './navline';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('navline.tsx')));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[]; rooms: () => Room[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown = { opensBeside: true }, width = 1280, height = 800, dir = 'ltr'): Promise<void> {
  await page.mouse.move(width - 1, height - 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((way) => void (document.documentElement.dir = way), dir);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
  await heard();
}
/** Nothing moves any more, and whoever was on his way out is gone. */
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const comes = (): boolean => document.getAnimations().some(({ effect, playState }) => playState === 'running' && effect?.getComputedTiming().endTime !== Infinity);
    const look = (): string => (document.querySelector('.nk-np > [inert]') || comes() ? `${performance.now()}` : '') + [...document.querySelectorAll<HTMLElement>('.nk-nl__edge, .nk-nl__signs *, .nk-np')].map((one) => `${one.getAttribute('d')}${one.style.cssText}`).join('') + document.querySelectorAll('.nk-np > *').length;
    for (let still = 0, before = ''; still < 6; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });
/** Every page, and the card, with where it begins and where it ends. */
const pages = (): Promise<[string, number, number][]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.nk-np > :not(style)')].map((one): [string, number, number] => {
      const { left, right } = one.getBoundingClientRect();
      return [one.textContent!.replace('Page of ', '') || 'card', Math.round(left), Math.round(right)];
    }),
  );
/** How deep the line goes at each of its peaks, by how far from the top. */
const peaks = (): Promise<Record<string, number>> =>
  page.evaluate(() => {
    const points = document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/[\d.]+ [\d.]+/g)!.map((one) => one.split(' ').map(Number) as [number, number]);
    const base = Math.min(...points.map(([x]) => x));
    return Object.fromEntries(points.filter(([x]) => x > base + 0.5).map(([x, y]) => [Math.round(y), Math.round(x - base)]));
  });
const sign = (id: string): string => `[data-sign="${id}"] .nk-nl-stop`;

test('a second page comes from the edge of the window, and the first one makes room for it', async () => {
  await show();
  expect([await pages(), await peaks()]).toEqual([[['greenhouse', 76, 1280]], { 84: 27 }]);
  await page.locator(sign('inbox')).click();
  await page.mouse.move(900, 700);
  await rests();
  expect(await heard()).toEqual(['opens inbox']);
  // 560 wide, with 16 around it, and a peak of its own.
  expect(await pages()).toEqual([['greenhouse', 76, 688], ['card', 704, 1264], ['inbox', 704, 1264]]);
  expect(Object.values(await peaks())).toEqual([27, 27]);
  const said = await page.evaluate(() => [...document.querySelectorAll('.nk-nl__signs [aria-current]')].map((one) => one.closest<HTMLElement>('[data-sign]')!.dataset.sign));
  expect(said).toEqual(['greenhouse', 'inbox']);
  // A second click on its sign, and it is gone. Both pages can be used until then.
  await page.getByText('Page of inbox').click();
  await page.getByText('Page of greenhouse').click();
  await page.locator(sign('inbox')).click();
  await page.mouse.move(900, 700);
  await rests();
  expect(await heard()).toEqual(['clicks on inbox', 'clicks on greenhouse', 'opens inbox']);
  expect([await pages(), await peaks()]).toEqual([[['greenhouse', 76, 1280]], { 84: 27 }]);
});

test('both have their room from the first moment on, before the line is there', async () => {
  /** What each page saw as soon as it was there, and what it has now. */
  const rooms = () =>
    page.evaluate(() => {
      const all = (globalThis as unknown as OnPage).rooms();
      return [...document.querySelectorAll<HTMLElement>('.looks')].map((one) => {
        const [id, { left, top, width, height }] = [one.dataset['of']!, one.getBoundingClientRect()];
        return { first: all.find(([own]) => own === id)!, now: [id, left, top, width, height] as Room };
      });
    });
  const windows: [width: number, more?: Shown, dir?: string][] = [[1000], [1280], [1439], [1440], [1920], [1152, { defaultOut: true }], [1680, { defaultOut: false }], [1280, {}, 'rtl']];
  for (const [width, more, dir] of windows) {
    await rooms();
    await show({ beside: 'watering', ...more }, width, 800, dir);
    const [one, second] = await rooms();
    expect([width, more, one!.first]).toEqual([width, more, one!.now]);
    // The second one comes in from the side, but it is as large as it will be.
    expect([width, more, second!.first.slice(3)]).toEqual([width, more, second!.now.slice(3)]);
  }
  await show();
  await page.locator(sign('inbox')).click();
  await rests();
  const opened = (await rooms())[1]!;
  expect(opened.first.slice(3)).toEqual(opened.now.slice(3));
}, 15_000);

test('nothing jumps and nothing fades: the end of the first page and the card go together', async () => {
  await show();
  const film = (): Promise<{ times: number[]; ends: number[]; begins: number[]; faint: number }> =>
    page.evaluate(async () => {
      const [times, ends, begins]: number[][] = [[], [], []];
      let faint = 0;
      for (let i = 0; i < 40; i++) {
        const now = await new Promise<number>((done) => requestAnimationFrame(done));
        const card = document.querySelector('.nk-np__card');
        if (!card) continue;
        times!.push(now);
        ends!.push(document.querySelector('.nk-np__page')!.getBoundingClientRect().right);
        begins!.push(card.getBoundingClientRect().left);
        faint += [...document.querySelectorAll('.nk-np > :not(style)')].filter((one) => getComputedStyle(one).opacity !== '1').length;
      }
      return { times: times!, ends: ends!, begins: begins!, faint };
    });
  /**
   * How far it goes in a 60th of a second. A slow machine leaves pictures out, and then a movement goes on for up to four of them at once. What the film sees was
   * drawn in the picture before that one.
   */
  const step = (all: number[], times: number[]): number => {
    const left = times.map((time, i) => Math.min(4, Math.max(1, ((time - (times[i - 1] ?? time)) * 60) / 1000)));
    return Math.max(...all.slice(1).map((one, i) => Math.abs(one - all[i]!) / Math.max(left[i]!, left[i + 1]!)));
  };
  for (const _ of ['it comes', 'it goes']) {
    const [{ times, ends, begins, faint }] = await Promise.all([film(), page.evaluate((one) => document.querySelector<HTMLElement>(one)!.click(), sign('inbox'))]);
    expect(ends.length).toBeGreaterThan(8);
    expect([step(ends, times) < 130, faint, begins.every((begin, i) => Math.abs(begin - ends[i]! - 16) < 1)]).toEqual([true, 0, true]);
    await rests();
  }
});

test('beside the names both get narrower, and without room for two the later one stands there alone', async () => {
  await show({ opensBeside: true, beside: 'inbox', defaultOut: true });
  expect(await pages()).toEqual([['greenhouse', 400, 880], ['card', 896, 1264], ['inbox', 896, 1264]]);
  // In a window of 1100 there is room for two pages, and not for the names as well.
  await show({ opensBeside: true, beside: 'inbox', defaultOut: true }, 1100);
  expect(await pages()).toEqual([['inbox', 400, 1100]]);
  await page.mouse.click(4, 108);
  await page.mouse.move(900, 700);
  await rests();
  expect(await pages()).toEqual([['greenhouse', 76, 556], ['card', 572, 1084], ['inbox', 572, 1084]]);
  // Narrower than 1000 it is alone. Whoever goes to the other one leaves it.
  await show({ opensBeside: true, beside: 'inbox' }, 850);
  expect(await pages()).toEqual([['inbox', 76, 850]]);
  await page.locator(sign('greenhouse')).click();
  await rests();
  expect([await heard(), await pages()]).toEqual([['opens greenhouse'], [['greenhouse', 76, 850]]]);
});

test('a page keeps everything that is in it, on the card and without it', async () => {
  await show({ opensBeside: true, beside: 'inbox' });
  await page.evaluate(() => void (document.querySelector<HTMLElement & { mine?: string }>('.nk-np__page--second button')!.mine = 'yes'));
  const isMine = (): Promise<boolean> => page.evaluate(() => [...document.querySelectorAll<HTMLElement & { mine?: string }>('.nk-np button')].some((one) => one.mine === 'yes' && one.textContent === 'Page of inbox'));
  await page.setViewportSize({ width: 900, height: 800 });
  await rests();
  expect([await isMine(), await pages()]).toEqual([true, [['inbox', 76, 900]]]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await rests();
  expect([await isMine(), (await pages()).length]).toEqual([true, 3]);
});

test('another second page comes in the place of the last one, and the card stays', async () => {
  await show({ opensBeside: true, beside: 'inbox' });
  await page.locator(sign('files')).click();
  await page.mouse.move(900, 700);
  const seen = await page.evaluate(async () => {
    const all = new Set<string>();
    for (let i = 0; i < 40; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      all.add([...document.querySelectorAll('.nk-np__card, .nk-np__page--second')].map((one) => `${Math.round(one.getBoundingClientRect().width)}`).join(' '));
    }
    return [...all];
  });
  expect(seen.every((one) => /^560( 5[56]\d)*$/.test(one))).toBe(true);
  await rests();
  expect([await heard(), (await pages()).map(([what]) => what), Object.keys(await peaks()).length]).toEqual([['opens files'], ['greenhouse', 'card', 'files'], 2]);
});

test('its peak makes room when the first one comes by, and goes with its sign in another order', async () => {
  // Everything on the line is a page here, so the second one can be a project as well.
  await show({ beside: 'weather', moves: true });
  expect(await peaks()).toEqual({ 84: 27, 228: 27 });
  const lowest = page.evaluate(async () => {
    let least = Infinity;
    for (let i = 0; i < 60; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      const points = document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/[\d.]+ [\d.]+/g)!.map((one) => one.split(' ').map(Number) as [number, number]);
      least = Math.min(least, points.filter(([x]) => x > 45).length);
    }
    return least;
  });
  await page.locator('[data-sign="weather"] .nk-nl-stop').focus();
  await page.keyboard.press('Alt+ArrowDown');
  await rests();
  expect(await peaks()).toEqual({ 84: 27, 276: 27 });
  expect(await lowest).toBe(2);
});

test('when it goes, the keyboard is at its sign', async () => {
  await show({ beside: 'inbox' });
  await page.getByText('Page of inbox').focus();
  await page.evaluate(() => (globalThis as unknown as OnPage).show({ opensBeside: true, beside: 'inbox' }, true));
  await rests();
  await page.getByText('Page of inbox').focus();
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-sign="inbox"] .nk-nl-stop')!.click());
  await rests();
  expect(await page.evaluate(() => document.activeElement!.closest<HTMLElement>('[data-sign]')?.dataset.sign)).toBe('inbox');
});

test('from right to left it is mirrored, and for somebody who wants less motion it is there at once', async () => {
  await show({ opensBeside: true, beside: 'inbox' }, 1280, 800, 'rtl');
  expect(await pages()).toEqual([['greenhouse', 592, 1204], ['card', 16, 576], ['inbox', 16, 576]]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show();
  await page.locator(sign('inbox')).click();
  expect(await pages()).toEqual([['greenhouse', 76, 688], ['card', 704, 1264], ['inbox', 704, 1264]]);
  await page.locator(sign('inbox')).click();
  expect(await pages()).toEqual([['greenhouse', 76, 1280]]);
  await page.emulateMedia({ reducedMotion: null });
});
