// What only a browser can tell about the fields of a form: how far they are apart, and where they begin. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  showFields: (where: string) => Promise<void>;
  showCards: (howMany: number, width: number) => Promise<void>;
  showRow: (width: number) => Promise<void>;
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
