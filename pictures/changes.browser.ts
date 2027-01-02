// What only a browser can tell about the files that have changed: how high their mountains are, that nothing jumps when one is being written or is new, and that
// nothing goes away below a finger. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { BrowserContextOptions } from 'playwright-core';
import type { NockerlChangedFile } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
const begins = async (device: BrowserContextOptions = {}): Promise<void> => {
  ({ page, close } = await open('changes.tsx', [], { viewport: { width: 1000, height: 700 }, ...device }));
  await page.clock.install();
};
beforeAll(() => begins());
afterAll(() => close());
beforeEach(() => page.emulateMedia({ reducedMotion: 'no-preference' }));
afterEach(async () => {
  await page.mouse.move(990, 690);
  await page.clock.resume();
});

type OnPage = { show: (files: NockerlChangedFile[]) => Promise<void>; give: (files: NockerlChangedFile[]) => void; opened: string[] };
/** From here on, the clock of the page only goes on when a test says so. */
const show = async (files: NockerlChangedFile[]): Promise<void> => {
  await page.evaluate((all) => (globalThis as unknown as OnPage).show(all), files);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
};
const give = (files: NockerlChangedFile[]): Promise<void> => page.evaluate((all) => (globalThis as unknown as OnPage).give(all), files);
const opened = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).opened.splice(0));
const wait = (ms: number): Promise<void> => page.clock.runFor(ms);
async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all = [await look()];
  for (let i = 0; i < howMany; i++) {
    await wait(16);
    all.push(await look());
  }
  return all;
}

const round = (value: number): number => Math.round(value * 10) / 10;
/** The mountains from the left to the right, each with its middle and its height, how high the line rises above them, and where. */
const drawn = async (): Promise<{ mountains: [number, number][]; peak: number; at: number; isCyan: boolean }> => {
  const { mountains, line, isCyan } = await page.evaluate(() => {
    const box = document.querySelector('.nk-chm svg')!.getBoundingClientRect();
    const line = document.querySelector('.nk-chm__line')!;
    return {
      mountains: [...document.querySelectorAll('.nk-chm g')].map((one) => one.getBoundingClientRect()).map(({ left, width, top, height }) => [left - box.left + width / 2, height, top - box.top] as const),
      line: line.getAttribute('d')!,
      isCyan: line.classList.contains('nk-chm__line--writes'),
    };
  });
  // Where it goes up to a tip: "L 335 4".
  const tips = [...line.matchAll(/L([\d.]+) ([\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), high: 78 - Number(y) })).filter(({ high }) => high > 0);
  const top = tips.reduce((so, one) => (one.high > so.high ? one : so), { x: 0, high: 0 });
  return { mountains: mountains.toSorted(([one], [other]) => one - other).map(([x, high, top]) => (Math.abs(top + high - 78) < 0.1 ? [round(x), round(high)] : [NaN, NaN])), peak: round(top.high), at: round(top.x), isCyan };
};
/** Every row that one sees, with where it begins. */
const rows = (): Promise<Record<string, number>> =>
  page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('.nk-chr__row')].filter((row) => row.getBoundingClientRect().height > 0).map((row) => [row.dataset['id']!, Math.round(row.getBoundingClientRect().top * 10) / 10])));
const order = async (): Promise<string[]> => Object.entries(await rows()).toSorted(([, one], [, other]) => one - other).map(([id]) => id);

const FILES: NockerlChangedFile[] = [
  { path: 'src/a.ts', added: 60, removed: 40 },
  { path: 'src/b.ts', added: 25 },
  { path: 'src/c.ts', removed: 4 },
  { path: 'pump.png' },
];
const NEW: NockerlChangedFile = { path: 'src/new.ts', added: 9, state: 'new' };

test('a mountain is as high as its lines say, and stands on the line, the oldest at the left', async () => {
  await show(FILES);
  const { mountains, ...line } = await drawn();
  expect([mountains.map(([, high]) => high), line]).toEqual([[12, 24.4, 43, 74], { peak: 0, at: 0, isCyan: false }]);
  expect(mountains.map(([x]) => x)).toEqual(mountains.map(([x]) => x).toSorted((one, other) => one - other));
});

test('what is being written is a peak at the end, and sinks into its mountain without a jump', async () => {
  const [first, ...rest] = FILES as [NockerlChangedFile, ...NockerlChangedFile[]];
  await show([{ ...first, isWriting: true }, ...rest]);
  const before = await drawn();
  expect([before.mountains.length, before.peak, before.isCyan]).toEqual([3, 74, true]);
  await give(FILES);
  const way = await each(60, drawn);
  // Its peak and its mountain together are as high as before, all the time, and it only goes to the left.
  for (const { mountains, peak } of way.filter((one) => one.peak > 1)) expect(Math.abs((mountains.length > 3 ? mountains.at(-1)![1] : 0) + peak - 74)).toBeLessThan(1);
  const steps = way.map(({ peak }) => peak).map((peak, i, all) => (i === 0 ? 0 : all[i - 1]! - peak));
  expect([Math.max(...steps) < 12, Math.min(...steps) > -0.2, steps.filter((step) => step > 1).length > 6]).toEqual([true, true, true]);
  const at = way.map(({ mountains, at: tip, peak }) => (peak > 1 ? tip : mountains.at(-1)![0]));
  expect([Math.max(...at.slice(1).map((x, i) => Math.abs(x - at[i]!))) < 12, way.at(-1)!.mountains.length, way.at(-1)!.peak, way.at(-1)!.isCyan]).toEqual([true, 4, 0, false]);
  // The next one rises again.
  await give([{ ...NEW, isWriting: true }, ...FILES]);
  const rises = (await each(60, drawn)).map(({ peak }) => peak);
  expect([rises[0]! < 1, round(rises.at(-1)!), Math.max(...rises.slice(1).map((peak, i) => peak - rises[i]!)) < 8]).toEqual([true, 30.6, true]);
});

test('one that has never been a peak rises out of the line, and its row unfolds', async () => {
  await show(FILES);
  const before = await rows();
  await give([NEW, ...FILES]);
  const way = await each(40, async () => ({ rows: await rows(), highs: (await drawn()).mountains.map(([, high]) => high) }));
  const downs = way.map((one) => one.rows['src/a.ts']! - before['src/a.ts']!);
  expect([Math.abs(downs[0]!) < 1, downs.at(-1), Math.max(...downs.slice(1).map((down, i) => down - downs[i]!)) < 12]).toEqual([true, 46, true]);
  expect([way[1]!.highs.length, way[1]!.highs.at(-1)! < 5, way.at(-1)!.highs]).toEqual([5, true, [12, 24.4, 43, 74, 30.6]]);
  expect(await order()).toEqual(['src/new.ts', 'src/a.ts', 'src/b.ts', 'src/c.ts', 'pump.png']);
});

test('while somebody scrolls, only the numbers change, and after that the new one comes', async () => {
  await show(FILES);
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, 30);
  await page.waitForFunction(() => document.getElementById('pane')!.scrollTop === 30, undefined, { polling: 20 });
  const before = await rows();
  await give([NEW, { ...FILES[1]!, added: 300 }, FILES[0]!, ...FILES.slice(2)]);
  await wait(120);
  expect([await rows(), await page.locator('.nk-chr__row').nth(1).locator('.nk-lc').textContent()]).toEqual([before, '+300']);
  await wait(900);
  expect(await order()).toEqual(['src/new.ts', 'src/b.ts', 'src/a.ts', 'src/c.ts', 'pump.png']);
});

test('whoever has his finger on a row opens that one, whatever comes meanwhile', async () => {
  await show(FILES);
  const { x, y, width, height } = (await page.locator('.nk-chr__row').nth(1).boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await give([NEW, ...FILES]);
  await wait(500);
  await page.mouse.up();
  expect(await opened()).toEqual(['src/b.ts']);
  // The window has grown out of this row.
  const grows = await each(3, async () => (await page.locator('.nk-fv__window').boundingBox())!);
  expect([Math.abs(grows[0]!.y - y) < 4, Math.abs(grows[0]!.height - height) < 8, grows[3]!.height > grows[0]!.height + 4]).toEqual([true, true, true]);
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(1500);
  expect([(await order())[0]!, await page.evaluate(() => (document.activeElement as HTMLElement).dataset['id']!)]).toEqual(['src/new.ts', 'src/b.ts']);
});

test('all of sixty unfold in their place, and fold up again', async () => {
  await show(Array.from({ length: 60 }, (_, i) => ({ path: `src/file-${i}.ts`, added: i })));
  const before = await rows();
  const button = page.locator('.nk-chg__more button');
  await button.click();
  const downs = await each(60, async () => (await button.boundingBox())!.y);
  expect(Math.abs(downs.at(-1)! - downs[0]! - 52 * 46)).toBeLessThan(1);
  const after = await rows();
  expect([Object.keys(after).length, Object.fromEntries(Object.entries(after).slice(0, 8))]).toEqual([60, before]);
  await button.click();
  await wait(1000);
  expect([(await order()).length, await button.textContent()]).toEqual([8, 'All 60 files']);
});

test('there are never more mountains than have fourteen pixels each', async () => {
  await show(Array.from({ length: 60 }, (_, i) => ({ path: `src/file-${i}.ts`, added: 60 - i })));
  // 370 without the 6 on both sides, by 14.
  const { mountains } = await drawn();
  expect([mountains.length, mountains.at(-1)![1]]).toEqual([25, 74]);
});

test('without motion, everything is there at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show([{ ...FILES[0]!, isWriting: true }, ...FILES.slice(1)]);
  await give([NEW, ...FILES]);
  const { mountains, peak } = await drawn();
  expect([mountains.map(([, high]) => high), peak, Object.values(await rows()).map((top, i, all) => (i === 0 ? 0 : round(top - all[i - 1]!)))]).toEqual([[12, 24.4, 43, 74, 30.6], 0, [0, 46, 46, 46, 46]]);
});

test('a finger has more room than a mouse', async () => {
  const highs = (): Promise<number[]> => page.evaluate(() => ['.nk-chr__row', '.nk-tree__row'].map((row) => document.querySelector<HTMLElement>(row)!.offsetHeight));
  await show(FILES);
  expect(await highs()).toEqual([46, 32]);
  await close();
  await begins({ viewport: { width: 443, height: 900 }, hasTouch: true, isMobile: true });
  await show(FILES);
  expect(await highs()).toEqual([48, 44]);
});

test('a file that is only being written without lines yet has default pointer, no hover or press feel, ignores click/Enter/Space, and unlocks on the same button', async () => {
  await close();
  await begins();
  const draft: NockerlChangedFile = { path: 'src/draft.ts', isWriting: true };
  await show([draft, ...FILES]);

  const draftRow = page.locator('.nk-chr__row[data-id="src/draft.ts"]');
  const liveRow = page.locator('.nk-chr__row[data-id="src/a.ts"]');

  // Normal pointer on locked row, hand pointer on openable row.
  const cursors = await page.evaluate(() => [
    getComputedStyle(document.querySelector('.nk-chr__row[data-id="src/draft.ts"]')!).cursor,
    getComputedStyle(document.querySelector('.nk-chr__row[data-id="src/a.ts"]')!).cursor,
  ]);
  expect(cursors).toEqual(['default', 'pointer']);

  // Hovering the locked row adds no background ground; hovering an openable row does.
  const draftBox = (await draftRow.boundingBox())!;
  const liveBox = (await liveRow.boundingBox())!;
  await page.mouse.move(draftBox.x + draftBox.width / 2, draftBox.y + draftBox.height / 2);
  await wait(200);
  const draftHoverBg = await draftRow.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(draftHoverBg).toBe('rgba(0, 0, 0, 0)');

  // Pressing the locked row does not shrink or light up, and releasing does not call onOpen.
  await page.mouse.down();
  await wait(200);
  const draftActive = await draftRow.evaluate((el) => ({
    bg: getComputedStyle(el).backgroundColor,
    transform: getComputedStyle(el).transform,
  }));
  expect(draftActive).toEqual({ bg: 'rgba(0, 0, 0, 0)', transform: 'none' });
  await page.mouse.up();
  expect(await opened()).toEqual([]);

  // Contrast: hovering and pressing an openable row lights up and shrinks.
  await page.mouse.move(liveBox.x + liveBox.width / 2, liveBox.y + liveBox.height / 2);
  await wait(200);
  const liveHoverBg = await liveRow.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(liveHoverBg).not.toBe('rgba(0, 0, 0, 0)');
  await page.mouse.down();
  await wait(200);
  const liveActiveTransform = await liveRow.evaluate((el) => getComputedStyle(el).transform);
  expect(liveActiveTransform).not.toBe('none');
  await page.mouse.up();
  expect(await opened()).toEqual(['src/a.ts']);
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(1500);

  // Arrow keys still reach the locked row, and Enter/Space do nothing while locked.
  await page.evaluate(() => document.querySelector<HTMLElement>('.nk-chr__row[data-id="src/a.ts"]')!.focus());
  await page.keyboard.press('ArrowUp');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset['id'])).toBe('src/draft.ts');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await opened()).toEqual([]);

  // Once the first line arrives, the exact same button stays focused, becomes pointer, and Enter opens it.
  await page.evaluate(() => {
    (globalThis as unknown as { __draftBtn?: Element }).__draftBtn = document.querySelector('.nk-chr__row[data-id="src/draft.ts"]')!;
  });
  await give([{ ...draft, added: 1 }, ...FILES]);
  await wait(50);
  const unlocked = await page.evaluate(() => {
    const btn = document.querySelector<HTMLElement>('.nk-chr__row[data-id="src/draft.ts"]')!;
    return {
      sameNode: btn === (globalThis as unknown as { __draftBtn?: Element }).__draftBtn,
      stillFocused: document.activeElement === btn,
      ariaDisabled: btn.getAttribute('aria-disabled'),
      cursor: getComputedStyle(btn).cursor,
    };
  });
  expect(unlocked).toEqual({ sameNode: true, stillFocused: true, ariaDisabled: null, cursor: 'pointer' });
  await page.keyboard.press('Enter');
  expect(await opened()).toEqual(['src/draft.ts']);
});
