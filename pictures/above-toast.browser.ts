// What only a browser can tell about the short messages: they lie above a dialog and can be closed there, they wait when nobody can see
// them, and nobody who is writing notices them in his field. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';
import type { NockerlToastOptions } from '../packages/react/src/index';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { say: (message: NockerlToastOptions) => () => void; heard: () => string[]; hostAt: (place: 'bottom' | 'top' | '') => void; act: () => void };

beforeAll(async () => void ({ page, close } = await open('above-toast.tsx', [], { viewport: { width: 1000, height: 700 } })));
afterAll(() => close());
beforeEach(async () => {
  await page.reload();
  await page.waitForSelector('#opener');
  await page.mouse.move(10, 600);
  await page.evaluate(() => (globalThis as unknown as OnPage).hostAt('bottom'));
});

const say = (message: NockerlToastOptions): Promise<void> => page.evaluate((one) => void (globalThis as unknown as OnPage).say(one), message);
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
/** The messages that stay, from the top to the bottom of the window. */
const shown = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.nk-toasts__slot:not([inert]) .nk-to')].sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y).map((one) => one.querySelector('.nk-to__msg')!.textContent!));
const isShown = (words: string[]): Promise<unknown> => page.waitForFunction((all) => [...document.querySelectorAll('.nk-toasts__slot:not([inert]) .nk-to__msg')].map((one) => one.textContent).sort().join() === all.join(), [...words].sort());
const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement!.getAttribute('name') ?? document.activeElement!.id);
const settled = (): Promise<unknown> => page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || Number(one.effect!.getComputedTiming().endTime) > 1000));
async function openDialog(): Promise<void> {
  await page.click('#opener');
  await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'title');
  await heard(); // the click on that button
}

test('at most three, the newest on top. The oldest one goes, and one that stays goes last', async () => {
  await say({ message: 'stays', duration: 0 });
  for (const message of ['1', '2']) await say({ message });
  await isShown(['stays', '1', '2']);
  expect(await shown()).toEqual(['2', '1', 'stays']);
  await say({ message: '3' });
  await isShown(['stays', '2', '3']);
  for (const message of ['4', '5']) await say({ message, duration: Infinity });
  await isShown(['stays', '4', '5']);
  await say({ message: '6', duration: 0 });
  await isShown(['4', '5', '6']);
});

test('they stand 16 from the edge and 8 apart, in the corner or in the middle at the top', async () => {
  const boxes = (): Promise<number[][]> => page.evaluate(() => [...document.querySelectorAll('.nk-to')].map((one) => { const { x, y, right, bottom } = one.getBoundingClientRect(); return [x, y, right, bottom]; }));
  await say({ message: 'one' });
  await say({ message: 'two' });
  await isShown(['one', 'two']);
  await settled();
  const [one, two] = await boxes();
  expect([one![0], one![2], one![3], one![1]! - two![3]!]).toEqual([624, 984, 684, 8]);
  await say({ message: 'above', place: 'top' });
  await isShown(['one', 'two', 'above']);
  await settled();
  const above = (await boxes())[2]!;
  expect([above[0], above[1], above[2]]).toEqual([320, 16, 680]);
});

test('it goes when its time is over, and waits while somebody points at it or the tab is in the background', async () => {
  const hidden = (is: boolean): Promise<void> => page.evaluate((now) => { Object.defineProperty(document, 'hidden', { configurable: true, value: now }); document.dispatchEvent(new Event('visibilitychange')); }, is);
  await say({ message: 'short', duration: 300 });
  await isShown(['short']);
  await isShown([]);
  await page.waitForFunction(() => !document.querySelector('.nk-above')); // nothing is left of it

  await say({ message: 'in the background', duration: 300 });
  await isShown(['in the background']);
  await hidden(true);
  await page.waitForTimeout(700);
  expect(await shown()).toEqual(['in the background']);
  await hidden(false);
  await isShown([]);

  await say({ message: 'read', duration: 600 });
  await isShown(['read']);
  await page.hover('.nk-to');
  await page.waitForTimeout(900);
  expect(await shown()).toEqual(['read']);
  await page.mouse.move(10, 600);
  await isShown([]);
}, 20_000);

test('above a dialog it can be read and closed, and the dialog stays as it is', async () => {
  await openDialog();
  await page.keyboard.type('Clean up');
  await page.keyboard.press('Enter');
  await isShown(['The server does not answer.']);
  if (page.context().browser()!.browserType().name() === 'chromium') {
    const chrome = await page.context().newCDPSession(page);
    const { nodes } = await chrome.send('Accessibility.getFullAXTree');
    const found = nodes.filter((node) => !node.ignored && node.role?.value === 'button').map((node) => String(node.name?.value));
    expect(found.sort()).toEqual(['Cancel', 'Close', 'Confirm', 'Dismiss', 'Dismiss notification']);
  }
  await settled();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await isShown([]);
  // Whoever was writing goes on in the same field.
  await page.keyboard.type('!');
  expect([await focused(), await page.inputValue('[name=title]'), await heard()]).toEqual(['title', 'Clean up!', []]);
});

test('a dialog that opens later does not cover it, and its countdown goes on', async () => {
  await say({ message: 'was there first', duration: 4000 });
  await isShown(['was there first']);
  await openDialog();
  const ring = (): Promise<number> => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.nk-to__ring')!).getPropertyValue('--nk-to-sweep')));
  const first = await ring();
  await page.waitForTimeout(400);
  const later = await ring();
  expect([first < 360, later < first, later > 0]).toEqual([true, true, true]);
  expect(await page.evaluate(() => { const { x, y, width, height } = document.querySelector('.nk-to')!.getBoundingClientRect(); return !!document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.nk-to'); })).toBe(true);
});

test('Escape closes it only when the focus is in it, and nothing else with it', async () => {
  await openDialog();
  await say({ message: 'one', duration: 0 });
  await isShown(['one']);
  await page.getByRole('button', { name: 'Dismiss notification' }).focus();
  await page.keyboard.down('Escape');
  for (let n = 0; n < 4; n++) await page.keyboard.down('Escape'); // held a little too long
  await page.keyboard.up('Escape');
  await isShown([]);
  expect([await focused(), await page.locator('[role=dialog]').count(), await heard()]).toEqual(['title', 1, []]);

  await say({ message: 'two', duration: 0 });
  await isShown(['two']);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  expect(await shown()).toEqual(['two']);
});

test('one with the same id takes its place, an action closes it, and a click in it does not reach the page', async () => {
  await say({ id: 'save', message: 'Saving', duration: 0 });
  await say({ id: 'save', message: 'Saved' });
  await isShown(['Saved']);
  await page.evaluate(() => (globalThis as unknown as OnPage).act());
  await isShown(['Saved', 'Deleted']);
  await settled();
  await page.getByRole('button', { name: 'Undo' }).click();
  await isShown(['Saved']);
  expect(await heard()).toEqual(['Undo']);
});

test('one from before the host was there comes as soon as it is', async () => {
  await page.evaluate(() => (globalThis as unknown as OnPage).hostAt(''));
  await say({ message: 'early' });
  await page.waitForTimeout(100);
  expect(await shown()).toEqual([]);
  await page.evaluate(() => (globalThis as unknown as OnPage).hostAt('top'));
  await isShown(['early']);
  expect(await page.locator('.nk-toasts--top .nk-to').count()).toBe(1);
});
