// The cards of a page get fainter towards the filter: the strip does what a mask would do, it is never late, and where nothing fades it is not there.
// `bun run pictures:browser`.
import { expect, setDefaultTimeout, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';
import type { Shown } from './filter-fade';
import { open } from './serve';

setDefaultTimeout(120_000);

/** What the camera of the pictures is given as well, so that two pictures of the same page show the same. */
const CAMERA = ['--disable-partial-raster'];

type OnPage = { show: (what: Shown, theme: 'dark' | 'light') => Promise<void>; change: (what: Shown) => void; wave: () => void };
type Screen = Awaited<ReturnType<typeof open>>['page'];

const TONES = ['dark', 'light'] as const;
const SIZES = [[443, 970], [1280, 800]] as const;

/** Draws the page from the beginning, in a theme. */
const show = (page: Screen, what: Shown, theme: (typeof TONES)[number]): Promise<void> =>
  page.evaluate(([one, tone]) => (globalThis as unknown as OnPage).show(one as Shown, tone as 'dark' | 'light'), [what, theme] as const);

/** How strongly the strip shows, or that it is not there at all. */
const strength = (page: Screen): Promise<string> =>
  page.evaluate(() => {
    const { display, opacity } = getComputedStyle(document.querySelector('.nk-fp__fade')!);
    return display === 'none' ? display : opacity;
  });

/** Scrolls the page to its middle, and takes the pill and its card out of the way: what is compared is the cards only. */
const middle = (page: Screen): Promise<void> =>
  page.evaluate(() => {
    const its = document.querySelector('.nk-np__page')!;
    its.scrollTop = Math.round((its.scrollHeight - its.clientHeight) / 2);
    for (const one of document.querySelectorAll<HTMLElement>('.nk-fp__box, .nk-fp__still')) one.style.visibility = 'hidden';
  });

/** The mask of the approved picture: whole until 150 above the lower edge, and nothing at the edge itself. */
const mask = (page: Screen): Promise<void> =>
  page.evaluate(() => {
    (document.querySelector('.nk-fp__fade') as HTMLElement).style.display = 'none';
    (document.querySelector('.nk-np__page') as HTMLElement).style.maskImage = 'linear-gradient(to bottom, #000 calc(100% - 150px), transparent 100%)';
  });

/** How far the two pictures are apart: how many pixels are more than 3 of 255 apart, and the largest difference of all. */
function apart(one: PNG, other: PNG): { changed: number; most: number } {
  let most = 0;
  for (let i = 0; i < one.width * one.height; i++) for (let color = 0; color < 3; color++) most = Math.max(most, Math.abs(one.data[i * 4 + color]! - other.data[i * 4 + color]!));
  return { changed: compare(one, other).changed, most };
}

/** The two pictures of one page: one with the strip, and one with a mask on the cards instead. */
async function both(page: Screen): Promise<{ changed: number; most: number }> {
  await middle(page);
  await page.waitForTimeout(120);
  const withStrip = PNG.sync.read(await page.screenshot());
  await mask(page);
  await page.waitForTimeout(120);
  return apart(withStrip, PNG.sync.read(await page.screenshot()));
}

async function two(page: Screen, what: Shown, theme: (typeof TONES)[number], width: number, height: number): Promise<{ changed: number; most: number }> {
  await page.setViewportSize({ width, height });
  await show(page, what, theme);
  return both(page);
}

/** A mask puts the page into a layer of its own, and in one the browser draws letters with another smoothing. So both pictures get one. */
const ownLayer = (page: Screen): Promise<void> => page.evaluate(() => void ((document.querySelector('.nk-np__page') as HTMLElement).style.willChange = 'transform'));

test('the strip looks like the mask of his drawing, in both themes and at both sizes', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    for (const [width, height] of SIZES) {
      for (const theme of TONES) {
        const { changed, most } = await two(page, {}, theme, width, height);
        expect([width, height, theme, changed, most <= 3]).toEqual([width, height, theme, 0, true]);
      }
    }
  } finally {
    await close();
  }
}, 120_000);

test('and with the same at twice the pixels', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA, { deviceScaleFactor: 2 });
  try {
    for (const theme of TONES) {
      const { changed, most } = await two(page, {}, theme, 443, 970);
      expect([theme, changed, most <= 3]).toEqual([theme, 0, true]);
    }
  } finally {
    await close();
  }
}, 120_000);

test('where the page has a colour of its own instead of a ground, it looks like the mask, too', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    await page.setViewportSize({ width: 443, height: 970 });
    for (const theme of TONES) {
      await show(page, { isPlain: true }, theme);
      await ownLayer(page);
      const { changed, most } = await both(page);
      expect([theme, changed, most <= 3]).toEqual([theme, 0, true]);
    }
  } finally {
    await close();
  }
}, 120_000);

test('another theme: the strip has the new colour at once, on a ground and on a colour', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    await page.setViewportSize({ width: 443, height: 970 });
    for (const isPlain of [false, true]) {
      await show(page, { isPlain }, 'light');
      await ownLayer(page);
      await page.evaluate(() => void (document.documentElement.dataset['theme'] = 'dark'));
      // Some signs on the cards take a moment to change their colour.
      await page.waitForTimeout(600);
      const { changed, most } = await both(page);
      expect([isPlain, changed, most <= 3]).toEqual([isPlain, 0, true]);
    }
  } finally {
    await close();
  }
}, 120_000);

test('fewer cards on the page, or cards that grow by themselves, and nobody has scrolled: it is as strong as it should be now', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    await page.setViewportSize({ width: 443, height: 970 });
    await show(page, {}, 'dark');
    const seen = [await strength(page)];
    await page.evaluate(() => (globalThis as unknown as OnPage).change({ cards: 2 }));
    await page.waitForTimeout(600);
    seen.push(await strength(page));
    // Something in a card has arrived late, and the number in the pill is still the same.
    for (const high of ['1800px', '']) {
      await page.evaluate((most) => void ((document.querySelector('[data-cards] > div') as HTMLElement).style.minHeight = most), high);
      await page.waitForTimeout(120);
      seen.push(await strength(page));
    }
    expect(seen).toEqual(['1', '0', '1', '0']);
  } finally {
    await close();
  }
}, 60_000);

test('it is never late: right after the ground has drawn, the lowest row of the strip is the row of the ground at that place', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    await page.setViewportSize({ width: 443, height: 970 });
    await show(page, { moves: true }, 'dark');
    await page.waitForTimeout(300);
    await middle(page);
    // A wave through the ground, so that its lowest row moves a lot between two pictures.
    await page.evaluate(() => (globalThis as unknown as OnPage).wave());
    const found = await page.evaluate(async () => {
      const [ground, strip] = [document.querySelector<HTMLCanvasElement>('.nk-nl > .nk-fb--bare > canvas')!, document.querySelector<HTMLCanvasElement>('.nk-fp__fade canvas')!];
      const ink = strip.getContext('2d')!;
      const scratch = document.createElement('canvas');
      const line = scratch.getContext('2d')!;
      const [area, all] = [strip.getBoundingClientRect(), ground.getBoundingClientRect()];
      const [across, down] = [ground.width / all.width, ground.height / all.height];
      const [wide, left] = [strip.width, Math.round((area.left - all.left) * across)];
      const row = ground.height - 1 - Math.round((all.bottom - area.bottom) * down);
      scratch.width = wide;
      scratch.height = 1;
      let [bad, moved, most] = [0, 0, 0];
      let before: number[] | undefined;
      for (let i = 0; i < 60; i++) {
        await new Promise((done) => requestAnimationFrame(done));
        line.drawImage(ground, left, row, wide, 1, 0, 0, wide, 1);
        const theirs = [...line.getImageData(0, 0, wide, 1).data];
        const mine = [...ink.getImageData(0, strip.height - 1, wide, 1).data];
        let apart = 0;
        for (let x = 0; x < wide; x++) for (let color = 0; color < 3; color++) apart = Math.max(apart, Math.abs(theirs[x * 4 + color]! - mine[x * 4 + color]!));
        most = Math.max(most, apart);
        if (apart > 3) bad += 1;
        if (before !== undefined) {
          let step = 0;
          for (let x = 0; x < wide; x++) for (let color = 0; color < 3; color++) step = Math.max(step, Math.abs(theirs[x * 4 + color]! - before[x * 4 + color]!));
          if (step > 3) moved += 1;
        }
        before = theirs;
      }
      return { bad, moved, most };
    });
    // The strip was never behind the ground, and the ground moved enough for that to mean something.
    expect([found.bad, found.most <= 3, found.moved > 0]).toEqual([0, true, true]);
  } finally {
    await close();
  }
}, 120_000);

test('in forced colors there is no strip, and when they are over it is back', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    await page.setViewportSize({ width: 443, height: 970 });
    await page.emulateMedia({ forcedColors: 'active' });
    await show(page, {}, 'dark');
    expect(await strength(page)).toBe('none');
    await page.emulateMedia({ forcedColors: 'none' });
    await page.waitForTimeout(200);
    expect(await strength(page)).toBe('1');
  } finally {
    await close();
  }
}, 60_000);

test('at the end of the page, with the pill fallen, and on a page that does not scroll, nothing of the strip is there', async () => {
  const { page, close } = await open('filter-fade.tsx', CAMERA);
  try {
    /** The picture with the strip, and the picture without it. */
    const without = async (): Promise<{ changed: number; most: number }> => {
      const one = PNG.sync.read(await page.screenshot());
      await page.evaluate(() => void ((document.querySelector('.nk-fp__fade') as HTMLElement).style.display = 'none'));
      await page.waitForTimeout(80);
      return apart(one, PNG.sync.read(await page.screenshot()));
    };
    for (const theme of TONES) {
      await page.setViewportSize({ width: 443, height: 970 });
      // The end of the page, where nothing of the page lies behind the pill any more.
      await show(page, {}, theme);
      await page.evaluate(() => void ((document.querySelector('.nk-np__page') as HTMLElement).scrollTop = 99_999));
      await page.waitForTimeout(150);
      expect([theme, 'end', await without()]).toEqual([theme, 'end', { changed: 0, most: 0 }]);
      // The pill has fallen off the page.
      await show(page, {}, theme);
      await page.evaluate(() => {
        const its = document.querySelector('.nk-np__page') as HTMLElement;
        its.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
        its.scrollTop = 200;
      });
      await page.waitForTimeout(900);
      expect([theme, 'fallen', await without()]).toEqual([theme, 'fallen', { changed: 0, most: 0 }]);
      // A page that does not scroll.
      await show(page, { cards: 2 }, theme);
      await page.waitForTimeout(150);
      expect([theme, 'short', await without()]).toEqual([theme, 'short', { changed: 0, most: 0 }]);
    }
  } finally {
    await close();
  }
}, 120_000);
