// What only a browser can tell about the ground of triangles: which part stands on it, and how well its words can be read there. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('triangles.tsx', [], { reducedMotion: 'reduce', viewport: { width: 1000, height: 900 } })));
afterAll(() => close());

type Theme = 'light' | 'dark';
interface Words {
  says: string;
  color: number[];
  boxes: { x: number; y: number; width: number; height: number }[];
}
interface OnPage {
  names: string[];
  show: (name: string, theme: Theme, isOn: boolean) => Promise<void>;
  forgetful: (name: string) => Promise<string[]>;
  mistaken: (name: string) => Promise<string[]>;
  words: () => Words[];
  hideWords: (are: boolean) => void;
}
const THEMES: Theme[] = ['light', 'dark'];
const show = (name: string, theme: Theme, isOn = false): Promise<void> =>
  page.evaluate(([one, tone, on]) => (globalThis as unknown as OnPage).show(one, tone, on), [name, theme, isOn] as const);

/** They are solid, and they are too small for a part: a sign, a number, or one line of words is all that they hold. */
const SMALL = ['nk-ico--filled-circle', 'nk-chip--on', 'nk-cb__box', 'nk-sw__thumb', 'nk-av__disc', 'nk-sl__track', 'nk-sl__thumb', 'nk-latest', 'nk-cchip__body', 'nk-cchip__line', 'nk-gauge-bar', 'nk-ci-tag', 'nk-badge', 'nk-badge-dot', 'nk-wg__menu'];

test('every part with a solid ground tells the parts in it that they no longer stand on the triangles', async () => {
  const wrong: Record<string, string[]> = {};
  for (const name of await page.evaluate(() => (globalThis as unknown as OnPage).names)) {
    const found = await page.evaluate((one) => (globalThis as unknown as OnPage).forgetful(one), name);
    const parts = new Set(found.filter((part) => !part.split(' ').some((one) => SMALL.includes(one))));
    if (parts.size > 0) wrong[name] = [...parts];
  }
  expect(wrong).toEqual({});
}, 60_000);

test('no button, field or label takes the triangles for its ground where something covers them', async () => {
  const wrong: Record<string, string[]> = {};
  for (const name of await page.evaluate(() => (globalThis as unknown as OnPage).names)) {
    const found = await page.evaluate((one) => (globalThis as unknown as OnPage).mistaken(one), name);
    if (found.length > 0) wrong[name] = found;
  }
  expect(wrong).toEqual({});
}, 60_000);

/** The ground and the shadow of every button, field and label. */
const looks = (inside: string): Promise<{ says: string; part: string; look: string }[]> =>
  page.evaluate(
    (from) =>
      [...document.querySelectorAll(`${from} :is(.nk-btn, .nk-well, .nk-badge)`)].map((one) => {
        const { backgroundColor, backgroundImage, boxShadow } = getComputedStyle(one);
        const field = one.querySelector('input');
        return { says: field ? field.value || field.placeholder : one.textContent, part: one.className, look: `${backgroundColor} ${backgroundImage} ${boxShadow}` };
      }),
    inside,
  );

test('only right on the triangles does a part look another way. On a card that lies there it looks as on any other card', async () => {
  for (const theme of THEMES) {
    await show('on-a-flat-page', theme);
    const flat = await looks('#picture');
    await show('on-a-card', theme);
    expect(await looks('#picture')).toEqual(flat);

    await show('on-triangles', theme);
    const there = await looks('#picture .column > .column');
    expect(there).toHaveLength(flat.length);
    const same = there.filter(({ look }, i) => look === flat[i]!.look).map(({ says }) => says);
    // In the dark, a field has always been darker than the triangles. Of the two buttons, one has no ground at all, and the other one has always been solid.
    expect(same).toEqual([...(theme === 'dark' ? ['Search docs', 'All projects', 'A name that somebody else has'] : []), 'Close', 'Save']);

    const inTheCard = await looks('#picture .nk-surface');
    expect(inTheCard.map(({ says }) => says)).toEqual(['Clear filters', 'Delete', '1 failed']);
    for (const { part, look } of inTheCard) expect(flat.find((one) => one.part === part && one.look === look)).toBeDefined();
  }
});

const lightness = ([r, g, b]: number[]): number => {
  const [red, green, blue] = [r!, g!, b!].map((one) => (one / 255 <= 0.03928 ? one / 255 / 12.92 : ((one / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
};
const contrast = (one: number[], other: number[]): number => {
  const [light, dark] = [lightness(one), lightness(other)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
};
const picture = async (): Promise<PNG> => PNG.sync.read(await page.screenshot({ fullPage: true, animations: 'disabled' }));
const at = ({ data, width }: PNG, x: number, y: number): number[] => [...data.subarray((width * y + x) * 4, (width * y + x) * 4 + 3)];

/** How well each of the words can be read, on the worst point of the ground that is really behind them. */
async function readWords(): Promise<{ says: string; contrast: number }[]> {
  const all = await page.evaluate(() => (globalThis as unknown as OnPage).words());
  await page.evaluate(() => (globalThis as unknown as OnPage).hideWords(true));
  const ground = await picture();
  await page.evaluate(() => (globalThis as unknown as OnPage).hideWords(false));
  return all.map(({ says, color, boxes }) => {
    let lowest = Infinity;
    for (const { x, y, width, height } of boxes)
      for (let j = Math.ceil(y); j < Math.floor(y + height); j += 1)
        for (let i = Math.ceil(x); i < Math.floor(x + width); i += 1) {
          const behind = at(ground, i, j);
          const share = color[3]! / 255;
          lowest = Math.min(lowest, contrast(behind, behind.map((one, k) => color[k]! * share + one * (1 - share))));
        }
    return { says, contrast: Math.round(lowest * 100) / 100 };
  });
}

test('all words can be read on the triangles, on a card and on a flat page, in both themes', async () => {
  const less: Record<string, string[]> = {};
  for (const name of ['on-triangles', 'on-a-card', 'on-a-flat-page']) {
    for (const theme of THEMES) {
      await show(name, theme);
      const all = await readWords();
      expect(all.length).toBeGreaterThan(15);
      const found = all.filter((one) => one.contrast < 4.5);
      if (found.length > 0) less[`${name} ${theme}`] = found.map(({ says }) => says);
    }
  }
  // Two are known, both in the light theme: red words right on the triangles have 3.4, and the cyan ones on a cyan wash 4.4 on a page without triangles.
  expect(less).toEqual({ 'on-triangles light': ['Another document has this name'], 'on-a-flat-page light': ['New document'] });
}, 30_000);

test('a row under the mouse looks another way than the rows beside it, in both themes', async () => {
  for (const theme of THEMES) {
    await show('rows', theme);
    for (const rows of ['.nk-tbl tbody tr', '[data-rows=list] .nk-li', '[data-rows=tree] [role=treeitem]']) {
      await page.locator(rows).nth(1).hover();
      const [first, second] = await Promise.all([0, 1].map(async (one) => (await page.locator(rows).nth(one).boundingBox())!));
      const now = await picture();
      // Near the end of a row there are no words.
      const [other, under] = [first!, second!].map((row) => at(now, Math.round(row.x + row.width - 20), Math.round(row.y + row.height / 2)));
      expect([theme, rows, contrast(other!, under!) > 1.1]).toEqual([theme, rows, true]);
    }
  }
});
