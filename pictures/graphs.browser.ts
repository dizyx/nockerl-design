// What only a browser can tell about the two small graphs: whether every number and every name has its room, what a click hits, and when the peaks move.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { GraphsGiven } from './graphs';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('graphs.tsx')));
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => scrollTo(0, 0));
});
/** Two pictures later, the line has heard how wide it is. */
const show = (next: GraphsGiven): Promise<void> =>
  page.evaluate(async (given) => {
    (globalThis as unknown as { put: (next: GraphsGiven) => void }).put(given);
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  }, next);
const opened = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as { opened: () => string[] }).opened());
/** How high the first peak is right now. */
const high = (): Promise<number> =>
  page.evaluate(() => {
    const ys = [...document.querySelector('.nk-pkc__line path')!.getAttribute('d')!.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => Number(y));
    return ys[0]! - Math.min(...ys);
  });

const named = (values: number[], name = (i: number): string => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'][i % 10]!) => values.map((value, i) => ({ id: `${i}`, label: name(i), value }));
const MANY: Record<string, GraphsGiven['peaks']> = {
  'a few': named([4, 41, 93, 32, 11], (i) => ['Urgent', 'High', 'Medium', 'Low', 'None'][i]!),
  'nearly the same': named([1380, 1440, 1441, 1390, 1200, 1401, 1395]),
  'the largest at the edge': named([98765, 3, 2]),
  'a thousand times as large': named([5, 5000, 0, 12]),
  'long names': named([5, 9, 7, 3], (i) => ['Internationalization', 'In progress', 'Waits for somebody', 'Low'][i]!),
  ten: named([10, 200, 30, 400, 50, 600, 70, 800, 90, 1000]),
  thirty: named(Array.from({ length: 30 }, (_, i) => (i === 29 ? 123456 : i * 40)), (i) => `${i + 1} December`),
  'a high one beside a low first and a low last one': named([1, 90, 4, 0, 30, 61, 12, 0, 0, 44, 90, 2]),
  'many long names': named(Array.from({ length: 24 }, (_, i) => (i * 7) % 31), (i) => `Internationalization, part ${i + 1}`),
};

test.each(Object.keys(MANY))('every number and every name has its room: %s', async (which) => {
  for (const wide of [160, 224, 395, 760]) {
    await show({ wide, peaks: MANY[which]! });
    const { numbers, touch, over, names, feet } = await page.evaluate(() => {
      const box = document.querySelector('.nk-pkc')!.getBoundingClientRect();
      const boxes = (selector: string): DOMRect[] =>
        [...document.querySelectorAll<HTMLElement>(selector)].filter((one) => getComputedStyle(one).visibility !== 'hidden').flatMap((one) => {
          // Whatever does not fit into its own box is cut there, and nobody sees it.
          if (getComputedStyle(one).textOverflow === 'ellipsis') return [one.getBoundingClientRect()];
          const range = document.createRange();
          range.selectNodeContents(one);
          return [...range.getClientRects()];
        });
      const [numbers, names] = [boxes('.nk-pkc__value, .nk-pkc__said > span'), boxes('.nk-pkc__names > span')];
      const feet = [...document.querySelectorAll('.nk-pkc__light, .nk-pkc__shade')].flatMap((one) => [...one.getAttribute('d')!.matchAll(/[ML](-?[\d.]+) /g)].map(([, x]) => Number(x)));
      const all = [...numbers, ...names];
      const touch = all.filter((a, i) => all.some((b, k) => k > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length;
      return { numbers: numbers.length, names: new Set(names.map((one) => `${one.left} ${one.top}`)).size, feet: feet.filter((x) => x < -0.02 || x > box.width + 0.02).length, touch, over: all.filter((one) => one.left < box.left - 1 || one.right > box.right + 1).length };
    });
    const count = MANY[which]!.length;
    expect({ touch, over, feet }, `${wide}`).toEqual({ touch: 0, over: 0, feet: 0 });
    // Up to ten, every name is there, and a broken one counts twice. With more, only the ones that have room.
    expect(count > 10 ? names >= 2 && names < count : names >= count, `${names} names in ${wide}`).toBe(true);
    expect([1, count]).toContain(numbers);
    // With a lot of room, all of them are there.
    if (wide === 760 && count <= 10) expect(numbers).toBe(count);
  }
});

test('the hours of a day: in a narrow card some have no name, and no name falls apart', async () => {
  const HOURS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM', '7 AM', '8 AM', 'Now'];
  for (const [wide, there] of [[155, ['12 AM', '3 AM', '6 AM', 'Now']], [224, HOURS]] as const) {
    await show({ wide, peaks: named(HOURS.map((_, i) => 9 + i), (i) => HOURS[i]!) });
    const [names, lines] = await page.evaluate(() => {
      const seen = [...document.querySelectorAll<HTMLElement>('.nk-pkc__names > span')].filter((one) => getComputedStyle(one).visibility !== 'hidden');
      return [seen.map((one) => one.textContent), seen.map((one) => Math.round(one.getBoundingClientRect().height / 16))];
    });
    expect([names, lines]).toEqual([[...there], there.map(() => 1)]);
  }
});

/** What stands above the mountains, and where the cyan line has its tip, from the left edge of the drawing. */
const pointed = (): Promise<{ words: string; tip: number; over: number }> =>
  page.evaluate(() => {
    const [line, said] = [document.querySelector('.nk-pkc__line')!.getBoundingClientRect(), document.querySelector<HTMLElement>('.nk-pkc__said')!];
    const at = [...document.querySelector('.nk-pkc__ground')!.getAttribute('d')!.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
    const its = said.getBoundingClientRect();
    return { words: [...said.children].map((one) => one.textContent).join(' '), tip: at.length > 2 ? at.reduce((a, b) => (b.y < a.y ? b : a)).x : NaN, over: Math.max(0, line.left - its.left, its.right - line.right) };
  });
const DAYS = named(Array.from({ length: 30 }, (_, i) => 5 + ((i * 37) % 90)), (i) => `Dec ${i + 1}`);

test.each([168, 395])('the mouse goes over all mountains, and the words are always those of the nearest one: %s', async (wide) => {
  await show({ wide, peaks: DAYS, opens: true });
  const box = (await page.locator('.nk-pkc').boundingBox())!;
  const seen: string[] = [];
  // Safari hears of a mouse that has just come a picture later.
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  for (let x = 1; x < wide; x += wide < 200 ? 1 : 3) {
    await page.mouse.move(box.x + x, box.y + box.height / 2);
    const { words, tip, over } = await pointed();
    expect([Math.abs(tip - x) < 55, over < 0.6], `${x}: ${words}, ${tip}, ${over}`).toEqual([true, true]);
    if (seen.at(-1) !== words) seen.push(words);
  }
  expect(seen).toEqual(DAYS.map(({ label, value }) => `${label} ${value}`));
  // A click opens exactly the one that it says.
  for (const part of [0.02, 0.31, 0.5, 0.77, 0.99]) {
    await page.mouse.click(box.x + part * wide, box.y + box.height * part);
    const { words } = await pointed();
    expect((await opened()).map((id) => DAYS[Number(id)]!.label)).toEqual([words.split(' ').slice(0, 2).join(' ')]);
  }
  await page.mouse.move(5, 5);
  expect((await pointed()).words).toBe(`${Math.max(...DAYS.map(({ value }) => value))}`);
});

test('mountains are one stop for the keyboard, with a ring around all of them', async () => {
  for (const opens of [false, true]) {
    await show({ wide: 395, bars: [] });
    await show({ wide: 395, peaks: DAYS, opens });
    await page.evaluate(() => {
      document.body.tabIndex = -1;
      document.body.focus();
    });
    await page.keyboard.press('Tab');
    const ring = (): Promise<string> => page.evaluate(() => getComputedStyle(document.querySelector('.nk-pkc--many')!).outlineStyle);
    expect([(await pointed()).words, await ring()]).toEqual([`Dec 30 ${DAYS[29]!.value}`, 'solid']);
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight']) await page.keyboard.press(key);
    expect((await pointed()).words).toBe(`Dec 29 ${DAYS[28]!.value}`);
    await page.keyboard.press('Home');
    expect((await pointed()).words).toBe(`Dec 1 ${DAYS[0]!.value}`);
    if (opens) await page.keyboard.press('Enter');
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    expect([(await pointed()).words, await ring()]).toEqual([`${Math.max(...DAYS.map(({ value }) => value))}`, 'none']);
  }
  expect(await opened()).toEqual(['0']);
});

test('a finger shows one, and the words stay until it touches something else', async () => {
  const touch = await open('graphs.tsx', [], { hasTouch: true, viewport: { width: 443, height: 800 } });
  const mouse = page;
  page = touch.page;
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show({ wide: 168, peaks: DAYS });
    const box = (await page.locator('.nk-pkc').boundingBox())!;
    await page.touchscreen.tap(box.x + 2, box.y + 60);
    await page.waitForTimeout(200);
    expect((await pointed()).words).toBe(`Dec 1 ${DAYS[0]!.value}`);
    await page.touchscreen.tap(box.x + 20, box.y + box.height + 60);
    await page.waitForTimeout(200);
    expect((await pointed()).words).toBe(`${Math.max(...DAYS.map(({ value }) => value))}`);
  } finally {
    page = mouse;
    await touch.close();
  }
});

test('a click hits a row or a peak wherever somebody clicks, also between two of them', async () => {
  await show({ wide: 224, bars: MANY['a few']!, opens: true });
  const list = (await page.locator('.nk-bl__rows').boundingBox())!;
  const missed = await page.evaluate(({ x, y, height }) => Array.from({ length: Math.floor(height) }, (_, i) => document.elementFromPoint(x + 80, y + i)).filter((one) => !one?.closest('button')).length, list);
  expect(missed).toBe(0);
  await page.mouse.click(list.x + 80, list.y + list.height + 4);
  expect(await opened()).toEqual(['4']);

  await show({ wide: 224, peaks: MANY['a few']!, opens: true });
  const box = (await page.locator('.nk-pkc').boundingBox())!;
  for (const [i, y] of [[0, 3], [2, box.height / 2], [4, box.height - 3]] as const) await page.mouse.click(box.x + (i + 0.5) * (box.width / 5), box.y + y);
  expect(await opened()).toEqual(['0', '2', '4']);
});

test('with the keyboard, the ring stands around the whole row and around the whole room of a peak', async () => {
  await show({ wide: 224, bars: MANY['a few']!, peaks: MANY['a few']!, opens: true });
  // From the beginning of the page on, wherever the last click was.
  await page.evaluate(() => {
    document.body.tabIndex = -1;
    document.body.focus();
  });
  await page.keyboard.press('Tab');
  const ring = (pseudo?: string): Promise<string> => page.evaluate((what) => getComputedStyle(document.activeElement!, what).outlineStyle, pseudo);
  expect([await page.evaluate(() => document.activeElement!.className), await ring('::before')]).toEqual(['nk-bl__row', 'solid']);
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  expect([await page.evaluate(() => document.activeElement!.getAttribute('aria-label')), await ring()]).toEqual(['Urgent: 4', 'solid']);
});

test('the peaks rise as soon as somebody sees their line, and a value that changes moves', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const way = (): Promise<number[]> =>
    page.evaluate(async () => {
      const seen: number[] = [];
      const from = performance.now();
      while (performance.now() - from < 900) {
        const ys = [...document.querySelector('.nk-pkc__line path')!.getAttribute('d')!.matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => Number(y));
        seen.push(ys[0]! - Math.min(...ys));
        await new Promise(requestAnimationFrame);
      }
      return seen;
    });
  // Only the bars at first, so the line is a new one.
  await show({ wide: 224, down: 2000, bars: [] });
  await show({ wide: 224, down: 2000, peaks: named([50, 100]) });
  // Not yet when only their tips would be there.
  for (const seen of [0, 100]) {
    await page.evaluate((pixels) => scrollBy(0, document.querySelector('.nk-pkc__line')!.getBoundingClientRect().top + pixels - innerHeight), seen);
    await page.waitForTimeout(300);
    expect(await high(), `${seen}`).toBe(0);
  }
  await page.evaluate(() => scrollBy(0, 40));
  const rises = await way();
  expect([rises[0]! < 20, rises.filter((one) => one > 10 && one < 100).length > 3, Math.round(rises.at(-1)!)]).toEqual([true, true, 114]);
  await show({ wide: 224, down: 2000, peaks: named([50, 100]).map((one) => ({ ...one, value: one.value * 10 })), height: 80 });
  // Another height of the whole drawing is no value, so it is simply there.
  expect(Math.round(await high())).toBe(62);
  await show({ wide: 224, down: 2000, peaks: named([0, 0]), height: 80 });
  const falls = await way();
  expect([falls.filter((one) => one > 5 && one < 55).length > 3, falls.at(-1)]).toEqual([true, 0]);
});

test('without motion they simply stand there, also far below', async () => {
  await show({ wide: 224, bars: [] });
  await show({ wide: 224, down: 3000, peaks: named([50, 100]) });
  expect(Math.round(await high())).toBe(114);
});
