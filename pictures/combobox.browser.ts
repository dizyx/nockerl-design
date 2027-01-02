// Real-browser checks for NockerlCombobox: top-layer clipping, dialog & window Escape isolation, keyboard & Home/End,
// multi-select chip removal while open, touch targets, the row of the keyboard in a long list, on-screen keyboard avoidance, and 264-entry performance under 4x CPU slowdown.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { heard: () => string[] };

beforeAll(async () => void ({ page, close } = await open('combobox.tsx', [], { viewport: { width: 1000, height: 640 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.reload();
  await page.waitForSelector('#single-wrap');
});

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
const field = (name: string) => page.getByRole('combobox', { name });
const openLists = (): Promise<number> => page.evaluate(() => [...document.querySelectorAll('[role=listbox]')].filter((el) => !el.closest('[inert]')).length);

const hitRoom = (selector: string): Promise<[number, number]> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel)!;
    const { left, top, width, height } = el.getBoundingClientRect();
    const isHit = (x: number, y: number): boolean => el.contains(document.elementFromPoint(x, y));
    const [cx, cy] = [Math.round(left + width / 2), Math.round(top + height / 2)];
    const count = (at: (d: number) => boolean): number => Array.from({ length: 120 }, (_, i) => i - 60).filter(at).length;
    return [count((d) => isHit(cx + d, cy)), count((d) => isHit(cx, cy + d))];
  }, selector);

const optionSeen = (text: string): Promise<boolean> =>
  page.evaluate((wanted) => {
    const row = [...document.querySelectorAll('.nk-above:not([inert]) [role=option]')].find((el) => el.querySelector('.nk-opt__primary')?.textContent === wanted);
    if (!row) return false;
    const { left, top, width, height } = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  }, text);

test('lies above a clipped, scrolling, transformed container and a click in the list does not reach the row', async () => {
  await field('Clipped').click();
  await heard();
  const pop = await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
  const [popBottom, rowBottom, styles] = await pop.evaluate((el) => {
    const opt = el.querySelector('[role=option]')!;
    const cs = getComputedStyle(opt);
    return [el.getBoundingClientRect().bottom, document.querySelector('#row')!.getBoundingClientRect().bottom, [cs.textTransform, cs.whiteSpace]];
  });
  expect([popBottom > rowBottom + 80, await optionSeen('Überwinterung'), styles]).toEqual([true, true, ['none', 'normal']]);
  await page.getByRole('option', { name: /Überwinterung/ }).click();
  expect([await heard(), await openLists(), await field('Clipped').inputValue()]).toEqual([['Clipped:uber'], 0, 'Überwinterung']);
});

test('in a NockerlDialog and in a NockerlWindow, list stands out above the edge and Escape closes only the list first', async () => {
  for (const [opener, name, prefix] of [['#open-dlg', 'Dialog plant', 'Dialog'], ['#open-win', 'Window plant', 'Window']] as const) {
    await page.click(opener);
    await page.waitForSelector('[role=dialog][data-shown=true]');
    await field(name).click();
    await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
    expect([await openLists(), await optionSeen('Überwinterung')]).toEqual([1, true]);

    // First Escape closes only the list; the dialog/window stays open.
    await page.keyboard.press('Escape');
    expect([await openLists(), await page.locator('[role=dialog][data-shown=true]').count()]).toEqual([0, 1]);

    // Reopen and pick an option.
    await page.keyboard.press('ArrowDown');
    await page.getByRole('option', { name: /Überwinterung/ }).click();
    expect([await heard(), await openLists(), await page.locator('[role=dialog][data-shown=true]').count()]).toEqual([[`${prefix}:uber`], 0, 1]);

    // Escape when list is closed dismisses the dialog/window.
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
  }
});

test('Home and End move the cursor inside the typed text, Tab closes without picking, and leaving restores previous value', async () => {
  const input = field('Plant');
  await input.click();
  await page.keyboard.type('pine');
  const pos = (): Promise<number | null> => page.evaluate(() => (document.activeElement as HTMLInputElement).selectionStart);
  expect(await pos()).toBe(4);
  await page.keyboard.press('Home');
  expect(await pos()).toBe(0);
  await page.keyboard.press('End');
  expect(await pos()).toBe(4);

  // Tab moves on to the next focusable element without committing.
  await page.keyboard.press('Tab');
  expect([await openLists(), await input.inputValue(), await heard()]).toEqual([0, 'Café mint', []]);
});

test('multi-select keeps list open after picking, allows clicking chip X while open, has no blank line while unfocused, and each chip X has 44px touch room', async () => {
  const input = field('Tags');
  const wellHeight = (): Promise<number> => page.evaluate(() => Math.round(document.querySelector('#multi-wrap .nk-well')!.getBoundingClientRect().height));
  // Unfocused with two chips that nearly fill one row: no blank typing row underneath.
  const idleHeight = await wellHeight();
  expect(idleHeight).toBeLessThanOrEqual(48);

  const [wide, high] = await hitRoom('[aria-label="Remove TypeScript"]');
  expect(wide).toBeGreaterThanOrEqual(44);
  expect(high).toBeGreaterThanOrEqual(44);
  const [chevW, chevH] = await hitRoom('#single-wrap .nk-cmb__chev');
  expect(chevW).toBeGreaterThanOrEqual(44);
  expect(chevH).toBeGreaterThanOrEqual(44);

  await input.click();
  await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
  // Focused: typing line appears below the chips when there is not enough room behind the last chip.
  expect(await wellHeight()).toBeGreaterThan(idleHeight + 10);

  await page.getByRole('option', { name: 'Swift' }).click();
  expect([await openLists(), await heard()]).toEqual([1, ['Tags:ts,kt,sw']]);

  // Remove a chip by clicking its X while the dropdown is still open.
  await page.locator('[aria-label="Remove TypeScript"]').click();
  expect([await openLists(), await heard()]).toEqual([1, ['Tags:kt,sw']]);

  // Backspace in empty input pops the last chip.
  await page.keyboard.press('Backspace');
  expect([await openLists(), await heard()]).toEqual([1, ['Tags:kt']]);

  // Leaving collapses the field back cleanly.
  await page.keyboard.press('Tab');
  expect(await wellHeight()).toBeLessThanOrEqual(48);
});

test('flips above at the bottom of the viewport and stays above an on-screen keyboard via visualViewport', async () => {
  await field('At bottom').click();
  const sideBottom = await page.waitForSelector('.nk-cmb__pop[data-shown=true]').then((el) => el.getAttribute('data-side'));
  expect(sideBottom).toBe('top');
  await page.keyboard.press('Escape');

  // Open Plant near top, then simulate an on-screen keyboard shrinking visualViewport.height to 260px.
  await field('Plant').click();
  await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
  await page.evaluate(() => {
    const vv = window.visualViewport!;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => 260 });
    vv.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(50);
  const popBottom = await page.evaluate(() => document.querySelector('.nk-cmb__pop')!.getBoundingClientRect().bottom);
  expect(popBottom).toBeLessThanOrEqual(260 - 8 + 1);
});

test('the row of the keyboard is always in view: the last of 264 entries, and one that somebody has just chosen among them', async () => {
  const where = (): Promise<[string, boolean]> =>
    page.evaluate(() => {
      const id = document.activeElement!.getAttribute('aria-activedescendant')!;
      const row = document.getElementById(id)!.getBoundingClientRect();
      const list = document.querySelector('.nk-above:not([inert]) [role=listbox]')!.getBoundingClientRect();
      return [id.slice(id.lastIndexOf('-opt-') + 5), row.top >= list.top - 1 && row.bottom <= list.bottom + 1];
    });
  await field('Stations 264').click();
  await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
  await page.keyboard.press('ArrowUp');
  expect(await where()).toEqual(['st-264', true]);
  await page.keyboard.press('Escape');
  await field('Watched').click();
  await page.waitForSelector('.nk-cmb__pop[data-shown=true]');
  await page.keyboard.type('ubersee');
  await page.keyboard.press('Enter');
  expect([await where(), await page.locator('.nk-above:not([inert]) [role=option]').count()]).toEqual([['st-241', true], 264]);
});

test('an x at a chip takes it away, and a list that is closed stays closed', async () => {
  await page.locator('[aria-label="Remove TypeScript"]').click();
  expect([await openLists(), await heard()]).toEqual([0, ['Tags:kt']]);
});

test('on a touch phone, letters are as large as in a text field, and rows have room for a finger', async () => {
  const mobile = await open('combobox.tsx', [], { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const sizes = await mobile.page.evaluate(() => [
      getComputedStyle(document.querySelector('#single-wrap input')!).fontSize,
      getComputedStyle(document.querySelector('.nk-field input')!).fontSize,
    ]);
    expect(sizes[0]).toBe(sizes[1]!);

    await mobile.page.getByRole('combobox', { name: 'Plant' }).click();
    await mobile.page.waitForSelector('.nk-cmb__pop[data-shown=true]');
    const rowHeight = await mobile.page.evaluate(() => document.querySelector('.nk-cmb__list .nk-opt')!.getBoundingClientRect().height);
    expect(rowHeight).toBeGreaterThanOrEqual(44);
  } finally {
    await mobile.close();
  }
});

test('264 entries filter smoothly with 4x CPU slowdown', async () => {
  const browserName = process.env['BROWSER'] ?? 'chromium';
  const input = field('Stations 264');
  await input.click();
  await page.waitForSelector('.nk-cmb__pop[data-shown=true]');

  let cdp: Awaited<ReturnType<ReturnType<typeof page.context>['newCDPSession']>> | undefined;
  if (browserName === 'chromium') {
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  try {
    // Measure both worst-case (263 rows stay rendered while typing "weather") and narrowing to 1 ("ubersee").
    const measure = async (word: string): Promise<number[]> => {
      const times: number[] = [];
      for (const ch of word) {
        const start = performance.now();
        await page.keyboard.type(ch);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
        times.push(performance.now() - start);
      }
      return times;
    };
    const wideTimes = await measure('weather');
    const wideCount = await page.locator('.nk-cmb__list [role=option]').count();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    const narrowTimes = await measure('ubersee');

    const summarize = (arr: number[]) => ({ avg: (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1), max: Math.max(...arr).toFixed(1) });
    console.log('264-entry 4x-CPU typing (ms):', { wide263: summarize(wideTimes), narrow1: summarize(narrowTimes) });
    const matches = await page.evaluate(() => [...document.querySelectorAll('.nk-cmb__list [role=option] .nk-opt__primary')].map((el) => el.textContent));
    expect([wideCount, matches]).toEqual([263, ['Station Übersee 241']]);
    // The one in the middle. A busy computer makes a single one of them late.
    const middle = (all: number[]): number => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]!;
    expect([middle(wideTimes) < 150, middle(narrowTimes) < 150]).toEqual([true, true]);
  } finally {
    if (cdp) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
});
