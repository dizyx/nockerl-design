// What only a browser can tell about a text: whether a table is too wide, and how much room there is around a box.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('prose.tsx'));
  await page.setViewportSize({ width: 411, height: 900 });
});
afterAll(() => close());

const show = (what: 'showTable' | 'showList' | 'showLists' | 'showTasks' | 'showPlain', how: number | string = ''): Promise<void> =>
  page.evaluate(([name, value]) => (globalThis as unknown as Record<string, (value: unknown) => Promise<void>>)[name!]!(value), [what, how] as const);

test('a table that fits is no stop for the keyboard', async () => {
  await show('showTable', 2);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('a wide one scrolls sideways with the keyboard, and the page does not', async () => {
  await show('showTable', 12);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.nk-prose-table')!.scrollLeft > 0);
  const { name, wide } = await page.evaluate(() => ({ name: document.activeElement!.getAttribute('aria-label'), wide: document.documentElement.scrollWidth > innerWidth }));
  expect([name, wide]).toEqual(['Files', false]);
});

test('a plain table in a narrow card keeps every word in one piece, and scrolls instead', async () => {
  await show('showPlain', 220);
  const [rows, hidden] = await page.evaluate(() => {
    const box = document.querySelector('.nk-prose-table--plain')!;
    const rowsOf = (cell: Element): number => {
      const words = document.createRange();
      words.selectNodeContents(cell);
      return words.getClientRects().length;
    };
    return [[...box.querySelectorAll('th, td')].map(rowsOf), box.scrollWidth - box.clientWidth] as const;
  });
  expect(rows).toEqual(Array<number>(8).fill(1));
  expect(hidden).toBeGreaterThan(0);
});

test('a list has its points and its numbers, also in an app that takes them away from every list', async () => {
  const marks = () => page.evaluate(() => [...document.querySelectorAll('.nk-prose li')].map((point) => getComputedStyle(point).listStyleType));
  await show('showLists');
  const alone = await marks();
  expect(alone).toEqual(['"•  "', 'decimal', 'decimal', 'lower-alpha']);
  // As in Tailwind's reset.
  const reset = await page.addStyleTag({ content: '@layer base { ol, ul, menu { list-style: none; } }' });
  expect((await marks()).slice(0, 3)).toEqual(alone.slice(0, 3));
  await reset.evaluate((sheet) => (sheet as unknown as { remove: () => void }).remove());
});

test.each(['compact', 'comfortable'] as const)('the box of a task stands at 24, and its words 8 behind it. What is done is struck out, but no list below it: %s', async (density) => {
  await show('showTasks', density);
  const points = await page.evaluate(() => {
    const { left } = document.querySelector('.nk-prose > ul')!.getBoundingClientRect();
    return [...document.querySelectorAll('.nk-prose li')].map((point) => {
      const [box, words] = [point.querySelector('input'), point.querySelector('span')!];
      // A line through a text goes through everything in it.
      let struck = false;
      for (let one: Element | null = words; one && one.tagName !== 'DIV'; one = one.parentElement) struck ||= getComputedStyle(one).textDecorationLine === 'line-through';
      return { words: Math.round(words.getBoundingClientRect().left - left), struck, ...(box && { box: Math.round(box.getBoundingClientRect().left - left) }) };
    });
  });
  expect(points).toEqual([
    { words: 28, struck: false },
    { box: 24, words: 48, struck: true },
    { box: 24, words: 48, struck: true },
    // Its own words are only gray, because the line would go through the list, too.
    { box: 24, words: 48, struck: false },
    { box: 72, words: 96, struck: false },
  ]);
});

test.each([
  ['compact', 20],
  ['comfortable', 26],
] as const)('a box in a list has 8 above and below it: %s', async (density, line) => {
  await show('showList', density);
  const points = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-prose li')].map((point) => {
      const box = point.querySelector('.nk-code')?.getBoundingClientRect();
      return { top: point.getBoundingClientRect().top, box: box && [box.top, box.bottom] };
    }),
  );
  const [first, second, third] = points;
  // The words of a point are one line, and right below them is the box.
  expect([first!.box![0]! - first!.top - line, second!.top - first!.box![1]!]).toEqual([8, 8]);
  expect([second!.box![0]! - second!.top - line, third!.top - second!.box![1]!]).toEqual([8, 8]);
});
