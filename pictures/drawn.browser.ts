// A part that draws a value has to draw the right one, and only a browser knows how large something is. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('drawn.tsx', [], { viewport: { width: 800, height: 1600 }, reducedMotion: 'reduce' })));
afterAll(() => close());

test('a bar of half the value is half as high as the largest one', async () => {
  const charts = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-bars')].map((chart) => [...chart.querySelectorAll('.nk-bar')].map((bar) => [parseInt(bar.querySelector('.nk-bar__val')!.textContent), bar.querySelector('.nk-bar__fill')!.getBoundingClientRect().height] as const)),
  );
  expect(charts.length).toBe(4);
  for (const bars of charts.slice(0, 3)) {
    const [[most, highest] = [0, 0]] = bars;
    expect(highest).toBeGreaterThan(50);
    for (const [value, height] of bars) expect(Math.abs(height - (value / most) * highest)).toBeLessThan(1);
  }
  // More than the scale goes to is as high as there is room, and nothing is only a thin line.
  const [over, nothing, half] = charts[3]!.map(([, height]) => height);
  expect([nothing, Math.abs(half! - over! / 2) < 1]).toEqual([4, true]);
});

test('all bars stand on one line, and their figures stay in the chart', async () => {
  const charts = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-bars')].map((chart) => {
      const edges = (name: string, side: 'top' | 'bottom'): number[] => [...chart.querySelectorAll(name)].map((one) => one.getBoundingClientRect()[side]);
      return { lines: new Set(edges('.nk-bar__fill', 'bottom')).size, above: Math.min(...edges('.nk-bar__val', 'top')) - chart.getBoundingClientRect().top, below: chart.getBoundingClientRect().bottom - Math.max(...edges('.nk-bar__lbl', 'bottom')) };
    }),
  );
  for (const { lines, above, below } of charts) expect([lines, above >= 0, below >= 0]).toEqual([1, true, true]);
});

test('the handles of a range stand at the ends of what is filled', async () => {
  const beside = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-sl')].flatMap((line) => {
      const fill = line.querySelector('.nk-sl__fill')!.getBoundingClientRect();
      const [low, high] = [...line.querySelectorAll('.nk-sl__thumb')].map((thumb) => thumb.getBoundingClientRect()).map(({ left, width }) => left + width / 2);
      return [Math.abs(low! - fill.left), Math.abs(high! - fill.right)];
    }),
  );
  expect(beside.length).toBe(4);
  for (const pixels of beside) expect(pixels).toBeLessThan(1);
});

test('the line in a chip is as long as its context is full', async () => {
  const lines = await page.evaluate(() => [...document.querySelectorAll('.nk-cchip__line-fill')].map((fill) => [fill.getBoundingClientRect().width / fill.parentElement!.getBoundingClientRect().width, fill.getBoundingClientRect().height]));
  expect(lines.map(([part, height]) => [Math.round(part! * 100), height])).toEqual([[40, 4], [93, 4]]);
});

test('the number of an entry stands beside its icon and does not cover it', async () => {
  const between = await page.evaluate(() => [...document.querySelectorAll('.nk-nav')].map((entry) => entry.querySelector('.nk-nav__count')!.getBoundingClientRect().left - entry.querySelector('.nk-nav__ico')!.getBoundingClientRect().right));
  // An icon has 2 of its own room at each side.
  expect(between.map((pixels) => Math.round(pixels))).toEqual([-2, -2]);
});

test('the more of a task is done, the higher its peak stands', async () => {
  const signs = await page.evaluate(() => [...document.querySelectorAll<SVGSVGElement>('.nk-ts')].map((sign) => [Number(sign.dataset['share']), sign.querySelector('path')!.getBBox().height, sign.getBoundingClientRect().width] as const));
  // A task that has just begun has a small peak, and only one in review reaches the top.
  expect(signs.map(([share, height]) => Math.abs(height - 20 * (0.2 + 0.7 * share)) < 0.05)).toEqual([true, true, true, true]);
  expect(signs.map(([, , width]) => width)).toEqual([24, 24, 36, 72]);
  const peaks = await page.evaluate(() => [...document.querySelector('.nk-trg__worked')!.getAttribute('d')!.matchAll(/L[\d.]+ ([\d.]+)L/g)].map(([, top]) => 58 - Number(top)));
  expect(peaks.map((height) => Math.round((height / peaks[2]!) * 90))).toEqual([20, 55, 90]);
});
