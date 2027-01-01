// Where the tiles of a radio group stand, and how wide the group is, in every kind of place it can be put. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  show: (where: string) => Promise<void>;
}
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('radio-tiles.tsx', [], { reducedMotion: 'reduce' }));
  await page.setViewportSize({ width: 1000, height: 800 });
});
afterAll(() => close());

/** Three tiles, the box of the group, and the far edge of the last tile, against the window. */
const place = (where: string) =>
  page.evaluate((at) => {
    const group = document.querySelector('.nk-rts')!;
    const tiles = [...document.querySelectorAll('.nk-rt')];
    const box = document.querySelector('#place')!.getBoundingClientRect();
    return {
      where: at,
      wide: Math.round(group.getBoundingClientRect().width),
      place: Math.round(box.width),
      reaches: Math.round(Math.max(...tiles.map((one) => one.getBoundingClientRect().right)) - box.left),
      apart: new Set(tiles.map((one) => Math.round(one.getBoundingClientRect().top))).size,
    };
  }, where);

test('three tiles in a grid, a flex row or a box in a cell of 337 take 337 and reach out of nothing', async () => {
  for (const where of ['grid', 'flex', 'cell']) {
    await page.evaluate((at) => (globalThis as unknown as OnPage).show(at), where);
    expect(await place(where)).toEqual({ where, wide: 337, place: 337, reaches: 337, apart: 1 });
  }
});

test('in a block of 800 the group is 800 wide, and the tiles share it', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).show('block'));
  expect(await place('block')).toEqual({ where: 'block', wide: 800, place: 800, reaches: 800, apart: 1 });
  const wide = await page.evaluate(() => [...document.querySelectorAll('.nk-rt')].map((one) => Math.round(one.getBoundingClientRect().width)));
  expect(new Set(wide).size).toBe(1);
});

test('a box that fits its content is 540 wide in a block, and 337 in 337', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).show('fit'));
  expect(await place('fit')).toEqual({ where: 'fit', wide: 540, place: 540, reaches: 540, apart: 1 });
  await page.evaluate(() => (globalThis as unknown as OnPage).show('narrow'));
  expect(await place('narrow')).toEqual({ where: 'narrow', wide: 337, place: 337, reaches: 337, apart: 1 });
});
