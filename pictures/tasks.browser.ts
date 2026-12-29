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
  expect([before, (await highs())[3]]).toEqual([58, 82]);
  expect(moved(moves.before, moves.after)).toEqual({ '#4': 24, '#5': 24, '#6': 24, '#7': 24 });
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
      const [box, line] = [document.querySelector('.nk-trg svg')!.getBoundingClientRect(), document.querySelector('.nk-trg__later')!.getBoundingClientRect()];
      return [box.width, line.right - box.left, document.querySelector('.nk-trg__worked')!.getBoundingClientRect().height];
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
