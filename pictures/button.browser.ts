// What only a browser can tell about a button: that the smallest one stands still among the small words of its row, whatever somebody does with it. The others go
// up a little under the mouse. And a primary that nobody can press looks like a secondary that nobody can press. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('button.tsx'));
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

test('a primary that nobody can press looks like a secondary that nobody can press, on a card and on the ground, in both themes', async () => {
  const shown = async (theme: 'dark' | 'light', onTriangles: boolean, variant: 'primary' | 'secondary'): Promise<PNG> => {
    await page.evaluate(
      ([tone, on, of]) =>
        (globalThis as unknown as { showPressed: (theme: string, onTriangles: boolean, variant: string) => Promise<void> }).showPressed(tone, on, of),
      [theme, onTriangles, variant] as const,
    );
    return PNG.sync.read(await page.locator('[data-one]').screenshot({ animations: 'disabled' }));
  };
  for (const theme of ['dark', 'light'] as const) {
    for (const onTriangles of [false, true]) {
      const [primary, secondary] = [await shown(theme, onTriangles, 'primary'), await shown(theme, onTriangles, 'secondary')];
      expect([theme, onTriangles, compare(primary, secondary).changed]).toEqual([theme, onTriangles, 0]);
    }
  }
});
