// What only a browser can tell about a widget that somebody makes larger: that nothing in it jumps, vanishes or is stretched on its way, and what the keyboard, a finger and
// the page do with it. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { calls, film, page, rests, useGrid } from './grid';
import type { Grown } from './widget-grows';

useGrid('widget-grows.tsx');

type OnPage = { put: (next: Grown) => void; given: () => Grown };
const change = (next: Partial<Grown>): Promise<void> =>
  page.evaluate((more) => {
    const all = globalThis as unknown as OnPage;
    all.put({ ...all.given(), ...more });
  }, next);
/** A page of its own, from the beginning and at rest. */
async function show(next: Grown): Promise<void> {
  await page.setViewportSize({ width: next.wide + 80, height: (next.high ?? 700) + 40 });
  await page.mouse.move(next.wide + 70, 2);
  await page.evaluate((all) => (globalThis as unknown as OnPage).put({ ...all, turn: ((globalThis as unknown as OnPage).given().turn ?? 0) + 1 }), next);
  await rests();
  await calls();
}
const card = (id: string): string => `[data-id="${id}"]`;
/** What makes a card larger, and small again. */
const title = (id: string): string => `${card(id)} > .nk-wdg__all .nk-wdg__open`;
const isLarge = (id: string): Promise<string | null> => page.locator(title(id)).getAttribute('aria-expanded');
const tap = (id: string): Promise<void> => page.evaluate((one) => document.querySelector<HTMLElement>(one)!.click(), title(id));

/** One word, sign or drawing that somebody sees, and where it begins. */
interface Seen {
  x: number;
  y: number;
  seen: number;
}
interface Moment {
  frame: { left: number; top: number; right: number; bottom: number };
  things: Record<string, Seen>;
  /** How far each graph is from being as wide as its room. */
  stretched: number;
  scrolled: number;
}
/** All that stands in a card right now, also what its frame has not reached yet. What is there twice for a moment, such as a word in its copy, counts where one sees more of it. */
const look = (id: string): Promise<Moment> =>
  page.evaluate(async (one) => {
    // A graph hears of its room when the browser has drawn once.
    await new Promise<void>((done) => new ResizeObserver(() => done()).observe(document.body));
    const its = document.querySelector<HTMLElement>(one)!;
    const frame = its.getBoundingClientRect();
    const things: Record<string, { x: number; y: number; seen: number }> = {};
    const add = (name: string, element: Element, { left, top, width, height }: DOMRect): void => {
      if (width < 1.5 || element.getBoundingClientRect().width < 1.5 || getComputedStyle(element).visibility !== 'visible') return;
      const middle = top + height / 2;
      const list = element.closest('.nk-ws--large')?.getBoundingClientRect();
      if (list && (middle >= list.bottom || middle <= list.top)) return;
      let seen = 1;
      for (let up: Element | null = element; up && up !== its; up = up.parentElement) seen *= Number(getComputedStyle(up).opacity);
      const row = element.closest<HTMLElement>('[data-row]');
      const key = `${name}${row ? ` of ${row.dataset['row']}` : ''}`;
      if (seen > (things[key]?.seen ?? 0.02)) things[key] = { x: left, y: middle, seen };
    };
    const words = document.createTreeWalker(its, NodeFilter.SHOW_TEXT);
    for (let node = words.nextNode() as Text | null; node; node = words.nextNode() as Text | null) {
      if (node.data.trim() === '' || node.parentElement!.closest('.nk-pkc, .nk-ml')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      add(node.data.trim(), node.parentElement!, range.getClientRects()[0] ?? new DOMRect());
    }
    for (const sign of its.querySelectorAll('svg')) if (!sign.closest('.nk-pkc, .nk-ml, .nk-wp__picture, .nk-wdg__arrows')) add(`sign ${sign.innerHTML}`, sign, sign.getBoundingClientRect());
    const drawn = [...its.querySelectorAll('.nk-pkc, .nk-ml, .nk-bl__track, .nk-wp__picture')];
    for (const element of drawn) add(element.classList[0]!, element, element.getBoundingClientRect());
    const wide = (element: Element | null | undefined): number => element?.getBoundingClientRect().width ?? 0;
    const graphs = drawn.filter((element) => element.matches('.nk-pkc, .nk-ml') && !element.closest('.nk-wdg__was'));
    return {
      frame: { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom },
      things,
      stretched: Math.max(0, ...graphs.map((element) => Math.abs(wide(element.querySelector('svg')) - wide(element)))),
      scrolled: document.getElementById('page')!.scrollTop,
    };
  }, card(id));

/** The same as `film`, with everything that stands in one card. After so many of the pictures, something else happens. */
async function filmOf(id: string, act: () => Promise<unknown>, later: Record<number, () => Promise<unknown>> = {}): Promise<Moment[]> {
  const moments: Moment[] = [];
  await film(act, 640 + 16 * Math.max(0, ...Object.keys(later).map(Number)), async () => {
    moments.push(await look(id));
    await later[moments.length]?.();
  });
  return moments;
}
/** Whatever is wrong with a film: something is suddenly there or gone, or goes too far from one picture to the next. The spring goes an eighth of its way at most, and how far that is says a film of the `whole` way. */
function faults(moments: readonly Moment[], whole = moments): string[] {
  const found: string[] = [];
  const names = new Set(moments.flatMap(({ things }) => Object.keys(things)));
  const ways = whole.map(({ frame }) => [frame.left, frame.top, frame.right, frame.bottom]);
  const most = 6 + 0.16 * Math.max(...ways.map((one) => Math.max(...one.map((at, i) => Math.abs(at - ways[0]![i]!)))));
  moments.forEach(({ frame, things, stretched }, i) => {
    const before = moments[i - 1];
    if (stretched > 1.1) found.push(`${i}: a graph is ${stretched.toFixed(1)} wider or narrower than its room`);
    if (!before) return;
    for (const side of ['left', 'top', 'right', 'bottom'] as const) if (Math.abs(frame[side] - before.frame[side]) > most) found.push(`${i}: the frame jumps by ${(frame[side] - before.frame[side]).toFixed(0)}`);
    for (const name of names) {
      const [now, was] = [things[name], before.things[name]];
      const more = (now?.seen ?? 0) - (was?.seen ?? 0);
      if (Math.abs(more) > 0.3) found.push(`${i}: "${name.slice(0, 40)}" is ${more > 0 ? 'there' : 'gone'} at once (${more.toFixed(2)})`);
      if (now && was && Math.min(now.seen, was.seen) > 0.3 && Math.hypot(now.x - was.x, now.y - was.y) > most) found.push(`${i}: "${name.slice(0, 40)}" jumps by ${Math.hypot(now.x - was.x, now.y - was.y).toFixed(0)}`);
    }
  });
  return found;
}
/** What is written on the page by hand, and what stands there twice. At rest, that is nothing. */
const leftOver = (): Promise<string[]> =>
  page.evaluate(() => {
    const cells = [...document.querySelectorAll<HTMLElement>('.nk-wg__cell, .nk-wdg__all')].map((one) => one.getAttribute('style') ?? '').filter((style) => style !== '' && !/^(grid-area|order):[^;]*;$/.test(style));
    return [...cells, ...[...document.querySelectorAll('.nk-wdg__was, [data-glides], [data-grows], [data-moves], [data-above]')].map(({ className }) => className)];
  });

const EACH = ['errors', 'working', 'servers', 'messages', 'finished', 'disks', 'traffic', 'keys', 'log', 'pictures', 'long'];
test.each(EACH)('one grows and shrinks again: nothing in it jumps, vanishes at once or is stretched, and at the end nothing is left over: %s', async (id) => {
  // At the left and at the right, on a phone and in a window.
  for (const [wide, ids] of [[404, ['news', id, 'keys', 'finished']], [852, [id, 'news', 'working', 'errors']]] as const) {
    await show({ wide, high: 900, ids: [...new Set(ids)] });
    const found = [...faults(await filmOf(id, () => tap(id)))];
    await rests();
    expect([id, wide, found, await isLarge(id), await leftOver()]).toEqual([id, wide, [], 'true', []]);
    found.push(...faults(await filmOf(id, () => tap(id))));
    await rests();
    expect([id, wide, found, await isLarge(id), await leftOver()]).toEqual([id, wide, [], 'false', []]);
  }
}, 120_000);

test.each(['errors', 'traffic', 'servers', 'log'])('whoever changes his mind on the way sees it go on from where it is: %s', async (id) => {
  const again = () => tap(id);
  await show({ wide: 404, high: 900, ids: ['news', id, 'keys'] });
  const whole = await filmOf(id, again);
  for (const [first, second] of [[5, 11], [9, 30], [16, 19]] as const) {
    await show({ wide: 404, high: 900, ids: ['news', id, 'keys'] });
    expect([id, first, faults(await filmOf(id, again, { [first]: again }), whole)]).toEqual([id, first, []]);
    await rests();
    expect([await isLarge(id), await leftOver()]).toEqual(['false', []]);
    expect([id, second, faults(await filmOf(id, again, { [first]: again, [second]: again }), whole)]).toEqual([id, second, []]);
    await rests();
    expect([await isLarge(id), await leftOver()]).toEqual(['true', []]);
  }
}, 120_000);

test.each([
  ['with letters twice as large', { wide: 404, letters: 200 }],
  ['with one column', { wide: 240 }],
  ['from right to left', { wide: 404, isMirrored: true }],
  ['with sixteen columns', { wide: 3440 }],
] as const)('it is the same %s', async (_, given) => {
  for (const id of ['errors', 'servers', 'disks', 'messages', 'traffic']) {
    await show({ high: 900, ids: ['news', id, 'keys', 'finished'], ...given });
    expect([id, faults(await filmOf(id, () => tap(id)))]).toEqual([id, []]);
    await rests();
    expect([id, faults(await filmOf(id, () => tap(id))), await leftOver()]).toEqual([id, [], []]);
  }
}, 120_000);

test('what stands in a large one can come later: it keeps what it has, and the new things fade in', async () => {
  for (const id of ['errors', 'servers', 'log']) {
    await show({ wide: 404, high: 900, ids: ['news', id], waits: [id] });
    // Long after it has grown, and in the middle of it.
    for (const at of [45, 8]) {
      expect([id, at, faults(await filmOf(id, () => tap(id), { [at]: () => change({ waits: [] }) }))]).toEqual([id, at, []]);
      await rests();
      expect([await isLarge(id), await leftOver()]).toEqual(['true', []]);
      await tap(id);
      await change({ waits: [id] });
      await rests();
    }
  }
}, 60_000);

test('a number that changes on the way is the new one, and nothing jumps', async () => {
  await show({ wide: 404, high: 900, ids: ['news', 'errors'] });
  const its = (): Promise<string | null> => page.locator(`${card('errors')} > .nk-wdg__all .nk-wdg__number b`).textContent();
  await filmOf('errors', () => tap('errors'), { 7: () => change({ values: { errors: '4' } }) });
  expect([await its(), await isLarge('errors'), await leftOver()]).toEqual(['4', 'true', []]);
});

test('without motion, all of it is simply there', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ wide: 404, high: 400, ids: ['news', 'errors', 'keys'] });
  const moments = await filmOf('errors', () => tap('errors'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const ends = moments.at(-1)!;
  expect(moments.slice(1).filter((one) => JSON.stringify([one.frame, Object.keys(one.things), one.scrolled]) !== JSON.stringify([ends.frame, Object.keys(ends.things), ends.scrolled]))).toEqual([]);
  expect([ends.frame.bottom - ends.frame.top > 300, ends.scrolled > 0, await leftOver()]).toEqual([true, true, []]);
});

test('with the keyboard: Enter makes it larger, Escape small again, and the focus stays on the title', async () => {
  await show({ wide: 404, high: 900, ids: ['news', 'log', 'keys'] });
  const has = (): Promise<[string | null, string | null]> => page.evaluate(() => [document.activeElement!.textContent, document.activeElement!.getAttribute('aria-expanded')]);
  // The first one has nothing more to say, so its title is no button.
  expect(await page.locator(`${card('news')} button, ${card('news')} .nk-wdg__arrows`).count()).toBe(0);
  await page.locator(title('log')).focus();
  expect(await has()).toEqual(['Log', 'false']);
  await page.keyboard.press('Enter');
  expect(await has()).toEqual(['Log', 'true']);
  await rests();
  expect([await has(), await calls()]).toEqual([['Log', 'true'], ['large log']]);
  await page.keyboard.press('Escape');
  await rests();
  expect([await has(), await calls()]).toEqual([['Log', 'false'], ['large ']]);
  // From a list in it, too, and nothing else on the page hears that key.
  await page.keyboard.press(' ');
  await rests();
  await page.locator(`${card('log')} .nk-ws`).focus();
  await page.evaluate(() => addEventListener('keydown', () => document.body.setAttribute('data-heard', ''), { once: true }));
  await page.keyboard.press('Escape');
  expect([await has(), await page.locator('[data-heard]').count()]).toEqual([['Log', 'false'], 0]);
  await rests();
  expect(await leftOver()).toEqual([]);
});

/** How much of the lower edge of the list in a card fades, and how far that is scrolled. */
const edge = (id: string): Promise<[fades: number, scrolled: number]> =>
  page.evaluate((one) => {
    const list = document.querySelector<HTMLElement>(`${one} .nk-ws`)!;
    return [Number(list.style.getPropertyValue('--nk-ws-more')), list.scrollTop];
  }, card(id));
test('a list that is longer than its card can be reached with Tab, the arrows scroll it, and its lower edge fades as long as there is more', async () => {
  await show({ wide: 404, high: 900, ids: ['log', 'keys', 'errors'] });
  await tap('log');
  await rests();
  expect(await edge('log')).toEqual([1, 0]);
  await page.locator(title('log')).focus();
  await page.keyboard.press('Tab');
  // A browser that finds it by itself says so in the same way.
  expect(await page.evaluate(() => [document.activeElement!.className, document.activeElement!.getAttribute('role'), document.activeElement!.getAttribute('aria-label')])).toEqual(['nk-ws nk-ws--large', 'group', 'Log']);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((one) => document.querySelector(`${one} .nk-ws`)!.scrollTop > 0, card('log'));
  await page.keyboard.press('End');
  await page.waitForFunction((one) => Number(document.querySelector<HTMLElement>(`${one} .nk-ws`)!.style.getPropertyValue('--nk-ws-more')) === 0, card('log'));
  // One that has room for all of its rows is no stop for Tab, and nothing in it fades.
  await tap('errors');
  await rests();
  expect([await edge('errors'), await page.locator(`${card('errors')} .nk-ws[tabindex]`).count()]).toEqual([[0, 0], 0]);
});
test('how far somebody has scrolled in one stays, also when another one gets larger and the page puts all of them somewhere else', async () => {
  await show({ wide: 852, high: 900, ids: ['news', 'errors', 'keys', 'log', 'messages'] });
  await tap('log');
  await rests();
  await page.evaluate((one) => document.querySelector(`${one} .nk-ws`)!.scrollTo(0, 90), card('log'));
  await rests();
  const order = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-id]')].map(({ dataset }) => dataset['id']!));
  const before = await order();
  for (const id of ['errors', 'keys', 'errors']) await tap(id);
  await rests();
  expect([(await edge('log'))[1], (await order()).join() === before.join()]).toEqual([90, false]);
  // Small and large again, it begins at its beginning.
  await tap('log');
  await rests();
  await tap('log');
  await rests();
  expect((await edge('log'))[1]).toBe(0);
});
