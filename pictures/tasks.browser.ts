// A list of tasks in which something changes. Where a row is while it moves, and what somebody sees who has scrolled down, is something that only a
// browser knows. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlTask } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('tasks.tsx', [], { viewport: { width: 600, height: 700 } })));
afterAll(() => close());

type Places = Record<string, number>;
type Changes = Record<number, Partial<NockerlTask>>;
interface OnPage {
  called: string[];
  epics: (count: number, unfolded?: string[], width?: number) => void;
  show: (count: number, width?: number) => void;
  change: (order: number[], changes?: Changes) => Promise<{ before: Places; at: Places; after: Places }>;
  places: () => Places;
  rest: () => Promise<void>;
}
const show = (count: number, width?: number): Promise<void> => page.evaluate(([some, wide]) => (globalThis as unknown as OnPage).show(some, wide), [count, width] as const);
const change = (order: number[], changes?: Changes) => page.evaluate(([to, are]) => (globalThis as unknown as OnPage).change(to, are), [order, changes] as const);
const upTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
const without = (order: number[], ...gone: number[]): number[] => order.filter((one) => !gone.includes(one));
const highs = (): Promise<number[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-tl__row')].map((row) => row.offsetHeight));
/** Which of the rows that one sees before and after are somewhere else, and by how much. */
const moved = (from: Places, to: Places): Record<string, number> => Object.fromEntries(Object.entries(from).flatMap(([name, place]) => (to[name] === undefined || Math.abs(to[name] - place) < 1 ? [] : [[name, Math.round(to[name] - place)]])));

beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => (document.getElementById('pane')!.scrollTop = 0));
  await show(0);
  await show(8);
  await page.evaluate(() => (globalThis as unknown as OnPage).rest());
});

test.each<[string, number[], Changes]>([
  ['one is done and goes to the end', [...without(upTo(8), 1), 1], { 1: { state: 'done' } }],
  ['the last one begins and goes to the top', [7, ...upTo(7)], { 7: { state: 'inProgress' } }],
  ['one waits, and beside the hand its name needs a line more', upTo(8), { 3: { waits: true } }],
  ['a new one', [0, 8, ...upTo(8).slice(1)], {}],
  ['one is gone', without(upTo(8), 2), {}],
  ['all at once', [7, 9, 3, 1, 0, 6, 8], {}],
])('nothing jumps: %s', async (_, order, changes) => {
  const { before, at, after } = await change(order, changes);
  expect(moved(before, at)).toEqual({});
  // At the end, all of them stand below each other in the new order.
  expect(Object.entries(after).toSorted(([, one], [, other]) => one - other).map(([name]) => name)).toEqual(order.slice(0, Object.keys(after).length).map((i) => `#${i}`));
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-tl__row, .nk-tl__row > div')].filter((row) => row.style.transform || row.style.opacity || row.style.height).length)).toBe(0);
});

test('beside a hand, a name that had just enough room needs a line more, and whatever is below it makes room', async () => {
  const [, , , before] = await highs();
  const moves = await change(upTo(8), { 3: { waits: true } });
  expect([before, (await highs())[3]]).toEqual([50, 70]);
  expect(moved(moves.before, moves.after)).toEqual({ '#4': 20, '#5': 20, '#6': 20, '#7': 20 });
  // The hand stands in the middle of the first line and the small one, exactly as the sign at the other end does.
  const [sign, hand, row, words] = await page.evaluate(() =>
    ['.nk-tr__sign', '.nk-tr__hand svg', '', '.nk-tr__name'].map((part) => document.querySelectorAll('.nk-tl__row')[3]!.querySelector(`.nk-tr ${part}`)!.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect([hand!.y + hand!.height / 2 - (sign!.y + sign!.height / 2), hand!.right - row!.right, hand!.width]).toEqual([0, 0, 18]);
  expect(hand!.left - words!.right).toBe(16);
});

const some = upTo(120);
test.each<[string, number[]]>([
  ['two begin above', [70, 71, ...without(some, 70, 71)]],
  ['one from above goes far down', [...without(some, 3), 3]],
  ['one above is gone', without(some, 5)],
  ['a new one above', [0, 120, ...some.slice(1)]],
  ['all of them at once', [70, 120, ...without(some, 70, 3, 5), 3]],
  ['a long list gets short', without(some, ...some.filter((i) => i > 5 && i < 30))],
])('whoever has scrolled down reads on: %s', async (_, order) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await show(120);
    await page.evaluate(() => (document.getElementById('pane')!.scrollTop = 2400));
    await page.evaluate(() => (globalThis as unknown as OnPage).rest());
    const { before, at, after } = await change(order);
    expect([Object.keys(before).length > 5, moved(before, at), moved(before, after)]).toEqual([true, {}, {}]);
  }
});

test('the focus stays on a row that gets another place', async () => {
  await page.locator('.nk-tr').nth(6).focus();
  const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement!.querySelector('.nk-tr__name')?.textContent ?? null);
  for (const order of [[6, ...without(upTo(8), 6)], [...without(upTo(8), 6), 6], [0, 6, 1, 2, 3, 4, 5, 7]]) {
    await change(order);
    expect(await focused()).toBe('Task 6');
  }
});

test('the line of the project is as wide as the list, and a new width is no movement', async () => {
  for (const width of [400, 300]) {
    await show(8, width);
    // One picture for the browser to say how wide it is, and one to draw.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const [svg, end, top] = await page.evaluate(() => {
      const [later, worked] = ['later', 'worked'].map((name) => document.querySelector<SVGPathElement>(`.nk-trg__${name}`)!.getBBox());
      return [document.querySelector('.nk-trg svg')!.getBoundingClientRect().width, later!.x + later!.width, worked!.height];
    });
    expect([svg, Math.round(end!)]).toEqual([width, width]);
    expect(top).toBeGreaterThan(5);
  }
});

test('hundreds of tasks cost little, because a browser draws only the ones that one sees', async () => {
  await show(400);
  await page.evaluate(() => (globalThis as unknown as OnPage).rest());
  const drawn = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-tl__row')].filter((row) => row.firstElementChild!.checkVisibility({ contentVisibilityAuto: true })).length);
  expect(drawn).toBeLessThan(80);
});

const epics = (count: number, unfolded?: string[], width?: number): Promise<void> =>
  page.evaluate(async ([some, ids, wide]) => {
    (globalThis as unknown as OnPage).epics(some, ids, wide);
    await (globalThis as unknown as OnPage).rest();
  }, [count, unfolded, width] as const);
const arrow = (i: number) => page.locator('.nk-tl__arrow').nth(i);
const boxOf = async (selector: string, i = 0) => (await page.locator(selector).nth(i).boundingBox())!;

test('an arrow opens and closes the tasks below another one, and nothing above them moves', async () => {
  await epics(20);
  for (const isOpen of [true, false]) {
    const film = await page.evaluate(async () => {
      const [arrow, next] = [document.querySelectorAll<HTMLElement>('.nk-tl__arrow')[1]!, document.querySelectorAll<HTMLElement>('.nk-tl__rows > .nk-tl__row')];
      const below = [...next].find((row) => row.textContent!.includes('#6'))!;
      const all: [number, number][] = [];
      const look = (): void => void all.push([arrow.getBoundingClientRect().top, below.getBoundingClientRect().top]);
      look();
      arrow.click();
      for (let i = 0; i < 40; i++) {
        await new Promise(requestAnimationFrame);
        look();
      }
      return all;
    });
    // The arrow stays under the mouse, and the row below goes three rows down or up, a little in each picture.
    expect(new Set(film.map(([at]) => at)).size).toBe(1);
    expect(Math.round(film.at(-1)![1] - film[0]![1])).toBe(isOpen ? 150 : -150);
    expect(Math.max(...film.slice(1).map(([, at], i) => Math.abs(at - film[i]![1])))).toBeLessThan(60);
    expect(await arrow(1).getAttribute('aria-expanded')).toBe(String(isOpen));
  }
});

test('the tasks below stand one step further in, on a thin line that comes down from the middle of the sign', async () => {
  await epics(8, ['0']);
  const [sign, name, below, its, end] = [await boxOf('.nk-tr__sign svg'), await boxOf('.nk-tr__name'), await boxOf('.nk-tl__below .nk-tr__sign svg'), await boxOf('.nk-tl__below .nk-tr__name'), await boxOf('.nk-tl__below')];
  expect([sign.width, below.x - sign.x, its.x - name.x, below.width]).toEqual([30, 28, 28, 30]);
  const line = await page.evaluate(() => {
    const of = (one: Element, pseudo: string) => {
      const [style, box] = [getComputedStyle(one, pseudo), one.getBoundingClientRect()];
      return { left: box.left + parseFloat(style.left), wide: parseFloat(style.width), top: box.top + parseFloat(style.top), bottom: box.bottom - parseFloat(style.bottom), opacity: style.opacity };
    };
    return [of(document.querySelector('.nk-tl__head--epic')!, '::after'), of(document.querySelector('.nk-tl__below')!, '::before')] as const;
  });
  for (const one of line) expect([one.left + one.wide / 2, one.wide, one.opacity]).toEqual([sign.x + 15, 1, '1']);
  // Both pieces are one line. It begins 4 above the first row, and ends 12 before the end of the last one.
  expect([line[1].top - line[0].top, line[1].top - line[0].bottom, end.y + end.height - line[1].bottom]).toEqual([4, 0, 12]);
});

test('the hand stands before the arrow, and a finger hits the arrow without looking, and not the task', async () => {
  await epics(8);
  const [hand, sign, row] = [await boxOf('.nk-tr__hand svg'), await boxOf('.nk-tl__arrow svg'), await boxOf('.nk-tr')];
  expect([sign.x - (hand.x + hand.width), row.x + row.width - (sign.x + sign.width), sign.y + sign.height / 2 - (hand.y + hand.height / 2)]).toEqual([14, 0, 0]);
  const hit = (x: number, y: number): Promise<string> => page.evaluate(([left, top]) => document.elementFromPoint(left, top)!.closest('.nk-tl__arrow') ? 'arrow' : 'row', [x, y] as const);
  const [middle, top] = [row.y + row.height / 2, row.y + 1];
  expect([await hit(sign.x - 15, middle), await hit(row.x + row.width + 7, middle), await hit(sign.x + 10, top), await hit(sign.x + 10, row.y + row.height - 1), await hit(sign.x - 18, middle)]).toEqual(['arrow', 'arrow', 'arrow', 'arrow', 'row']);
  await page.mouse.click(sign.x - 18, middle);
  await page.mouse.click(sign.x - 14, middle);
  expect([await page.evaluate(() => (globalThis as unknown as OnPage).called.splice(0)), await arrow(0).getAttribute('aria-expanded')]).toEqual([['0'], 'true']);
});

test('the keyboard goes from a task to its arrow and to the ones below it', async () => {
  await epics(8);
  const at = (): Promise<string | null> => page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.querySelector('.nk-tr__name')!.textContent!.slice(0, 9));
  await page.locator('.nk-tr').first().focus();
  await page.keyboard.press('Tab');
  expect((await at())!.slice(0, 15)).toBe('Tasks of Task 0');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  expect(await at()).toBe('Task 1001');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await page.evaluate(() => (globalThis as unknown as OnPage).rest());
  await page.keyboard.press('Tab');
  expect([await at(), await page.locator('.nk-tl__below').count()]).toEqual(['Task 1', 0]);
});
