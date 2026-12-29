// What only a browser can tell about a line from the system: what has no room in it, where one can hit it, and how it turns into a box.
// `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlSystemLineProps } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('line.tsx'));
  await page.clock.install();
});
afterAll(() => close());
beforeEach(() => page.emulateMedia({ reducedMotion: 'reduce' }));
afterEach(() => page.clock.resume());

type Line = Omit<NockerlSystemLineProps, 'icon'>;
/** A folded Fold, and a big window. */
const [NARROW, WIDE] = [411, 1280];
const drawn = (): Promise<void> => page.evaluate(() => (globalThis as unknown as { drawn: () => Promise<void> }).drawn());
const resize = async (width: number): Promise<void> => {
  await page.setViewportSize({ width, height: 900 });
  await drawn();
};
const show = async (width: number, ...lines: Line[]): Promise<void> => {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate((all) => (globalThis as unknown as { show: (lines: unknown) => Promise<void> }).show(all), lines);
};
const count = (selector: string): Promise<number> => page.locator(selector).count();
/** What stands in the box, piece by piece. */
const inside = (): Promise<string[]> => page.locator('.nk-sys__in > *').allInnerTexts();
const click = (): Promise<void> => page.locator('.nk-sys__all').click();
const isOpen = async (): Promise<boolean> => (await count('.nk-sys__in')) > 0;

const ASK = 'Look whether the tests on main are done, and go on with the list.';
const check = { text: 'Check-in', line: ASK, time: '3:30 PM' };

test('a line that is cut off opens in full, and in a wide window there is nothing to open', async () => {
  await show(NARROW, check);
  await click();
  expect(await inside()).toEqual([ASK]);
  await resize(WIDE);
  expect([await count('.nk-sys__all'), await count('.nk-sys__arrow'), await isOpen()]).toEqual([0, 0, false]);
  await resize(NARROW);
  expect([await count('.nk-sys__arrow'), await isOpen()]).toEqual([1, true]);
});

test('the box does not say the words twice, and it has them when its text begins in another way', async () => {
  await show(NARROW, { ...check, fullText: `${ASK}\nThen write to me.`, defaultExpanded: true });
  expect(await inside()).toEqual([`${ASK}\nThen write to me.`]);
  await show(NARROW, { ...check, fullText: 'The tests are done.', defaultExpanded: true });
  expect(await inside()).toEqual([ASK, 'The tests are done.']);
  // With room for them they stay in the line.
  await resize(WIDE);
  expect([await inside(), await page.locator('.nk-sys__what').evaluate((words) => getComputedStyle(words).opacity)]).toEqual([['The tests are done.'], '1']);
});

test('with very little room the words give way first and then the text, which opens in full, too. The time stays', async () => {
  const cut = (): Promise<boolean[]> => page.locator('.nk-sys__kind, .nk-sys__what, .nk-sys__time').evaluateAll((all) => all.map((one) => one.scrollWidth > one.clientWidth));
  await show(NARROW, { ...check, text: 'From another session' });
  expect(await cut()).toEqual([false, true, false]);
  await resize(230);
  expect(await cut()).toEqual([true, true, false]);
  await click();
  expect(await inside()).toEqual(['From another session', ASK]);
});

test('a text without any other words opens in full, too, when it has no room', async () => {
  const text = 'From another session, with a name that is far too long for a folded phone';
  await show(NARROW, { text, time: '3:30 PM' });
  await click();
  expect(await inside()).toEqual([text]);
  await resize(WIDE);
  expect([await count('.nk-sys__arrow'), await isOpen()]).toEqual([0, false]);
});

test('letters that load late count, too', async () => {
  await show(NARROW, { ...check, line: 'Look at the tests' });
  expect(await count('.nk-sys__arrow')).toBe(0);
  const wide = await page.addStyleTag({ content: '.nk-sys__what { letter-spacing: 8px; }' });
  await drawn();
  expect(await count('.nk-sys__arrow')).toBe(1);
  await wide.evaluate((sheet) => (sheet as Element).remove());
  await drawn();
  expect(await count('.nk-sys__arrow')).toBe(0);
});

test('a click on its words, its time, its arrow or its ends opens it, and one half of the way to its neighbors', async () => {
  await show(NARROW, check, { ...check, text: 'The second' });
  const row = (await page.locator('.nk-sys__row').first().boundingBox())!;
  const middle = row.y + row.height / 2;
  const places: [number, number][] = [
    ...(await page.locator('.nk-sys').first().locator('.nk-sys__kind, .nk-sys__what, .nk-sys__time, .nk-sys__arrow, .nk-sys__sign, .nk-sys__end').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ x, width }) => x + width / 2))).map((x): [number, number] => [x, middle]),
    [200, row.y - 7],
    [200, row.y + row.height + 7],
  ];
  expect(places.length).toBe(9);
  for (const [x, y] of places) {
    await page.mouse.click(x, y);
    expect([await isOpen(), await page.locator('.nk-sys__all').first().getAttribute('aria-expanded')], `${x}, ${y}`).toEqual([true, 'true']);
    await page.mouse.click(x, middle);
    expect(await isOpen()).toBe(false);
  }
  // The other half belongs to what stands there.
  for (const y of [row.y - 9, row.y + row.height + 9]) {
    await page.mouse.click(200, y);
    expect(await page.locator('.nk-sys__all').first().getAttribute('aria-expanded')).toBe('false');
  }
});

test('the times of several lines stand in one column, whether they open or not', async () => {
  await show(NARROW, check, { ...check, line: 'Look at it' }, { text: 'Check-in', time: '3:30 PM' }, { ...check, line: undefined, fullText: ASK });
  expect([await count('.nk-sys__time'), await count('.nk-sys__arrow')]).toEqual([4, 2]);
  expect(new Set(await page.locator('.nk-sys__time').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().x))).size).toBe(1);
});

test('without a time and an arrow the line goes on to the end, without a gap', async () => {
  await show(NARROW, { text: 'Check-in', line: 'Look at it' });
  const [line, end] = await page.locator('.nk-sys__line, .nk-sys__end--right').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ left, right }) => [left, right]));
  expect(line![1]).toBeCloseTo(end![0]!, 1);
});

test('a line that is too short would look like a dash, so nobody sees it', async () => {
  const seen = (): Promise<[number, string]> => page.locator('.nk-sys__line').evaluate((line) => [line.getBoundingClientRect().width, getComputedStyle(line, '::before').visibility]);
  await show(NARROW, { ...check, line: 'Look at it' });
  const [long] = await seen();
  for (const [wished, shown] of [[13, 'visible'], [11, 'hidden'], [2, 'hidden']] as const) {
    await resize(Math.round(NARROW - long + wished));
    const [width, visibility] = await seen();
    expect(Math.abs(width - wished)).toBeLessThan(1);
    expect(visibility).toBe(shown);
  }
  expect(await count('.nk-sys__arrow')).toBe(0);
});

test('of a long text one sees 12 lines and how many there are, and after "Show less" the line again', async () => {
  const text = Array.from({ length: 214 }, (_, i) => `Point ${i + 1}`).join('\n');
  await show(NARROW, { ...check, line: undefined, fullText: text, defaultExpanded: true });
  const height = (): Promise<number> => page.locator('.nk-cut__text').evaluate((words) => words.getBoundingClientRect().height);
  const button = page.locator('.nk-more');
  expect([await height(), await button.innerText(), await button.getAttribute('aria-label')]).toEqual([240, 'Show all 214 lines', 'Show all 214 lines: Check-in']);
  await button.click();
  expect([await height(), await button.innerText()]).toEqual([4280, 'Show less']);
  await button.click();
  const top = (await page.locator('.nk-sys__row').boundingBox())!.y;
  expect([await height(), top >= 0 && top < 900]).toEqual([240, true]);
  // The lines are the ones that somebody sees. In a wide window a long one does not break.
  await show(NARROW, { ...check, fullText: Array(13).fill(ASK).join('\n'), defaultExpanded: true });
  expect(await button.innerText()).toBe('Show all 26 lines');
  await resize(WIDE);
  expect(await button.innerText()).toBe('Show all 13 lines');
});

const LONG = { ...check, fullText: `${ASK}\n\nWhen something is red, say which test it is and what it says. Change nothing before you have answered.` };
/** Shows a line with a long text to somebody who has nothing against motion, and stops the clock of the page. It only goes on when a test says so. */
const hold = async (): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await show(NARROW, LONG);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
};
/** What one sees in so many pictures of the screen, one after the other: where the line is, how high its box, and where the message below. */
const pictures = async (many: number): Promise<{ row: number; height: number; below: number }[]> => {
  const all: { row: number; height: number; below: number }[] = [];
  for (let i = 0; i < many; i++) {
    await page.clock.runFor(16);
    all.push(
      await page.evaluate(() => {
        const top = (selector: string): number => document.querySelector(selector)!.getBoundingClientRect().y;
        return { row: top('.nk-sys__row'), height: document.querySelector('.nk-sys__in')?.parentElement!.getBoundingClientRect().height ?? 0, below: top('.nk-msg--user') };
      }),
    );
  }
  return all;
};

test('it opens like on a spring: the line stays in its place, nothing jumps, and it ends as high as the box is', async () => {
  await hold();
  await click();
  const opens = await pictures(60);
  const full = await page.locator('.nk-sys__in').evaluate((box) => box.getBoundingClientRect().height);
  const heights = opens.map(({ height }) => height);
  expect([full, new Set(opens.map(({ row }) => row)).size, heights.at(-1)]).toEqual([124, 1, full]);
  expect([heights[0]! < 10, Math.max(...heights) < full + 1]).toEqual([true, true]);
  // Half of it after less than a tenth of a second, all of it after less than half of one, and never more than a fifth of the way at once.
  expect(heights.findIndex((height) => height > full / 2) * 16).toBeLessThan(100);
  expect(heights.findIndex((height) => Math.abs(height - full) < 0.5) * 16).toBeLessThan(450);
  expect(Math.max(...heights.map((height, i) => Math.abs(height - (heights[i - 1] ?? 0))))).toBeLessThan(full / 5);
  // What stands below goes along with it.
  for (const { below, height } of opens) expect(Math.abs(below - opens.at(-1)!.below - (height - full))).toBeLessThan(0.1);
});

test('somebody who opens it while it still closes sees it turn around where it is', async () => {
  await hold();
  await click();
  await pictures(60);
  await click();
  const closes = (await pictures(6)).map(({ height }) => height);
  const before = closes.at(-1)!;
  expect(before).toBeGreaterThan(20);
  expect(before).toBeLessThan(100);
  await click();
  const turned = (await pictures(60)).map(({ height }) => height);
  // With the speed that it has, it goes on for a moment. Then it comes back.
  expect(turned[0]!).toBeLessThan(before);
  expect(before - turned[0]!).toBeLessThan(closes.at(-2)! - before + 1);
  expect(turned.at(-1)).toBe(124);
  await click();
  expect((await pictures(60)).at(-1)!.height).toBe(0);
  expect(await isOpen()).toBe(false);
});

test('the ends, the sides and the bottom of the box are one line at every moment', async () => {
  await hold();
  await click();
  let seen = 0;
  for (let i = 1; i <= 40; i++) {
    await page.clock.runFor(16);
    const [frame, left, right, edge] = await page.locator('.nk-sys__frame').evaluate((one) =>
      [one, ...['.nk-sys__end--left', '.nk-sys__end--right', '.nk-sys__edge'].map((selector) => one.querySelector(selector)!)].map((part) => ({ ...part.getBoundingClientRect().toJSON(), opacity: Number(getComputedStyle(part).opacity) }) as DOMRect & { opacity: number }),
    );
    // The ends reach to both sides, the sides begin where the ends stop, and below the bottom there is nothing.
    const pairs = [[left!.left, frame!.left], [right!.right, frame!.right]];
    if (edge!.opacity > 0) pairs.push([edge!.left, frame!.left], [edge!.right, frame!.right], [left!.bottom, edge!.top], [right!.bottom, edge!.top]);
    // The text ends at the bottom, also while it has no room yet.
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)!.closest('.nk-sys__in') === null, { x: frame!.left + 40, y: frame!.bottom + 3 }), `picture ${i}`).toBe(true);
    // In its first moments the box is not even as high as the row.
    if (frame!.height > 16) pairs.push([edge!.bottom, frame!.bottom]);
    if (frame!.height > 16) seen++;
    for (const [one, other] of pairs) expect(Math.abs(one! - other!), `picture ${i}`).toBeLessThan(0.02);
  }
  expect(seen).toBeGreaterThan(35);
});

test('whoever wants less motion gets the open box at once', async () => {
  await show(NARROW, LONG);
  await click();
  expect(await page.locator('.nk-sys__in').evaluate((box) => box.parentElement!.getBoundingClientRect().height)).toBe(124);
  await click();
  expect(await isOpen()).toBe(false);
});
