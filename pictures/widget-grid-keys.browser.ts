// A card of a page with widgets for whoever has only a keyboard: its menu, "Move", and the focus. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { calls, change, focus, focused, hasMenu, lifted, menu, noMenu, on, order, page, places, rests, show, useGrid } from './grid';

useGrid();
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

test('beside a wide one, the arrows go from place to place, and whoever counts does that as he sees them', async () => {
  // Two beside each other: the wide one stands below the first one, and the third one has gone up beside that.
  await show({ wide: 419, widgets: 'a1bc' });
  expect(await order()).toBe('ab1c+');
  await page.evaluate(() => document.getElementById('nockerl-announcements')?.replaceChildren());
  await tabTo('b b: move or take away');
  await page.keyboard.press('Enter');
  await hasMenu();
  await page.keyboard.press('Enter');
  await noMenu();
  for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) await page.keyboard.press(key);
  expect(await said()).toEqual(['4 of 4', '2 of 4', '1 of 4', '4 of 4']);
  await page.keyboard.press('Enter');
  await rests();
  expect([await calls(), await order(), await focused()]).toEqual([['order a1cb'], 'ac1b+', 'b b: move or take away']);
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
    await focus(id);
    for (const widgets of ['gfedcba', 'cabgfde', 'abcdefg']) {
      await change({ widgets });
      expect(await focused()).toBe(`${id} ${id}`);
    }
    await rests();
  }
});
