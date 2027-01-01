// What only a browser can tell about the fields of a form: how far they are apart, and where they begin. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  showFields: (where: string) => Promise<void>;
  showCards: (howMany: number, width: number) => Promise<void>;
  showRow: (width: number) => Promise<void>;
  showTiles: (howMany: number, width: number | 'fit-content') => Promise<void>;
  showNumbers: (width: number) => Promise<void>;
}
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('fields.tsx', [], { reducedMotion: 'reduce' }));
  await page.setViewportSize({ width: 500, height: 1400 });
});
afterAll(() => close());

test.each(['form', 'dialog', 'sheet', 'drawer'])('between two fields there are always 20, and all of them begin at the same line: %s', async (where) => {
  await page.evaluate((place) => (globalThis as unknown as OnPage).showFields(place), where);
  const { apart, begins, words } = await page.evaluate(() => {
    const place = (one: Element) => one.getBoundingClientRect();
    const all = [...document.querySelector('.nk-field')!.parentElement!.children].filter((one) => one.tagName !== 'STYLE');
    const inside = (names: string) => [...document.querySelectorAll(names)];
    // Where the letters themselves begin, and not their box.
    const lettersOf = (one: Element): number => {
      if (one instanceof HTMLInputElement || one instanceof HTMLTextAreaElement) return place(one).left + parseFloat(getComputedStyle(one).paddingLeft);
      const range = document.createRange();
      range.selectNodeContents(one);
      return range.getBoundingClientRect().left;
    };
    return {
      apart: all.slice(1).map((one, i) => Math.round((place(one).top - place(all[i]!).bottom) * 10) / 10),
      begins: [
        ...inside('.nk-field__label, .nk-area__label, .nk-sel__label, .nk-rg__legend, .nk-sw-row__label').map(lettersOf),
        ...inside('.nk-cb__box, .nk-ro__circle').map((one) => place(one).left),
      ].map((left) => Math.round(left - place(all[0]!).left)),
      words: inside('.nk-field__input, .nk-area__input, .nk-sel__value').map((one) => Math.round(lettersOf(one) - place(all[0]!).left)),
    };
  });
  expect(apart).toEqual(Array<number>(9).fill(20));
  expect([...new Set(begins)]).toEqual([0]);
  expect(begins.length).toBeGreaterThan(8);
  expect([words.length, new Set(words).size]).toEqual([6, 1]);
});

test('in a row, a field gets as narrow as its row, and nothing reaches over the edge', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).showRow(260));
  const { row, fields } = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.nk-field, .nk-area, .nk-sel')].map((one) => one.getBoundingClientRect());
    return { row: document.querySelector('#row')!.getBoundingClientRect().right, fields: all.map(({ left, right }) => ({ wide: Math.round(right - left), right })) };
  });
  expect(fields.map(({ wide }) => wide)).toEqual([80, 80, 80]);
  expect(Math.max(...fields.map(({ right }) => right))).toBeLessThanOrEqual(row);
});

test('cards to choose from stand beside each other when each has 160, and otherwise all below each other', async () => {
  for (const [howMany, beside] of [[2, 332], [3, 504], [4, 676]] as const)
    for (let width = 280; width <= 720; width += width === beside - 1 ? 1 : Math.min(23, width < beside ? beside - 1 - width : 23)) {
      await page.evaluate(([cards, wide]) => (globalThis as unknown as OnPage).showCards(cards, wide), [howMany, width] as const);
      const cards = await page.evaluate(() => [...document.querySelectorAll('.nk-ro--card')].map((one) => (({ left, top, width: wide }) => ({ left, top, wide }))(one.getBoundingClientRect())));
      const rows = new Set(cards.map(({ top }) => top)).size;
      const what = `${howMany} cards in ${width}`;
      expect([what, rows]).toEqual([what, width >= beside ? 1 : howMany]);
      // And all of them are equally wide.
      expect([what, new Set(cards.map(({ wide }) => Math.round(wide))).size]).toEqual([what, 1]);
    }
});

test('tiles stand beside each other when each has 100. In a wide group they have more room, and the note goes to the end', async () => {
  const tiles = async (howMany: number, width: number | 'fit-content') => {
    await page.evaluate(([many, wide]) => (globalThis as unknown as OnPage).showTiles(many, wide), [howMany, width] as const);
    return page.evaluate(() =>
      [...document.querySelectorAll('.nk-rt')].map((one) => {
        const [tile, says, note] = [one, one.querySelector('.nk-rt__says')!, one.querySelector('.nk-rt__note .nk-rt__text')!].map((part) => part.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
        return { top: tile.top, left: tile.left, right: tile.right, height: tile.height, isBelow: note.top >= says.bottom, toEnd: tile.right - note.right };
      }),
    );
  };
  const rows = (all: { top: number }[]): number => new Set(all.map(({ top }) => top)).size;
  for (const [howMany, beside] of [[2, 208], [3, 316], [4, 424]] as const)
    expect([howMany, rows(await tiles(howMany, beside - 1)), rows(await tiles(howMany, beside))]).toEqual([howMany, howMany, 1]);
  // In a place that asks how wide they want to be, there is room for them, too.
  expect(rows(await tiles(3, 'fit-content'))).toBe(1);

  const near = await tiles(3, 559);
  const wide = await tiles(3, 560);
  expect([near, wide].map((all) => Math.round(all[1]!.left - all[0]!.right))).toEqual([8, 12]);
  expect([near, wide].map((all) => all.map(({ isBelow }) => isBelow))).toEqual([[true, true, true], [false, false, false]]);
  // The room of 12, and the edge of 1.
  expect(wide[0]!.toEnd).toBeCloseTo(13, 0);
  expect(near[0]!.height - wide[0]!.height).toBe(16);
});

test('four numbers stand in a row when each has 91, and nothing moves while somebody types', async () => {
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.nk-nt__tile, .nk-nt__slide')].map((one) => {
        const { x, y, width, height } = one.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  for (const [width, beside] of [[387, 3], [388, 4], [860, 4]] as const) {
    await page.evaluate((wide) => (globalThis as unknown as OnPage).showNumbers(wide), width);
    const tiles = (await places()).slice(0, -1);
    expect([width, tiles.filter(([, y]) => y === tiles[0]![1]).length]).toEqual([width, beside]);
    expect(new Set(tiles.map(([, , , height]) => height))).toEqual(new Set([62]));
  }
  const before = await places();
  await page.click('.nk-nt__tile--on');
  const marked = () => page.evaluate(() => (({ value, selectionStart, selectionEnd }) => value.slice(selectionStart!, selectionEnd!))(document.activeElement as HTMLInputElement));
  expect(await marked()).toBe('1.00');
  await page.keyboard.type('0.6');
  expect(await places()).toEqual(before);
  // A press beside it ends the typing, and "All back" is there.
  await page.mouse.click(450, 1300);
  expect([await page.locator('input').count(), await page.locator('[role=radio][aria-label="Temperature, 0.60, changed"]').count()]).toEqual([0, 1]);
  await page.click('.nk-nt__back');
  expect(await places()).toEqual(before);
  expect(await page.evaluate(() => document.activeElement!.getAttribute('aria-label'))).toBe('Temperature, 1.00');
});
