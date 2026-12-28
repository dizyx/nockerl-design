// Space Mono comes in several files, one for each group of letters, and only one of them has a zero. So whatever a browser finds out about the
// font by its zero is wrong for the others, and it depends on the order in which an app imports them. Here is the same text with different files.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
// Linux makes every letter a whole number of pixels wide. A Mac does not, and this switches it off here, too.
beforeAll(async () => void ({ page, close } = await open('letters.tsx', ['--font-render-hinting=none'])));
afterAll(() => close());

type Measured = { widths: Record<string, readonly [number, number]>; starts: number[]; ends: number[]; height: number };
type OnPage = { use: (css: string) => Promise<void>; measure: (box: string, text: string) => Promise<Measured>; boxes: string[] };
const BOXES = ['with numbers', 'where long lines break', 'a diff'];

/** How an app can import the font: the version of the package, and its files in this order. */
const IMPORTS = [
  ['5', ['400']],
  ['5', ['latin-400', 'latin-ext-400', 'vietnamese-400']],
  ['5', ['vietnamese-400', 'latin-ext-400', 'latin-400']],
  ['6', ['400']],
  ['6', ['latin-400', 'latin-ext-400', 'vietnamese-400', 'extra-400']],
  ['6', ['extra-400', 'vietnamese-400', 'latin-ext-400', 'latin-400']],
] as const;
const PACKAGE = { '5': '@fontsource/space-mono', '6': 'space-mono-6' };

const cssOf = (version: keyof typeof PACKAGE, files: readonly string[]): string =>
  files
    .map((file) => {
      const path = Bun.resolveSync(`${PACKAGE[version]}/${file}.css`, import.meta.dir);
      return readFileSync(path, 'utf8').replaceAll(/url\((\.[^)]+)\)/g, (_, font: string) => `url(data:font/woff2;base64,${readFileSync(join(dirname(path), font)).toString('base64')})`);
    })
    .join('\n');

/** Every row has as many letters as the first one. */
const NAMES = `
Name            Files
Łukasz Wałęsa       4
Jiří Dvořák         5
Őrsi Szűcs          6
Işık Çağlar         7
Nguyễn Văn Ánh      8
a → b ← c ↑ d ↓ e   9
π ≤ 3 ≥ \u{2126} ≠ ∞ √ ∑   0`;
const OTHERS = `
Name            Files
Ελένη Ώρα           4
Привет, мир!        5
┌───────────┬───────┐
│ Łukasz    │ ✓ 2ms │
├── наш/ąęł ┼ ███░░ │
╰───────────┴───────╯
└── index.ts  1.2 kB*`;

test('every box is on the page', async () => {
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).boxes)).toEqual(BOXES);
});

const starts: Record<string, number> = {};
for (const [version, files] of IMPORTS) {
  test.each(BOXES)(`version ${version}, ${files.join(' + ')}: %s`, async (box) => {
    await page.evaluate((css) => (globalThis as unknown as OnPage).use(css), cssOf(version, files));
    const measure = (text: string): Promise<Measured> => page.evaluate(([where, content]) => (globalThis as unknown as OnPage).measure(where, content), [box, text.trimStart()] as const);
    const [names, others] = [await measure(NAMES), await measure(OTHERS)];

    // Whatever Space Mono has is as wide as without the box.
    const wrong = Object.entries(names.widths).filter(([, [here, there]]) => Math.abs(here - there) > 0.002);
    expect(wrong.map(([letter, [here, there]]) => `${letter} ${here.toFixed(3)} ${there.toFixed(3)}`)).toEqual([]);
    // And whatever it does not have is as wide as a letter of Space Mono. So the rows end below each other.
    for (const { ends } of [names, others]) expect(ends.map((end) => Math.abs(end - 21) < 0.15), ends.map((end) => end.toFixed(2)).join(' ')).toEqual(ends.map(() => true));
    // Another font must not make a line higher. The slim box has 16 for each, and the others 20.
    const line = box === 'where long lines break' ? 16 : 20;
    expect([names.height, others.height]).toEqual([names.ends.length * line, others.ends.length * line]);
    // What stands in front of the lines takes the same room with every one of these files.
    starts[box] ??= names.starts[0]!;
    expect(names.starts.map((start) => Math.abs(start - starts[box]!) < 0.01), names.starts.map((start) => start.toFixed(3)).join(' ')).toEqual(names.starts.map(() => true));
  });
}
