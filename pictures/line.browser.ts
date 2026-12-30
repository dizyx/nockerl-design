// What only a browser can tell about a line from the system: what has no room in it, where one can hit it, and how it turns into a box.
// `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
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

type Line = Omit<NockerlSystemLineProps, 'icon' | 'onCopy'> & { copies?: boolean };
/** A narrow phone, and a big window. */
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
    [row.x + 5, middle],
    [row.x + row.width - 5, middle],
    ...(await page.locator('.nk-sys').first().locator('.nk-sys__kind, .nk-sys__what, .nk-sys__time, .nk-sys__arrow, .nk-sys__sign').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ x, width }) => x + width / 2))).map((x): [number, number] => [x, middle]),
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

test('without a time and an arrow the line goes on to the end', async () => {
  const until = (): Promise<number[]> => page.locator('.nk-sys__line, .nk-sys__frame').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().right));
  await show(NARROW, { text: 'Check-in', line: 'Look at it' });
  const [frame, line] = await until();
  expect(line).toBe(frame!);
  // There is always a piece of it behind the words, so they are cut off before they reach the end.
  await show(NARROW, { text: 'Check-in', line: 'Look whether the tests on main are done' });
  for (let width = NARROW; width > 300; width -= 7) {
    await resize(width);
    if ((await count('.nk-sys__arrow')) > 0) continue;
    expect(await page.locator('.nk-sys__line').evaluate((one) => one.getBoundingClientRect().width), `${width}`).toBeGreaterThanOrEqual(35);
  }
  expect(await count('.nk-sys__arrow')).toBe(1);
});

test('nobody sees a lone letter of the words, and a short word that has room stays', async () => {
  const words = page.locator('.nk-sys__what');
  const seen = (): Promise<[number, string]> => words.evaluate((one) => [Math.round(one.getBoundingClientRect().width), getComputedStyle(one).visibility]);
  await show(NARROW, { ...check, text: 'From another session' });
  await resize(328);
  const [enough, shown] = await seen();
  expect([enough >= 24, shown]).toEqual([true, 'visible']);
  await resize(323);
  const [few, hidden] = await seen();
  expect([few < 24, hidden]).toEqual([true, 'hidden']);
  // The line has their place now. The box has the words, and so does a screen reader.
  expect(await page.locator('.nk-sys__line').evaluate((line) => line.getBoundingClientRect().width)).toBeGreaterThan(28);
  expect(await page.locator('.nk-sys__all').getAttribute('aria-label')).toBe(`From another session, ${ASK}, 3:30 PM`);
  await click();
  expect(await inside()).toEqual([ASK]);
  await show(323, { ...check, text: 'From another session', line: 'Go' });
  expect([(await seen())[1], await count('.nk-sys__arrow')]).toEqual(['visible', 0]);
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

test('the button that copies lies on no word, and no word moves when all of a long text is shown', async () => {
  /** Where each row of the words begins and ends, and whether the button lies on one of them. */
  const look = () =>
    page.evaluate(() => {
      const copy = document.querySelector('.nk-copies')!;
      const words = document.createRange();
      words.selectNodeContents(copy.parentElement!);
      words.setStartAfter(copy);
      const its = copy.getBoundingClientRect();
      const rows = [...words.getClientRects()].filter(({ width }) => width > 0);
      return { rows: rows.map(({ left, right, top }) => [left, right, top - its.top].map(Math.round)), hidden: rows.some(({ left, right, top, bottom }) => right > its.left && left < its.right && bottom > its.top + 3 && top < its.bottom - 3) };
    });
  const points = Array.from({ length: 30 }, (_, i) => `${i + 1}. ${ASK}`).join('\n');
  for (const width of [NARROW, 850, WIDE]) {
    // A short text goes around it.
    await show(width, { ...check, fullText: `${ASK} ${ASK} ${ASK} ${ASK}`, copies: true, defaultExpanded: true });
    expect([(await look()).hidden, await count('.nk-more')]).toEqual([false, 0]);
    // A long one is narrower from the beginning.
    await show(width, { ...check, line: undefined, fullText: points, copies: true, defaultExpanded: true });
    const before = await look();
    await page.locator('.nk-more').click();
    await drawn();
    const after = await look();
    expect([before.hidden, after.hidden, before.rows.length >= 12, after.rows.slice(0, 12)]).toEqual([false, false, true, before.rows.slice(0, 12)]);
  }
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

test('when it is closed, the box does not come back for a last picture', async () => {
  await show(NARROW, { ...check, fullText: 'The tests are done.', defaultExpanded: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The height of the box in each picture, as soon as everything else has been done for it.
  const heights = await page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const seen: number[] = [];
        const look = (): void => {
          seen.push(document.querySelector('.nk-sys__in')?.parentElement!.offsetHeight ?? 0);
          if (seen.length < 60) requestAnimationFrame(look);
          else done(seen);
        };
        document.querySelector<HTMLElement>('.nk-sys__all')!.click();
        // React answers a click after it.
        setTimeout(() => requestAnimationFrame(look));
      }),
  );
  expect([heights[0]! > 20, heights.at(-1)]).toEqual([true, 0]);
  for (const [i, high] of heights.entries()) if (i > 0) expect([i, high <= heights[i - 1]!]).toEqual([i, true]);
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

test('where nobody saw the words, the line behind them stays as it is when it opens', async () => {
  const line = (): Promise<number> => page.locator('.nk-sys__line').evaluate((one) => one.getBoundingClientRect().width);
  await hold();
  await page.evaluate((all) => (globalThis as unknown as { show: (lines: unknown) => Promise<void> }).show(all), [{ ...LONG, text: 'From another session' }]);
  await resize(323);
  const before = await line();
  expect(before).toBeGreaterThan(28);
  await click();
  expect(await line()).toBe(before);
});

test('its edge goes all around at every moment, and the text never runs out of it', async () => {
  await hold();
  await click();
  let seen = 0;
  for (let i = 1; i <= 40; i++) {
    await page.clock.runFor(16);
    const [frame, edge] = await page.locator('.nk-sys__frame, .nk-sys__edge').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    const pairs = [[edge!.left, frame!.left], [edge!.right, frame!.right], [edge!.top, frame!.top + 7]];
    // In its first moments the box is not even as high as the row.
    if (frame!.height > 16) pairs.push([edge!.bottom, frame!.bottom]);
    if (frame!.height > 16) seen++;
    for (const [one, other] of pairs) expect(Math.abs(one! - other!), `picture ${i}`).toBeLessThan(0.02);
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)!.closest('.nk-sys__in') === null, { x: frame!.left + 40, y: frame!.bottom + 3 }), `picture ${i}`).toBe(true);
  }
  expect(seen).toBeGreaterThan(35);
});

test.each([1.25, 1.75, 2.625])('its edge has no seam at a zoom of %d', async (zoom) => {
  const zoomed = await page.context().browser()!.newPage({ deviceScaleFactor: zoom, reducedMotion: 'reduce', viewport: { width: NARROW, height: 900 } });
  await zoomed.goto(page.url());
  await zoomed.evaluate((all) => (globalThis as unknown as { show: (lines: unknown) => Promise<void> }).show(all), [{ ...LONG, defaultExpanded: true }]);
  const { x, y, width } = (await zoomed.locator('.nk-sys__frame').boundingBox())!;
  // The left side and the right one, from the line to the middle of the box. Nothing else stands there.
  for (const [left, side] of [[x, 0], [x + width - 13, 12]] as const) {
    const { data, width: across, height } = PNG.sync.read(await zoomed.screenshot({ clip: { x: left, y: y + 9, width: 13, height: 50 } }));
    const ground = data[(across * (height - 1) + Math.floor(across / 2)) * 4]!;
    const rows = Array.from({ length: height }, (_, row) => Array.from({ length: across }, (_, at) => ({ paint: Math.abs(data[(across * row + at) * 4]! - ground), from: Math.abs(at / zoom - side) })));
    // Where the corner has ended, nothing is beside the edge any more. At a seam, there was a faint dash.
    const beside = rows.map((row) => row.filter(({ from }) => from > 5).reduce((sum, { paint }) => sum + paint, 0));
    expect(beside.slice(beside.indexOf(0)).every((paint) => paint === 0), beside.join(' ')).toBe(true);
    // And from there on, the edge has its full color. The curve itself can be a little paler.
    const edge = rows.map((row) => Math.max(...row.map(({ paint }) => paint)));
    expect(Math.min(...edge.slice(Math.floor(9.5 * zoom), -4)), edge.join(' ')).toBeGreaterThan(edge.at(-5)! * 0.8);
  }
  await zoomed.close();
});

test('whoever wants less motion gets the open box at once', async () => {
  await show(NARROW, LONG);
  await click();
  expect(await page.locator('.nk-sys__in').evaluate((box) => box.parentElement!.getBoundingClientRect().height)).toBe(124);
  await click();
  expect(await isOpen()).toBe(false);
});
