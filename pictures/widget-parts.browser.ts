// What only a browser can tell about the parts in a card of a widget: how many rows have room there, that none is cut off, and that everything is as high as its card.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlPeak, NockerlWidgetRow } from '../packages/react/src/index';
import { open } from './serve';
import type { PartsGiven } from './widget-parts';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('widget-parts.tsx'));
  await page.evaluate(() => (globalThis as unknown as { fonts: Promise<unknown> }).fonts);
});
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(1, 1);
});
/** Three pictures later, everything has heard how large it is, also in WebKit. */
const show = (next: PartsGiven): Promise<void> =>
  page.evaluate(async (given) => {
    (globalThis as unknown as { put: (next: PartsGiven) => void }).put(given);
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, next);
/** Where the mouse is, the page knows a picture later. */
const pointAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};
const opened = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as { opened: () => string[] }).opened());

/** Where the rows stand in their card, how many there are, and what the last line says. */
const seen = () =>
  page.evaluate(() => {
    const list = document.querySelector('.nk-wr__rows, .nk-wt__table, .nk-bl__rows')!.getBoundingClientRect();
    const card = document.querySelector('.nk-wr, .nk-wt, .nk-bl')!.getBoundingClientRect();
    const rows = [...document.querySelectorAll('[data-row]')].map((one) => one.getBoundingClientRect()).filter(({ height }) => height > 0);
    const more = document.querySelector('[data-more]');
    const all = more ? [...rows, more.getBoundingClientRect()] : rows;
    // What stands in a row, without the room around it.
    const inner = (selector: string): { top: number; bottom: number; right: number }[] =>
      [...document.querySelectorAll(selector)].flatMap((one) => {
        const [{ top, bottom, right, height }, { paddingTop, paddingBottom }] = [one.getBoundingClientRect(), getComputedStyle(one)];
        return height === 0 || one.closest('.nk-wr__said, .nk-wt__said, svg') ? [] : [{ top: top + parseFloat(paddingTop), bottom: bottom - parseFloat(paddingBottom), right }];
      });
    const [words, parts] = [inner('[data-row] .nk-wr__words, .nk-others > *'), inner('[data-row] *, [data-more] *')];
    return {
      many: rows.length,
      said: more?.textContent ?? '',
      over: Math.max(0, ...parts.map(({ bottom }) => bottom - card.bottom)),
      between: Math.max(0, ...all.slice(1).map(({ top }, i) => Math.abs(top - all[i]!.bottom))),
      gaps: words.map(({ top }, i) => Math.round((top - (i > 0 ? words[i - 1]!.bottom : list.top)) * 10) / 10),
      wide: Math.max(0, ...parts.map(({ right }) => right - card.right)),
      isFew: document.querySelector('[data-few]') !== null,
      isMeasured: document.querySelector('[data-measured]') !== null,
    };
  });

const NAMES = ['Mail', 'A name that is a little longer', 'Internationalizations and what all of them need', 'Shop', 'Website'];
const named = (count: number, more: (i: number) => Partial<NockerlWidgetRow> = () => ({})): NockerlWidgetRow[] => Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: NAMES[i % NAMES.length]!, end: `${i} min`, ...more(i) }));
const LISTS: Record<string, PartsGiven['rows']> = {
  'one line': { rows: named(30) },
  'a line below the name': { rows: named(30, () => ({ says: 'Website, and a few more words that have no room' })) },
  'some have one': { rows: named(30, (i) => (i % 3 ? {} : { says: 'Website' })) },
  'names in two lines': { rows: named(30, () => ({ sign: 'Sh', state: 'done' })), lines: 2 },
  'not all were sent': { rows: named(4), more: 100 },
  mountains: { rows: named(9, () => ({ sign: 'Sh', values: [3, 9, 1, 4, 7, 2, 8, 5, 6, 3, 1, 9] })) },
  'mountains below the names': { rows: named(9, () => ({ values: [3, 9, 1, 4, 7, 2, 8, 5, 6, 3, 1, 9] })) },
};

test.each(Object.keys(LISTS))('as many rows as have room, and none is cut off: %s', async (which) => {
  const { rows, more = 0, ...rest } = LISTS[which]!;
  for (const wide of [120, 171, 300])
    for (const high of [40, 61, 97, 111, 150, 214, 328, 500]) {
      await show({ wide, high, rows: { rows, more, ...rest } });
      const what = await seen();
      const at = `${wide} x ${high}: ${JSON.stringify(what)}`;
      // Only one that is alone may be higher than its card.
      expect([what.many > 0, what.many === 1 || what.over < 0.6, what.between < 0.6, what.wide < 0.6, what.isMeasured], at).toEqual([true, true, true, true, false]);
      expect(what.said, at).toBe(what.many < rows.length + more ? `and ${rows.length + more - what.many} more` : '');
      // One more would have had no room.
      if (!rows[0]!.values && what.many > 1 && what.many < rows.length) {
        await show({ wide, high: 4000, rows: { rows: rows.slice(0, what.many + 1), more: 1, ...rest } });
        const least = await page.evaluate(() => {
          const list = document.querySelector<HTMLElement>('.nk-wr__rows')!;
          list.dataset['measured'] = '';
          return [...list.children].reduce((sum, one) => sum + one.getBoundingClientRect().height, 0) + list.getBoundingClientRect().top - document.querySelector('.nk-wr')!.getBoundingClientRect().top;
        });
        expect(least, at).toBeGreaterThan(high);
      }
    }
});

test('they share the height, and the room is the same everywhere', async () => {
  await show({ wide: 171, high: 328, rows: { rows: named(6) } });
  const { gaps, isFew } = await seen();
  expect([gaps.length, isFew, Math.max(...gaps) - Math.min(...gaps) < 0.3, gaps[0]! > 20]).toEqual([6, false, true, true]);
  await show({ wide: 171, high: 328, rows: { rows: named(4) } });
  expect(await seen()).toMatchObject({ many: 4, isFew: true, gaps: [15, 22, 22, 22] });
  await show({ wide: 171, high: 328, rows: { rows: named(2), more: 5 } });
  expect(await seen()).toMatchObject({ many: 2, isFew: true, gaps: [15, 22, 22] });
});

test('in a card without a height, all of them are there', async () => {
  await show({ wide: 300, rows: { rows: named(200) } });
  expect(await seen()).toMatchObject({ many: 200, said: '' });
  await show({ wide: 300, table: { rows: named(40).map(({ id, name }) => ({ id, name, values: ['1'] })) } });
  expect(await seen()).toMatchObject({ many: 40, said: '' });
});

test('a card that gets higher shows more, and one that gets narrower shows fewer', async () => {
  const [rows, many] = [{ rows: named(30), lines: 2 as const }, [] as number[]];
  for (const [wide, high] of [[171, 111], [171, 328], [300, 328], [90, 328], [300, 60]] as const) {
    await show({ wide, high, rows });
    many.push((await seen()).many);
  }
  expect([many[1]! > many[0]!, many[2]! >= many[1]!, many[3]! < many[2]!, many[4]! < many[3]!]).toEqual([true, true, true, true]);
});

test('a click hits a row wherever somebody clicks, also between two of them', async () => {
  for (const given of [{ rows: { rows: named(5) } }, { rows: { rows: named(3) } }, { rows: LISTS['mountains']! }, { bars: { bars: [5, 3, 1].map((value) => ({ id: `${value}`, label: 'Bar', value })) } }] satisfies Partial<PartsGiven>[]) {
    await show({ wide: 171, high: 214, ...given });
    const missed = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-row]')].map((one) => one.getBoundingClientRect()).filter(({ height }) => height > 0);
      const [top, bottom, middle] = [rows[0]!.top, rows.at(-1)!.bottom, rows[0]!.left + 80];
      return Array.from({ length: Math.floor(bottom - top) - 1 }, (_, i) => document.elementFromPoint(middle, top + 0.5 + i)).filter((one) => !one?.closest('button')).length;
    });
    expect(missed, Object.keys(given).join()).toBe(0);
  }
});

const TABLE: PartsGiven['table'] = {
  columns: [{ sign: '1', label: 'Load' }, { sign: '2', label: 'Memory' }],
  rows: Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: NAMES[i % NAMES.length]!, values: [`${i * i * 7} %`, i % 4 === 1 ? { text: '9 days', state: 'waits' as const } : `${i} GB`] })),
};
test('in a table all rows are equally high, the values of a column end below each other, and none lies on another one', async () => {
  for (const wide of [120, 171, 300, 500])
    for (const high of [60, 111, 214, 328]) {
      await show({ wide, high, table: TABLE });
      const what = await seen();
      const { heights, ends, over } = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[role="row"]')].filter((one) => one.getBoundingClientRect().height > 0);
        const cells = rows.slice(1).filter((row) => !row.hasAttribute('data-more')).map((row) => [...row.children].map((one) => one.getBoundingClientRect()));
        return {
          heights: rows.map((one) => one.getBoundingClientRect().height),
          ends: [1, 2].map((at) => Math.max(...cells.map((row) => row[at]!.right)) - Math.min(...cells.map((row) => row[at]!.right))),
          over: Math.max(...cells.flatMap((row) => row.slice(1).map((one, i) => row[i]!.right - one.left))),
        };
      });
      const at = `${wide} x ${high}: ${JSON.stringify({ what, heights, ends, over })}`;
      expect([what.many === 1 || what.over < 0.6, what.wide < 0.6, Math.max(...heights) - Math.min(...heights) < 1.1, Math.max(...ends) < 0.1, over < 0.1], at).toEqual([true, true, true, true, true]);
      expect(what.said, at).toBe(what.many < 12 ? `and ${12 - what.many} more` : '');
    }
});

test('a click on a value opens its row, and Tab goes from name to name with a ring around the whole row', async () => {
  await show({ wide: 171, high: 214, table: TABLE });
  const value = (await page.locator('[data-row]:nth-child(2) > :last-child').boundingBox())!;
  await page.mouse.click(value.x + value.width / 2, value.y + value.height / 2);
  expect(await opened()).toEqual(['1']);
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const [name, row] = [document.activeElement!, document.activeElement!.closest('tr')!.getBoundingClientRect()];
    const its = getComputedStyle(name, '::before');
    return [name.textContent, its.outlineStyle, Math.round(parseFloat(its.width) - row.width)];
  });
  expect(ring).toEqual([NAMES[2]!, 'solid', 16]);
});

const inOrder = (values: number[]): NockerlPeak[] => values.map((value, i) => ({ id: `${i}`, label: `Dec ${i + 1}`, value }));
const FILLS: Record<string, PartsGiven> = {
  peaks: { wide: 171, peaks: { peaks: inOrder([4, 9, 2, 7, 5]) } },
  mountains: { wide: 171, peaks: { peaks: inOrder([4, 9, 2, 7, 5, 1, 0, 3, 8, 6, 4, 2, 9]) } },
  marks: { wide: 171, marks: { marks: [{ id: 'a', at: 0.2, label: 'One' }, { id: 'b', at: 0.7, label: 'Two' }], from: '12 AM', to: 'Now' } },
};
test.each(Object.keys(FILLS))('a drawing stands at the lower edge, as high as its card, and never changes between two sizes: %s', async (which) => {
  const lastWords: boolean[] = [];
  for (let high = 20; high <= 240; high += 4) {
    await show({ ...FILLS[which]!, high });
    const look = () =>
      page.evaluate(() => {
        const [part, line, names] = ['.nk-pkc, .nk-ml', '.nk-pkc__line, .nk-ml__line', '.nk-pkc__names, .nk-ml__ends'].map((one) => document.querySelector(one)?.getBoundingClientRect());
        const drawing = document.querySelector('.nk-pkc__line svg, .nk-ml__line svg')!.getBoundingClientRect();
        const words = [...document.querySelectorAll('.nk-pkc__value, .nk-pkc__said')].map((one) => one.getBoundingClientRect().top);
        return { hasWords: Boolean(names), low: part!.bottom - (names ?? line)!.bottom, height: part!.height, drawing: drawing.height - line!.height, above: Math.max(0, ...words.map((top) => part!.top - top)) };
      });
    const what = await look();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 20)));
    expect(await look(), `${high}: it still moves`).toEqual(what);
    expect([Math.abs(what.low) < 0.6, Math.abs(what.height - high) < 0.6, Math.abs(what.drawing) < 0.6, what.above < 6], `${high}: ${JSON.stringify(what)}`).toEqual([true, true, true, true]);
    lastWords.push(what.hasWords);
  }
  // From one height on, there are words, and below it there are none.
  expect([lastWords[0], lastWords.at(-1), lastWords.filter((one, i) => i > 0 && one !== lastWords[i - 1]).length]).toEqual([false, true, 1]);
});

test('a drawing without a given height is as high as it can be', async () => {
  const heights: number[] = [];
  for (const which of ['peaks', 'mountains', 'marks']) {
    await show(FILLS[which]!);
    heights.push(await page.evaluate(() => Math.round(document.querySelector('.nk-pkc__line, .nk-ml__line')!.getBoundingClientRect().height)));
  }
  expect(heights).toEqual([134, 152, 58]);
});

test('what was wrong stands above its mark and in the card, and a click opens it', async () => {
  const marks = [0, 0.03, 0.4, 0.72, 0.97, 1].map((at, i) => ({ id: `${i}`, at, label: `${i + 1}:00 PM, the website of the shop` }));
  await show({ wide: 260, high: 111, marks: { marks, from: '12 AM', to: 'Now' } });
  const box = (await page.locator('.nk-ml').boundingBox())!;
  for (const [i, x] of [[0, 4], [2, 104], [3, 187], [5, 257]] as const) {
    await pointAt(box.x + x, box.y + 60);
    const { words, over } = await page.evaluate(() => {
      const [its, line] = [document.querySelector('.nk-ml__said')!, document.querySelector('.nk-ml')!.getBoundingClientRect()];
      const { left, right, top } = its.getBoundingClientRect();
      return { words: its.textContent, over: Math.max(line.left - left, right - line.right, line.top - top) };
    });
    expect([words, over < 0.6], `${x}`).toEqual([marks[i]!.label, true]);
    await page.mouse.click(box.x + x, box.y + 60);
    expect(await opened()).toEqual([`${i}`]);
  }
  await pointAt(box.x + 145, box.y + 60);
  expect(await page.evaluate(() => document.querySelectorAll('.nk-ml__said').length)).toBe(0);
});
