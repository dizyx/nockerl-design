// What only a browser can tell about the card of a widget: that a click anywhere on it opens it, what has the ground of the mouse and the ring, and that nothing in it is cut off
// or lies on something else. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';
import type { CardGiven } from './widget-card';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('widget-card.tsx'));
  await page.evaluate(() => (globalThis as unknown as { fonts: Promise<unknown> }).fonts);
});
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(1, 1);
});
/** Three pictures later, everything has heard how large it is, also in WebKit. */
const show = (next: CardGiven): Promise<void> =>
  page.evaluate(async (given) => {
    (globalThis as unknown as { put: (next: CardGiven) => void }).put(given);
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, next);
const tell = (which: 'opened' | 'loaded'): Promise<string[]> => page.evaluate((what) => (globalThis as unknown as Record<string, () => string[]>)[what]!(), which);
/** Where the mouse is, the page knows a picture later. */
const pointAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};
const boxOf = async (selector: string): Promise<{ x: number; y: number; width: number; height: number }> => (await page.locator(selector).first().boundingBox())!;

const many = <T>(count: number, one: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => one(i));
const TEXT = 'The letter to the reader could not be sent, because its address is not known any more. ';
const BODIES: Record<string, { body: unknown; /** What stands in it and answers by itself. */ of?: string }> = {
  peaks: { body: { kind: 'peaks', peaks: many(7, (i) => ({ id: `${i}`, label: 'Mon', value: i + 1 })) } },
  mountains: { body: { kind: 'peaks', peaks: many(20, (i) => ({ id: `${i}`, label: `Dec ${i + 1}`, value: (i * 7) % 11 })) } },
  marks: { body: { kind: 'marks', from: '12 AM', to: 'Now', marks: many(3, (i) => ({ id: `${i}`, at: 0.2 + i * 0.3, label: `${i + 1} PM, shop` })) } },
  bars: { body: { kind: 'bars', bars: many(3, (i) => ({ id: `${i}`, label: 'Shop', value: i + 1 })) } },
  words: { body: { kind: 'words', text: TEXT.repeat(4), by: 'mail, 9:38 PM', state: 'failed' } },
  rows: { body: { kind: 'rows', rows: many(3, (i) => ({ id: `${i}`, name: `Shop ${i}`, end: '4 min' })) }, of: '.nk-wr__row' },
  table: { body: { kind: 'table', rows: many(3, (i) => ({ id: `${i}`, name: `Shop ${i}`, values: ['4 min'] })) }, of: '.nk-wt__row' },
  log: { body: { kind: 'log', lines: many(9, (i) => ({ id: `${i}`, of: 'shop', at: '9:41 PM', text: i % 3 ? TEXT : 'Build 214 is live.' })) }, of: '.nk-wl__line' },
  pictures: { body: { kind: 'pictures', pictures: many(6, (i) => ({ id: `${i}`, src: `/${i}.png`, of: 'Shop', at: '9:41 PM' })) }, of: '.nk-wp__one' },
};

test.each(Object.keys(BODIES))('a click anywhere on the card opens it once, and one on something in it opens that: %s', async (which) => {
  const { body, of } = BODIES[which]!;
  for (const href of [undefined, '#nowhere']) {
    await show({ wide: 203, high: 260, value: '3', says: 'today', body, href });
    const { x, y, width, height } = await boxOf('.nk-wdg');
    const inside = of ? await boxOf(of) : undefined;
    await tell('opened');
    for (let at = 6; at < height; at += 14) {
      await page.mouse.click(x + width / 2, y + at);
      const its = inside && y + at > inside.y + 1 ? undefined : 'the card';
      const heard = await tell('opened');
      expect([heard.length, its ? heard[0] : /^\d|the card/.test(heard[0]!)], `${href} ${at}: ${heard.join()}`).toEqual([1, its ?? true]);
    }
  }
});

const groundOf = (selector: string): Promise<boolean> => page.evaluate((what) => !/, 0\)$|transparent/.test(getComputedStyle(document.querySelector(what)!, '::before').backgroundColor), selector);
test('the ground of the mouse is behind the whole card, and over a row only behind that row', async () => {
  await show({ wide: 203, high: 260, value: '3', body: BODIES['rows']!.body });
  const [card, row] = [await boxOf('.nk-wdg'), await boxOf('.nk-wr__row')];
  const grounds = async (): Promise<boolean[]> => [await groundOf('.nk-wdg__open'), await groundOf('.nk-wr__row')];
  const [away, over, at] = [await grounds(), await pointAt(card.x + 20, card.y + 50).then(grounds), await pointAt(row.x + 20, row.y + 10).then(grounds)];
  expect([away, over, at]).toEqual([[false, false], [true, false], [false, true]]);
  await show({ wide: 203, high: 260, value: '3', opens: false });
  await pointAt(card.x + 20, card.y + 60);
  expect(await page.evaluate(() => [getComputedStyle(document.querySelector('.nk-wdg__open')!).cursor, document.querySelectorAll('.nk-wdg--opens').length])).toEqual(['auto', 0]);
});

test('the mouse over a graph says what is there, and over an old number, too', async () => {
  await show({ wide: 203, high: 203, value: '3', body: BODIES['marks']!.body });
  const { x, y, width, height } = await boxOf('.nk-ml');
  await pointAt(x + width / 2, y + height - 30);
  expect(await page.evaluate(() => [document.querySelector('.nk-ml__said')?.textContent, getComputedStyle(document.querySelector('.nk-ml')!).cursor])).toEqual(['2 PM, shop', 'pointer']);
});

test('the ring of the keyboard is around the whole card', async () => {
  await show({ wide: 203, high: 203, value: '3', href: '#nowhere', body: BODIES['rows']!.body });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const its = getComputedStyle(document.activeElement!, '::after');
    return [document.activeElement!.textContent, its.outlineStyle, Math.round(parseFloat(its.width)), Math.round(parseFloat(its.height))];
  });
  // The edge of the card is 1 wide at each side.
  expect(ring).toEqual(['Errors', 'solid', 201, 201]);
  await page.keyboard.press('Enter');
  expect(await tell('opened')).toEqual(['the card']);
});

/** How far something in the card goes over its edge or into the room around its words, and whether two lines lie on each other. */
const measure = () =>
  page.evaluate(() => {
    const card = document.querySelector('.nk-wdg')!.getBoundingClientRect();
    const all = [...document.querySelectorAll('.nk-wdg *')].filter((one) => !one.closest('svg') && !/said|__all/.test(one.className) && one.getBoundingClientRect().height > 0).map((one) => one.getBoundingClientRect());
    const lines = [...document.querySelectorAll('.nk-wdg__title, .nk-wdg__number, .nk-wdg__about, .nk-wdg__in')].map((one) => one.getBoundingClientRect());
    return {
      high: card.height,
      below: Math.max(...all.map(({ bottom }) => bottom - card.bottom)),
      beside: Math.max(...all.map(({ right }) => right - card.right)),
      over: Math.max(0, ...lines.slice(1).map(({ top }, i) => lines[i]!.bottom - top)),
    };
  });

test.each(Object.keys(BODIES))('nothing goes over the edge of its card, however large it is: %s', async (which) => {
  const { body } = BODIES[which]!;
  for (const wide of [140, 171, 203, 320])
    for (const high of [200, 260, 418]) {
      await show({ wide, high, value: '1,204', says: 'readers in the last two weeks', about: 'The last two weeks, and a few days', state: 'waits', body });
      const what = await measure();
      expect([what.below < 0.6, what.beside < 0.6, what.over < 0.6], `${wide} x ${high}: ${JSON.stringify(what)}`).toEqual([true, true, true]);
    }
});

test('a number that is wider than its card goes on in the next line, and never loses a digit', async () => {
  for (const [state, value] of [[undefined, '1,204,000,000,000'], ['failed', '1,204,000,000,000'], [undefined, 'Internationalization']] as const) {
    await show({ wide: 171, high: 203, value, says: 'today', ...(state && { state }) });
    const what = await measure();
    const { lines, text } = await page.evaluate(() => {
      const its = document.querySelector('.nk-wdg__number > b')!;
      return { lines: its.getBoundingClientRect().height / 36, text: its.textContent };
    });
    expect([what.beside < -10, what.over < 0.6, lines > 1, text], JSON.stringify(what)).toEqual([true, true, true, value]);
  }
  await show({ wide: 171, high: 203, value: '12 GB', says: 'in two weeks, and that is more than ever' });
  expect(await page.evaluate(() => document.querySelector('.nk-wdg__number')!.getBoundingClientRect().height)).toBe(36);
});

test('of a log, as many lines are there as have room, and the last one says how many more', async () => {
  const { body } = BODIES['log']!;
  const seen: string[] = [];
  for (const high of [120, 203, 300, 418, 900]) {
    await show({ wide: 203, high, body });
    seen.push(await page.evaluate(() => `${[...document.querySelectorAll('.nk-wl > [data-row]')].filter((one) => one.getBoundingClientRect().height > 0).length} ${document.querySelector('.nk-others')?.textContent ?? ''}`.trim()));
  }
  const shown = seen.map((one) => Number.parseInt(one));
  expect([shown[0], shown.at(-1), [...shown].sort((a, b) => a - b).join() === shown.join()]).toEqual([1, 9, true]);
  expect(seen.map((one) => one.replace(/^\d+ ?/, ''))).toEqual(shown.map((one) => (one < 9 ? `and ${9 - one} more` : '')));
});

test('a sentence has as many lines as have room, and who said it stands at the lower edge', async () => {
  const { body } = BODIES['words']!;
  const lines: number[] = [];
  for (const high of [120, 160, 203, 418]) {
    await show({ wide: 203, high, body });
    const what = await page.evaluate(() => {
      const [card, text, room, by] = ['.nk-wdg', '.nk-ww__text', '.nk-ww__room', '.nk-ww__by'].map((one) => document.querySelector(one)!.getBoundingClientRect());
      return { lines: text!.height / 22, over: text!.bottom - room!.bottom, left: room!.bottom - text!.bottom, low: Math.round(card!.bottom - by!.bottom) };
    });
    expect([Number.isInteger(what.lines), what.over < 0.6, high > 400 || what.left < 22, what.low], JSON.stringify(what)).toEqual([true, true, true, 15]);
    lines.push(what.lines);
  }
  expect([...lines].sort((a, b) => a - b)).toEqual(lines);
  expect([lines[0]! >= 1, new Set(lines).size]).toEqual([true, 4]);
  // A short one is as high as it is, and a card without a height as high as all of it.
  await show({ wide: 203, body: { kind: 'words', text: TEXT.repeat(4), by: 'mail' } });
  expect(await page.evaluate(() => document.querySelector('.nk-ww__text')!.scrollHeight - document.querySelector('.nk-ww__text')!.clientHeight)).toBe(0);
});

test('pictures share the height, and only the ones that have room are loaded', async () => {
  const { body } = BODIES['pictures']!;
  await show({ wide: 203, high: 418, body: undefined });
  await tell('loaded');
  await show({ wide: 203, high: 418, body });
  const what = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.nk-wp__picture')].map((one) => one.getBoundingClientRect().height).filter(Boolean);
    return { many: all.length, apart: Math.max(...all) - Math.min(...all), least: Math.min(...all), said: document.querySelector('.nk-others')?.textContent };
  });
  expect([what.many, what.apart < 0.6, what.least >= 56, what.said], JSON.stringify(what)).toEqual([4, true, true, 'and 2 more']);
  expect(await tell('loaded')).toEqual(['/0.png', '/1.png', '/2.png', '/3.png']);
});

test('a card without a height is as high as what is in it, and nothing in it is cut off', async () => {
  for (const which of ['rows', 'table', 'log', 'words', 'pictures', 'bars', 'peaks', 'marks']) {
    await show({ wide: 203, value: '3', body: BODIES[which]!.body });
    const what = await measure();
    expect([what.high > 120, what.below < 0.6, await page.evaluate(() => document.querySelectorAll('.nk-others').length)], `${which}: ${JSON.stringify(what)}`).toEqual([true, true, 0]);
  }
});

test('while it loads and when it has failed, a card is as high as before', async () => {
  const heights: number[] = [];
  for (const given of [{ isLoading: true }, { hasFailed: true, onRetry: undefined }, { value: '3', body: BODIES['peaks']!.body }] as Partial<CardGiven>[]) {
    await show({ wide: 203, high: 203, ...given });
    const what = await measure();
    expect([what.below < 0.6, what.beside < 0.6], JSON.stringify(what)).toEqual([true, true]);
    heights.push(what.high);
  }
  expect(heights).toEqual([203, 203, 203]);
});

test('a graph without any room stays away, and the card does not fall over', async () => {
  for (const which of ['peaks', 'mountains', 'marks', 'bars'])
    for (const [wide, high] of [[203, 60], [203, 84], [203, 90], [203, 96], [203, 104], [203, 112], [203, 120], [36, 203], [24, 24]] as const) {
      await show({ wide, high, value: '3', says: 'today', body: BODIES[which]!.body });
      expect([which, wide, high, await page.evaluate(() => document.body.textContent!.includes('Could not load'))]).toEqual([which, wide, high, false]);
    }
});

test('a graph that gets its words only when its card gets higher has the same ones as in a card that was high from the beginning', async () => {
  const wordsOf = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-pkc span')].filter((one) => one.children.length === 0).map((one) => `${one.textContent} ${one.dataset['tight'] ?? '-'} ${one.dataset['line'] ?? '-'} ${one.style.left}`));
  const long = { kind: 'peaks', peaks: many(7, (i) => ({ id: `${i}`, label: `Day ${i + 1} of it`, value: 1_000_000 + i })) };
  for (const [which, body] of [['mountains', BODIES['mountains']!.body], ['peaks', long]] as const) {
    await show({ wide: 303, high: 300, value: '3', body });
    const should = await wordsOf();
    await show({ wide: 303, high: 300 });
    await show({ wide: 303, high: 140, value: '3', body });
    const before = await wordsOf();
    await show({ wide: 303, high: 300, value: '3', body });
    expect([which, before, should.length > 4, await wordsOf()]).toEqual([which, [], true, should]);
  }
});
