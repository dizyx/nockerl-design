// A card of a page with widgets that somebody holds, pulls with the mouse, or moves with the keyboard: another place, its menu, and back. `bun run pictures:browser`.
import { afterEach, expect, test } from 'bun:test';
import { calls, change, lifted, middleOf, on, order, page, places, rests, show, useGrid } from './grid';

useGrid();
// Whatever has failed, the next one begins without a pressed button.
afterEach(() => page.mouse.up());
const menu = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.nk-mn-menu[data-shown="true"] .nk-mn-item')].map((one) => one.textContent!.trim()));
const hasMenu = (): Promise<unknown> => page.waitForSelector('.nk-mn-menu[data-shown="true"]');
const noMenu = (): Promise<unknown> => page.waitForFunction(() => !document.querySelector('.nk-mn-menu'));
/** Whose card has the focus, and on what. */
const focused = (): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement!;
    return `${at.closest('.nk-wg__cell')?.querySelector('.nk-wdg__title')?.textContent ?? '-'} ${at.getAttribute('aria-label') ?? at.textContent}`;
  });
/** Where a card is right now, in the window. */
const cornerOf = async (id: string): Promise<[number, number]> => {
  const [x, y] = await on(id);
  return [x, y];
};
const near = (one: number, other: number, by = 2): boolean => Math.abs(one - other) <= by;

test('the mouse pulls a card from the sixth pixel on, the others make room, and the app hears the new order once', async () => {
  await show({ wide: 852, widgets: 'abcdefg' });
  const [x, y] = await on('a');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 5, y);
  expect(await lifted()).toBeUndefined();
  await page.mouse.move(x + 7, y);
  expect(await lifted()).toBe('a');
  // It has not jumped: it is where it was, and comes to the mouse from there.
  expect(near((await cornerOf('a'))[0], x, 3)).toBe(true);
  await rests();
  expect(near((await cornerOf('a'))[0], x + 7, 1)).toBe(true);
  const to = await on('c');
  await page.mouse.move(to[0], to[1], { steps: 8 });
  await rests();
  const held = await places();
  expect([await order(), await lifted(), near((await cornerOf('a'))[0], to[0])]).toEqual(['abcdefg+', 'a', true]);
  // The others have closed up, and the third place is free below the card.
  expect(['b', 'c', 'd'].map((id) => held[id]!.map(Math.round))).toEqual([[0, 0, 201, 201], [217, 0, 201, 201], [651, 0, 201, 201]]);
  expect(await calls()).toEqual([]);
  await page.mouse.up();
  await rests();
  expect([await calls(), await order(), await lifted(), await menu()]).toEqual([['order bcadefg'], 'bcadefg+', undefined, []]);
  expect((await places())['a']!.map(Math.round)).toEqual([434, 0, 201, 201]);
});

test('a card that somebody pulls is a little larger, lies above the others and has the long shadow, and on the way down it still lies above them', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const look = () =>
    page.evaluate(() => {
      const cell = document.querySelector('.nk-wg__cell')!;
      const [its, card] = [getComputedStyle(cell), getComputedStyle(cell.querySelector('.nk-wdg')!)];
      return [its.scale, its.zIndex, card.boxShadow.match(/0px (\d+)px 0px/)?.[1]];
    });
  const before = await look();
  const [x, y] = await on('a');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 60, { steps: 3 });
  await rests();
  expect([before, await look()]).toEqual([['none', 'auto', '1'], ['1.03', '1', '3']]);
  await page.mouse.up();
  expect((await look())[1]).toBe('1');
  await rests();
  expect(await look()).toEqual(before);
});

test('a click opens the card, a pull does not, and neither does a hold', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const [x, y] = await on('b');
  await page.mouse.click(x, y);
  expect(await calls()).toEqual(['open b']);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 3 });
  await page.mouse.up();
  await rests();
  expect(await calls()).toEqual([]);
  // The next click is one again.
  await page.mouse.click(x, y);
  expect(await calls()).toEqual(['open b']);
});

test('whoever holds one and lets go without moving it gets its menu, and "Take away" gives the focus to the next one', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const [x, y] = await on('b');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForSelector('[data-lifted]');
  await page.mouse.move(x + 2, y + 2);
  await page.mouse.up();
  await hasMenu();
  expect([await menu(), await calls(), await lifted()]).toEqual([['Take away'], [], undefined]);
  const [left, top] = await page.evaluate(() => {
    const at = document.querySelector('.nk-mn-menu')!.getBoundingClientRect();
    return [at.left, at.top];
  });
  expect([near(left!, x + 2, 3), near(top!, y + 8, 3)]).toEqual([true, true]);
  // The mouse is still there, and has chosen nothing.
  await page.waitForTimeout(100);
  expect((await menu()).length).toBe(1);
  await page.getByRole('menuitem', { name: 'Take away' }).click();
  await rests();
  expect([await calls(), await order(), await focused()]).toEqual([['remove b'], 'acd+', 'c c']);
});

test('the right button opens the same menu, also on a link in a card, and a field in it keeps the one of the browser', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  await page.locator('.nk-wg__cell a').nth(2).click({ button: 'right' });
  await hasMenu();
  expect(await menu()).toEqual(['Take away']);
  await page.keyboard.press('Escape');
  await noMenu();
  expect(await calls()).toEqual([]);
  const isIts = await page.evaluate(() => !document.querySelector('.nk-wg__cell input')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
  expect([isIts, await page.locator('.nk-mn-menu').count()]).toEqual([false, 0]);
});

test('Escape while somebody pulls puts it back, and nothing has happened', async () => {
  await show({ wide: 852, widgets: 'aBcd' });
  const [before, [x, y]] = [await places(), await on('a')];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 430, y + 30, { steps: 6 });
  await rests();
  expect(Math.round((await places())['B']![0])).toBe(0);
  await page.keyboard.press('Escape');
  expect(await lifted()).toBeUndefined();
  await page.mouse.move(x + 200, y, { steps: 3 });
  await page.mouse.up();
  await rests();
  expect([await places(), await calls()]).toEqual([before, []]);
});

test('with a filter, the one that has moved stands behind the one before it on the page, and whoever is hidden stays where he is', async () => {
  await show({ wide: 852, widgets: 'aXbYcZ', shown: 'abc' });
  const [[x, y], [toX, toY]] = [await on('a'), await on('b')];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 6 });
  await page.mouse.up();
  await rests();
  expect([await calls(), await order()]).toEqual([['order XbaYcZ'], 'bac+']);
});

test('an app that does not take the order gets its own back', async () => {
  await show({ wide: 852, widgets: 'abcd', isDeaf: true });
  const [before, [x, y], [toX, toY]] = [await places(), await on('a'), await on('d')];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 6 });
  await page.mouse.up();
  await rests();
  expect([await places(), await calls()]).toEqual([before, ['order bcda']]);
});

test('no card can be pulled out of the page, so nothing beside it can be scrolled to', async () => {
  await show({ wide: 419, high: 500, widgets: 'abcd' });
  const [x, y] = await on('b');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 300, y - 200, { steps: 6 });
  await rests();
  const [wide, all, [left, top]] = [await page.evaluate(() => document.getElementById('page')!.clientWidth), await page.evaluate(() => document.getElementById('page')!.scrollWidth), (await places())['b']!];
  expect([all, left < 221, top > -10]).toEqual([wide, true, true]);
  await page.mouse.up();
  await rests();
  expect(await calls()).toEqual([]);
});

test('at the lower edge the page scrolls, and the card stays at the mouse', async () => {
  await show({ wide: 419, high: 600, widgets: 'abcdefghijkl' });
  const [x, y] = await on('a');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, 580, { steps: 6 });
  // In each picture: how far the page is scrolled, and how far down in the window the card begins.
  const pictures = await page.evaluate(async () => {
    const all: [number, number][] = [];
    for (let i = 0; i < 600 && document.getElementById('page')!.scrollTop < 700; i++) {
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      all.push([document.getElementById('page')!.scrollTop, document.querySelector('[data-lifted]')!.getBoundingClientRect().top]);
    }
    return all;
  });
  const scrolling = pictures.filter(([scrolled]) => scrolled > 100 && scrolled < 700);
  // The mouse has it 150 below its corner, also while the page scrolls.
  expect([scrolling.length > 5, Math.max(...scrolling.map(([, top]) => Math.abs(top + 150 - 580))) < 24]).toEqual([true, true]);
  await page.mouse.move(x, 300, { steps: 3 });
  await rests();
  const at = await page.evaluate(() => document.getElementById('page')!.scrollTop);
  await page.waitForTimeout(120);
  expect(await page.evaluate(() => document.getElementById('page')!.scrollTop)).toBe(at);
  await page.mouse.up();
  await rests();
  const [heard] = await calls();
  expect(heard).toMatch(/^order [b-l]+a[b-l]+$/);
});

test('from right to left, it goes to the other side in the same way', async () => {
  await show({ wide: 852, widgets: 'abcd', isMirrored: true });
  const [[x, y], [toX, toY]] = [await on('a'), await on('b')];
  expect(toX).toBeLessThan(x);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 6 });
  await rests();
  expect(near((await on('a'))[0], toX)).toBe(true);
  await page.mouse.up();
  await rests();
  expect([await calls(), await order()]).toEqual([['order bacd'], 'bacd+']);
});

test('the app goes on meanwhile: another card comes, and the one in his hand can go', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const [[x, y], [toX, toY]] = [await on('a'), await on('c')];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 6 });
  await change({ widgets: 'abcdE' });
  await rests();
  expect([await lifted(), near((await on('a'))[0], toX), Object.keys(await places()).join('')]).toEqual(['a', true, 'abcdE+']);
  await change({ widgets: 'bcdE' });
  await rests();
  expect([await lifted(), await order()]).toEqual([undefined, 'bcdE+']);
  await page.mouse.up();
  await rests();
  expect(await calls()).toEqual([]);
});

test('without `onOrder` nobody can pull one, and holding opens the menu at once', async () => {
  await show({ wide: 852, widgets: 'abcd', can: 'r' });
  const [x, y] = await on('a');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await hasMenu();
  await page.mouse.up();
  expect([await menu(), await lifted(), await calls()]).toEqual([['Take away'], undefined, []]);
  await page.keyboard.press('Escape');
  await noMenu();
  // Without both, a card is only a card, and the browser has its own menu.
  await show({ wide: 852, widgets: 'abcd', can: '' });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 4 });
  await page.waitForTimeout(450);
  expect([await lifted(), await page.locator('.nk-mn-menu, .nk-wg__menu').count()]).toEqual([undefined, 0]);
  await page.mouse.up();
});

// ── With the keyboard ──
const tabTo = async (what: string): Promise<void> => {
  // Not every browser comes back to the beginning after the last one.
  await page.evaluate(() => document.querySelector('h1')!.focus());
  for (let i = 0; i < 80; i++) {
    if ((await focused()) === what) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never comes to ${what}, only to ${await focused()}`);
};
const said = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('#nockerl-announcements > div')].map((one) => one.textContent!));

test('with the keyboard, "Move" in its menu lifts a card, the arrows move it, and Enter keeps it with the focus', async () => {
  await show({ wide: 852, widgets: 'abcdefg' });
  await page.evaluate(() => document.getElementById('nockerl-announcements')?.replaceChildren());
  await tabTo('b b: move or take away');
  const seen = await page.evaluate(() => getComputedStyle(document.activeElement!).opacity);
  await page.keyboard.press('Enter');
  await hasMenu();
  expect([seen, await menu(), await page.evaluate(() => document.activeElement?.textContent)]).toEqual(['1', ['Move', 'Take away'], 'Move']);
  await page.keyboard.press('Enter');
  await noMenu();
  expect([await lifted(), await focused()]).toEqual(['b', 'b Move b. The arrows move it, Enter keeps it, Escape puts it back.']);
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'Home', 'End', 'ArrowUp']) await page.keyboard.press(key);
  await rests();
  // 1, right 2, below that 6, left of it 5, the first, the last, and above that the third.
  expect(await said()).toEqual(['3 of 7', '7 of 7', '6 of 7', '1 of 7', '7 of 7', '3 of 7']);
  expect([(await places())['b']!.map(Math.round).slice(0, 2), await calls(), await order()]).toEqual([[431, -3], [], 'abcdefg+']);
  await page.keyboard.press('Enter');
  await rests();
  expect([await calls(), await order(), await lifted(), await focused()]).toEqual([['order acbdefg'], 'acbdefg+', undefined, 'b b: move or take away']);
});

test('Escape puts it back, and the focus is where it was', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const before = await places();
  await tabTo('c c');
  await page.evaluate(() => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true })));
  await page.evaluate(() => document.activeElement!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
  await hasMenu();
  expect(await menu()).toEqual(['Move', 'Take away']);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Home');
  await page.keyboard.press('Escape');
  await rests();
  expect([await places(), await calls(), await focused(), (await said()).at(-1)]).toEqual([before, [], 'c c', 'Back to 3 of 4']);
});

test('whoever goes on with Tab keeps it, and a click on another card puts it there', async () => {
  await show({ wide: 852, widgets: 'abcd' });
  const moves = async (id: string): Promise<void> => {
    await tabTo(`${id} ${id}: move or take away`);
    await page.keyboard.press('Enter');
    await hasMenu();
    await page.keyboard.press('Enter');
    await noMenu();
  };
  await moves('a');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await rests();
  expect([await calls(), await lifted()]).toEqual([['order bacd'], undefined]);
  await moves('d');
  await page.mouse.click(...(await on('b')));
  await rests();
  expect([await calls(), await order(), await focused()]).toEqual([['order dbac'], 'dbac+', 'd d: move or take away']);
});

test('a card that goes out of the window with the keyboard brings the page along', async () => {
  await show({ wide: 419, high: 500, widgets: 'abcdefghijkl' });
  await tabTo('a a: move or take away');
  await page.keyboard.press('Enter');
  await hasMenu();
  await page.keyboard.press('Enter');
  await noMenu();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await rests();
  await page.waitForTimeout(500);
  const [top, bottom] = await page.evaluate(() => {
    const its = document.querySelector('[data-lifted]')!.getBoundingClientRect();
    return [its.top, its.bottom];
  });
  expect([top! >= 0, bottom! <= 520]).toEqual([true, true]);
  await page.keyboard.press('Escape');
});

test('the focus stays on the card that had it, also when the app puts all of them somewhere else', async () => {
  await show({ wide: 852, widgets: 'abcdefg' });
  for (const id of 'adg') {
    await page.evaluate((name) => [...document.querySelectorAll<HTMLElement>('.nk-wdg__open')].find((one) => one.textContent === name)!.focus(), id);
    for (const widgets of ['gfedcba', 'cabgfde', 'abcdefg']) {
      await change({ widgets });
      expect(await focused()).toBe(`${id} ${id}`);
    }
    await rests();
  }
});

// ── With a finger ──
test('with a finger: a swipe scrolls the page, a tap opens, and who stays on one lifts it', async () => {
  if (process.env['BROWSER'] && process.env['BROWSER'] !== 'chromium') return;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  await show({ wide: 419, high: 700, widgets: 'abcdefghijkl' });
  const ticks = await page.evaluateHandle(() => {
    const all: number[] = [];
    navigator.vibrate = (time) => all.push(Number(time)) > 0;
    return all;
  });
  const [x, y] = await on('c');
  await touch('touchStart', [x, y]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [x, y - 20 * i]);
  await touch('touchEnd');
  await page.waitForTimeout(500);
  const scrolled = await page.evaluate(() => document.getElementById('page')!.scrollTop);
  expect([scrolled > 100, await lifted(), await calls()]).toEqual([true, undefined, []]);
  await page.evaluate(() => (document.getElementById('page')!.scrollTop = 0));
  await page.touchscreen.tap(x, y);
  expect(await calls()).toEqual(['open c']);

  // It lifts, and the page stays where it is.
  await touch('touchStart', [x, y]);
  await page.waitForSelector('[data-lifted]');
  const [toX, toY] = await on('b');
  for (let i = 1; i <= 8; i++) await touch('touchMove', [x + ((toX - x) * i) / 8, y + ((toY - y) * i) / 8]);
  await rests();
  expect([await lifted(), near((await on('c'))[0], toX, 4), await page.evaluate(() => document.getElementById('page')!.scrollTop)]).toEqual(['c', true, 0]);
  await touch('touchEnd');
  await rests();
  expect([await calls(), await order(), await ticks.evaluate((all) => all.splice(0)), await menu()]).toEqual([['order acbdefghijkl'], 'acbdefghijkl+', [16], []]);

  // Without having moved it, he gets the menu, and has chosen nothing in it.
  await touch('touchStart', [x, y]);
  await page.waitForSelector('[data-lifted]');
  await page.waitForTimeout(250);
  await touch('touchEnd');
  await hasMenu();
  await page.waitForTimeout(400);
  expect([await menu(), await calls()]).toEqual([['Take away'], []]);
  await page.touchscreen.tap(20, 20);
  await noMenu();
  expect(await calls()).toEqual([]);
});
