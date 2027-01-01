// The tasks of all projects in a real browser: what stays below a finger while one project folds up and another one opens, and where everything stands in a
// wide card and in a narrow one. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlTask } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('all-tasks.tsx', [], { viewport: { width: 960, height: 700 } })));
afterAll(() => close());
beforeEach(() => page.emulateMedia({ reducedMotion: 'no-preference' }));

interface OnPage {
  called: string[];
  show: (count: number, width?: number, leads?: boolean) => void;
  change: (at: number, id: string, to: Partial<NockerlTask>) => void;
  film: <T>(read: () => T) => Promise<T[]>;
}
const show = (count: number, width?: number, leads?: boolean): Promise<void> => page.evaluate(([some, wide, all]) => (globalThis as unknown as OnPage).show(some, wide, all), [count, width, leads] as const);
const rest = (): Promise<unknown> => page.evaluate(() => (globalThis as unknown as OnPage).film(() => document.getElementById('pane')!.scrollHeight));
const head = (i: number) => page.locator('.nk-tp__button').nth(i);
const isOpen = (): Promise<string[]> => page.locator('.nk-tp__button[aria-expanded=true] .nk-tp__name').allTextContents();
/** Where a part of a project is, in the window. */
const placeOf = async (selector: string, i = 0) => (await page.locator(selector).nth(i).boundingBox())!;
/** Presses the project, and says where its row is in each picture from then on, until everything has come to rest. */
const press = async (i: number): Promise<number[]> => {
  const film = await page.evaluate((at) => {
    const its = document.querySelectorAll<HTMLElement>('.nk-tp__button')[at]!;
    const film = (globalThis as unknown as OnPage).film(() => [Math.round(its.getBoundingClientRect().top * 10) / 10, document.getElementById('pane')!.scrollHeight] as const);
    its.click();
    return film;
  }, i);
  return film.map(([top]) => top);
};

test.each([860, 411])('a project that somebody opens stays under the finger, also when the one above it folds up, in a card of %i', async (width) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await show(30, width);
    await head(12).evaluate((one) => one.scrollIntoView({ block: 'center' }));
    for (const [i, name] of [[12, 'Project 12'], [14, 'Project 14'], [13, 'Project 13']] as const) {
      const before = (await head(i).boundingBox())!.y;
      const film = await press(i);
      expect(film.filter((top) => Math.abs(top - before) > 1)).toEqual([]);
      expect(await isOpen()).toEqual([name]);
    }
    // A second time closes it.
    await press(13);
    expect([await isOpen(), await page.locator('.nk-tp__inside').count()]).toEqual([[], 0]);
  }
});

test('in a wide card a project is one row, and all mountains begin and end below each other', async () => {
  await show(12);
  const rows = await page.locator('.nk-tp__row').evaluateAll((all) => all.map((row) => (row as HTMLElement).offsetHeight));
  expect(new Set(rows)).toEqual(new Set([65]));
  const [name, range, number, arrow, card] = [await placeOf('.nk-tp__name', 3), await placeOf('.nk-tp__range', 3), await placeOf('.nk-tp__number', 3), await placeOf('.nk-tp__arrow', 3), await placeOf('.nk-tp')];
  expect([range.x - (name.x + name.width), number.x - (range.x + range.width), arrow.x - (number.x + number.width)]).toEqual([16, 16, 16]);
  // The sign has 32, and so much is free at both edges.
  expect([name.x - card.x, card.x + card.width - (arrow.x + arrow.width)]).toEqual([1 + 16 + 32 + 16, 1 + 16]);
  // The words stand in the middle of the mountains, and not on them.
  expect([name.y + name.height / 2, arrow.y + arrow.height / 2]).toEqual([number.y + number.height / 2, number.y + number.height / 2]);
});

test.each<[number, boolean]>([[600, false], [599, true]])('at %i, the mountains stand below the name: %p', async (width, isBelow) => {
  await show(5, width);
  await press(2);
  await rest();
  const [name, range, task, sign] = [await placeOf('.nk-tp__name', 2), await placeOf('.nk-tp__range', 2), await placeOf('.nk-tp__inside .nk-tr'), await placeOf('.nk-tp__sign', 2)];
  expect(range.y >= name.y + name.height).toBe(isBelow);
  expect(range.x === name.x).toBe(isBelow);
  // In a wide card its tasks begin where its name begins, and in a narrow one at the edge. There, all names begin at the same place.
  expect(task.x).toBe(isBelow ? sign.x : name.x);
  if (isBelow) expect((await placeOf('.nk-tp__inside .nk-tr__name')).x).toBe(name.x);
});

test('below the tasks stands how many more there are, there where their names begin, and a finger hits it', async () => {
  await show(3);
  await press(1);
  await page.locator('.nk-tp__row').nth(2).scrollIntoViewIfNeeded();
  const [more, name] = [await placeOf('.nk-tp__all'), await placeOf('.nk-tp__inside .nk-tr__name')];
  // Ten in its list and four besides, without the seven that stand there.
  expect([await page.locator('.nk-tp__all').textContent(), more.x]).toEqual(['7 more', name.x]);
  const hit = (dy: number): Promise<boolean> => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className === 'nk-tp__all', [more.x + 10, more.y + dy] as const);
  expect([await hit(-7), await hit(more.height + 15)]).toEqual([true, true]);
  await page.mouse.click(more.x + 10, more.y + more.height + 12);
  await page.locator('.nk-tp__inside .nk-tr').nth(2).click();
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).called.splice(0))).toEqual(['all of 1', '2 in 1']);
});

test('without a place to lead to, the rest opens right there, and goes away again', async () => {
  await show(3, 860, false);
  await press(1);
  await rest();
  const button = page.locator('.nk-more');
  const seen = async () => [await button.textContent(), await page.locator('.nk-tp__inside .nk-tr').count(), await button.getAttribute('aria-expanded')];
  expect(await seen()).toEqual(['3 more', 7, 'false']);
  await button.click();
  await rest();
  expect(await seen()).toEqual(['Show less', 10, 'true']);
  await button.click();
  await rest();
  expect(await seen()).toEqual(['3 more', 7, 'false']);
});

test('a task that is done folds up, the next one comes, and nothing jumps', async () => {
  await show(4);
  await press(1);
  await rest();
  const film = await page.evaluate(() => {
    const [row, next] = [document.querySelectorAll('.nk-tl__row')[2]!, document.querySelectorAll('.nk-tp__row')[2]!];
    const film = (globalThis as unknown as OnPage).film(() => [row, next].map((one) => Math.round(one.getBoundingClientRect().top)));
    (globalThis as unknown as OnPage).change(1, '1', { state: 'done' });
    return film;
  });
  // What stood below it goes up by one row, and the project below all of it stays, because another task has unfolded at the end.
  const [first, last] = [film[0]!, film.at(-1)!];
  expect([last[0]! - first[0]!, last[1]! - first[1]!]).toEqual([-50, 0]);
  for (const at of [0, 1]) expect(Math.max(...film.slice(1).map((now, i) => Math.abs(now[at]! - film[i]![at]!)))).toBeLessThan(30);
  expect(await page.locator('.nk-tp__number').nth(1).textContent()).toBe('13');
});

test('the keyboard goes from a project to its tasks, to the rest of them, and to the next project, and one sees where it is', async () => {
  await show(3);
  await page.locator('h1').click();
  const at = () => page.evaluate(() => {
    const one = document.activeElement as HTMLElement;
    return [one.getAttribute('aria-label') ?? one.querySelector('.nk-tr__name')?.textContent, getComputedStyle(one, '::before').outlineStyle];
  });
  await page.keyboard.press('Tab');
  expect(await at()).toEqual(['Project 0, 3 open', 'solid']);
  await page.keyboard.press('Enter');
  await rest();
  await page.keyboard.press('Tab');
  expect(await at()).toEqual(['Task 0', 'solid']);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  expect(await at()).toEqual(['Project 1, 14 open', 'solid']);
  await page.keyboard.press('Space');
  await rest();
  expect(await isOpen()).toEqual(['Project 1']);
});
