// What a command prints is made for a terminal, where every sign stands in its column. Whether it does here as well is
// something that only a browser can tell. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
// Linux makes every letter a whole number of pixels wide. A Mac does not, and this switches it off here, too.
beforeAll(async () => void ({ page, close } = await open('columns.tsx', ['--font-render-hinting=none'])));
afterAll(() => close());

type OnPage = { boxes: string[]; endsOf: (box: string, text: string) => Promise<number[]>; roomOf: (box: string, letter: string) => Promise<number> };
const BOXES = ['plain text', 'with numbers', 'in color', 'in a card, where long lines break', 'a diff', 'a diff in a card'];

/** Every row has as many columns as the digits in the first one. */
const PRINTED = {
  'a table': `
0123456789012345678901234567
┌─────────────────┬────────┐
│ test            │ result │
├─────────────────┼────────┤
│ waits 30 s      │ ✓ 12ms │
╰─────────────────┴────────╯`,
  'a tree': `
0123456789012345678901234567
src                  3 files
├── net              2 files
│   ├── wait.ts      1.2 kB*
│   └── send.ts      0.8 kB*
└── index.ts         0.3 kB*`,
  'blocks and arrows': `
0123456789012345678901234567
build ██████████░░░░░░  60 %
tests ████████████████ 100 %
fonts ▁▂▃▄▅▆▇█ → ✓ ✗ ● ■ ▶ …`,
  'a table with emoji': `
0123456789012345678901234567
│ Größe           │ ✅ 3ms │
│ ⚡ fast         │ 👍🏽 1ms │
│ ☕ slow         │ ⚠️ 20s │
│ 🇦🇹 here         │ 👩‍💻 9ms │`,
};

test('every box is on the page', async () => {
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).boxes)).toEqual(BOXES);
});

for (const [what, printed] of Object.entries(PRINTED)) {
  test.each(BOXES)(`${what} is straight: %s`, async (box) => {
    const text = printed.trimStart();
    await page.setViewportSize({ width: 900, height: 900 });
    const ends = await page.evaluate(([where, content]) => (globalThis as unknown as OnPage).endsOf(where, content), [box, text] as const);
    const rows = ends.slice(0, text.split('\n').length);
    // A tenth of a letter is less than a pixel. An emoji is a third of a pixel wider than two letters.
    expect(rows.map((end) => Math.abs(end - rows[0]!) < 0.1), rows.map((end) => end.toFixed(2)).join(' ')).toEqual(rows.map(() => true));
    expect(rows[0]).toBeCloseTo(28, 1);
  });
}

// Not every machine has a font for these letters. But in every one of them they are as wide as they are high.
test.each(BOXES)('a Chinese letter has the room of two others: %s', async (box) => {
  expect(await page.evaluate((where) => (globalThis as unknown as OnPage).roomOf(where, '漢'), box)).toBeCloseTo(2, 2);
});
