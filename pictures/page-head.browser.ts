// What only a browser can tell about the head of a page: where its words stand beside the line and below it, and that the open one is always in view.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Shown } from './page-head';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('page-head.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

type OnPage = { show: (what: Shown) => Promise<void>; opens: (id: string) => void; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), what);
  await heard();
}
/** Where the letters of each word are, and the line on which all of them stand. */
const words = (): Promise<{ says: string; left: number; right: number; line: number }[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.nk-pnh__word')].map((word) => {
      const range = document.createRange();
      range.selectNodeContents(word.firstChild!);
      const { left, right } = range.getBoundingClientRect();
      // Something without a height stands on the line of its letters.
      const foot = word.appendChild(document.createElement('span'));
      foot.style.cssText = 'display: inline-block; width: 0; height: 0';
      const line = foot.getBoundingClientRect().bottom;
      foot.remove();
      return { says: word.firstChild!.textContent!, left: Math.round(left), right: Math.round(right), line: Math.round(line) };
    }),
  );
const box = (what: string): Promise<{ left: number; right: number; top: number; bottom: number }> =>
  page.evaluate((one) => {
    const { left, right, top, bottom } = document.querySelector(one)!.getBoundingClientRect();
    return { left, right, top, bottom };
  }, what);
const size = (which: 'on' | 'off'): Promise<string> =>
  page.evaluate((one) => {
    const { fontSize, fontWeight, color } = getComputedStyle(document.querySelector(one === 'on' ? '.nk-pnh__word--on' : '.nk-pnh__word:not(.nk-pnh__word--on)')!);
    return `${fontSize} ${fontWeight} ${color}`;
  }, which);

test('beside the line, the words begin 68 from it, so the peak has its room, and stand 27 above the end of the head', async () => {
  await show({ open: 'pumps' });
  const head = await box('.nk-pgh');
  const all = await words();
  const line = await page.evaluate(() => Number(document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/[\d.]+/)![0]));
  expect([head.bottom - head.top, Math.round(all[0]!.left - line), new Set(all.map(({ line: foot }) => foot)).size, head.bottom - all[0]!.line]).toEqual([92, 68, 1, 27]);
  expect(all.slice(2).map(({ left }, i) => left - all[i + 1]!.right).at(-1)).toBeGreaterThan(20);
  expect([await size('on'), await size('off')].map((one) => one.split(' ').slice(0, 2).join(' '))).toEqual(['36px 200', '20px 300']);
});

test('below the line of a phone, they begin at the edge and stand 72 below it', async () => {
  await show({ open: 'pumps' }, 443);
  const head = await box('.nk-pgh');
  const all = await words();
  expect([head.bottom - head.top, all[0]!.left - head.left, all[0]!.line - head.top]).toEqual([84, 20, 72]);
  expect([await size('on'), await size('off')].map((one) => one.split(' ').slice(0, 2).join(' '))).toEqual(['32px 200', '18px 300']);
});

test('without a line, the width of the head itself says which of the two it is', async () => {
  for (const [alone, high] of [[599, 84], [600, 92]] as const) {
    await show({ open: 'pumps', alone });
    const { top, bottom } = await box('.nk-pgh');
    expect([alone, bottom - top]).toEqual([alone, high]);
  }
});

test('the open word is always in view, and the first one is only cut off as long as it is not open', async () => {
  for (const mirrored of [false, true]) {
    await show({ open: 'weather', many: true, mirrored }, 411);
    const row = await box('.nk-pnh__words');
    const seen = async (): Promise<string[]> => (await words()).filter(({ left, right }) => left >= row.left && right <= row.right).map(({ says }) => says);
    expect([mirrored, (await seen()).includes('Weather'), (await seen()).includes('Heating')]).toEqual([mirrored, true, false]);
    for (const [id, says] of [['heating', 'Heating'], ['windows', 'Windows'], ['weather', 'Weather'], ['pumps', 'Pumps']] as const) {
      await page.evaluate((one) => (globalThis as unknown as OnPage).opens(one), id);
      expect([mirrored, says, (await seen()).includes(says)]).toEqual([mirrored, says, true]);
    }
    // A window that gets narrower hides it no less, and the page itself never moves.
    await page.evaluate(() => (globalThis as unknown as OnPage).opens('light'));
    await page.setViewportSize({ width: 340, height: 800 });
    await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn))));
    const narrow = await box('.nk-pnh__words');
    const light = (await words()).find(({ says }) => says === 'Light')!;
    expect([light.left >= narrow.left && light.right <= narrow.right, await page.evaluate(() => scrollX + scrollY)]).toEqual([true, 0]);
  }
});

test('the keys go from word to word, and the open one is where Tab gets', async () => {
  await show({ open: 'heating', many: true }, 411);
  await page.locator('[role=tab][aria-selected=true]').focus();
  for (const key of ['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) await page.keyboard.press(key);
  expect(await heard()).toEqual(['pumps', 'weather', 'heating', 'weather', 'heating']);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement!.id)).toBe('plus');
});

test('a finger has 48 at each word, and nothing between two of them is lost', async () => {
  for (const width of [443, 1440]) {
    await show({ open: 'pumps' }, width);
    const misses = await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('[role=tab]')];
      const boxes = all.map((one) => one.getBoundingClientRect());
      const at = (x: number, y: number): string => document.elementFromPoint(x, y)?.closest('[role=tab]')?.id ?? 'nothing';
      const wrong: string[] = [];
      for (const [i, one] of boxes.entries()) {
        const middle = one.left + one.width / 2;
        let high = 0;
        for (let y = Math.floor(one.top) - 30; y < one.bottom + 30; y++) if (at(middle, y) === all[i]!.id) high++;
        if (high < 48) wrong.push(`${all[i]!.id} ${high}`);
        const next = boxes[i + 1];
        for (let x = one.right; next && x < next.left; x++) if (at(x, one.top + one.height / 2) === 'nothing') wrong.push(`${all[i]!.id} at ${x}`);
      }
      return wrong;
    });
    expect([width, misses]).toEqual([width, []]);
  }
});

test('a title is white, large, and no button, and the way back stands where the first word stood', async () => {
  await show({ open: 'pumps' });
  const first = (await words())[0]!.left;
  const [cyan, white] = [(await size('on')).split(' ').slice(2).join(' '), await page.evaluate(() => getComputedStyle(document.querySelector('.nk-pgh')!).color)];
  await show({ open: 'pumps', title: true });
  expect([(await words()).map(({ says, left }) => [says, Math.abs(left - first) <= 2]), await page.locator('.nk-pgh [role=tab]').count()]).toEqual([[['Pumps', true]], 0]);
  const title = (await size('on')).split(' ').slice(2).join(' ');
  expect([title === cyan, title]).toEqual([false, white]);
  await show({ open: 'pumps', back: 'Pumps' });
  const back = await box('.nk-pnh__back');
  expect(Math.abs(back.left + 4 - first)).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Back to Pumps' }).click();
  expect(await heard()).toEqual(['back']);
});
