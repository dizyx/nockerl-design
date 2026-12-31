// The quiet words at the end of an empty message box: where they stand, how the placeholder gives way, and what happens with the first letter. Only a browser
// knows that. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Shown } from './aside';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('aside.tsx')));
afterAll(() => close());

const show = (what: Shown): Promise<void> => page.evaluate((one) => (globalThis as unknown as { show: (what: Shown) => Promise<void> }).show(one), what);
/** Where the field, the words, their sign and the round button are, and how much one sees of the words. */
const look = () =>
  page.evaluate(() => {
    const at = (selector: string) => {
      const { left, right, top, bottom, height, width } = document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
      return { left, right, height, width, middle: (top + bottom) / 2 };
    };
    const field = document.querySelector<HTMLElement>('.nk-ci__field')!;
    return {
      ...{ field: at('.nk-ci__field'), words: at('.nk-ca__words'), sign: at('.nk-ca svg'), button: at('.nk-ci__action'), pill: at('.nk-ci') },
      line: getComputedStyle(document.querySelector('.nk-ca svg') ?? document.body).strokeWidth,
      scrolls: field.scrollWidth > field.clientWidth,
      /** The words of the empty field, when somebody sees all of them, and when they end in dots. */
      hint: ((one) => one && (one.scrollWidth > one.clientWidth ? getComputedStyle(one).textOverflow : 'whole'))(document.querySelector('.nk-ca-hint')),
      opacity: Number(getComputedStyle(document.querySelector('.nk-ca') ?? document.body).opacity),
    };
  });

const LONG = 'Write what the greenhouse should do next, and why, in a few words or in as many as it takes until everybody knows what to water, and when';

test('they stand 12 in front of the round button and in the middle, and the placeholder ends in front of them, in one line', async () => {
  for (const width of [340, 443, 852]) {
    for (const placeholder of ['Message Main', LONG]) {
      await show({ width, placeholder });
      const { field, words, sign, button, pill, line, scrolls, hint, opacity } = await look();
      expect([button.left - words.right, words.middle - pill.middle, words.height, sign.width, sign.height, line, opacity]).toEqual([12, 0, 16, 14, 14, '1.75px', 1]);
      // One line has 20, and 8 above and below it.
      expect([field.height, scrolls, hint]).toEqual([36, false, placeholder === LONG ? 'ellipsis' : 'whole']);
      // The field has 4 of its own at its end.
      expect(sign.left - field.right).toBeCloseTo(8, 1);
    }
  }
});

test('with the first letter they fade where they are, and the field has all its room at once', async () => {
  await show({ width: 443, value: 'H', has: false });
  const without = await look();
  await show({ width: 443, placeholder: LONG });
  const empty = await look();
  await page.locator('.nk-ci__field').focus();
  // With the cursor in it, it looks the same.
  expect(await look()).toEqual(empty);
  // Within the same picture of the screen.
  const first = await page.evaluate(async () => {
    const field = document.querySelector<HTMLTextAreaElement>('.nk-ci__field')!;
    document.execCommand('insertText', false, 'H');
    const { left, width } = document.querySelector('.nk-ca__words')!.getBoundingClientRect();
    return { left, width, field: field.getBoundingClientRect().width, value: field.value };
  });
  expect(first).toEqual({ left: empty.words.left, width: empty.words.width, field: without.field.width, value: 'H' });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.nk-ca')!).opacity === '0', undefined, { timeout: 2000 });
  const { field, words } = await look();
  expect([field, words]).toEqual([without.field, empty.words]);
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.nk-ca')!).opacity === '1', undefined, { timeout: 2000 });
  expect(await look()).toEqual(empty);
});

test('a click on them goes to the field, and at the end of a text there is nothing of them to click on', async () => {
  const click = async ({ x, y }: { x: number; y: number }): Promise<boolean> => {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.mouse.click(x, y);
    return page.evaluate(() => document.activeElement === document.querySelector('.nk-ci__field'));
  };
  await show({ width: 443 });
  const { words } = await look();
  const x = (words.left + words.right) / 2;
  // On the words, and above them.
  expect([await click({ x, y: words.middle }), await click({ x, y: words.middle - 20 })]).toEqual([true, true]);
  await show({ width: 443, value: 'What is new in the greenhouse?' });
  expect(await page.evaluate(([left, top]) => document.elementFromPoint(left!, top!)!.className, [x, words.middle])).toBe('nk-ci__field');
});
