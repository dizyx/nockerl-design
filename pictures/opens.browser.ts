// Fields that open something below themselves, picture by picture: how the page gets longer, and what one sees of the one that goes and of the one that comes. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('opens.tsx'));
  await page.setViewportSize({ width: 900, height: 700 });
  // The clock of the page stands still, and goes on by one picture of the screen at a time.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());

interface Below {
  name: string;
  top: number;
  seen: number;
}
interface Picture {
  /** From the top of the fields to whatever stands below all of it. */
  high: number;
  below: Below[];
}
const show = (names: string[], width: number): Promise<void> => page.evaluate(([all, wide]) => (globalThis as unknown as { show: (names: string[], width: number) => void }).show(all, wide), [names, width] as const);
const press = (name: string): Promise<void> => page.evaluate((one) => [...document.querySelectorAll<HTMLElement>('.nk-of__field')].find((field) => field.textContent === one)!.click(), name);
const look = (): Promise<Picture> =>
  page.evaluate(() => {
    const top = document.querySelector('.nk-of')!.getBoundingClientRect().top;
    return {
      high: document.querySelector('#after')!.getBoundingClientRect().top - top,
      below: [...document.querySelectorAll('.nk-of__below')].map((one) => ({
        name: one.getAttribute('aria-label')!,
        top: one.firstElementChild!.getBoundingClientRect().top - top,
        seen: Number(getComputedStyle(one.firstElementChild!).opacity),
      })),
    };
  });
/** Every picture until it stands still. */
async function film(): Promise<Picture[]> {
  const all = [await look()];
  for (let still = 0; still < 5 && all.length < 90; ) {
    await page.clock.runFor(16);
    all.push(await look());
    still = all.at(-1)!.high === all.at(-2)!.high ? still + 1 : 0;
  }
  return all;
}
/** The largest way from one picture to the next. */
const largest = (all: Picture[]): number => Math.max(...all.slice(1).map(({ high }, i) => Math.abs(high - all[i]!.high)));

test('it opens and closes little by little, and one sees nothing of it before a quarter of the way', async () => {
  await show(['model', 'how'], 388);
  const [{ high: before }] = [await look()];
  await press('model');
  const opens = await film();
  // 14 between the field and what stands below it.
  expect([opens[0]!.high, opens.at(-1)!.high]).toEqual([before, before + 114]);
  expect(largest(opens)).toBeLessThan(25);
  expect(opens.filter(({ high, below }) => high < before + 0.24 * 114 && below.some(({ seen }) => seen > 0))).toEqual([]);
  expect(opens.at(-1)!.below).toEqual([{ name: 'model', top: before, seen: 1 }]);
  await press('model');
  const closes = await film();
  expect([largest(closes) < 25, closes.at(-1)]).toEqual([true, { high: before, below: [] }]);
});

test('from one to another the room goes straight there, both stand in the same place, and never both are seen', async () => {
  await show(['model', 'how'], 388);
  const { high: before } = await look();
  for (const [from, to, by] of [['model', 'how', 1], ['how', 'model', -1]] as const) {
    if (by === 1) await press(from).then(film);
    await press(to);
    const all = await film();
    // A little too far, and back, is what a spring does.
    expect(all.slice(1).filter(({ high }, i) => (high - all[i]!.high) * by < -0.5)).toEqual([]);
    expect(new Set(all.flatMap(({ below }) => below.map(({ top }) => Math.round(top))))).toEqual(new Set([before]));
    expect(all.filter(({ below }) => below.filter(({ seen }) => seen > 0).length > 1)).toEqual([]);
    expect(all.at(-1)!.below).toEqual([{ name: to, top: before, seen: 1 }]);
  }
});

test('where there is little room the fields stand below each other, and each one opens right below itself', async () => {
  for (const [names, width, places] of [
    [['model', 'how'], 288, [[0, 0], [148, 0]]],
    [['model', 'how'], 287, [[0, 0], [0, 52]]],
    [['model', 'how', 'sampling'], 388, [[0, 0], [198, 0], [0, 52]]],
    [['model', 'how', 'sampling'], 860, [[0, 0], [289, 0], [579, 0]]],
  ] as const) {
    await show([...names], width);
    const now = (): Promise<number[][]> =>
      page.evaluate(() => {
        const all = document.querySelector('.nk-of')!.getBoundingClientRect();
        return [...document.querySelectorAll('.nk-of__field')].map((one) => one.getBoundingClientRect()).map(({ left, top }) => [Math.round(left - all.left), top - all.top]);
      });
    expect([width, await now()]).toEqual([width, places.map((one) => [...one])]);
    await press('model');
    const { below } = (await film()).at(-1)!;
    expect(below.map(({ top }) => top)).toEqual([44]);
    // Whatever stood below it makes room, and nothing else has moved.
    expect((await now()).map(([left, top], i) => [left, top! - places[i]![1]])).toEqual(places.map(([left, top]) => [left, top === 0 ? 0 : 114]));
  }
});
