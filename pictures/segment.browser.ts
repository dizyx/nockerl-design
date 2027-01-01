// What only a browser can tell about a switch: where its outline stands when the letters of the page come a moment later. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  showSegment: (fullWidth: boolean) => Promise<void>;
}
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('segment.tsx', [], { reducedMotion: 'reduce' }));
  await page.setViewportSize({ width: 500, height: 400 });
});
afterAll(() => close());

/** How far the outline is from the chosen segment: at its left end and in its width. */
const apart = (): Promise<{ left: number; wide: number }> =>
  page.evaluate(() => {
    const outline = document.querySelector('.nk-sg__pill')!.getBoundingClientRect();
    const chosen = document.querySelector('.nk-sg__seg[aria-checked="true"]')!.getBoundingClientRect();
    return { left: Math.abs(outline.left - chosen.left), wide: Math.abs(outline.width - chosen.width) };
  });

/** Wider letters, without React, and two frames for the browser to lay out again. */
const spread = (): Promise<void> =>
  page.evaluate(async () => {
    for (const one of document.querySelectorAll<HTMLElement>('.nk-sg__txt')) one.style.letterSpacing = '2px';
    for (let i = 0; i < 2; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
  });

test.each([true, false])('the outline stands on the chosen segment, also when the letters come later. fullWidth: %s', async (fullWidth) => {
  await page.evaluate((wide) => (globalThis as unknown as OnPage).showSegment(wide), fullWidth);
  const first = await apart();
  expect(first.left).toBeLessThanOrEqual(0.5);
  expect(first.wide).toBeLessThanOrEqual(0.5);
  await spread();
  const later = await apart();
  expect(later.left).toBeLessThanOrEqual(0.5);
  expect(later.wide).toBeLessThanOrEqual(0.5);
});
