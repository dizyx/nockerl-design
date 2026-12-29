// What only a browser can tell about a button: that the smallest one stands still among the small words of its row, whatever somebody does with it. The others go
// up a little under the mouse. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('page.tsx'));
  await page.evaluate(() => (globalThis as unknown as { show: (name: string, theme: string) => Promise<void> }).show('button', 'dark'));
});
afterAll(() => close());

/** The buttons of a size that somebody can press, and how far each of them moves with the mouse on it, and while it is pressed. */
async function movesOf(size: string): Promise<string[]> {
  const all: string[] = [];
  for (const button of await page.locator(`.nk-btn--${size}:not(:disabled)`).all()) {
    const moved = async (): Promise<string> => {
      // Longer than any of its transitions.
      await page.waitForTimeout(250);
      return button.evaluate((one) => getComputedStyle(one).transform);
    };
    await button.hover();
    const over = await moved();
    await page.mouse.down();
    all.push(`${await button.innerText()}: ${over}, ${await moved()}`);
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
  return all;
}

test('the smallest button does not move, also when it stays on', async () => {
  expect(await movesOf('xs')).toEqual(['Refresh', 'Stop', 'Next', 'Wrap lines', 'Open the chat'].map((name) => `${name}: none, none`));
});

test('and a larger one does', async () => {
  expect(await movesOf('lg')).toEqual(['Large: matrix(1, 0, 0, 1, 0, -1), matrix(0.985, 0, 0, 0.985, 0, 0)']);
});
