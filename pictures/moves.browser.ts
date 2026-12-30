// Whatever comes grows into its place, what goes gives it back, and nothing around it jumps. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('moves.tsx'));
  await page.setViewportSize({ width: 411, height: 700 });
  // The clock of the page stands still, and goes on by one picture of the screen at a time.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());
beforeEach(() => page.emulateMedia({ reducedMotion: 'no-preference' }));

type OnPage = { show: (scene: string, now: string[]) => Promise<void>; change: (now: string[]) => void; called: string[] };
const show = async (scene: string, ...now: string[]): Promise<void> => {
  await page.evaluate(([one, all]) => (globalThis as unknown as OnPage).show(one, all), [scene, now] as const);
  await page.clock.runFor(100);
};
const change = (...now: string[]): Promise<void> => page.evaluate((all) => (globalThis as unknown as OnPage).change(all), now);
const called = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).called);
const count = (selector: string): Promise<number> => page.locator(selector).count();

type Side = 'top' | 'left' | 'width' | 'height';
const at = (selector: string, side: Side): Promise<number> => page.evaluate(([one, which]) => [...document.querySelectorAll(one)].at(-1)!.getBoundingClientRect()[which], [selector, side] as const);
/** The browser has drawn it, and whoever wants to know about a size has heard of it. That does not wait for the clock of the page. */
const drawn = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => {
  const sizes = new ResizeObserver(() => {
    sizes.disconnect();
    done();
  });
  sizes.observe(document.body);
}));
/** Where something is in each picture, until it stands still for ten of them. The first one is from before the change. */
async function way(selector: string, side: Side, does: () => Promise<unknown>): Promise<number[]> {
  const all = [await at(selector, side)];
  await does();
  all.push(await at(selector, side));
  for (let still = 0; still < 10 && all.length < 120; ) {
    await page.clock.runFor(16);
    await drawn();
    all.push(await at(selector, side));
    still = Math.abs(all.at(-1)! - all.at(-2)!) < 0.01 ? still + 1 : 0;
  }
  return all;
}
/** It goes there in one direction, begins where it was, and no step is larger than a quarter of the whole way. */
function isSmooth(all: number[], long: number): void {
  const [first, last] = [all[0]!, all.at(-1)!];
  const steps = all.slice(1).map((one, i) => one - all[i]!);
  expect([Math.round(last - first), steps.every((step) => step * Math.sign(long) > -0.5), Math.max(...steps.map(Math.abs)) < Math.abs(long) * 0.25 + 0.5]).toEqual([long, true, true]);
}
/** What moves leaves nothing behind. */
const style = (selector: string): Promise<(string | null)[]> => page.evaluate((one) => [...document.querySelectorAll(one)].map((it) => it.getAttribute('style') || null), selector);

test('the first picture comes out from behind the message box, and the last one goes back there', async () => {
  await show('pictures');
  // 52 high, 4 above it for its button, 8 above and below, and the space to the box.
  isSmooth(await way('.nk-ci', 'top', () => change('a')), 80);
  expect(await style('.nk-ap, .nk-ap__slot')).toEqual([null, null]);
  isSmooth(await way('.nk-ci', 'top', () => change()), -80);
  expect(await count('.nk-ap')).toBe(0);
});

test('with a tag on the box, the picture stands further away from it, and that goes with it', async () => {
  await show('pictures', 'reply');
  isSmooth(await way('.nk-ci', 'top', () => change('reply', 'a')), 91);
  isSmooth(await way('.nk-ci', 'top', () => change('reply')), -91);
});

test('one more picture grows into the row, and one that goes makes room for the others', async () => {
  await show('pictures', 'a', 'b');
  const before = await at('.nk-ap__slot', 'left');
  isSmooth(await way('.nk-ap__slot', 'left', () => change('b')), -64);
  expect([await count('.nk-ap__slot'), Math.round(await at('.nk-ap__slot', 'left') - before)]).toEqual([1, -64]);
  await change('b', 'c');
  expect(await at('.nk-ap__slot', 'left')).toBe(before);
  await page.clock.runFor(400);
  expect(await style('.nk-ap__slot')).toEqual([null, null]);
});

test('whoever takes a picture away with the keyboard is at the next one, and then in the field', async () => {
  await show('pictures', 'a', 'b');
  const at = (): Promise<string> => page.evaluate(() => document.activeElement!.getAttribute('aria-label')!);
  await page.locator('.nk-ap__x').first().focus();
  await page.keyboard.press('Enter');
  await change('b');
  expect([await called(), await at()]).toEqual([['remove 0'], 'Remove b']);
  await page.keyboard.press('Enter');
  await change();
  expect(await at()).toBe('Message');
});

test('a banner folds up when somebody closes it, what stands below it comes along, and then the app hears of it', async () => {
  await show('banner', 'The server is back');
  const high = Math.round(await at('.nk-bn', 'height'));
  const all = await way('span:last-of-type', 'top', async () => {
    await page.locator('.nk-bn button').click();
    expect(await called()).toEqual([]);
  });
  // With the space between the two.
  isSmooth(all, -high - 16);
  expect([await called(), await count('.nk-bn')]).toEqual([['dismiss'], 0]);
  // As long as it says the same, it stays closed. Something else is another message.
  await change('The server is back');
  expect(await count('.nk-bn')).toBe(0);
  isSmooth(await way('span:last-of-type', 'top', () => change('The server is slow')), high + 16);
});

test('a banner that is taken away while it still folds up has been closed all the same', async () => {
  await show('banner', 'The server is back');
  await page.locator('.nk-bn button').click();
  await page.clock.runFor(48);
  await change();
  expect([await called(), await count('.nk-bn')]).toEqual([['dismiss'], 0]);
});

test('a session that ends makes room for the others, and a new one grows into the row', async () => {
  await show('sessions', 'Main', 'Main', 'Review', 'Night');
  const wide = Math.round(await page.locator('.nk-cchip').nth(1).evaluate((one) => one.getBoundingClientRect().width));
  // The pill is as wide as it can be on a phone, so the plus only gets closer.
  isSmooth(await way('.nk-scb .nk-ico', 'left', () => change('Main', 'Main', 'Night')), -wide - 6);
  expect([await count('.nk-cchip'), await style('.nk-cchip')]).toEqual([2, [null, null]]);
  isSmooth(await way('.nk-scb .nk-ico', 'left', () => change('Main', 'Main', 'Review', 'Night')), wide + 6);
  expect(await style('.nk-cchip')).toEqual([null, null, null]);
});

test('in a wide window the pill gets narrower with it', async () => {
  await page.setViewportSize({ width: 850, height: 700 });
  await show('sessions', 'Main', 'Main', 'Review', 'Night');
  const wide = Math.round(await page.locator('.nk-cchip').nth(1).evaluate((one) => one.getBoundingClientRect().width));
  isSmooth(await way('.nk-scb', 'width', () => change('Main', 'Main', 'Night')), -wide - 8);
  await page.setViewportSize({ width: 411, height: 700 });
});

test('whoever changes his mind sees it turn around, and what goes away cannot be clicked', async () => {
  await show('sessions', 'Main', 'Main', 'Review', 'Night');
  const first = await at('.nk-scb .nk-ico', 'left');
  await change('Main', 'Main', 'Night');
  await page.clock.runFor(64);
  const before = await at('.nk-scb .nk-ico', 'left');
  expect([before < first - 10, await page.locator('.nk-cchip').nth(1).evaluate((one: HTMLElement) => one.inert)]).toEqual([true, true]);
  const all = await way('.nk-scb .nk-ico', 'left', () => change('Main', 'Main', 'Review', 'Night'));
  expect([Math.abs(all[1]! - before) < 1, all.at(-1), await page.locator('.nk-cchip').nth(1).evaluate((one: HTMLElement) => one.inert)]).toEqual([true, first, false]);
});

test('a folder whose rows load first goes on from where it was when they come', async () => {
  await show('folder', 'loading');
  const low = await at('.nk-tree', 'height');
  isSmooth(await way('.nk-tree', 'height', () => change('far', 'loading')), 28);
  // At rest.
  isSmooth(await way('.nk-tree', 'height', () => change('far')), 84);
  expect(await at('.nk-tree', 'height')).toBe(low + 4 * 28);
  // And while it still opens.
  await show('folder', 'loading');
  await change('far', 'loading');
  await page.clock.runFor(64);
  const now = await at('.nk-tree', 'height');
  const all = await way('.nk-tree', 'height', () => change('far'));
  expect([Math.abs(all[1]! - now) < 1, all.at(-1)]).toEqual([true, low + 4 * 28]);
  isSmooth(all, Math.round(low + 4 * 28 - now));
});

test('the words of a job unfold from their first line, and its sign does not jump', async () => {
  await show('job');
  const sign = await at('.nk-job__sign', 'top');
  const top = await at('.nk-ci-line__list', 'top');
  const list = await way('.nk-ci-line__list', 'top', () => page.locator('.nk-job__more').click());
  isSmooth(list, Math.round(list.at(-1)! - top));
  expect([list.at(-1)! < top - 10, (await at('.nk-job__sign', 'top')) < sign]).toEqual([true, true]);
  expect(await style('.nk-job__line')).toEqual([null]);
});

test.each([['alone', 37], ['in a group', 20]] as const)('why a subagent goes on unfolds below its title, and folds up with its words: %s', async (where, high) => {
  const why = 'Could not be stopped. The gateway did not answer.';
  const words = (): Promise<string[]> => page.locator('.nk-sub__why').allInnerTexts();
  await show('subagent', where);
  expect(await words()).toEqual([]);
  isSmooth(await way('.nk-sub__latest', 'top', () => change(where, why)), high);
  expect([await words(), await style('.nk-sub__why')]).toEqual([[why], [null]]);
  isSmooth(
    await way('.nk-sub__latest', 'top', async () => {
      await change(where);
      expect(await words()).toEqual([why]);
    }),
    -high,
  );
  expect(await words()).toEqual([]);
});

test('the list of a select goes back into its field', async () => {
  await show('select');
  const pop = '.nk-sel__pop';
  const seen = (): Promise<string> => page.locator(pop).evaluate((one) => getComputedStyle(one).opacity);
  await page.locator('[role=combobox]').click();
  await page.clock.runFor(32);
  await page.waitForFunction((one) => getComputedStyle(document.querySelector(one)!).opacity === '1', pop);
  await page.keyboard.press('Escape');
  expect([await count(pop), await page.locator('[role=combobox]').getAttribute('aria-expanded'), Number(await seen()) > 0]).toEqual([1, 'false', true]);
  // Whoever opens it again in between sees it turn around.
  await page.clock.runFor(48);
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await page.waitForFunction((one) => getComputedStyle(document.querySelector(one)!).opacity === '1', pop);
  await page.locator('[role=option]').nth(1).click();
  await page.clock.runFor(200);
  expect([await called(), await count(pop)]).toEqual([['b'], 0]);
});

test('the way back to the newest message comes up and goes down again', async () => {
  await show('latest', 'hidden');
  const look = (): Promise<[string, number]> => page.locator('.nk-latest').evaluate((one) => [getComputedStyle(one).display, one.getAnimations().length]);
  expect(await look()).toEqual(['none', 0]);
  await change('there');
  expect((await look())[1]).toBeGreaterThan(1);
  await page.waitForFunction(() => document.querySelector('.nk-latest')!.getAnimations().length === 0);
  expect((await look())[0]).toBe('inline-flex');
  await change('hidden');
  // One still sees it, but nobody can click on it.
  expect([await look(), await page.locator('.nk-latest').evaluate((one) => getComputedStyle(one).pointerEvents)]).toEqual([['inline-flex', expect.any(Number)], 'none'] as never);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.nk-latest')!).display === 'none');
});

test('for somebody who wants less motion it is there and gone at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show('pictures');
  const top = await at('.nk-ci', 'top');
  await change('a');
  expect((await at('.nk-ci', 'top')) - top).toBe(80);
  await change();
  expect([(await at('.nk-ci', 'top')) - top, await count('.nk-ap')]).toEqual([0, 0]);
  await show('banner', 'The server is back');
  await page.locator('.nk-bn button').click();
  expect([await called(), await count('.nk-bn')]).toEqual([['dismiss'], 0]);
  await show('latest', 'there');
  await change('hidden');
  expect(await page.locator('.nk-latest').evaluate((one) => getComputedStyle(one).display)).toBe('none');
});
