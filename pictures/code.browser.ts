// What only a browser can tell about the code box: what it draws of a long file, how wide a line is, and where
// things are. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { NockerlCodeBlockProps, NockerlCodePiece } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('code.tsx', [], { reducedMotion: 'reduce' }));
  await page.setViewportSize({ width: 850, height: 900 });
});
afterAll(() => close());

let boxes = 0;
/** Shows a new box. With `again` it is the same one with something else in it. */
const show = (props: NockerlCodeBlockProps, again = false): Promise<void> =>
  page.evaluate(
    ([next, key]) => (globalThis as unknown as { show: (props: unknown, key: string) => Promise<void> }).show(next, key as string),
    [props, String(again ? boxes : ++boxes)] as const,
  );
const drawn = (): Promise<void> => page.evaluate(async () => {
  for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
});
const goTo = async (top: number): Promise<void> => {
  await page.evaluate((y) => scrollTo(0, y), top);
  await drawn();
};

const line = (i: number): NockerlCodePiece[] => [{ text: 'fun', kind: 'keyword' }, { text: ` line${i}() = ` }, { text: `${i}`, kind: 'number' }];
const long = Array.from({ length: 5000 }, (_, i) => (i === 3999 ? [...line(4000), { text: `  // ${'long '.repeat(40)}` }] : line(i + 1)));
const textOf = (lines: NockerlCodePiece[][]): string => lines.map((pieces) => pieces.map(({ text }) => text).join('')).join('\n');
/** The same code in colored pieces, and as a text that the box colors by itself. */
const WAYS: [name: string, props: (lines: NockerlCodePiece[][]) => NockerlCodeBlockProps][] = [
  ['in pieces', (lines) => ({ code: lines, filename: 'Large.kt', showLineNumbers: true })],
  ['as a text', (lines) => ({ code: textOf(lines), filename: 'Large.kt', showLineNumbers: true })],
];

/** What there is of a long file, and how large it is. */
const file = () =>
  page.evaluate(() => {
    const box = document.querySelector('.nk-code__scroll')!;
    return { rows: document.querySelectorAll('.nk-code__row').length, text: box.textContent!, size: [box.scrollWidth, box.scrollHeight] };
  });
/** The rows on the screen, and whether each one has its colors. */
const onScreen = () =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.nk-code__row')]
      .filter((row) => row.getBoundingClientRect().bottom > 0 && row.getBoundingClientRect().top < innerHeight)
      .map((row) => [Number(row.dataset['line']), row.querySelectorAll('.nk-code__keyword').length]),
  );

test.each(WAYS)('of 5,000 lines %s only the ones near the screen are drawn, and nothing moves while they are', async (_, props) => {
  await show({ ...props(long), highlightLines: [2500] });
  await goTo(0);
  const first = await file();
  expect(first.rows).toBeLessThan(500);
  expect(first.text).toBe(`${textOf(long)}\n`);

  for (const [top, number] of [[50_000, 2500], [80_000, 4000], [99_000, 4950]] as const) {
    await goTo(top);
    const rows = await onScreen();
    expect(rows.map(([line]) => line)).toContain(number);
    expect(rows.every(([, colored]) => colored === 1)).toBe(true);
    expect((await file()).size).toEqual(first.size);
  }
  // Nobody has been in between, so that is still plain text.
  expect((await file()).rows).toBeLessThan(2000);
});

test('the numbers stay where they are when the code scrolls sideways', async () => {
  await show({ code: long.slice(3990, 4010), showLineNumbers: true, firstLine: 3991, highlightLines: [3995] });
  await goTo(0);
  const { x, y, height } = (await page.locator('.nk-code__scroll').boundingBox())!;
  const numbers = () => page.screenshot({ clip: { x, y, width: 50, height } });
  const before = await numbers();
  await page.evaluate(() => void (document.querySelector('.nk-code__scroll')!.scrollLeft = 333));
  await drawn();
  expect((await numbers()).equals(before)).toBe(true);
});

test('the keyboard reaches code that scrolls sideways, and only that', async () => {
  const reachable = () => page.evaluate(() => document.querySelector<HTMLElement>('.nk-code__scroll')!.tabIndex === 0);
  await show({ code: 'short' });
  expect(await reachable()).toBe(false);
  await show({ code: 'long '.repeat(100) });
  expect(await reachable()).toBe(true);
  await show({ code: 'long '.repeat(100), wrap: true });
  expect(await reachable()).toBe(false);
});

test('without a head, the end of the longest line is beside the copy button and not below it', async () => {
  await show({ code: `${'long '.repeat(40)}end` });
  const [end, button] = await page.evaluate(() => {
    const box = document.querySelector('.nk-code__scroll')!;
    box.scrollLeft = 99_999;
    const text = document.createRange();
    text.selectNodeContents(box.querySelector('.nk-code__part')!);
    return [Math.max(...[...text.getClientRects()].map((rect) => rect.right)), document.querySelector('.nk-code__copy')!.getBoundingClientRect().left];
  });
  expect(end!).toBeLessThanOrEqual(button!);
});

test('selecting the code and copying it gives the code, without the numbers', async () => {
  const code = 'fun a() {\n\n\tb()\n}';
  await show({ code, showLineNumbers: true });
  const selected = await page.evaluate(() => {
    getSelection()!.selectAllChildren(document.querySelector('.nk-code__lines')!);
    const text = getSelection()!.toString();
    getSelection()!.removeAllRanges();
    return text;
  });
  expect(selected.trimEnd()).toBe(code);
});

test('"Show less" at the end of a long output brings the box back into view', async () => {
  await show({ code: long.map((_, i) => `line ${i}`).join('\n'), filename: 'Output', maxLines: 12 });
  await goTo(0);
  const more = page.locator('.nk-code__more');
  await more.click();
  await more.scrollIntoViewIfNeeded();
  await drawn();
  expect((await page.locator('.nk-code').boundingBox())!.y).toBeLessThan(-90_000);
  await page.keyboard.press('Enter');
  await drawn();
  const { y, height } = (await page.locator('.nk-code').boundingBox())!;
  expect([y >= 0, y + height <= 900]).toEqual([true, true]);
  expect(await more.evaluate((button) => button === document.activeElement)).toBe(true);
});

test('one long line that breaks is cut off after so many rows', async () => {
  const height = async () => (await page.locator('.nk-code__lines').boundingBox())!.height;
  await show({ code: JSON.stringify(long.slice(0, 60)), wrap: true, maxLines: 5 });
  expect([await page.locator('.nk-code__more').textContent(), await height()]).toEqual(['Show all', 100]);
  await page.locator('.nk-code__more').click();
  expect([await page.locator('.nk-code__more').textContent(), await height()]).not.toEqual(['Show less', 100]);
  await show({ code: 'one\ntwo', wrap: true, maxLines: 5 });
  expect([await page.locator('.nk-code__more').count(), await height()]).toEqual([0, 40]);
});

test('a command breaks between its words, and never after a hyphen', async () => {
  const code = './gradlew :app:testDebugUnitTest --tests "com.nockerl.app.chat.*" --no-daemon --stacktrace -Pfoo=bar -x lint src/net/reconnect-loop.ts';
  await show({ code, wrap: true });
  for (let width = 260; width <= 850; width += 15) {
    await page.setViewportSize({ width, height: 900 });
    const torn = await page.evaluate(() => {
      const letters: { letter: string; top: number }[] = [];
      const texts = document.createTreeWalker(document.querySelector('.nk-code__lines')!, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        for (let i = 0; i < text.length; i++) {
          const one = document.createRange();
          one.setStart(text, i);
          one.setEnd(text, i + 1);
          letters.push({ letter: text.data[i]!, top: one.getBoundingClientRect().top });
        }
      }
      return letters.filter(({ letter, top }, i) => i > 0 && letters[i - 1]!.letter === '-' && letter.trim() !== '' && top !== letters[i - 1]!.top).length;
    });
    expect(torn, `at ${width} pixels`).toBe(0);
  }
  await page.setViewportSize({ width: 850, height: 900 });
  expect((await file()).text).toBe(`${code}\n`);
});

test.each(WAYS)('while code is written %s, the lines that are there do not move', async (_, props) => {
  const start = () =>
    page.evaluate(() => {
      const first = document.createRange();
      first.selectNodeContents(document.querySelector('.nk-code__keyword')!);
      const box = document.querySelector('.nk-code')!.getBoundingClientRect();
      const { x, y } = first.getBoundingClientRect();
      return [x, y, box.left, box.top, box.width];
    });
  await show(props(long.slice(0, 1)));
  const before = await start();
  for (const count of [2, 9, 10, 40, 99]) {
    await show(props(long.slice(0, count)), true);
    expect(await start()).toEqual(before);
  }
});

test.each(WAYS)('code that comes from a server %s gets its colors, too', async (_, props) => {
  await page.evaluate((next) => (globalThis as unknown as { showFromServer: (props: unknown) => Promise<void> }).showFromServer(next), props(long));
  await goTo(0);
  const rows = await onScreen();
  expect(rows.length).toBeGreaterThan(30);
  expect(rows.every(([, colored]) => colored === 1)).toBe(true);
  expect((await file()).rows).toBeLessThan(500);
});
