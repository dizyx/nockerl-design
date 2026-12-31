// What only a browser can tell about the grid of a page with widgets: that each card stands where the calculation says, and that nothing jumps when a filter takes some away.
// `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { gridRoom, placesIn, type NockerlWidgetShape } from '../packages/react/src/widgetGrid';
import { change, film, leap, order, page, places, rests, show, useGrid, type Box } from './grid';

useGrid();
const shapeOf = (id: string): NockerlWidgetShape => (id === id.toUpperCase() && id !== '+' ? 'tall' : 'square');
/** Where the calculation puts them, with the last place. A row is never lower than seven lines. */
function expected(ids: string, wide: number, high = 140, isMirrored = false): Record<string, Box> {
  const { many, gap, side } = gridRoom(wide);
  const row = Math.max(side, high);
  const all = [...ids, '+'];
  return Object.fromEntries(
    placesIn(all.map(shapeOf), many).map(({ across, down }, i): [string, Box] => {
      const x = across * (side + gap);
      return [all[i]!, [isMirrored ? wide - x - side : x, down * (row + gap), side, shapeOf(all[i]!) === 'tall' ? 2 * row + gap : row]];
    }),
  );
}
/** How far the one that is farthest away from its place is. */
function farthest(is: Record<string, Box>, should: Record<string, Box>): number {
  expect(Object.keys(is)).toEqual(Object.keys(should));
  return Math.max(...Object.entries(is).flatMap(([id, box]) => box.map((one, i) => Math.abs(one - should[id]![i]!))));
}

const PAGES = ['', 'a', 'A', 'ab', 'abC', 'aBcdEfgHijkLm', 'ABCDEFG', 'abcdefghijKLMNOPqrstuvwxyzQRSTUVWXYZ1234'];
test.each(PAGES)('each card stands where the calculation says: %s', async (widgets) => {
  for (const wide of [180, 251, 252, 387, 419, 559, 560, 631, 632, 768, 1064, 1376, 2600]) {
    await show({ wide, widgets });
    expect([wide, farthest(await places(), expected(widgets, wide)) < 0.3, await order()]).toEqual([wide, true, `${widgets}+`]);
  }
});
test('from right to left, all of it is mirrored', async () => {
  for (const wide of [419, 852]) {
    await show({ wide, widgets: 'aBcdEfg', isMirrored: true });
    expect(farthest(await places(), expected('aBcdEfg', wide, 140, true))).toBeLessThan(0.3);
  }
});
test('with letters twice as large, each row is as high as they need, and a tall card is still as high as two of them', async () => {
  for (const [wide, high] of [[419, 280], [852, 280], [560, 280]] as const) {
    await show({ wide, widgets: 'aBcdEfg', letters: 200 });
    expect(farthest(await places(), expected('aBcdEfg', wide, high))).toBeLessThan(0.3);
  }
});
test('also in the smallest squares, a table shows a short name and three numbers in full', async () => {
  for (const wide of [387, 419, 560, 632, 652, 680, 768, 848, 1152]) {
    await show({ wide, widgets: 'Abc', hasTables: true });
    const cut = await page.evaluate(() => [...document.querySelectorAll('.nk-wt__name, .nk-wt__text')].filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth).map(({ textContent }) => textContent));
    expect([wide, cut]).toEqual([wide, []]);
  }
});
test('at rest nothing is written on any card', async () => {
  await show({ wide: 852, widgets: 'aBcdEfg' });
  await change({ shown: 'abc' });
  await rests();
  await change({ shown: undefined });
  await rests();
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-wg__list, .nk-wg__cell')].map((one) => one.getAttribute('style') ?? '').join(''))).toBe('');
});

test('a filter takes some away: they fade where they are, the others glide, and nothing jumps', async () => {
  await show({ wide: 852, high: 1200, widgets: 'aBcdEfg' });
  const pictures = await film(() => change({ shown: 'adg' }));
  const [before, first] = [pictures[0]!, pictures[1]!];
  // In the first picture, everybody is still where he was.
  for (const id of 'aBcdEfg+') expect([id, Math.abs(first.cards[id]!.x - before.cards[id]!.x) < 0.2, Math.abs(first.cards[id]!.y - before.cards[id]!.y) < 0.2, first.cards[id]!.seen > 0.9]).toEqual([id, true, true, true]);
  expect(leap(pictures)).toBeLessThan(0.15);
  const half = pictures.find(({ at }) => at > 60)!.cards['B']!;
  expect([half.seen > 0.1 && half.seen < 0.9, half.size < 1 && half.size > 0.94]).toEqual([true, true]);
  // Whoever goes stays where he was, and is gone when nobody sees him any more.
  expect(Math.abs(half.x - before.cards['B']!.x)).toBeLessThan(0.2);
  const lastOne = pictures.filter(({ cards }) => 'B' in cards).at(-1)!;
  expect([lastOne.at > 150 && lastOne.at < 200, lastOne.cards['B']!.seen < 0.05]).toEqual([true, true]);
  await rests();
  expect(farthest(await places(), expected('adg', 852))).toBeLessThan(0.3);
  // And back: whoever comes grows into his place.
  const back = await film(() => change({ shown: undefined }));
  expect([back[1]!.cards['B']!.seen, Math.round(back[1]!.cards['B']!.size * 100)]).toEqual([0, 94]);
  expect(leap(back)).toBeLessThan(0.15);
  await rests();
  expect(farthest(await places(), expected('aBcdEfg', 852))).toBeLessThan(0.3);
});

test('the filter back and forth as quickly as it goes: at the end nobody is at the wrong place, and nobody is there twice', async () => {
  await show({ wide: 852, high: 1200, widgets: 'aBcdEfgHijk' });
  for (const [shown, wait] of [['adg', 40], [undefined, 10], ['BcE', 90], ['k', 60], [undefined, 170], ['aBc', 0], ['Hijk', 30], ['aBcdEfgHijk', 50], ['', 20], ['ck', 100], ['cdk', 0]] as const) {
    await change({ shown });
    await page.waitForTimeout(wait);
  }
  await rests();
  expect(farthest(await places(), expected('cdk', 852))).toBeLessThan(0.3);
  expect(await page.evaluate(() => [...document.querySelectorAll('.nk-wg__cell')].map((cell) => [getComputedStyle(cell).opacity, getComputedStyle(cell).scale]).flat())).toEqual(['1', 'none', '1', 'none', '1', 'none', '1', 'none']);
});

test.each([[false], [true]])('far down on the page, a filter that leaves two scrolls it back without a jump. Nothing is below the grid: %p', async (isLast) => {
  await show({ wide: 419, high: 700, widgets: 'aBcdEfgHijk', isLast });
  await page.evaluate(() => (document.getElementById('page')!.scrollTop = 99_999));
  const from = await page.evaluate(() => document.getElementById('page')!.scrollTop);
  expect(from).toBeGreaterThan(700);
  const pictures = await film(() => change({ shown: 'aj' }));
  expect([pictures[1]!.scrolled, pictures.at(-1)!.scrolled]).toEqual([from, 0]);
  expect(Math.max(...pictures.slice(1).map(({ scrolled }, i) => Math.abs(scrolled - pictures[i]!.scrolled)))).toBeLessThan(from / 5);
});

test('when the page gets narrower, the squares follow at once, and they glide when there is one less beside each other', async () => {
  await show({ wide: 900, widgets: 'aBcdEfg' });
  await change({ wide: 880 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect([farthest(await places(), expected('aBcdEfg', 880)) < 0.3, await page.locator('[data-moves]').count()]).toEqual([true, 0]);
  expect(leap(await film(() => change({ wide: 840 })))).toBeLessThan(0.15);
  await rests();
  expect(farthest(await places(), expected('aBcdEfg', 840))).toBeLessThan(0.3);
});

test('without motion, everything is simply there', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ wide: 852, widgets: 'aBcdEfg' });
  await change({ shown: 'adg' });
  expect(farthest(await places(), expected('adg', 852))).toBeLessThan(0.3);
  await change({ shown: undefined });
  expect(farthest(await places(), expected('aBcdEfg', 852))).toBeLessThan(0.3);
  await page.emulateMedia({ reducedMotion: null });
});

test('the last place goes and comes like a card', async () => {
  await show({ wide: 852, widgets: 'ab' });
  await change({ can: 'or' });
  expect(Object.keys(await places())).toEqual(['a', 'b', '+ gone']);
  await rests();
  expect(Object.keys(await places())).toEqual(['a', 'b']);
  await change({ can: 'ora' });
  await rests();
  expect(farthest(await places(), expected('ab', 852))).toBeLessThan(0.3);
});

test('one that falls over says so in its place, and all others stay', async () => {
  await show({ wide: 852, widgets: 'aBcd', fails: 'B' });
  const wrong = page.locator('.nk-wg__cell', { hasText: 'Could not load.' });
  expect([await wrong.count(), await order(), farthest(await places(), expected('aBcd', 852)) < 0.3]).toEqual([1, 'aBcd+', true]);
  await wrong.getByRole('button', { name: 'Try again' }).click();
  expect(await wrong.count()).toBe(1);
  await change({ fails: undefined });
  await wrong.getByRole('button', { name: 'Try again' }).click();
  expect([await wrong.count(), await order()]).toEqual([0, 'aBcd+']);
});

test('a list with the same widget twice shows it once', async () => {
  await show({ wide: 852, widgets: 'abaca' });
  expect(farthest(await places(), expected('abc', 852))).toBeLessThan(0.3);
});
