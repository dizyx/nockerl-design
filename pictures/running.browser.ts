// What only a browser can tell about the message box with what still runs: that it opens over the page and moves nothing in it, how high it gets, and that
// its line is the same one closed, open and in between. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { boxOf, called, change, click, count, drawn, hold, job, page, PHONE, pictures, show, TWO, useBox, type OnPage } from './box';
import type { Given } from './running';

useBox();
const many = (howMany: number): Given => ({ line: `${howMany} running`, jobs: Array.from({ length: howMany }, (_, i) => job(`${i}`)) });

test('it opens over the page: the row where somebody writes stays in its place, and so does everything above it', async () => {
  await show(TWO);
  await hold();
  const before = await boxOf('.nk-ci-line');
  await click();
  const opens = await pictures(60);
  expect([new Set(opens.map(({ above }) => above)).size, new Set(opens.map(({ row }) => row)).size]).toEqual([1, 1]);
  expect(await boxOf('.nk-ci-line')).toEqual(before);
  // Two rows of 44, and 10 above them. The tag lies on the upper edge.
  expect(opens.at(-1)).toMatchObject({ tag: 98, list: 98, slot: 0 });
  // The tag goes first, and the list hangs below the shoulder that is lower. It never lies over the row.
  for (const { tag, list, slot } of opens.slice(0, 20)) expect([list < tag + 0.5, slot]).toEqual([true, 0]);
});

test('the tag moves as on Android: a fifth of the way after 0.05 seconds, half after 0.1, and all of it after 0.35', async () => {
  await show(TWO);
  await hold();
  await click();
  const at = (await pictures(22)).map(({ tag }) => tag / 98);
  // After 48, 96, 160, 240 and 352 thousandths of a second.
  expect([at[2], at[5], at[9], at[14], at[21]].map((one) => Math.round(one! * 100))).toEqual([20, 50, 80, 96, 100]);
});

test('somebody who closes it while it opens sees it turn around where it is', async () => {
  await show(TWO);
  await hold();
  await click();
  const up = (await pictures(8)).at(-1)!.tag;
  expect(up).toBeGreaterThan(40);
  await click();
  const down = (await pictures(60)).map(({ tag }) => tag);
  expect(Math.abs(down[0]! - up)).toBeLessThan(12);
  expect([down.at(-1), await count('.nk-ci-line__draw')]).toEqual([0, 0]);
});

test('a job that ends takes the edge down with it, and nothing jumps', async () => {
  await show({ ...TWO, expanded: true });
  await hold();
  await change({ ...TWO, line: '1 running', expanded: true, jobs: [job('b')] });
  const high = (await pictures(50)).map(({ tag }) => tag);
  expect([high[0]! > 88, high.at(-1)]).toEqual([true, 54]);
  // It goes faster than it comes: after a tenth of a second 18 of its 44 are left.
  expect(Math.round(high[5]!)).toBe(72);
  for (const [i, one] of high.entries()) expect((high[i - 1] ?? 98) - one).toBeLessThan(12);
  expect(await count('.nk-ci-line__item')).toBe(1);
});

test('it is never higher than five and a half rows, or half of the window. Then the list scrolls, from the top on', async () => {
  const list = async (): Promise<number[]> => page.locator('.nk-ci-line__list').evaluate((one) => [one.clientHeight, one.scrollHeight > one.clientHeight ? 1 : 0, one.scrollTop]);
  await show({ ...many(5), expanded: true });
  expect(await list()).toEqual([230, 0, 0]);
  await show({ ...many(9), expanded: true });
  expect(await list()).toEqual([252, 1, 0]);
  const row = await boxOf('.nk-ci-line__item');
  await page.mouse.move(row.x + 60, row.y + 60);
  await page.mouse.wheel(0, 100);
  await drawn();
  expect((await list())[2]).toBeGreaterThan(20);
  // The keyboard of a phone makes the window lower. The row is 62 high, or 61 where the edge is one pixel wide.
  await page.setViewportSize({ ...PHONE, height: 500 });
  await drawn();
  const { height } = await boxOf('.nk-ci-line');
  expect((await list())[0]).toBe(250 - height);
  // One row is always there.
  await page.setViewportSize({ ...PHONE, height: 200 });
  await drawn();
  expect((await list())[0]).toBe(54);
});

test('words that have no room open in full, and the box gets as much higher', async () => {
  await show({ line: '2 running', expanded: true, jobs: [job('a', { line: 'Run all tests of the app and of the website, and write down which of them are slow' }), job('b', { opens: true })] });
  const line = page.locator('.nk-job__line').first();
  const heights = async (): Promise<number[]> => [(await boxOf('.nk-job__line')).height, (await boxOf('.nk-ci-line__list')).height];
  expect(await heights()).toEqual([18, 98]);
  await line.click({ force: true });
  await drawn();
  const [words, list] = await heights();
  expect(words).toBeGreaterThanOrEqual(36);
  expect(list).toBe(54 + Math.max(44, words! + 8));
  expect([await line.innerText(), await count('.nk-job__more'), await called()]).toEqual(['Run all tests of the app and of the website, and write down which of them are slow', 0, []]);
});

test('it gets higher like on a spring then, and does not jump', async () => {
  await show({ line: '1 running', expanded: true, jobs: [job('a', { line: 'Run all tests of the app and of the website, and write down which of them are slow' })] });
  await hold();
  await page.locator('.nk-job__more').click();
  const high = (await pictures(60)).map(({ tag }) => tag);
  const [first, last] = [high[0]!, high.at(-1)!];
  expect([first < 60, last > 70]).toEqual([true, true]);
  expect(high.findIndex((one) => one > (54 + last) / 2)).toBeGreaterThan(3);
  // Its words stay as clear as they are.
  expect(await page.locator('.nk-ci-line__item').evaluate((item) => getComputedStyle(item).opacity)).toBe('1');
});

test('a job that comes back in the moment in which the list opens has its whole row at once', async () => {
  await show({ ...TWO, expanded: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await change({ ...TWO, expanded: true, jobs: [job('b')] });
  await page.waitForTimeout(700);
  await change({ ...TWO, expanded: false, jobs: [job('b')] });
  await page.waitForTimeout(900);
  expect(await count('.nk-ci-line__list')).toBe(0);
  await hold();
  await change({ ...TWO, expanded: true });
  await page.clock.runFor(16);
  expect(await page.locator('.nk-ci-line__item').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))).toEqual([44, 44]);
});

test('its drawing takes the width of the edge from the box, whatever that is', async () => {
  await show({ ...TWO, expanded: true });
  const wide = await page.addStyleTag({ content: ':root { --border-width-floating: 3px; }' });
  await show({ ...TWO, expanded: true });
  const [edge, line, tag] = await page.evaluate(() => [getComputedStyle(document.querySelector('.nk-ci')!).borderTopWidth, getComputedStyle(document.querySelector('.nk-ci-line__edge')!).strokeWidth, getComputedStyle(document.querySelector('.nk-ci-tag')!, '::after').borderTopWidth]);
  expect([edge, line, tag]).toEqual(['3px', '3px', '3px']);
  await wide.evaluate((sheet) => (sheet as Element).remove());
});

test('what stands above the box makes room for the tag, and does not jump', async () => {
  const none = { chip: true, jobs: [] };
  await show(none);
  await hold();
  const away = async (howMany: number): Promise<number[]> => (await pictures(howMany)).map(({ chip }) => chip);
  expect(await away(1)).toEqual([8]);
  await change({ ...TWO, chip: true });
  const grows = await away(50);
  // Eight above the box, and eleven for the upper half of the tag.
  expect(grows.at(-1)).toBe(19);
  for (const [i, one] of grows.entries()) expect(one - (grows[i - 1] ?? 8)).toBeLessThan(5);
  await change(none);
  await page.clock.runFor(1500);
  expect(await away(1)).toEqual([8]);
});

test('one can hit the tag like something of 48, a whole row, and Stop beside its words. The field below stays the field', async () => {
  await show({ line: '2 running', jobs: [job('a', { opens: true }), job('b')] });
  const tag = await boxOf('.nk-ci-tag');
  for (const y of [tag.y - 15, tag.y + tag.height + 9]) {
    await page.mouse.click(tag.x + tag.width / 2, y);
    expect(await count('.nk-ci-line__list'), `${y - tag.y}`).toBe(1);
    // Open, it reaches further up, because the first row begins right below it.
    const now = await boxOf('.nk-ci-tag');
    await page.mouse.click(now.x + now.width / 2, now.y - 25);
    expect(await count('.nk-ci-line__list')).toBe(0);
  }
  await click();
  const row = await boxOf('.nk-ci-line__item');
  // Beside its sign, on the sign, on its words, behind them, and on the time. At its upper end, too, where the tag is near.
  const time = await boxOf('.nk-job__time');
  const places = [[row.x - 4, 22], [row.x + 12, 22], [row.x + 45, 22], [row.x + 150, 22], [time.x + 10, 22], [row.x + 45, 2]] as const;
  for (const [x, y] of places) await page.mouse.click(x, row.y + y);
  expect(await called()).toEqual(places.map(() => 'open a'));
  await page.locator('.nk-job .nk-btn--xs').first().click();
  expect((await called()).slice(places.length)).toEqual(['stop a']);
  // A timer without a place that it leads to does nothing.
  const second = (await page.locator('.nk-ci-line__item').nth(1).boundingBox())!;
  await page.mouse.click(second.x + 60, second.y + 20);
  await page.mouse.click(second.x + 60, second.y + second.height + 25);
  expect([(await called()).length, await page.evaluate(() => document.activeElement!.tagName), await count('.nk-ci-line__list')]).toEqual([places.length + 1, 'TEXTAREA', 1]);
});

test('whoever stops a job with the mouse does not find the ring of the keyboard at the tag when its row goes', async () => {
  await show({ ...TWO, expanded: true });
  await page.locator('.nk-job .nk-btn--xs').first().click();
  await change({ ...TWO, line: '1 running', expanded: true, jobs: [job('b')] });
  expect(await page.evaluate(() => document.activeElement!.className)).not.toContain('nk-ci-tag');
  // With the keyboard, he is there.
  await page.locator('.nk-job .nk-btn--xs').first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await change({ ...TWO, line: '1 running', expanded: true, jobs: [job('c')] });
  expect(await page.evaluate(() => document.activeElement!.className)).toContain('nk-ci-tag');
});

test('whoever writes goes on writing while the list opens, and it goes along when the field gets higher', async () => {
  await show(TWO);
  await page.locator('textarea').click();
  await page.keyboard.type('Look at the ');
  await click();
  await page.keyboard.type('tests');
  expect(await page.locator('textarea').inputValue()).toBe('Look at the tests');
  const before = await boxOf('.nk-ci-line__list');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Shift+Enter');
  await drawn();
  const after = await boxOf('.nk-ci-line__list');
  expect([before.y - after.y > 20, after.height]).toEqual([true, before.height]);
  // The drawing is as high as both together.
  const [edge, row] = [await page.locator('.nk-ci-line__edge').evaluate((line: SVGGraphicsElement) => line.getBBox().height), await boxOf('.nk-ci-line')];
  expect(Math.abs(edge - row.height - after.height)).toBeLessThan(2);
  await page.keyboard.press('Escape');
  expect([await count('.nk-ci-line__list'), await page.evaluate(() => document.activeElement!.tagName)]).toEqual([0, 'TEXTAREA']);
});

/** The message box as pixels, with some room around it. */
const taken = async (one: typeof page): Promise<PNG> => {
  const { x, y, width, height } = (await one.locator('.nk-ci').boundingBox())!;
  return PNG.sync.read(await one.screenshot({ clip: { x: x - 4, y: y - 4, width: width + 8, height: height + 12 } }));
};
// With a fraction, Safari and Firefox put one row of pixels somewhere else. Chrome is the browser of the phones that have one.
test.each(process.env['BROWSER'] ? [1, 2] : [1, 1.25, 2, 2.625])('its line does not change when it begins to open, at a zoom of %d', async (zoom) => {
  const zoomed = await page.context().browser()!.newPage({ deviceScaleFactor: zoom, viewport: PHONE });
  await zoomed.goto(page.url());
  await zoomed.clock.install();
  await zoomed.evaluate((given) => (globalThis as unknown as OnPage).show(given), TWO);
  await zoomed.clock.pauseAt((await zoomed.evaluate(() => Date.now())) + 1000);
  const closed = await taken(zoomed);
  // The clock stands still, so this is the drawing at the very first moment.
  await zoomed.locator('.nk-ci-tag').click();
  expect(await zoomed.locator('.nk-ci-line__edge').count()).toBe(1);
  await zoomed.mouse.move(1, 1);
  const drawing = await taken(zoomed);
  const far = closed.data.reduce((most, one, i) => Math.max(most, Math.abs(one - drawing.data[i]!)), 0);
  // Only the smoothing of a curve is a little different. A line of another width would be 150 off.
  expect(far).toBeLessThan(110);
  await zoomed.close();
});

test('there is never a picture without the line, and never one with two of them', async () => {
  await show(TWO);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // In every real picture of the screen, right before the browser draws it.
  const seen = await page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const all: string[] = [];
        const tag = document.querySelector<HTMLElement>('.nk-ci-tag')!;
        const look = (): void => {
          const own = getComputedStyle(document.querySelector('.nk-ci')!).borderImageSource === 'none';
          const drawing = (document.querySelector('.nk-ci-line__edge')?.getAttribute('d') ?? '').length > 0;
          all.push(own ? (drawing ? 'both' : 'own') : drawing ? 'drawing' : 'none');
          if (all.length === 6 || all.length === 60) tag.click();
          if (all.length < 120) requestAnimationFrame(look);
          else done(all);
        };
        tag.click();
        requestAnimationFrame(look);
      }),
  );
  expect([seen.includes('none'), seen.includes('both'), seen.at(-1)]).toEqual([false, false, 'drawing']);
  expect([seen.includes('own'), seen.includes('drawing')]).toEqual([true, true]);
});

test('whoever wants less motion gets the open list at once', async () => {
  await show(TWO);
  await click();
  expect((await boxOf('.nk-ci-line__list')).height).toBe(98);
  await click();
  expect(await count('.nk-ci-line__list')).toBe(0);
});
