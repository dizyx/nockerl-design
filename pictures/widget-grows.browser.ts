// What only a browser can tell about a widget that somebody makes larger: that nothing in it jumps, vanishes or is stretched on its way, and what the keyboard, a finger and
// the page do with it. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { gridRoom, largerOf, placesIn, spanOf } from '../packages/react/src/widgetGrid';
import { calls, film, focused, hasMenu, lifted, menu, middleOf, noMenu, page, rests, useGrid } from './grid';
import { GROWING } from './growing';
import { open } from './serve';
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
    // Whatever the browser has begun to move by itself since the last picture waits for the next one.
    const { began } = globalThis as { began?: WeakMap<Animation, number> };
    for (const one of document.getAnimations()) {
      if (began?.has(one) !== false) continue;
      one.pause();
      one.currentTime = 0;
    }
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
      if (node.data.trim() === '') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      add(`${node.parentElement!.closest('.nk-pkc, .nk-ml') ? 'at a graph ' : ''}${node.data.trim()}`, node.parentElement!, range.getClientRects()[0] ?? new DOMRect());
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
  await film(act, 480 + 16 * Math.max(0, ...Object.keys(later).map(Number)), async () => {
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
/** What one sees before and afterwards, and not all of the time in between. The same thing glides, and only what is new fades. */
const fades = (moments: readonly Moment[]): string[] => {
  const [first, last] = [moments[0]!.things, moments.at(-1)!.things];
  return Object.keys(first).filter((name) => first[name]!.seen === 1 && last[name]?.seen === 1 && moments.some(({ things }) => (things[name]?.seen ?? 0) < 0.99));
};
/** What is written on the page by hand, and what stands there twice. At rest, that is nothing. */
const leftOver = (): Promise<string[]> =>
  page.evaluate(() => {
    const cells = [...document.querySelectorAll<HTMLElement>('.nk-wg__cell, .nk-wdg__all')].map((one) => one.getAttribute('style') ?? '').filter((style) => style !== '' && !/^(grid-area|order):[^;]*;$/.test(style));
    return [...cells, ...[...document.querySelectorAll('.nk-wdg__was, [data-glides], [data-grows], [data-moves], [data-above]')].map(({ className }) => className)];
  });

const EACH = ['errors', 'working', 'servers', 'messages', 'finished', 'disks', 'traffic', 'keys', 'log', 'pictures', 'long'];
test.each(EACH)('one grows and shrinks again: nothing in it jumps, vanishes at once or is stretched, and at the end nothing is left over: %s', async (id) => {
  // One half of them at the right edge of a phone, and the other half at the left edge of a window.
  const [wide, ids] = EACH.indexOf(id) % 2 ? [852, [id, 'news', 'working', 'errors']] : [404, ['news', id, 'keys', 'finished']];
  await show({ wide, high: 900, ids: [...new Set(ids)] });
  for (const large of ['true', 'false']) {
    const moments = await filmOf(id, () => tap(id));
    await rests();
    expect([wide, faults(moments), fades(moments), await isLarge(id), await leftOver()]).toEqual([wide, [], [], large, []]);
  }
});

test('what is only in one of the two looks fades: the old goes at once, and the new comes after a third of the way', async () => {
  const found: Record<string, [areThere: boolean, ...number[]]> = {};
  for (const id of ['keys', 'messages']) {
    await show({ wide: 404, high: 900, ids: ['news', id] });
    for (const now of ['large', 'small']) {
      const moments = await filmOf(id, () => tap(id));
      await rests();
      const [first, last] = [moments[0]!.things, moments.at(-1)!.things];
      const most = (those: string[], from: number, to?: number): number => Math.max(0, ...moments.slice(from, to).flatMap(({ things }) => those.map((name) => things[name]?.seen ?? 0)));
      const [old, next] = [Object.keys(first).filter((name) => !(name in last)), Object.keys(last).filter((name) => !(name in first))];
      // One picture is a sixtieth of a second.
      found[`${id}, ${now}, old`] = [old.length > 0, most(old, 10)];
      if (id === 'keys') found[`${id}, ${now}, new`] = [next.length > 0, most(next, 0, 8), most(next, 26)];
    }
  }
  // The words below a graph that will have no room for them, too. What it does have room for comes with the room.
  expect(found).toEqual({ 'keys, large, old': [true, 0], 'keys, large, new': [true, 0, 1], 'keys, small, old': [true, 0], 'keys, small, new': [true, 0, 1], 'messages, large, old': [false, 0], 'messages, small, old': [true, 0] });
});
test('what has no room yet is not seen outside of the card', async () => {
  await show({ wide: 404, high: 900, ids: ['servers'] });
  await tap('servers');
  await rests();
  let [n, during, clip]: [number, Buffer | undefined, { x: number; y: number; width: number; height: number }] = [0, undefined, { x: 0, y: 0, width: 0, height: 0 }];
  const shot = (): Promise<Buffer> => page.screenshot({ clip });
  await film(() => tap('servers'), 160, async () => {
    if (++n !== 6) return;
    // Right of it, as wide as it was a moment ago.
    const { x, y, width } = (await page.locator(card('servers')).boundingBox())!;
    clip = { x: x + width + 8, y, width: 404 - width - 8, height: 404 };
    during = await shot();
  });
  await rests();
  expect([clip.width > 30, during!.equals(await shot())]).toEqual([true, true]);
});

test.each(['errors', 'traffic', 'servers', 'log'])('whoever changes his mind on the way sees it go on from where it is: %s', async (id) => {
  const again = () => tap(id);
  // The card can get another place among the others in the page then, and what a browser fades there by itself is over at once. That is a word at a graph that has just begun to come.
  const faultsOf = (moments: Moment[]): string[] => faults(moments, whole).filter((one) => !/^\d+: "at a graph .* at once/.test(one));
  await show({ wide: 404, high: 900, ids: ['news', id, 'keys'] });
  const whole = await filmOf(id, again);
  for (const [first, second] of [[5, 11], [16, 19]] as const) {
    await show({ wide: 404, high: 900, ids: ['news', id, 'keys'] });
    expect([id, first, faultsOf(await filmOf(id, again, { [first]: again }))]).toEqual([id, first, []]);
    await rests();
    expect([await isLarge(id), await leftOver()]).toEqual(['false', []]);
    expect([id, second, faultsOf(await filmOf(id, again, { [first]: again, [second]: again }))]).toEqual([id, second, []]);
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
  for (const id of ['errors', 'servers', 'traffic']) {
    await show({ high: 900, ids: ['news', id, 'keys', 'finished'], ...given });
    expect([id, faults(await filmOf(id, () => tap(id)))]).toEqual([id, []]);
    await rests();
    expect([id, faults(await filmOf(id, () => tap(id))), await leftOver()]).toEqual([id, [], []]);
  }
}, 120_000);

test('what stands in a large one can come later: it keeps what it has, and the new things fade in', async () => {
  // Long after it has grown, and in the middle of it.
  for (const [id, at] of [['servers', 32], ['log', 8], ['keys', 8], ['keys', 14]] as const) {
    await show({ wide: 404, high: 900, ids: ['news', id], waits: [id] });
    expect([id, at, faults(await filmOf(id, () => tap(id), { [at]: () => change({ waits: [] }) }))]).toEqual([id, at, []]);
    await rests();
    expect([await isLarge(id), await leftOver()]).toEqual(['true', []]);
  }
});

test('a number that changes on the way is the new one, and nothing jumps', async () => {
  await show({ wide: 404, high: 900, ids: ['news', 'errors'] });
  const its = (): Promise<string | null> => page.locator(`${card('errors')} > .nk-wdg__all .nk-wdg__number b`).textContent();
  await filmOf('errors', () => tap('errors'), { 7: () => change({ values: { errors: '4' } }) });
  expect([await its(), await isLarge('errors'), await leftOver()]).toEqual(['4', 'true', []]);
});

test('a word in a graph comes or goes once on the way, and never both', async () => {
  await show({ wide: 3440, high: 900, ids: ['news', 'traffic', 'messages', 'finished'] });
  for (const id of ['traffic', 'messages', 'traffic', 'messages']) {
    // One that goes and comes back before the browser draws is not seen, but a busy Firefox has begun to fade it out by then.
    const often = await page.evaluate(
      async ([graph, button]) => {
        const times = new Map<Node, number>();
        const watch = new MutationObserver((changes) => {
          for (const { target } of changes) times.set(target, (times.get(target) ?? 0) + 1);
        });
        watch.observe(document.querySelector(graph!)!, { subtree: true, attributeFilter: ['data-tight'] });
        document.querySelector<HTMLElement>(button!)!.click();
        await new Promise((done) => setTimeout(done, 900));
        watch.disconnect();
        return [...times].filter(([, many]) => many > 1).map(([word, many]) => `${word.textContent} ${many} times`);
      },
      [card(id), title(id)],
    );
    expect([id, often]).toEqual([id, []]);
  }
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

/** How much of the upper and of the lower edge of the list in a card fades, and how far that is scrolled. */
const edge = (id: string): Promise<[above: number, below: number, scrolled: number]> =>
  page.evaluate((one) => {
    const list = document.querySelector<HTMLElement>(`${one} .nk-ws`)!;
    return [Number(list.style.getPropertyValue('--nk-ws-gone')), Number(list.style.getPropertyValue('--nk-ws-more')), list.scrollTop];
  }, card(id));
test('a list that is longer than its card can be reached with Tab, the arrows scroll it, and an edge fades as long as there is more behind it', async () => {
  await show({ wide: 404, high: 900, ids: ['log', 'keys', 'errors'] });
  await tap('log');
  await rests();
  expect(await edge('log')).toEqual([0, 1, 0]);
  await page.locator(title('log')).focus();
  await page.keyboard.press('Tab');
  // A browser that finds it by itself says so in the same way.
  expect(await page.evaluate(() => [document.activeElement!.className, document.activeElement!.getAttribute('role'), document.activeElement!.getAttribute('aria-label')])).toEqual(['nk-ws nk-ws--large', 'group', 'Log']);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((one) => document.querySelector(`${one} .nk-ws`)!.scrollTop > 0, card('log'));
  await page.keyboard.press('End');
  await page.waitForFunction((one) => Number(document.querySelector<HTMLElement>(`${one} .nk-ws`)!.style.getPropertyValue('--nk-ws-more')) === 0, card('log'));
  expect((await edge('log')).slice(0, 2)).toEqual([1, 0]);
  // One that has room for all of its rows is no stop for Tab, and nothing in it fades.
  await tap('errors');
  await rests();
  expect([await edge('errors'), await page.locator(`${card('errors')} .nk-ws[tabindex]`).count()]).toEqual([[0, 0, 0], 0]);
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
  expect([(await edge('log'))[2], (await order()).join() === before.join()]).toEqual([90, false]);
  // Small and large again, it begins at its beginning.
  await tap('log');
  await rests();
  await tap('log');
  await rests();
  expect((await edge('log'))[2]).toBe(0);
});
test('the focus on a row stays there while the app makes its card larger, and small again', async () => {
  await show({ wide: 404, high: 900, ids: ['news', 'working'], large: [], isLinked: true });
  await page.locator(`${card('working')} [data-row="Two small graphs"] a`).focus();
  const before = await focused();
  for (const large of [['working'], []]) {
    await change({ large });
    await rests();
    // A large one says more in each row, and it is still the same row.
    expect([await isLarge('working'), (await focused()).startsWith(before)]).toEqual([`${large.length > 0}`, true]);
  }
});

test('what is free in a large one is below all of its lists, and not between them', async () => {
  const between = (): Promise<[number, number]> =>
    page.evaluate((one) => {
      const rows = [...document.querySelectorAll(`${one} [data-row]`)].map((row) => row.getBoundingClientRect());
      const heading = document.querySelector(`${one} .nk-wdg__heading`)!.getBoundingClientRect();
      return [heading.top - rows[2]!.bottom, document.querySelector(one)!.getBoundingClientRect().bottom - rows[5]!.bottom];
    }, card('servers'));
  const found: boolean[][] = [];
  for (const wide of [404, 612, 1000]) {
    await show({ wide, high: 1300, ids: ['servers'] });
    await tap('servers');
    await rests();
    const [gap, free] = await between();
    found.push([18 > gap, free > (wide === 404 ? 4 : 40)]);
  }
  expect(found).toEqual([[true, true], [true, true], [true, true]]);
});

test('the first row of a large one keeps away from the number above it', async () => {
  const ids = Object.keys(GROWING);
  await show({ wide: 404, high: 900, ids, large: ids });
  const gaps = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-wdg__all--large > :is(.nk-wdg__number, .nk-wdg__about) ~ .nk-wdg__in > .nk-ws:first-child')].map((list) => list.getBoundingClientRect().top - list.parentElement!.previousElementSibling!.getBoundingClientRect().bottom),
  );
  expect([gaps.length > 0, new Set(gaps.map(Math.round))]).toEqual([true, new Set([8])]);
});

test('a long name in a large one has room for all of its lines', async () => {
  await show({ wide: 404, high: 900, ids: ['disks'], large: ['disks'] });
  const [high, words, next] = await page.evaluate(async (one) => {
    const [first, second] = [...document.querySelectorAll<HTMLElement>(`${one} [data-row]`)] as [HTMLElement, HTMLElement];
    first.querySelector('.nk-bl__name')!.textContent = 'The pictures of all the years that nobody has looked at since. '.repeat(4);
    await new Promise(requestAnimationFrame);
    return [first.offsetHeight, first.scrollHeight, second.getBoundingClientRect().top - first.getBoundingClientRect().bottom];
  }, card('disks'));
  expect([high! > 100, words! <= high!, Math.abs(next!) < 1]).toEqual([true, true, true]);
});

// ── What the page does with it ──
/** Where a card is in the part of the page that one sees, and how high that is. */
const inWindow = (id: string): Promise<{ top: number; bottom: number; high: number }> =>
  page.evaluate((one) => {
    const [its, all] = [document.querySelector(one)!, document.getElementById('page')!].map((element) => element.getBoundingClientRect()) as [DOMRect, DOMRect];
    return { top: its.top - all.top, bottom: its.bottom - all.top, high: all.height };
  }, card(id));
const LOW = ['news', 'keys', 'finished', 'disks', 'messages', 'errors', 'log', 'pictures', 'servers'];
test('the page goes along until all of it is in view, also above what the app has at the lower edge', async () => {
  await show({ wide: 404, high: 640, ids: LOW, below: 84 });
  expect((await inWindow('errors')).bottom).toBeGreaterThan(640 - 84);
  const moments = await filmOf('errors', () => tap('errors'));
  expect(faults(moments)).toEqual([]);
  // It only goes down, and never back.
  const scrolled = moments.map((one) => one.scrolled);
  expect(scrolled.filter((one, i) => i > 0 && one < scrolled[i - 1]! - 0.6)).toEqual([]);
  await rests();
  const its = await inWindow('errors');
  expect([its.bottom <= 640 - 84, its.bottom > 640 - 84 - 24, its.top > 0]).toEqual([true, true, true]);
});
test('the page goes along with the last one of all, too, although it ends right below it', async () => {
  for (const wide of [404, 852]) {
    await show({ wide, high: 640, ids: [...LOW.filter((id) => id !== 'errors'), 'errors'] });
    await page.evaluate(() => (document.getElementById('page')!.scrollTop = 99_999));
    await tap('errors');
    await rests();
    const { top, bottom, high } = await inWindow('errors');
    expect([wide, top > 0, bottom <= high + 1]).toEqual([wide, true, true]);
  }
});
test('it does that, too, on a page that had nothing to scroll before', async () => {
  const few = { wide: 852, ids: [...LOW.filter((id) => id !== 'errors'), 'errors'] };
  await show(few);
  const lowest = Math.ceil(await page.evaluate(() => Math.max(...[...document.querySelectorAll('[data-id]')].map((one) => one.getBoundingClientRect().bottom)) - document.getElementById('page')!.getBoundingClientRect().top));
  await show({ ...few, high: lowest + 20 });
  expect(await page.evaluate(() => document.getElementById('page')!.scrollHeight - document.getElementById('page')!.clientHeight)).toBeLessThan(2);
  await tap('errors');
  await rests();
  const { top, bottom, high } = await inWindow('errors');
  expect([top > 0, bottom <= high + 1]).toEqual([true, true]);
});
test('of one that is higher than the window, the head is in view', async () => {
  await show({ wide: 404, high: 300, ids: LOW });
  await tap('finished');
  await rests();
  await tap('disks');
  await rests();
  const { top, bottom } = await inWindow('disks');
  expect([top >= 0, top < 24, bottom > 300]).toEqual([true, true, true]);
});
test('whoever scrolls meanwhile has the page, and it stays where he puts it', async () => {
  await show({ wide: 404, high: 640, ids: LOW, below: 84 });
  const moments = await filmOf('errors', () => tap('errors'), { 9: () => page.evaluate(() => document.getElementById('page')!.scrollTo(0, 20)) });
  expect([moments[8]!.scrolled > 60, new Set(moments.slice(9).map(({ scrolled }) => scrolled))]).toEqual([true, new Set([20])]);
});

test('the sign at the end of the title is there under the mouse and in a large one, and a long title ends before it', async () => {
  // On a screen for fingers, a browser says that there is nothing under a mouse.
  const { page: its, close } = await open('widget-grows.tsx', [], { reducedMotion: 'reduce' });
  // With one column, it is as wide as before when it is large.
  await its.evaluate((all) => (globalThis as unknown as OnPage).put(all), { wide: 240, ids: ['news', 'long', 'errors'] });
  const has = async (): Promise<[there: string, endsBefore: boolean, isCut: boolean]> => {
    await its.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return its.evaluate((one) => {
      const its = document.querySelector(one)!;
      const [name, sign] = [its.querySelector('.nk-wdg__name')!, its.querySelector('.nk-wdg__arrows > svg')!];
      return [getComputedStyle(sign.parentElement!).opacity, name.getBoundingClientRect().right <= sign.getBoundingClientRect().left, name.scrollWidth > name.clientWidth];
    }, card('long'));
  };
  await its.mouse.move(1, 1);
  expect(await has()).toEqual(['0', false, true]);
  await its.locator(card('long')).hover();
  expect(await has()).toEqual(['1', true, true]);
  await its.locator(title('long')).click();
  await its.mouse.move(1, 1);
  expect(await has()).toEqual(['1', true, true]);
  await close();
});

// ── A finger and a mouse ──
test('a large one can be held at its head and goes to another place. Meanwhile nobody grows, and it is still large afterwards', async () => {
  await show({ wide: 852, high: 900, ids: ['log', 'errors', 'keys', 'news', 'messages'] });
  await tap('log');
  await rests();
  await calls();
  const [x, y] = await middleOf(title('log'));
  const [toX, toY] = await middleOf(card('messages'));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y + 10, { steps: 3 });
  expect(await lifted()).toBe('Log');
  await tap('errors');
  await page.locator(title('keys')).focus();
  await page.keyboard.press('Enter');
  expect([await isLarge('errors'), await isLarge('keys'), await calls()]).toEqual(['false', 'false', []]);
  await page.mouse.move(toX, toY, { steps: 8 });
  await rests();
  await page.mouse.up();
  await rests();
  expect([await isLarge('log'), (await calls()).map((one) => one.split(' ')[0]), await leftOver()]).toEqual(['true', ['order'], []]);
});
test('while the keyboard has one, a click on another puts it there, and that one does not grow', async () => {
  await show({ wide: 852, high: 900, ids: ['errors', 'keys', 'news', 'messages'] });
  await page.locator('.nk-wg__cell:has([data-id="errors"]) .nk-wg__menu').focus();
  await page.keyboard.press('Enter');
  await hasMenu();
  await page.keyboard.press('Enter');
  await noMenu();
  await page.keyboard.press('ArrowRight');
  await rests();
  await page.mouse.click(...(await middleOf(title('messages'))));
  await rests();
  expect([await isLarge('messages'), await isLarge('errors'), await calls()]).toEqual(['false', 'false', ['order keys news messages errors']]);
});
test('with a finger: the list in a large one scrolls, and nothing lifts there. At its head it lifts, and a tap there makes it small again', async () => {
  if (process.env['BROWSER'] && process.env['BROWSER'] !== 'chromium') return;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  await show({ wide: 404, high: 900, ids: ['log', 'keys', 'errors'] });
  await page.touchscreen.tap(...(await middleOf(card('log'))));
  await rests();
  expect(await isLarge('log')).toBe('true');
  const [x, y] = await middleOf(`${card('log')} .nk-ws`);
  await touch('touchStart', [x, y]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [x, y - 12 * i]);
  await touch('touchEnd');
  let before = -1;
  for (let [, , now] = await edge('log'); now !== before; [, , now] = await edge('log')) {
    before = now;
    await page.waitForTimeout(250);
  }
  expect([before > 60, await page.evaluate(() => document.getElementById('page')!.scrollTop), await isLarge('log')]).toEqual([true, 0, 'true']);
  // Whoever stays on a line reads it.
  await touch('touchStart', [x, y]);
  await page.waitForTimeout(650);
  expect(await lifted()).toBeUndefined();
  await touch('touchEnd');
  expect([await page.locator('.nk-mn-menu').count(), await isLarge('log')]).toEqual([0, 'true']);
  const head = await middleOf(title('log'));
  await touch('touchStart', head);
  await page.waitForSelector('[data-lifted]');
  await page.waitForTimeout(250);
  await touch('touchEnd');
  await hasMenu();
  expect([await menu(), await isLarge('log')]).toEqual([['Take away'], 'true']);
  await page.keyboard.press('Escape');
  await noMenu();
  await page.touchscreen.tap(...head);
  await rests();
  expect([await isLarge('log'), await leftOver()]).toEqual(['false', []]);
});

// ── By chance ──
/** What does not fit together on a page at rest: a card that is not where the calculation puts it, or not as large as that. And a graph that is not as wide as its room, or runs out of its card. */
const wrong = async (wide: number, shown: readonly string[]): Promise<string[]> => {
  const has = await page.evaluate(() => {
    const corner = document.querySelector('.nk-wg__list')!.getBoundingClientRect();
    const boxOf = (one: Element): number[] => {
      const { left, top, width, height } = one.getBoundingClientRect();
      return [left - corner.left, top - corner.top, width, height];
    };
    const row = document.querySelector('.nk-wg__high')!.getBoundingClientRect().height;
    const cards = [...document.querySelectorAll<HTMLElement>('[data-id]')].map((card) => {
      const [box, all] = [card.getBoundingClientRect(), card.querySelector('.nk-wdg__all')!.getBoundingClientRect()];
      const graphs = [...card.querySelectorAll('.nk-pkc, .nk-ml')].filter((one) => {
        const [room, drawn] = [one.getBoundingClientRect(), one.querySelector('svg')!.getBoundingClientRect()];
        return Math.abs(room.width - drawn.width) > 1.1 || (!one.closest('.nk-ws--large') && room.bottom > box.bottom - 6);
      });
      return { id: card.dataset['id']!, box: boxOf(card), isFull: Math.abs(all.width - box.width) < 3 && Math.abs(all.height - box.height) < 3, isLarge: card.querySelector('[aria-expanded="true"]') !== null, graphs: graphs.length };
    });
    return { row, cards };
  });
  const { many, gap, side } = gridRoom(wide);
  const large = new Set(has.cards.filter((one) => one.isLarge).map(({ id }) => id));
  const those = shown.map((id) => (large.has(id) ? { shape: largerOf(GROWING[id]!.shape, GROWING[id]!.grows!), small: GROWING[id]!.shape } : { shape: GROWING[id]!.shape }));
  const should = new Map(placesIn(those, many).map(({ across, down }, i) => [shown[i]!, [across * (side + gap), down * (has.row + gap), ...[spanOf(those[i]!.shape, many)].flatMap((span) => [span.across * (side + gap) - gap, span.down * (has.row + gap) - gap])]]));
  return [
    ...(has.cards.map(({ id }) => id).sort().join() === [...shown].sort().join() ? [] : [`there are ${has.cards.map(({ id }) => id).join()}`]),
    ...has.cards.flatMap(({ id, box, isFull, graphs }) => [
      ...(box.every((one, i) => Math.abs(one - (should.get(id)?.[i] ?? NaN)) < 0.6) ? [] : [`${id} is at ${box.map(Math.round).join()}, and not at ${should.get(id)?.map(Math.round).join()}`]),
      ...(isFull ? [] : [`what stands in ${id} is not as large as the card`]),
      ...(graphs > 0 ? [`a graph in ${id} is not in its room`] : []),
    ]),
  ];
};
test.each([['on the small screen', 403, 970], ['on the large one', 812, 883], ['in a window', 1400, 900]] as const)('whoever taps on everything by chance, also in the middle of it, finds nothing at a wrong place and nothing that is left over: %s', async (_, wide, high) => {
  const errors: string[] = [];
  const hears = ({ message }: Error): void => void errors.push(message);
  page.on('pageerror', hears);
  const all = Object.keys(GROWING);
  const filters = [undefined, all.slice(0, 7), all.filter((_, i) => i % 2), all.slice(-2)];
  await show({ wide, high });
  let [seed, most, shown]: [number, number, readonly string[] | undefined] = [11, 0, undefined];
  const dice = (many: number): number => (seed = (seed * 48271) % 2147483647) % many;
  // Whoever wants to know it exactly says how often, as in `TAPS=200`.
  for (let i = 1; i <= Number(process.env['TAPS'] ?? 21); i++) {
    const what = dice(10);
    if (what < 8)
      await page.evaluate((at) => {
        const titles = [...document.querySelectorAll<HTMLElement>('.nk-wg__cell:not([inert]) > .nk-wdg > .nk-wdg__all button.nk-wdg__open')].filter((one) => one.getBoundingClientRect().top > 0 && one.getBoundingClientRect().bottom < innerHeight);
        titles[at % titles.length]?.click();
      }, dice(99));
    else if (what < 9) await page.evaluate((by) => document.getElementById('page')!.scrollBy(0, by), dice(900) - 400);
    else await change({ shown: (shown = filters[dice(4)]) });
    await page.waitForTimeout(dice(3) ? dice(260) : 500);
    if (i % 7) continue;
    await rests();
    most = Math.max(most, await page.locator('[aria-expanded="true"]').count());
    errors.push(...[...(await wrong(wide, shown ?? all)), ...(await leftOver())].map((one) => `${i}: ${one}`));
  }
  page.off('pageerror', hears);
  expect([errors, most > 1]).toEqual([[], true]);
}, 60_000);
