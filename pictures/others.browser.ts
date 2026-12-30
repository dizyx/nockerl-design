// What only a browser can tell about a message from somewhere else: where its text is cut, whether one can reach all of it, and how much room its name has.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

interface OfThePage { show: (name: string, sender?: { name: string; of?: string }) => Promise<void>; opened: () => number }

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('others.tsx')));
afterAll(() => close());
beforeEach(() => page.setViewportSize({ width: 443, height: 900 }));

const show = async (name: string, sender?: { name: string; of?: string }): Promise<void> => {
  await page.evaluate(([text, who]) => (globalThis as unknown as OfThePage).show(text, who), [name, sender] as const);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};
const more = () => page.locator('.nk-note .nk-more');
/** The lines of the text, from the top of its box: which ones one sees, which ones not, and which ones are cut through. */
const lines = () =>
  page.evaluate(() => {
    const box = document.querySelector('.nk-note__text')!;
    const { top, height } = box.getBoundingClientRect();
    const [seen, hidden, cut] = [new Set<number>(), new Set<number>(), new Set<number>()];
    const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const one of range.getClientRects()) {
        // A letter has free space above it and below it in its own box.
        const [from, to] = [one.top - top + 2, one.bottom - top - 2];
        (to <= height ? seen : from >= height ? hidden : cut).add(Math.round((from + to) / 2 / 8));
      }
    }
    return { seen: seen.size, hidden: hidden.size, cut: cut.size, height };
  });
const look = () => page.evaluate(() => document.querySelector('.nk-note__text')!.className.replaceAll('nk-note__text', '').trim());

test.each([
  ['plain words', '--cut --dots'],
  ['paragraphs', '--cut --dots'],
  ['a list', '--cut --dots'],
  ['a heading', '--cut --dots'],
  ['a table', '--cut --fades'],
  ['code', '--cut --fades'],
] as const)('%s: one sees three whole lines and a button', async (name, how) => {
  await show(name);
  const { seen, hidden, cut } = await lines();
  expect([seen, hidden > 0, cut, await look(), await more().textContent()]).toEqual([3, true, 0, how, 'Show all']);
  await more().click();
  await page.waitForTimeout(600);
  const all = await lines();
  expect([all.hidden, all.cut, await look(), await more().getAttribute('aria-label')]).toEqual([0, 0, '', 'Show less: Releases']);
});

test('what would save no more than its button is shown whole', async () => {
  await show('four lines');
  expect([(await lines()).seen, await more().count()]).toEqual([4, 0]);
  await show('five lines');
  expect([(await lines()).seen, await more().count()]).toEqual([3, 1]);
});

test('in a wider window there is less to cut, and it follows', async () => {
  await show('paragraphs');
  const narrow = await lines();
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.waitForTimeout(100);
  const wide = await lines();
  expect([narrow.seen, wide.seen, wide.cut]).toEqual([3, 3, 0]);
  await show('a link at the end');
  const before = await more().count();
  await page.setViewportSize({ width: 443, height: 900 });
  await page.waitForTimeout(100);
  expect([before, (await lines()).seen, await more().count()]).toEqual([1, 3, 1]);
});

test('whoever reaches a link in the hidden part with the keyboard sees it', async () => {
  await show('a link at the end');
  await page.getByRole('button', { name: 'Open the chat of' }).focus();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(600);
  const { hidden, cut } = await lines();
  const link = await page.evaluate(() => {
    const [one, box] = [document.activeElement!.getBoundingClientRect(), document.querySelector('.nk-msg__bubble')!.getBoundingClientRect()];
    return [document.activeElement!.textContent, one.top > box.top && one.bottom < box.bottom, document.querySelector('.nk-note__text')!.scrollTop];
  });
  expect([hidden, cut, link, await more().getAttribute('aria-expanded')]).toEqual([0, 0, ['All of it', true, 0], 'true']);
});

test('a long name stays in the box, and the project gives way first', async () => {
  const widths = () =>
    page.evaluate(() => {
      const [box, tag, name, of] = ['.nk-msg__bubble', '.nk-from__tag', '.nk-from__name', '.nk-from__of'].map((one) => document.querySelector<HTMLElement>(one)!);
      const [outer, inner] = [box!.getBoundingClientRect(), tag!.getBoundingClientRect()];
      return {
        free: [inner.left - outer.left, outer.right - inner.right].map(Math.round),
        // Half of it lies above the box, and half of it in there.
        middle: Math.round(inner.top + inner.height / 2 - outer.top),
        high: inner.height,
        name: name!.scrollWidth <= name!.clientWidth + 1,
        of: of!.scrollWidth <= of!.clientWidth + 1,
      };
    });
  await show('plain words', { name: 'Releases', of: 'Bookshop' });
  const short = await widths();
  expect([short.free[0]! > 60, short.free[0], short.middle, short.high, short.name, short.of]).toEqual([true, short.free[1]!, 0, 24, true, true]);
  await show('plain words', { name: 'Everything about the shelves', of: 'The bookshop in the old town' });
  const long = await widths();
  expect(long).toEqual({ free: [13, 13], middle: 0, high: 24, name: true, of: false });
  await show('plain words', { name: 'Everything about the shelves, the boxes, the ladders and the lamps', of: 'The bookshop in the old town' });
  expect((await widths()).free).toEqual([13, 13]);
});

test('a finger has 48 for the name, and the words below it stay free', async () => {
  await show('plain words');
  const tag = await page.locator('.nk-from__tag').boundingBox();
  const at = (y: number): Promise<boolean> => page.evaluate(([x, top]) => !!document.elementFromPoint(x!, top!)?.closest('.nk-from__tag'), [tag!.x + tag!.width / 2, y]);
  const reach: number[] = [];
  for (let y = tag!.y - 40; y < tag!.y + 80; y++) if (await at(y + 0.5)) reach.push(y);
  const words = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.nk-note__text')!);
    return range.getClientRects()[0]!.top;
  });
  expect([reach.length >= 48, reach.at(-1)! + 1 <= words]).toEqual([true, true]);
  const opened = () => page.evaluate(() => (globalThis as unknown as OfThePage).opened());
  const before = await opened();
  await page.mouse.click(tag!.x + tag!.width / 2, tag!.y - 10);
  expect((await opened()) - before).toBe(1);
});
