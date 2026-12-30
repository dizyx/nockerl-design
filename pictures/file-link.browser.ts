// What only a browser can tell about the name of a file in a text: how its lines break, and that somebody can copy it. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('file-link.tsx', [], { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(() => page.evaluate(() => void ((globalThis as unknown as OnPage).opened.length = 0)));

type OnPage = { texts: (width: number) => Promise<void>; lines: () => Promise<void>; opened: string[] };
const texts = (width: number): Promise<void> => page.evaluate((wide) => (globalThis as unknown as OnPage).texts(wide), width);
const opened = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).opened);

test('however wide the text is, the ground of one line never lies on another one, the sign is never alone, and nothing runs out', async () => {
  const wrong: string[] = [];
  let broken = 0;
  for (let width = 120; width <= 420; width += 6) {
    await texts(width);
    const found = await page.evaluate(() => {
      const all: { path: string; rows: number; isOver: boolean; isAlone: boolean; runsOut: boolean }[] = [];
      for (const name of document.querySelectorAll('.nk-fl')) {
        const rows = [...name.getClientRects()];
        const letter = document.createRange();
        letter.setStart(document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode()!, 0);
        letter.setEnd(letter.startContainer, 1);
        const [sign, first] = [name.querySelector('svg')!.getBoundingClientRect(), letter.getBoundingClientRect()];
        // A browser leaves no room for what is free at the end of its ground when it breaks a line. So that much can lie over the edge, as it does with code.
        const right = name.closest('p')!.getBoundingClientRect().right + parseFloat(getComputedStyle(name).paddingRight);
        all.push({
          path: `${name.closest('.nk-prose')!.className}, ${name.textContent!.slice(0, 20)}`,
          rows: rows.length,
          isOver: rows.some((row, i) => i > 0 && row.top < rows[i - 1]!.bottom - 0.01),
          isAlone: sign.bottom < first.top || first.left < sign.right,
          runsOut: rows.some((row) => row.right > right + 0.5),
        });
      }
      return all;
    });
    broken += found.filter(({ rows }) => rows > 1).length;
    for (const { path, isOver, isAlone, runsOut } of found) if (isOver || isAlone || runsOut) wrong.push(`${width}: ${path}${isOver ? ' lies on itself' : ''}${isAlone ? ' has its sign alone' : ''}${runsOut ? ' runs out' : ''}`);
  }
  expect(wrong).toEqual([]);
  // Many of them did break.
  expect(broken).toBeGreaterThan(300);
}, 60_000);

test('a line with a name in it is as high as every other one', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).lines());
  expect(await page.locator('.nk-prose').evaluateAll((all) => all.map((one) => [...one.children].map((line) => line.clientHeight)))).toEqual([
    [20, 20, 20],
    [26, 26, 26],
    [28, 28, 28],
  ]);
});

test('whoever draws the mouse over it can copy it, and it does not open', async () => {
  await texts(400);
  const { x, y, width, height } = (await page.locator('.nk-fl').first().boundingBox())!;
  const middle = y + height / 2;
  await page.mouse.move(x + 30, middle);
  await page.mouse.down();
  await page.mouse.move(x + width - 4, middle, { steps: 5 });
  await page.mouse.up();
  const marked = await page.evaluate(() => getSelection()!.toString());
  expect([marked.length > 5 && 'notes/pump.md'.includes(marked), await opened()]).toEqual([true, []]);
  // Something else on the page is still marked, and somebody opens it without a mouse.
  await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector('p')!));
  await page.locator('.nk-fl').nth(2).dispatchEvent('click');
  expect(await opened()).toEqual(['src/pumps/the-one-in-the-garden/pump.test.ts']);
});

test('the keyboard goes from one to the next, and opens it', async () => {
  await texts(400);
  await page.locator('.nk-fl').nth(1).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  expect([await opened(), await page.evaluate(() => scrollY)]).toEqual([['src/pumps/the-one-in-the-garden/pump.test.ts'], 0]);
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid');
});
