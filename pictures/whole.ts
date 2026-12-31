/**
 * whole.ts: makes the window as high as the picture in it.
 *
 * For a picture that is higher than its window, the browser gives the page another size for a moment. Whatever looks how much room it has does that once
 * more then, so a slow machine sometimes had a picture of something in between. And a part that draws only what somebody can see, like the rows of a long
 * list, needs a moment until it has drawn the rows below the window. So sometimes they were in the picture, and sometimes there was only the room for them.
 */
import type { Page } from 'playwright-core';

/** So high the window is. Whatever is as high as its window depends on that. */
export const WINDOW = 800;

export async function seeAll(page: Page, width: number): Promise<void> {
  const make = async (height: number): Promise<void> => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => (globalThis as unknown as { rest: () => Promise<void> }).rest());
  };
  for (let [high, more] = [WINDOW, 0]; ; ) {
    const needs = await page.evaluate(() => Math.ceil(document.getElementById('picture')!.getBoundingClientRect().bottom));
    if (needs <= high) return;
    // It grows with the window, so it never fits. Then it is as high as it was meant to be.
    if (needs - high === more) return make(WINDOW);
    // The browser only guesses how high a row is that nobody can see. So there can be more to see, once it has drawn them.
    [high, more] = [needs, needs - high];
    await make(high);
  }
}
