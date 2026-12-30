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

const show = (what: 'showTable' | 'showHeadings' | 'showList' | 'showTasks' | 'showEverything' | 'showPlain' | 'showCode' | 'showCodeInCard' | 'showTask' | 'showRead', how: number | string = ''): Promise<void> =>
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

test.each([
  ['compact', ['24/32 200', '20/28 200', '16/24 300', '14/20 500', '12/16 500', '12/16 500'], [28, 18, 18, 18, 18]],
  ['comfortable', ['24/32 500', '20/28 500', '18/26 500', '16/24 500', '14/20 500', '14/20 500'], [24, 24, 24, 24, 24]],
  ['page', ['36/44 200', '28/36 200', '20/28 300', '18/28 400', '16/24 400', '16/24 400'], [40, 28, 28, 28, 28]],
  ['card', ['14/20 500', '12/18 500', '12/18 500', '12/18 500', '12/16 500', '12/16 500'], [12, 12, 12, 12, 12]],
] as const)('a heading has one weight, and the space above it says what it is: %s', async (where, looks, above) => {
  await show('showHeadings', where);
  const found = await page.evaluate(() => {
    const headings = [...document.querySelectorAll('.nk-prose :is(h1, h2, h3, h4, h5, h6)')].slice(-6);
    const weight = (one: Element | null): string => getComputedStyle(one!).fontWeight;
    return {
      looks: headings.map((one) => {
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(one);
        return `${parseFloat(fontSize)}/${parseFloat(lineHeight)} ${fontWeight}`;
      }),
      // In the first three, strong words and a link are as thick as the heading.
      odd: headings.slice(0, 3).flatMap((one) => ['strong', 'a'].filter((name) => weight(one.querySelector(name)) !== weight(one))),
      above: headings.slice(1).map((one, i) => Math.round(one.getBoundingClientRect().top - headings[i]!.getBoundingClientRect().bottom)),
    };
  });
  expect(found).toEqual({ looks: [...looks], odd: [], above: [...above] });
});

test('a page to read has large letters. On a phone, only its tables get smaller', async () => {
  const look = () =>
    page.evaluate(() =>
      ['h1 + p', 'h2 + p', 'td'].map((name) => {
        const one = document.querySelector(`.nk-prose ${name}`)!;
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(one);
        const below = one.previousElementSibling && Math.round(one.getBoundingClientRect().top - one.previousElementSibling.getBoundingClientRect().bottom);
        return `${parseFloat(fontSize)}/${parseFloat(lineHeight)} ${fontWeight}${below ? `, ${below} below` : ''}`;
      }),
    );
  await show('showRead');
  expect(await look()).toEqual(['18/28 300, 16 below', '18/28 300, 12 below', '14/24 300']);
  await page.setViewportSize({ width: 850, height: 900 });
  expect(await look()).toEqual(['18/28 300, 16 below', '18/28 300, 12 below', '16/28 300']);
  await page.setViewportSize({ width: 411, height: 900 });
});

test('points, numbers, a picture in a sentence and a heading in a quote are the same with and without the reset of Tailwind', async () => {
  const look = () =>
    page.evaluate(() => {
      const [box, picture, heading, below] = ['blockquote', 'img', 'blockquote h3', 'blockquote p'].map((one) => document.querySelector(`.nk-prose ${one}`)!.getBoundingClientRect());
      return {
        marks: [...document.querySelectorAll('.nk-prose li')].map((point) => getComputedStyle(point).listStyleType),
        // Words before and behind the picture.
        line: Math.round(document.querySelector('.nk-prose p:has(img)')!.getBoundingClientRect().height),
        picture: Math.round(picture!.width),
        // From the edge of the quote to the heading, and from there to the words below it.
        heading: [heading!.top - box!.top, below!.top - heading!.bottom].map(Math.round),
      };
    });
  await show('showEverything');
  const alone = await look();
  expect(alone).toEqual({ marks: ['"•  "', 'decimal', 'decimal', 'lower-alpha'], line: 20, picture: 16, heading: [13, 8] });
  const reset = await page.addStyleTag({ content: '@layer base { *, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; } ol, ul, menu { list-style: none; } img { display: block; vertical-align: middle; } }' });
  // A type of its own is nothing that a style sheet can bring back.
  expect(await look()).toEqual({ ...alone, marks: ['"•  "', 'decimal', 'decimal', 'none'] });
  await reset.evaluate((sheet) => (sheet as unknown as { remove: () => void }).remove());
});

test.each(['compact', 'comfortable', 'page'] as const)('the words of a task begin where those of every other point do, and its box stands 8 in front of them. What is done is struck out, but no list below it: %s', async (density) => {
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
    { box: 4, words: 28, struck: true },
    { box: 4, words: 28, struck: true },
    // Its own words are only gray, because the line would go through the list, too.
    { box: 4, words: 28, struck: false },
    { box: 32, words: 56, struck: false },
  ]);
});

test.each([
  ['compact', 20],
  ['comfortable', 26],
  ['page', 28],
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

/** The boxes behind code, from the top to the bottom. One that breaks is several of them. */
const codeBoxes = (): Promise<{ top: number; bottom: number }[]> =>
  page.evaluate(() => [...document.querySelectorAll('.nk-prose code')].flatMap((code) => [...code.getClientRects()].map(({ top, bottom }) => ({ top, bottom }))));

test.each([
  ['compact', 'showCode', 'compact'],
  ['comfortable', 'showCode', 'comfortable'],
  ['page', 'showCode', 'page'],
  ['in a card', 'showCodeInCard', ''],
] as const)('no box behind code lies on top of the one in the next row: %s', async (_where, what, density) => {
  await show(what, density);
  const boxes = await codeBoxes();
  // The path needs at least two rows, and then there are the two points.
  expect(boxes.length).toBeGreaterThanOrEqual(4);
  for (const [i, box] of boxes.slice(1).entries()) expect(box.top - boxes[i]!.bottom, `box ${i + 2}`).toBeGreaterThanOrEqual(0);
});

test('in the closed row of a task, the box behind code reaches 2 above and below its letters, and is not cut off', async () => {
  await show('showTask');
  const [closed] = await codeBoxes();
  const [row, cut] = await page.evaluate(() => {
    const code = document.querySelector('.nk-task code')!;
    const { top, bottom } = code.getBoundingClientRect();
    const around: string[] = [];
    for (let one = code.parentElement!; !one.matches('.nk-task'); one = one.parentElement!) {
      const box = one.getBoundingClientRect();
      if (getComputedStyle(one).overflowY !== 'visible' && (box.top > top || box.bottom < bottom)) around.push(one.className || one.tagName);
    }
    return [document.querySelector('.nk-task')!.getBoundingClientRect().height, around] as const;
  });
  // One line of 18, 6 above and below it, and the edge.
  expect([row, cut]).toEqual([32, []]);
  await page.locator('.nk-task').click();
  const boxes = await codeBoxes();
  expect(closed!.bottom - closed!.top - (boxes[0]!.bottom - boxes[0]!.top)).toBeCloseTo(4, 2);
  for (const [i, box] of boxes.slice(1).entries()) expect(box.top - boxes[i]!.bottom, `box ${i + 2}`).toBeGreaterThanOrEqual(0);
});
