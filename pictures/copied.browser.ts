// Whoever selects a text and copies it gets what one sees, and not the words that only a screen reader finds. Only a browser can tell that, with the parts of
// all pictures. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { SCENES } from './scenes';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('copied.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

test('words that only a screen reader finds are not copied along', async () => {
  const copied: string[] = [];
  let hidden = 0;
  for (const { name, widths } of SCENES) {
    await page.setViewportSize({ width: widths[0]!, height: 900 });
    await page.evaluate((scene) => (globalThis as unknown as { show: (name: string, theme: string) => Promise<void> }).show(scene, 'dark'), name);
    const found = await page.evaluate(() => {
      const cutOff = [...document.querySelectorAll('#picture *')].filter((one) => {
        const { clip, clipPath } = getComputedStyle(one);
        return one.textContent && (clipPath === 'inset(50%)' || clip.startsWith('rect('));
      });
      return cutOff.map((one) => {
        getSelection()!.selectAllChildren(one);
        return { words: one.textContent, copied: getSelection()!.toString() };
      });
    });
    hidden += found.length;
    copied.push(...found.filter((one) => one.copied).map(({ words }) => `${name}: ${words}`));
  }
  expect(hidden).toBeGreaterThan(20);
  expect(copied).toEqual([]);
}, 60_000);

test('a sentence with a link is copied as one reads it', async () => {
  const [all, copied] = await page.evaluate(() => {
    const sentence = document.getElementById('sentence')!;
    getSelection()!.selectAllChildren(sentence);
    return [sentence.textContent, getSelection()!.toString()];
  });
  expect([all, copied]).toEqual(['All of it stands in the notes(opens in a new tab), and nowhere else.', 'All of it stands in the notes, and nowhere else.']);
});
