// Where the headings of a table stand. Only a browser can tell. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('table.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

/** Each heading, and the line on which its letters stand, from the top of the table. */
const headings = (): Promise<{ says: string; line: number }[]> =>
  page.evaluate(() => {
    const top = document.querySelector('.nk-tbl-table')!.getBoundingClientRect().top;
    return [...document.querySelectorAll('.nk-tbl-table thead th:not(.nk-tbl-sel)')].map((one) => {
      const letters = document.createTreeWalker(one, NodeFilter.SHOW_TEXT).nextNode()!;
      const range = document.createRange();
      range.selectNodeContents(letters);
      return { says: letters.textContent!, line: Math.round((range.getBoundingClientRect().bottom - top) * 4) / 4 };
    });
  });

test('all headings stand on one line, with an arrow behind them, in front of them, or without one', async () => {
  for (const density of ['comfortable', 'compact'] as const) {
    for (const selectable of [false, true]) {
      for (const sort of [null, { key: 'name', dir: 'asc' }, { key: 'calls', dir: 'asc' }, { key: 'calls', dir: 'desc' }] as const) {
        const what = { density, selectable, sort };
        await page.evaluate((one) => (globalThis as unknown as { show: (props: object) => Promise<void> }).show(one), what);
        const all = await headings();
        expect([what, all.map(({ says }) => says), new Set(all.map(({ line }) => line)).size]).toEqual([what, ['Model', 'State', 'Calls', 'Cost', 'Made'], 1]);
      }
    }
  }
});
