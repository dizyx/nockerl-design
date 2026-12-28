// What only a browser can tell about letters that nobody sees: that they have no effect any more on the text around them,
// and that a selection still copies them. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';
import type { Seen } from './unseen';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('unseen.tsx')));
afterAll(() => close());

type OnPage = { places: string[]; show: (place: string, text: string) => Promise<void>; look: (place: string) => Seen };
const on = async (place: string, text: string) => {
  await page.evaluate(([where, what]) => (globalThis as unknown as OnPage).show(where, what), [place, text] as const);
  return page.evaluate((where) => (globalThis as unknown as OnPage).look(where), place);
};
const PLACES = ['line', 'name', 'label', 'second line', 'code', 'code in a card', 'code in color', 'value', 'value in a card', 'new line', 'new words', 'step', 'title'];

/** Some of them turn what follows. After U+2069 or a paragraph, even an element with a direction of its own is closed. */
const TURNS = ['\u{202E}', '\u{202B}', '\u{202D}', '\u{2067}', '\u{200F}', '\u{61C}', '\u{2069}\u{202E}', '\u{2069}\u{2069}\u{2067}\u{202E}', '\u{202C}\u{202E}', '\u{2029}\u{202E}', '\u{202E}\u{2029}\u{2069}'];
/** The others, one of each kind. */
const OTHERS = ['\u{200B}', '\u{AD}', '\u{FEFF}', '\u{0}', '\u{B}', '\u{C}', '\u{D}', '\u{1B}', '\u{85}', '\u{2028}', '\u{3164}', '\u{E0041}\u{E0042}'];
const text = (hidden: string): string => `bash notes${hidden}(x) 12.5, dm.sh`;

test('every place is on the page', async () => {
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).places)).toEqual(['nothing', ...PLACES]);
});

test('without a label, they would turn the text around', async () => {
  for (const hidden of ['\u{202E}', '\u{202B}', '\u{2067}', '\u{2029}\u{202E}']) expect((await on('nothing', text(hidden))).turned.length, JSON.stringify(hidden)).toBeGreaterThan(0);
});

test.each(PLACES)('nothing is turned around, the row stays as high, and a selection has the exact text: %s', async (place) => {
  await page.setViewportSize({ width: 1680, height: 900 });
  const { high, turned, selected } = await on(place, text(''));
  expect([turned, selected.trim()]).toEqual([[], text('')]);
  for (const hidden of [...TURNS, ...OTHERS]) {
    const seen = await on(place, text(hidden));
    expect([seen.turned, seen.high, seen.selected.trim()], JSON.stringify(hidden)).toEqual([[], high, text(hidden)]);
  }
});

test.each(['code', 'code in a card', 'new words', 'line', 'value in a card'])('a letter that has a width takes no room beside its label: %s', async (place) => {
  const widthOf = async (letter: string): Promise<number> => (await on(place, text(letter))).labels[0]![0];
  const label = await widthOf('\u{200B}');
  // Some have ink in a few alphabets, like a large ring. And where no font has one, a browser draws an empty box.
  for (const letter of ['\u{6DD}', '\u{600}', '\u{FFF9}', '\u{7}', '\u{1B}', '\u{85}', '\u{3164}']) expect(await widthOf(letter), JSON.stringify(letter)).toBeCloseTo(label, 0);
});

test('in a diff the label has a ground of its own, because amber cannot be read on green', async () => {
  const [code, diff] = [(await on('code', text('\u{200B}'))).labels, (await on('new words', text('\u{200B}'))).labels];
  // A slash stands in front of how much of a color there is. Without one, nothing shines through.
  expect([code, diff].map(([label]) => label![1].includes('/'))).toEqual([true, false]);
});

test.each(['name', 'label'])('what is cut off opens in full, also with such letters: %s', async (place) => {
  await page.setViewportSize({ width: 411, height: 900 });
  const long = `a\u{200B}${'mcp__server__tool_'.repeat(4)}`;
  await on(place, long);
  await page.locator('.nk-head__all').click();
  expect(await page.locator('.nk-tool__full').evaluateAll((texts) => texts.map((one) => [one.textContent, one.querySelectorAll('.nk-unseen').length]))).toEqual([[long, 1]]);
});
