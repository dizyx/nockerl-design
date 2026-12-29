// What only a browser can tell about the field of the message box: how high it is. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { boxOf, drawn, page, PHONE, show, useBox } from './box';

useBox();
const high = async (): Promise<number> => (await boxOf('.nk-ci__field')).height;
const LONG = 'The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds.';

test('it grows with its lines up to five, and then it scrolls', async () => {
  const all: number[] = [];
  for (const lines of [1, 2, 5, 6, 20]) {
    await show(undefined, Array.from({ length: lines }, (_, i) => `Line ${i}`).join('\n'));
    all.push(await high());
  }
  expect(all).toEqual([36, 56, 116, 116, 116]);
  expect(await page.evaluate(() => document.querySelector('.nk-ci__field')!.scrollHeight)).toBeGreaterThan(400);
});

test('in another width it breaks its lines anew, and is as high as they are', async () => {
  await show(undefined, LONG);
  const narrow = await high();
  const seen: number[] = [];
  for (const width of [850, PHONE.width, 850]) {
    await page.setViewportSize({ width, height: 900 });
    await drawn();
    await drawn();
    seen.push(await high());
  }
  expect([narrow > 56, seen]).toEqual([true, [56, narrow, 56]]);
});

test('one that nobody has seen yet has its height as soon as it is shown', async () => {
  await page.evaluate(() => void (document.getElementById('picture')!.style.display = 'none'));
  await show(undefined, LONG);
  await page.evaluate(() => void (document.getElementById('picture')!.style.display = ''));
  await drawn();
  await drawn();
  const shown = await high();
  await show(undefined, LONG);
  expect(shown).toBe(await high());
});
