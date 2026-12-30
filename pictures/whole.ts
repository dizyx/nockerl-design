/**
 * whole.ts: makes the window as high as the picture in it, when a part draws only what somebody can see, like the rows of a long list.
 *
 * A picture that is higher than the window goes beyond it, and a browser needs a moment until it has drawn such rows there. So sometimes they were in the
 * picture, and sometimes there was only the room for them.
 */
import type { Page } from 'playwright-core';

/** So high the window is. Whatever is as high as its window depends on that. */
export const WINDOW = 800;

export async function seeAll(page: Page, width: number): Promise<void> {
  for (let high = WINDOW; ; ) {
    const needs = await page.evaluate(() => {
      const picture = document.getElementById('picture')!;
      const isLazy = [...picture.querySelectorAll('*')].some((one) => getComputedStyle(one).getPropertyValue('content-visibility') === 'auto');
      return isLazy ? Math.ceil(picture.getBoundingClientRect().bottom) : 0;
    });
    // The browser only guesses how high such a row is. So there can be more to see, once it has drawn them.
    if (needs <= high) return;
    high = needs;
    await page.setViewportSize({ width, height: high });
    await page.evaluate(() => (globalThis as unknown as { rest: () => Promise<void> }).rest());
  }
}
