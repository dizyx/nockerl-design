// What only a browser can tell about the grid of a page with widgets: that each card stands where the calculation says, and that nothing jumps when a filter takes some away.
// `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { gridRoom, placesIn, type NockerlWidgetShape } from '../packages/react/src/widgetGrid';
import { change, order, page, places, rests, show, useGrid, type Box } from './grid';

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
test('at rest nothing is written on any card', async () => {
  await show({ wide: 852, widgets: 'aBcdEfg' });
  await change({ shown: 'abc' });
  await rests();
  await change({ shown: undefined });
  await rests();
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-wg__list, .nk-wg__cell')].map((one) => one.getAttribute('style') ?? '').join(''))).toBe('');
});

/** Changes something, and says for each picture after that where all cards are in the window, how much one sees of them, how large they are, and how far the page is scrolled. */
interface Picture {
  at: number;
  scrolled: number;
  cards: Record<string, { x: number; y: number; seen: number; size: number }>;
}
const film = (next: object, forMs = 900): Promise<Picture[]> =>
  page.evaluate(
    async ([more, long]) => {
      const all = globalThis as unknown as { put: (next: unknown) => void; given: () => object };
      const look = (at: number): unknown => ({
        at,
        scrolled: document.getElementById('page')!.scrollTop,
        cards: Object.fromEntries(
          [...document.querySelectorAll<HTMLElement>('.nk-wg__cell')].map((cell) => {
            const [{ left, top, width, height }, { opacity, scale }] = [cell.getBoundingClientRect(), getComputedStyle(cell)];
            return [cell.querySelector('.nk-wdg__title')?.textContent ?? '+', { x: left + width / 2, y: top + height / 2, seen: Number(opacity), size: scale === 'none' ? 1 : Number(scale) }];
          }),
        ),
      });
      const pictures = [look(0)];
      const from = performance.now();
      all.put({ ...all.given(), ...more });
      pictures.push(look(0));
      while (performance.now() - from < long) {
        // Right after the browser has drawn, so it's what somebody sees.
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        pictures.push(look(performance.now() - from));
      }
      return pictures as never;
    },
    [next, forMs] as const,
  );
/** How far one card has gone from one picture to the next, for each sixtieth of a second. A busy browser draws fewer pictures. */
const steps = (pictures: Picture[]): number =>
  Math.max(
    ...pictures.slice(1).flatMap((now, i) => {
      const before = pictures[i]!;
      const frames = Math.max(1, (now.at - before.at) / 16.7);
      return Object.entries(now.cards).flatMap(([id, one]) => (before.cards[id] ? [Math.hypot(one.x - before.cards[id].x, one.y - before.cards[id].y) / frames] : []));
    }),
  );

test('a filter takes some away: they fade where they are, the others glide, and nothing jumps', async () => {
  await show({ wide: 852, high: 1200, widgets: 'aBcdEfg' });
  const pictures = await film({ shown: 'adg' });
  const [before, first] = [pictures[0]!, pictures[1]!];
  // In the first picture, everybody is still where he was.
  for (const id of 'aBcdEfg+') expect([id, Math.abs(first.cards[id]!.x - before.cards[id]!.x) < 0.2, Math.abs(first.cards[id]!.y - before.cards[id]!.y) < 0.2, first.cards[id]!.seen > 0.9]).toEqual([id, true, true, true]);
  expect(steps(pictures)).toBeLessThan(120);
  const half = pictures.find(({ at }) => at > 90)!;
  expect([half.cards['B']!.seen > 0 && half.cards['B']!.seen < 1, half.cards['B']!.size < 1 && half.cards['B']!.size > 0.93]).toEqual([true, true]);
  // Whoever goes stays where he was.
  expect(Math.abs(half.cards['B']!.x - before.cards['B']!.x)).toBeLessThan(0.2);
  const gone = pictures.filter(({ cards }) => 'B' in cards).at(-1)!.at;
  expect([gone > 150, gone < 330]).toEqual([true, true]);
  await rests();
  expect(farthest(await places(), expected('adg', 852))).toBeLessThan(0.3);
  // And back: whoever comes grows into his place.
  const back = await film({ shown: undefined });
  expect([back[1]!.cards['B']!.seen < 0.1, Math.round(back[1]!.cards['B']!.size * 100)]).toEqual([true, 94]);
  expect(steps(back)).toBeLessThan(120);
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

test('far down on the page, a filter that leaves two scrolls it back without a jump', async () => {
  await show({ wide: 419, high: 700, widgets: 'aBcdEfgHijk' });
  await page.evaluate(() => (document.getElementById('page')!.scrollTop = 99_999));
  const from = await page.evaluate(() => document.getElementById('page')!.scrollTop);
  expect(from).toBeGreaterThan(700);
  const pictures = await film({ shown: 'aj' });
  expect([Math.abs(pictures[1]!.scrolled - from) < 2, pictures.at(-1)!.scrolled]).toEqual([true, 0]);
  const scrolls = pictures.slice(1).map(({ scrolled, at }, i) => Math.abs(scrolled - pictures[i]!.scrolled) / Math.max(1, (at - pictures[i]!.at) / 16.7));
  expect(Math.max(...scrolls)).toBeLessThan(from / 4);
});

test('when the page gets narrower, the squares follow at once, and they glide when there is one less beside each other', async () => {
  await show({ wide: 900, widgets: 'aBcdEfg' });
  await change({ wide: 880 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect([farthest(await places(), expected('aBcdEfg', 880)) < 0.3, await page.locator('[data-moves]').count()]).toEqual([true, 0]);
  const [before, , ...pictures] = await film({ wide: 840 });
  // The one that is left out was never drawn. Before that, the browser says how wide the grid is now.
  expect(steps([before!, ...pictures])).toBeLessThan(120);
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
