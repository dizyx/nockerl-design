// What only a browser can tell about a menu and a popover above the page: where they stand, that a click beside them presses nothing else, that
// Escape does one thing at a time, and where the focus goes. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { heard: () => string[]; grow: (to: number) => void };
type Rect = { left: number; right: number; top: number; bottom: number };

beforeAll(async () => void ({ page, close } = await open('above-menu.tsx', [], { viewport: { width: 1000, height: 640 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.mouse.move(2, 2);
  await page.goto(page.url().replace(/#.*/, ''));
  await page.reload();
  await page.waitForSelector('#below');
});

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name, exact: true });
const entry = (name: string): ReturnType<typeof page.locator> => page.locator('[role^=menuitem]', { hasText: name });
/** How many lists or panels are open. What is on its way out does not count. */
const opened = (): Promise<number> => page.locator('.nk-above:not([inert]) :is([role=menu], .nk-pp-pop)').count();
const gone = (): Promise<unknown> => page.waitForFunction(() => !document.querySelector('.nk-above'));
const focused = (): Promise<string> => page.evaluate(() => { const now = document.activeElement!; return now.getAttribute('name') || now.getAttribute('aria-label') || now.querySelector('.nk-mn-item__lbl')?.textContent || now.id || now.textContent || now.tagName; });
const rects = (selector: string): Promise<Rect[]> => page.evaluate((all) => [...document.querySelectorAll(all)].map((one) => { const { left, right, top, bottom } = one.getBoundingClientRect(); return { left, right, top, bottom }; }), selector);
const rect = async (selector: string): Promise<Rect> => (await rects(selector))[0]!;
/** Whether somebody can see and hit it, or whether something lies above it. */
const seen = (text: string): Promise<boolean> => page.evaluate((words) => {
  const one = [...document.querySelectorAll('.nk-mn-item__lbl, .nk-pp-in b')].find((each) => each.textContent === words)!;
  const { left, top, width, height } = one.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!hit && (one.contains(hit) || hit.contains(one)) && !!hit.closest('[role=menu], .nk-pp-pop');
}, text);

test('a menu lies above everything, right below its button, and a click in it does not reach the row', async () => {
  await button('Actions').click();
  expect(await heard()).toEqual([]);
  const [menu, its] = [await rect('[role=menu]'), await rect('[aria-label=Actions]')];
  expect([menu.left - its.left, menu.top - its.bottom, await seen('Delete')]).toEqual([0, 6, true]);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.nk-mn-item')!).textTransform)).toBe('none');
  await entry('Wrap lines').click();
  expect([await heard(), await opened()]).toEqual([['wrap'], 1]);
  await page.locator('.nk-mn-section').click();
  expect([await heard(), await opened()]).toEqual([[], 1]);
});

test('the list of an entry stands beside its menu, 5 below the entry, and in a corner on the other side', async () => {
  for (const [name, side] of [['Actions', 'right'], ['In the corner', 'left']] as const) {
    await button(name).click();
    await entry('Export as').hover();
    const [menu, list] = await rects('[role=menu]') as [Rect, Rect];
    const its = await rect('.nk-mn-item[aria-expanded=true]');
    // In the corner it slides up, until it stands inside of the window.
    const top = Math.min(its.top + 5, 632 - (list.bottom - list.top));
    expect([name, side === 'right' ? list.left - menu.right : menu.left - list.right, Math.abs(list.top - top) < 1, await seen('JSON')]).toEqual([name, 10, true, true]);
    expect([menu.right <= 992, menu.bottom <= 632, list.bottom <= 632]).toEqual([true, true, true]);
    await entry('JSON').click();
    await gone();
  }
  expect(await heard()).toEqual(['json', 'json']);
});

test('without room anywhere, a menu gets lower and scrolls, and the keys reach every entry', async () => {
  await button('Many').focus();
  await page.keyboard.press('Enter');
  const [menu, its] = [await rect('[role=menu]'), await rect('[aria-label=Many]')];
  expect([menu.top, its.top - menu.bottom, await focused(), await seen('Model 30')]).toEqual([8, 6, 'Model 1', false]);
  await page.keyboard.press('End');
  expect([await focused(), await seen('Model 30')]).toEqual(['Model 30', true]);
  await page.setViewportSize({ width: 1000, height: 1300 });
  await page.waitForFunction(() => { const { height } = document.querySelector('[role=menu]')!.getBoundingClientRect(); return height > 900; });
  await page.setViewportSize({ width: 1000, height: 640 });
});

test('a click beside it only closes it, and so does the other button of the mouse', async () => {
  const { x, y } = (await page.locator('#below').boundingBox())!;
  for (const [name, by] of [['Actions', 'left'], ['Actions', 'right'], ['The last one', 'left']] as const) {
    await button(name).click();
    expect(await opened()).toBe(1);
    await page.mouse.click(x + 5, y + 5, { button: by });
    expect([await opened(), await heard(), await focused()]).toEqual([0, [], name]);
    // It is still on its way out, and does not catch clicks any more.
    await page.mouse.click(x + 5, y + 5);
    expect(await heard()).toEqual(['below']);
    await gone();
  }
});

test('Escape closes one after the other, and the page never hears it', async () => {
  await button('Actions').click();
  await entry('Export as').click();
  const left = [await opened()];
  for (let n = 0; n < 2; n++) {
    await page.keyboard.press('Escape');
    left.push(await opened());
  }
  expect([left, await focused(), await heard()]).toEqual([[2, 1, 0], 'Actions', []]);
  await page.keyboard.press('Escape');
  expect(await heard()).toEqual(['a library heard Escape', 'the page heard Escape']);

  // A select in a popover: first its list, then the popover.
  await page.click('#popover');
  await page.getByRole('combobox').click();
  await page.keyboard.press('Escape');
  // It is still on its way back into its field, and nobody can reach it any more.
  expect([await page.locator('[role=listbox]').evaluate((one) => !!one.closest('[inert]')), await opened()]).toEqual([true, 1]);
  await page.keyboard.press('Escape');
  expect([await opened(), await focused(), await heard()]).toEqual([0, 'popover', []]);
});

test('Enter, Space and the arrow down open it once, and Space turns a switch once', async () => {
  // The mouse lies where the last entry comes up. As long as nobody moves it, it does not count.
  const its = await rect('[aria-label=Actions]');
  await page.mouse.move(its.left + 60, its.bottom + 250);
  for (const key of ['Enter', 'Space', 'ArrowDown']) {
    await button('Actions').focus();
    await page.keyboard.press(key);
    await page.waitForTimeout(100);
    expect([key, await opened(), await focused()]).toEqual([key, 1, 'Rename']);
    await page.keyboard.press('Escape');
    await gone();
  }
  await page.keyboard.press('Space');
  await page.waitForSelector('.nk-mn-item--danger:hover'); // so the mouse really lies there
  const ground = (): Promise<string> => page.evaluate(() => getComputedStyle(document.querySelector('.nk-mn-item--danger')!).backgroundColor);
  const before = await ground();
  await page.mouse.move(its.left + 61, its.bottom + 250);
  await page.waitForFunction(() => document.activeElement?.matches('.nk-mn-item--danger'));
  expect([before, (await ground()) === before]).toEqual(['rgba(0, 0, 0, 0)', false]);
  await page.keyboard.press('Home');
  for (let n = 0; n < 2; n++) await page.keyboard.press('ArrowDown'); // the one that is off is left out
  await page.keyboard.press('Space');
  expect([await focused(), await heard(), await opened(), await entry('Wrap lines').getAttribute('aria-checked')]).toEqual(['Wrap lines', ['wrap'], 1, 'false']);
  // Space on an entry closes the menu, and does not open it again when the key goes up.
  for (const key of ['ArrowDown', 'ArrowRight', 'Space']) await page.keyboard.press(key);
  await gone();
  expect([await heard(), await focused(), await opened()]).toEqual([['md'], 'Actions', 0]);
});

test('letters lead to an entry, and a space belongs to a name as long as somebody types', async () => {
  await button('Actions').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('e');
  const first = await focused();
  await page.waitForTimeout(650);
  await page.keyboard.type('open t');
  expect([first, await focused(), await opened(), page.url().includes('#')]).toEqual(['Export as', 'Open the project', 1, false]);
  await page.waitForTimeout(650);
  await page.keyboard.press('Space');
  await gone();
  expect(await heard()).toEqual(['open']);
});

test('on its straight way to the list beside an entry, the mouse does not lose it', async () => {
  const middle = async (one: ReturnType<typeof entry>): Promise<{ x: number; y: number }> => { const { x, y, width, height } = (await one.boundingBox())!; return { x: x + width / 2, y: y + height / 2 }; };
  /** From the left part of the entry, as somebody does who reads its first letters. */
  const start = async (): Promise<void> => {
    await button('Actions').click();
    const { x, y } = await middle(entry('Export as'));
    await page.mouse.move(x - 40, y - 2);
    await page.mouse.move(x - 40, y);
    expect(await focused()).toBe('Markdown');
  };
  for (const name of ['JSON', 'Text', 'Website']) {
    await start();
    const to = await middle(entry(name));
    await page.mouse.move(to.x, to.y, { steps: 25 });
    expect([name, await opened(), await focused()]).toEqual([name, 2, name]);
    await page.mouse.click(to.x, to.y);
    await gone();
  }
  expect(await heard()).toEqual(['json', 'txt', 'html']);
  // On that way it colors nothing. When it stops there, it is meant after all.
  await start();
  const [from, below] = [await middle(entry('Export as')), await middle(entry('Delete'))];
  await page.mouse.move(from.x + 60, below.y - 10, { steps: 25 });
  const ground = (): Promise<string> => page.evaluate(() => getComputedStyle(document.querySelector('.nk-mn-item--danger')!).backgroundColor);
  expect([await opened(), await focused(), await ground()]).toEqual([2, 'Markdown', 'rgba(0, 0, 0, 0)']);
  await page.waitForFunction(() => document.activeElement?.textContent === 'Delete');
  expect([await opened(), (await ground()) === 'rgba(0, 0, 0, 0)']).toEqual([1, false]);
  // From now on it counts, also when somebody goes on with the keys.
  await page.keyboard.press('ArrowUp');
  expect([await focused(), (await ground()) === 'rgba(0, 0, 0, 0)']).toEqual(['Export as', false]);
  await page.keyboard.press('Escape');
  await gone();
  // And straight down is no way to a list at the right.
  await start();
  await page.mouse.move(from.x - 40, below.y, { steps: 10 });
  expect([await opened(), await focused()]).toEqual([1, 'Delete']);
}, 20_000);

test('an entry with an address is a real link, for the mouse and the keys', async () => {
  const address = (): string => page.url().split('#')[1] ?? '';
  await button('Actions').click();
  await entry('Open the project').click();
  await page.waitForFunction(() => location.hash === '#project');
  await gone();
  for (const key of ['Enter', 'Space']) {
    await page.evaluate(() => history.replaceState(null, '', location.pathname));
    await button('Actions').focus();
    // The mouse still lies where the entry comes up, and does not get in the way.
    for (const one of ['Enter', 'ArrowDown', key]) await page.keyboard.press(one);
    await page.waitForFunction(() => location.hash === '#project');
    expect([key, address(), await focused()]).toEqual([key, 'project', 'Actions']);
    await gone();
  }
  expect(await heard()).toEqual(['open', 'open', 'open']);
});

test('what an entry opens gets the focus, and gives it back to the button', async () => {
  await button('Actions').click();
  await entry('Rename').click();
  await gone();
  expect(await focused()).toBe('new-name');
  await button('Actions').click();
  await entry('Delete').click();
  await page.waitForSelector('[role=dialog][data-shown=true]');
  await page.waitForFunction(() => document.activeElement?.closest('[role=dialog]'));
  await page.keyboard.press('Escape');
  await gone();
  expect([await focused(), await heard()]).toEqual(['Actions', ['rename', 'delete']]);
});

test('a tooltip around the same button is silent while the menu is open, and no button in the row jumps', async () => {
  const words = (): Promise<number> => page.locator('[role=tooltip]').count();
  const row = (): Promise<number[]> => page.evaluate(() => [...document.querySelectorAll('#both > button')].map((one) => one.getBoundingClientRect().left));
  const before = await row();
  await button('With a tooltip').hover();
  await page.waitForSelector('[role=tooltip]');
  await button('With a tooltip').click();
  expect([await opened(), await row()]).toEqual([1, before]);
  await page.waitForFunction(() => !document.querySelector('[role=tooltip]'));
  await page.mouse.move(2, 2);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  expect([await words(), await focused()]).toEqual([0, 'With a tooltip']); // the focus came back, and nobody asked for the words
  await button('The last one').click();
  expect([await opened(), await row()]).toEqual([1, before]);
});

test('a popover stands in the middle of its button with its beak, and what is in it can close it', async () => {
  await page.click('#popover');
  await page.mouse.move(2, 2);
  await page.waitForTimeout(150); // the button comes down again, and the popover with it
  const [panel, its, beak] = [await rect('.nk-pp-pop'), await rect('#popover'), await rect('.nk-pp-arrow')];
  const middle = ({ left, right }: Rect): number => (left + right) / 2;
  expect([Math.abs(middle(panel) - middle(its)) < 1, Math.abs(middle(beak) - middle(its)) < 1.01, panel.top - its.bottom, await focused()]).toEqual([true, true, 12, 'Rename the session']);
  await page.keyboard.press('Tab');
  expect(await focused()).toBe('first');
  await page.click('#save');
  expect([await opened(), await heard(), await focused()]).toEqual([0, ['saved'], 'popover']);
  await gone();
  await page.keyboard.press('Enter');
  expect(await focused()).toBe('first');
});

test('a popover takes the side that somebody wants, and its beak points at the button, also when it had to slide', async () => {
  await button('The last one').click(); // at the right there is no room
  const [panel, its] = [await rect('.nk-pp-pop'), await rect('[aria-label="The last one"]')];
  expect(its.left - panel.right).toBe(12);
  await page.keyboard.press('Escape');
  await gone();
  await button('At the edge').click();
  const [second, edge, beak] = [await rect('.nk-pp-pop'), await rect('[aria-label="At the edge"]'), await rect('.nk-pp-arrow')];
  expect([second.left, edge.top - second.bottom, Math.abs((beak.left + beak.right) / 2 - (edge.left + edge.right) / 2) < 1.01]).toEqual([10, 12, true]);
});

test('a popover that is higher than the window scrolls, and its beak stays outside', async () => {
  await button('A long one').click();
  const [panel, its, beak] = [await rect('.nk-pp-pop'), await rect('button[aria-expanded=true]'), await rect('.nk-pp-arrow')];
  expect([panel.top, panel.bottom, panel.left - its.right, beak.left < panel.left, await seen('The last line')]).toEqual([10, 630, 12, true, false]);
  await page.mouse.move(panel.left + 50, 300);
  for (let n = 0; n < 4; n++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(60); }
  expect([await seen('The last line'), await page.evaluate(() => window.scrollY)]).toEqual([true, 0]);
});

test('a menu at a point, and one from several buttons', async () => {
  const { x, y } = (await page.locator('#ground').boundingBox())!;
  await page.mouse.click(x + 30, y + 20, { button: 'right' });
  const menu = await rect('[role=menu]');
  expect([Math.round(menu.left - x), menu.bottom <= y + 14 || menu.top >= y + 26]).toEqual([30, true]);
  await page.mouse.click(x + 60, y + 30, { button: 'right' });
  expect([await opened(), await focused()]).toEqual([0, 'ground']);
  await gone();
  await button('One').click();
  await entry('Delete').click();
  expect(await heard()).toEqual(['delete']);
});

test('meanwhile the page holds still, and they go along when their button moves', async () => {
  await button('Actions').click();
  await entry('Export as').hover();
  const before = await rects('[role=menu]');
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.evaluate(() => (globalThis as unknown as OnPage).grow(100));
  await page.waitForFunction((top) => document.querySelectorAll('[role=menu]')[1]!.getBoundingClientRect().top === top, before[1]!.top + 40);
  expect((await rects('[role=menu]')).map(({ top }, n) => top - before[n]!.top)).toEqual([40, 40]);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.wheel(0, 200);
  await page.waitForFunction(() => window.scrollY === 200);
});
