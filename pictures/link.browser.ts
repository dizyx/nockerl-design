// A button that is a link has to look exactly like the other one, and only a browser can tell. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('link.tsx', [], { viewport: { width: 500, height: 1400 }, reducedMotion: 'reduce' })));
afterAll(() => close());

/** Each of them at rest, under the mouse, pressed, and with the ring of the keyboard. */
async function look(tag: 'a' | 'button'): Promise<[string, PNG][]> {
  const seen: [string, PNG][] = [];
  const places = await page.locator('[data-one]').all();
  const take = async (at: number, state: string): Promise<unknown> => seen.push([`${at} ${state}`, PNG.sync.read(await places[at]!.screenshot({ animations: 'disabled' }))]);
  for (const [at, place] of places.entries()) {
    await page.mouse.move(490, 5);
    await take(at, 'at rest');
    await place.locator(tag).hover();
    await take(at, 'under the mouse');
    await page.mouse.down();
    await take(at, 'pressed');
    await page.mouse.move(490, 5);
    await page.mouse.up();
  }
  await page.mouse.click(490, 5); // from here, Tab begins at the first one
  for (const at of places.keys()) {
    await page.keyboard.press('Tab');
    await take(at, 'with the ring');
  }
  return seen;
}

/** So many pixels at the edge of a letter can come out another way, from one picture of the same thing to the next. A line below the words has a hundred. */
const CHANCE = 4;

test('a link looks like the button, whatever somebody does with it', async () => {
  const buttons = await look('button');
  await page.evaluate(() => (globalThis as unknown as { asLinks: () => void }).asLinks());
  const links = await look('a');
  expect([buttons.length, links.length]).toEqual([76, 76]);
  expect(buttons.filter(([, button], at) => compare(button, links[at]![1]).changed > CHANCE).map(([state]) => state)).toEqual([]);
  // And the pictures of one of them are not all the same.
  expect(new Set(buttons.filter(([state]) => state.startsWith('4 ')).map(([, picture]) => Bun.hash(picture.data))).size).toBeGreaterThan(2);
}, 60_000);

test('it goes to its address, with the mouse and with Enter', async () => {
  const link = page.getByRole('link', { name: 'New' }).first();
  for (const go of [() => link.click(), () => link.press('Enter')]) {
    await page.evaluate(() => history.replaceState(null, '', location.pathname));
    await go();
    await page.waitForFunction(() => location.hash === '#there');
  }
});

test('the arrow of a link that leads out stands beside its last word, and never alone in the next line', async () => {
  const alone = await page.evaluate(() => {
    const widths: number[] = [];
    for (let width = 60; width <= 420; width += 1) {
      (globalThis as unknown as { inSentence: (width: number) => void }).inSentence(width);
      const arrow = document.querySelector('.nk-lnk__icon--ext')!.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents([...document.querySelector('.nk-lnk')!.childNodes].find((one) => one.nodeType === Node.TEXT_NODE)!);
      const last = [...words.getClientRects()].at(-1)!;
      if (arrow.top > last.bottom) widths.push(width);
    }
    return widths;
  });
  expect(alone).toEqual([]);
});

test('its line is as high as every other one, and the arrow stands as high as a sign in front of the words', async () => {
  const [line, sign, arrow] = await page.evaluate(() => {
    (globalThis as unknown as { inSentence: (width: number) => void }).inSentence(480);
    const topOf = (one: string): number => document.querySelector(one)!.getBoundingClientRect().top;
    return [document.querySelector('[data-sentence]')!.getBoundingClientRect().height, topOf('.nk-lnk__icon--lead svg'), topOf('.nk-lnk__icon--ext svg')] as const;
  });
  expect(line).toBe(24);
  expect(arrow).toBeCloseTo(sign, 1);
});
