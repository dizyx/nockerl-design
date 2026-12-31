// An inbox in which something changes. Where a row is while it moves, what somebody sees who has scrolled down, and where a line of words ends is
// something that only a browser knows. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlInboxEntry } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('inbox.tsx', [], { viewport: { width: 600, height: 800 } })));
afterAll(() => close());

type Places = Record<string, number>;
type Changes = Record<number, Partial<NockerlInboxEntry>>;
interface More {
  width?: number;
  firstOpen?: string;
}
interface OnPage {
  app: (order: number[]) => void;
  show: (order: number[], changes?: Changes, more?: More) => void;
  change: (order: number[], changes?: Changes, more?: More) => Promise<{ before: Places; at: Places; after: Places }>;
  places: () => Places;
  rest: () => Promise<void>;
  film: <What>(look: () => What) => Promise<What[]>;
}
const show = (order: number[], changes?: Changes, more?: More): Promise<void> => page.evaluate(([to, are, its]) => (globalThis as unknown as OnPage).show(to, are, its), [order, changes, more] as const);
const change = (order: number[], changes?: Changes) => page.evaluate(([to, are]) => (globalThis as unknown as OnPage).change(to, are), [order, changes] as const);
const places = (): Promise<Places> => page.evaluate(() => (globalThis as unknown as OnPage).places());
const rest = (): Promise<void> => page.evaluate(() => (globalThis as unknown as OnPage).rest());
const upTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
const without = (order: number[], ...gone: number[]): number[] => order.filter((one) => !gone.includes(one));
/** Which of the rows that one sees before and after are somewhere else, and by how much. */
const moved = (from: Places, to: Places): Record<string, number> => Object.fromEntries(Object.entries(from).flatMap(([name, place]) => (to[name] === undefined || Math.abs(to[name] - place) < 1 ? [] : [[name, Math.round(to[name] - place)]])));
const scroll = (top: number): Promise<void> => page.evaluate((to) => void (document.querySelector('.nk-ib__scrolls')!.scrollTop = to), top);
const row = (i: number) => page.locator('.nk-ibr', { hasText: new RegExp(`^Message ${i}(?!\\d)`) });
/** What a movement has left behind on an element. */
const leftover = (): Promise<number> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-ibr, .nk-ibr *')].filter(({ style }) => style.transform || style.opacity || style.height || style.visibility).length);
const isOpen = (): Promise<(string | null)[]> => page.evaluate(() => [...document.querySelectorAll('.nk-ibr__head[aria-expanded="true"] .nk-ibr__name')].map((one) => one.textContent).slice(0, 1));

beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.mouse.move(590, 790);
  await show(upTo(8));
  await rest();
});

test.each<[string, number[], Changes, number[]?]>([
  ['a new one', [200, ...upTo(6)], {}],
  ['something new in a row that has been read', [6, ...without(upTo(8), 6)], { 6: { state: 'new', fresh: '1 new' } }],
  ['one lies in the archive', without(upTo(8), 2), {}],
  ['one has been read somewhere else, and has a line more', upTo(8), { 1: { state: 'read', outcome: 'Allowed by somebody who stood beside the old bridge at the lake' } }],
  // Somebody has read number 3. It stands behind number 0 until nobody looks.
  ['all at once', [201, 7, 202, 0, 6, 3, 4], { 7: { state: 'new' }, 3: { state: 'read' } }, [201, 7, 202, 0, 3, 6, 4]],
])('nothing jumps: %s', async (_, order, changes, stands = order) => {
  const { before, at, after } = await change(order, changes);
  expect(moved(before, at)).toEqual({});
  // At the end, all of them stand below each other in the new order.
  expect(Object.entries(after).toSorted(([, one], [, other]) => one - other).map(([name]) => name)).toEqual(stands.slice(0, Object.keys(after).length).map((i) => `#${i}`));
  expect(await leftover()).toBe(0);
});

test('something new has a light behind it that fades within two seconds', async () => {
  await change([6, ...without(upTo(8), 6)], { 6: { state: 'new', fresh: '1 new' } });
  const lights = await page.evaluate(() => [...document.querySelectorAll('.nk-ibr__light--news')].map((one) => [one.closest('.nk-ibr')!.querySelector('.nk-ibr__name')!.textContent, one.getAnimations()[0]?.effect?.getComputedTiming().endTime]));
  expect(lights).toEqual([['Message 6', 2000]]);
  await page.waitForFunction(() => document.querySelector('.nk-ibr__light--news')!.getAnimations().length === 0);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.nk-ibr__light--news')!).opacity)).toBe('0');
});

const many = upTo(120);
test.each<[string, number[], Changes]>([
  ['three new ones come', [200, 201, 202, ...many], {}],
  ['something new in a row far below', [100, ...without(many, 100)], { 100: { state: 'new', fresh: '1 new' } }],
  ['one above lies in the archive', without(many, 2), {}],
  ['all of that at once', [200, 100, ...without(many, 1, 5, 100)], { 100: { state: 'new' }, 0: { state: 'read' } }],
])('whoever has scrolled down reads on: %s', async (_, order, changes) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await show(many);
    await scroll(2400);
    await rest();
    const { before, at, after } = await change(order, changes);
    expect([Object.keys(before).length > 5, moved(before, at), moved(before, after)]).toEqual([true, {}, {}]);
  }
});

test('a row that somebody opens stays under the finger, also when the one above it folds up', async () => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await show(many);
    await scroll(2400);
    await rest();
    const [above, below] = Object.entries(await places()).flatMap(([name, top], i) => (i === 2 || i === 5 ? [{ i: Number(name.slice(1)), top }] : []));
    for (const [one, folds] of [[above!, undefined], [below!, above!]] as const) {
      const before = (await row(one.i).boundingBox())!.y;
      await page.evaluate((id) => {
        const its = [...document.querySelectorAll<HTMLElement>('.nk-ibr')].find((other) => new RegExp(`^Message ${id}(?!\\d)`).test(other.textContent ?? ''))!;
        const tops = (globalThis as unknown as OnPage).film(() => Math.round(its.getBoundingClientRect().top));
        its.querySelector<HTMLElement>('.nk-ibr__head')!.click();
        Object.assign(globalThis, { tops });
      }, one.i);
      const tops = await page.evaluate(() => (globalThis as unknown as { tops: Promise<number[]> }).tops);
      expect([...new Set(tops)].filter((top) => Math.abs(top - before) > 1)).toEqual([]);
      if (folds) expect(await row(folds.i).locator('.nk-ibr__inside').count()).toBe(0);
    }
    expect(await leftover()).toBe(0);
  }
});

test('a name grows from its upper left corner, and no word goes into another line', async () => {
  const film = await page.evaluate(() => {
    const its = document.querySelectorAll<HTMLElement>('.nk-ibr')[4]!;
    const film = (globalThis as unknown as OnPage).film(() => {
      const [name] = [...its.querySelectorAll<HTMLElement>('.nk-ibr__face--large .nk-ibr__name')];
      return name && { high: name.offsetHeight, left: name.getBoundingClientRect().left, wide: Math.round((name.getBoundingClientRect().width / name.offsetWidth) * 1000) / 1000 };
    });
    its.querySelector<HTMLElement>('.nk-ibr__head')!.click();
    return film;
  });
  const seen = film.filter((one) => one !== undefined);
  // Three lines of 28 at the end, and from the first picture on.
  expect([[...new Set(seen.map(({ high }) => high))], new Set(seen.map(({ left }) => left)).size]).toEqual([[84], 1]);
  const wide = seen.map((one) => one.wide);
  expect([wide[0]! < 0.75, wide.at(-1), wide.every((one, at) => at === 0 || one >= wide[at - 1]!), new Set(wide).size > 10]).toEqual([true, 1, true, true]);
});

test('a long message has twelve lines, and none of them is cut in half', async () => {
  await row(5).locator('.nk-ibr__head').click();
  await rest();
  const lines = () =>
    page.evaluate(() => {
      const cut = document.querySelector<HTMLElement>('.nk-ibw__cut') ?? document.querySelector<HTMLElement>('.nk-ibw')!;
      const end = cut.getBoundingClientRect().bottom;
      const words = document.createRange();
      const all: DOMRect[] = [];
      for (const paragraph of document.querySelectorAll('.nk-ibw p')) {
        words.selectNodeContents(paragraph);
        for (const line of words.getClientRects()) if (!all.some(({ top }) => Math.abs(top - line.top) < 4)) all.push(line);
      }
      return { all: all.length, seen: all.filter((line) => line.bottom <= end + 0.5).length, half: all.filter((line) => line.top < end - 0.5 && line.bottom > end + 0.5).length };
    });
  const short = await lines();
  expect([short.seen, short.half, short.all > 20]).toEqual([12, 0, true]);
  await page.getByRole('button', { name: 'Show all' }).click();
  await rest();
  expect(await lines()).toEqual({ all: short.all, seen: short.all, half: 0 });
  await page.getByRole('button', { name: 'Show less' }).click();
  await rest();
  expect((await lines()).seen).toBe(12);
});

test('under a mouse there are a check and a box in place of the arrow, and they lie on no word', async () => {
  for (const i of [0, 1, 4, 7]) {
    await row(i).hover();
    const [signs, words] = await row(i).evaluate((one) => {
      const range = document.createRange();
      range.selectNodeContents(one.querySelector('.nk-ibr__name')!);
      return [[...one.querySelectorAll('.nk-ibr__quick button')].map((button) => button.getBoundingClientRect().left), Math.max(...[...range.getClientRects()].map(({ right }) => right))] as const;
    });
    expect([signs.length, Math.min(...signs) - words > 4]).toEqual([i < 4 ? 2 : 1, true]);
  }
});

test('it is as high as what is in it, and never higher than its room. The head stays, and the rows scroll', async () => {
  const highs = (): Promise<number[]> => page.evaluate(() => ['.nk-ib', '.nk-ibh', '.nk-ib__scrolls'].map((one) => document.querySelector(one)!.getBoundingClientRect().height));
  await show([1, 2]);
  await rest();
  expect(await highs()).toEqual([72 + 2 * 75 + 12 + 1, 72, 2 * 75 + 11]);
  await show(many);
  await rest();
  expect((await highs()).map(Math.round)).toEqual([700, 72, 626]);
  await scroll(500);
  expect(await page.evaluate(() => document.querySelector('.nk-ibh')!.getBoundingClientRect().top - document.querySelector('.nk-ib')!.getBoundingClientRect().top)).toBe(1);
});

test('a name with 200 letters, and a narrow window', async () => {
  const name = 'Message 1 '.padEnd(200, 'letters');
  for (const width of [419, 300]) {
    await show(upTo(8), { 1: { name, flag: 'urgent', outcome: 'Withdrawn', fresh: '12 new' } }, { width });
    await row(1).locator('.nk-ibr__head').click();
    await rest();
    for (const _ of ['open', 'closed']) {
      expect(await page.evaluate(() => [...document.querySelectorAll('.nk-ib, .nk-ib__scrolls, .nk-ibr__name, .nk-ibr__small')].filter((one) => one.scrollWidth > one.clientWidth).length)).toBe(0);
      await row(1).locator('.nk-ibr__head').click();
      await rest();
    }
  }
});

test('"Important" is cyan and "Urgent" is red, also in a row that has been read', async () => {
  const colors = (): Promise<string[]> =>
    page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      const names = new Map(['accent-primary', 'on-card-error'].map((name) => ((probe.style.color = `var(--color-${name})`), [getComputedStyle(probe).color, name])));
      probe.remove();
      return [...document.querySelectorAll('.nk-ibr__face:not(.nk-ibr__face--under) .nk-ibr__flag')].flatMap((flag) => [flag, flag.querySelector('svg')!].map((one) => `${flag.textContent}: ${names.get(getComputedStyle(one).color)}`));
    });
  for (const state of ['new', 'read'] as const) {
    await show([0, 1], { 0: { state, flag: 'important' }, 1: { state, flag: 'urgent' } });
    await rest();
    expect(await colors()).toEqual(['Important: accent-primary', 'Important: accent-primary', 'Urgent: on-card-error', 'Urgent: on-card-error']);
  }
});

test('hundreds of messages cost little, because a browser draws only the ones that one sees', async () => {
  await show(upTo(200));
  await rest();
  const drawn = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-ibr')].filter((one) => one.firstElementChild!.checkVisibility({ contentVisibilityAuto: true })).length);
  expect(drawn).toBeLessThan(60);
});

test('the field comes out of the magnifier, and after a search somebody is where he was', async () => {
  // Every fourth of them is higher than a browser guesses, as long as it has not drawn it.
  await page.evaluate((order) => (globalThis as unknown as OnPage).app(order), upTo(120));
  await scroll(2400);
  await rest();
  const [name, top] = Object.entries(await places())[3]!;
  await row(Number(name.slice(1))).locator('.nk-ibr__head').click();
  await rest();
  const [opened, its] = [await places(), await isOpen()];
  expect([opened[name], its[0]!.startsWith(name.replace('#', 'Message '))]).toEqual([top, true]);
  const film = await page.evaluate(() => {
    const [button, bar] = ['.nk-ibh__find', '.nk-ibh__bar'].map((one) => document.querySelector<HTMLElement>(one)!);
    const film = (globalThis as unknown as OnPage).film(() => Math.round(button!.getBoundingClientRect().left - bar!.getBoundingClientRect().left));
    button!.click();
    return film;
  });
  const names = (): Promise<(string | null)[]> => page.evaluate(() => [...document.querySelectorAll('.nk-ibr__face:not(.nk-ibr__face--large) .nk-ibr__name')].map((one) => one.textContent));
  // From its place before the three dots to the beginning of the head, and it goes a little too far. The rows stay as long as nobody has typed anything,
  // only below one line more.
  expect([film[0]! > 280, film.at(-1)! < 12, film.length > 8, new Set(Object.values(moved(opened, await places()))).size]).toEqual([true, true, true, 1]);
  await page.keyboard.type('SNOW lake');
  await rest();
  expect(await names()).toEqual(['Half a meter of snow lies on the path to the lake']);
  // The card gets higher again, and never in one go.
  const high = await page.evaluate(() => (globalThis as unknown as OnPage).film(() => 0).then(() => document.querySelector('.nk-ib')!.getBoundingClientRect().height));
  await page.evaluate(() => {
    const [highs, card] = [[] as number[], document.querySelector('.nk-ib')!];
    const look = (): void => {
      highs.push(Math.round(card.getBoundingClientRect().height));
      if (highs.length < 40) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    Object.assign(globalThis, { highs });
  });
  await page.keyboard.press('Escape');
  await rest();
  expect([moved(opened, await places()), await isOpen()]).toEqual([{}, its]);
  const highs = await page.evaluate(() => (globalThis as unknown as { highs: number[] }).highs);
  expect([high < 300, new Set(highs).size > 8]).toEqual([true, true]);
});

test('the message that a notification has led to is in view, and open', async () => {
  for (const [firstOpen, isBelow] of [['64', true], ['2', false]] as const) {
    await show(upTo(120), {}, { firstOpen });
    await rest();
    const [head, card] = await page.evaluate(() => ['.nk-ibr__head[aria-expanded="true"]', '.nk-ib__scrolls'].map((one) => document.querySelector(one)!.getBoundingClientRect().top));
    expect([Math.round(head! - card!) <= (isBelow ? 1 : 2 * 95), head! >= card!]).toEqual([true, true]);
  }
});

test('also the last one, whose text unfolds at the end of an inbox that is there already, and nobody holds him there', async () => {
  const order = upTo(116);
  const topWith = async (scrolls: number): Promise<number> => {
    await show(order);
    await page.evaluate(() => void (document.querySelector<HTMLElement>('#pane')!.style.height = '400px'));
    return page.evaluate(async ([to, by]) => {
      const list = document.querySelector('.nk-ib__scrolls')!;
      const comes = (globalThis as unknown as OnPage).change(to, {}, { firstOpen: '115' });
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
      if (by) list.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      list.scrollTop -= by;
      await comes;
      return Math.round(document.querySelector('.nk-ibr__head[aria-expanded="true"]')!.getBoundingClientRect().top - list.getBoundingClientRect().top);
    }, [order, scrolls] as const);
  };
  expect(await topWith(0)).toBeLessThanOrEqual(1);
  expect(await topWith(90)).toBeGreaterThanOrEqual(90);
});

test('Escape closes one thing after the other: the choices of a filter, then the search, and then nothing more', async () => {
  await page.evaluate((order) => (globalThis as unknown as OnPage).app(order), upTo(4));
  await page.click('.nk-ibh__find');
  await page.getByRole('button', { name: 'Project' }).click();
  await rest();
  const there = (): Promise<number[]> => page.evaluate(() => ['[role="menu"]', '.nk-ibh input', '.nk-ibr__head[aria-expanded="true"]'].map((one) => document.querySelectorAll(one).length));
  const all = [await there()];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape');
    await rest();
    all.push(await there());
  }
  expect(all).toEqual([[1, 1, 1], [0, 1, 1], [0, 0, 1], [0, 0, 1]]);
  expect(await page.evaluate(() => document.activeElement!.getAttribute('aria-label'))).toBe('Search in the inbox');
});

test('a choice is cyan and goes away with the next tap, and the rows follow', async () => {
  await page.evaluate((order) => (globalThis as unknown as OnPage).app(order), []);
  const count = (): Promise<number> => page.locator('.nk-ibr:not([inert])').count();
  const all = await count();
  await page.click('.nk-ibh__find');
  await page.getByRole('button', { name: 'Project' }).click();
  await page.getByRole('menuitem', { name: 'Trail map' }).click();
  await rest();
  expect([await count(), await page.evaluate(() => document.activeElement!.closest('.nk-ibh') !== null)]).toEqual([1, true]);
  await page.getByRole('button', { name: 'Project: Trail map. Take it away' }).click();
  await rest();
  expect(await count()).toBe(all);
});
