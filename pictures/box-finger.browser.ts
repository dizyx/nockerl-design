// What only a browser can tell about a finger near the line of the message box: a tag never takes it from what stands above. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { page, show, TWO, useBox } from './box';
import type { Given } from './running';

useBox();
const RUNS: Given = { ...TWO, reply: 'runs' };
/** Every button that a finger hits within a part. */
const hits = (part: string): Promise<string[]> =>
  page.evaluate((selector) => {
    const { left, right, top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
    const found = new Set<string>();
    for (let x = Math.ceil(left); x < right; x += 1)
      for (let y = Math.ceil(top); y < bottom; y += 1) {
        const button = document.elementFromPoint(x, y)?.closest('button');
        if (button) found.add(button.getAttribute('aria-label') ?? button.textContent);
      }
    return [...found].sort();
  }, part);
/** How much room a finger has for a button, in its middle: so wide, and so high. */
const room = (button: string): Promise<[number, number]> =>
  page.evaluate((selector) => {
    const it = document.querySelector(selector)!;
    const { left, top, width, height } = it.getBoundingClientRect();
    const isHit = (x: number, y: number): boolean => it.contains(document.elementFromPoint(x, y));
    const [middle, half] = [left + width / 2, top + height / 2].map(Math.round) as [number, number];
    const count = (at: (step: number) => boolean): number => Array.from({ length: 160 }, (_, i) => i - 80).filter(at).length;
    return [count((step) => isHit(middle + step, half)), count((step) => isHit(middle, half + step))];
  }, button);

// The narrow ones have "Stop" right below "Cancel".
const WIDTHS = [320, 360, 411, 850];
test.each([false, true])('no point of a recording or of a picture belongs to a tag, and the line is open: %s', async (expanded) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await show({ ...RUNS, expanded, recording: true });
    expect([width, await hits('.nk-hud')]).toEqual([width, ['Cancel']]);
    await show({ ...RUNS, expanded, three: true });
    expect([width, await hits('.nk-ap__slot:nth-child(2)')]).toEqual([width, ['Remove A picture']]);
  }
});

test('"Cancel" and the cross of a picture have 48 for a finger, and no cross takes it from the picture beside it', async () => {
  await show({ ...RUNS, recording: true });
  // It is all of the pill without its edge, which is one and a half wide.
  expect((await room('.nk-hud__cancel'))[1]).toBeGreaterThanOrEqual(46);
  await show({ ...RUNS, three: true });
  const [wide, high] = await room('.nk-ap__x');
  expect([wide, high]).toEqual([48, 50]);
  // The next picture begins 8 behind it.
  expect(await page.evaluate(() => {
    const next = document.querySelectorAll('.nk-ap__tile')[1]!.getBoundingClientRect();
    return document.elementFromPoint(next.left + 1, next.top + 6)?.closest('button') === null;
  })).toBe(true);
});

test('with nothing above the box, a tag has all of its room', async () => {
  await show(RUNS);
  expect((await room('.nk-ci-tag[data-tag=stop]'))[1]).toBe(48);
});
