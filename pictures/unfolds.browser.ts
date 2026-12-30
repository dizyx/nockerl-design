// Everything that a button opens below itself unfolds from there and folds up again, picture by picture. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('unfolds.tsx'));
  await page.setViewportSize({ width: 411, height: 700 });
  // The clock of the page stands still, and goes on by one picture of the screen at a time.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());

/** The button that opens it, and what gets higher. */
const PARTS: Record<string, [button: string, box: string]> = {
  'the card of a tool': ['.nk-head__all', '.nk-frame > div:has(> .nk-frame__body)'],
  thinking: ['.nk-head__all', '.nk-frame > div:has(> .nk-frame__body)'],
  'the steps of a subagent': ['.nk-opens__all', '.nk-opens > div:has(> .nk-opens__in)'],
  'one long step': ['.nk-step__all', '.nk-step__words'],
  'the task of a subagent': ['.nk-task__all', '.nk-task__text'],
  'a folder': ['.nk-tree__chev', '.nk-tree [role=none] > div:has(> [role=group])'],
  'a call of a model': ['.nk-call__all', '.nk-call > div:has(> .nk-call__in)'],
  'a long text': ['.nk-more', '.nk-cut__text'],
  'a note from somebody else': ['.nk-more', '.nk-note__text'],
  'long code': ['.nk-code__more', '.nk-code__scroll'],
  'long code whose lines break': ['.nk-code__more', '.nk-code__scroll'],
  'a long diff': ['.nk-code__more', '.nk-code__scroll'],
  'a diff with folded lines': ['.nk-code__more', '.nk-code__scroll'],
};
type OnPage = { show: (name: string, inside: boolean) => Promise<void>; change: (name: string) => void };
/** `inside` is a box that scrolls, as in an app. Otherwise the page does. */
const show = async (name: string, inside = false): Promise<void> => {
  await page.evaluate(([one, box]) => void (globalThis as unknown as OnPage).show(one, box), [name, inside] as const);
  await page.clock.runFor(100);
  await scrollBy(1100 - (await scrollBy(0)));
};
/** Scrolls so far, and says where it is then. */
const scrollBy = (by: number): Promise<number> =>
  page.evaluate((far) => {
    const box = document.getElementById('scroller')!;
    const scrolls = box.style.overflowY ? box : document.scrollingElement!;
    scrolls.scrollTop += far;
    return scrolls.scrollTop;
  }, by);
/** How high it is, or nothing while it does not exist. */
const high = (box: string): Promise<number> => page.evaluate((one) => document.querySelector(one)?.getBoundingClientRect().height ?? 0, box);
const click = (button: string): Promise<void> => page.evaluate((one) => document.querySelector<HTMLElement>(one)!.click(), button);
/** How high the whole message is in each picture, until it stands still for ten of them. Nothing in it may jump, whatever gets higher. */
async function pictures(box = '.nk-msg__bubble'): Promise<number[]> {
  const all = [await high(box)];
  for (let still = 0; still < 10 && all.length < 120; ) {
    await page.clock.runFor(16);
    all.push(await high(box));
    still = all.at(-1) === all.at(-2) ? still + 1 : 0;
  }
  return all;
}
/** The largest way between two pictures, as a part of the whole way. */
const largestStep = (heights: number[]): number => Math.max(...heights.slice(1).map((height, i) => Math.abs(height - heights[i]!))) / Math.abs(heights.at(-1)! - heights[0]!);

test.each(Object.entries(PARTS))('%s unfolds, and folds up again', async (name, [button, box]) => {
  await show(name);
  const closed = await high('.nk-msg__bubble');
  await click(button);
  const opens = await pictures();
  expect(opens.at(-1)!).toBeGreaterThan(closed + 60);
  expect(opens).toEqual([...opens].sort((a, b) => a - b));
  // Its first picture is hardly more than what was there, and nothing jumps.
  expect(opens[0]! - closed).toBeLessThan(2);
  expect(largestStep(opens)).toBeLessThan(0.25);
  const style = () => page.evaluate((one) => document.querySelector<HTMLElement>(one)?.style.cssText.replace(/display: flow-root;|--nk-note-high: \S+;/, ''), box);
  expect(await style()).toBe('');

  await click(button);
  const closes = await pictures();
  expect(closes).toEqual([...closes].sort((a, b) => b - a));
  expect([Math.abs(closes[0]! - opens.at(-1)!) < 1, Math.abs(closes.at(-1)! - closed) < 1]).toEqual([true, true]);
  expect(largestStep(closes)).toBeLessThan(0.25);
  // What is still there has no height of its own any more, and long lines can be scrolled again.
  expect((await style()) || '').toBe('');
});

test('whoever changes his mind sees it turn around', async () => {
  const [button, box] = PARTS['thinking']!;
  await show('thinking');
  await click(button);
  for (let i = 0; i < 5; i++) await page.clock.runFor(16);
  const before = await high(box);
  await click(button);
  const after = await pictures(box);
  expect([before > 20, Math.abs(after[0]! - before) < 1, after.at(-1)]).toEqual([true, true, 0]);
  // It has a speed, so it goes on a little before it turns.
  expect(Math.max(...after) - before).toBeLessThan(40);
});

test('what has not unfolded yet never lies over what stands below it', async () => {
  const [button, box] = PARTS['the card of a tool']!;
  await show('the card of a tool');
  await click(button);
  for (let i = 0; i < 4; i++) await page.clock.runFor(16);
  const over = await page.evaluate((one) => {
    const [all, there] = [document.querySelector<HTMLElement>(one)!, document.querySelector(one)!.getBoundingClientRect()];
    return [all.scrollHeight - there.height > 100, all.contains(document.elementFromPoint(there.left + 40, there.bottom + 40))];
  }, box);
  expect(over).toEqual([true, false]);
  await pictures(box);
});

test('nobody can click on something that goes away, and then it does not exist any more', async () => {
  const [button, box] = PARTS['the card of a tool']!;
  await show('the card of a tool');
  await click(button);
  await pictures(box);
  await click(button);
  await page.clock.runFor(16);
  const there = () => page.evaluate((one) => document.querySelector<HTMLElement>(one)?.inert, box);
  expect(await there()).toBe(true);
  await pictures(box);
  expect(await there()).toBeUndefined();
});

test('when there is nothing to open any more, it is gone at once', async () => {
  const [button, box] = PARTS['the card of a tool']!;
  await show('the card of a tool');
  await click(button);
  await pictures(box);
  await page.evaluate(() => (globalThis as unknown as OnPage).change('a card with nothing in it'));
  expect(await high(box)).toBe(0);
});

test('with its beginning in view, the page stays where it is', async () => {
  const [button, box] = PARTS['a long text']!;
  await show('a long text');
  await click(button);
  await pictures(box);
  const before = await scrollBy(-20);
  await click(button);
  await pictures(box);
  expect(await scrollBy(0)).toBe(before);
});

test.each([
  ['long code', 500, false],
  ['a long diff', 500, false],
  ['a diff with folded lines', 500, false],
  ['a long text', 100, false],
  ['a note from somebody else', 120, false],
  ['long code', 500, true],
] as const)('%s: "Show less" stays below the mouse, and the beginning of it is in view then', async (name, place, inside) => {
  const [button, box] = PARTS[name]!;
  await show(name, inside);
  await click(button);
  await pictures(box);
  const at = (one: string) => page.evaluate((which) => document.querySelector(which)!.getBoundingClientRect().top, one);
  /** Puts the button there, closes it, and says where the button is in each picture. */
  const closes = async (top: number): Promise<number[]> => {
    await scrollBy((await at(button)) - top);
    await click(button);
    const places = [top];
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(16);
      places.push(await at(button));
    }
    return places;
  };
  // Its beginning is out of view, and above the button there is room for all of the closed one.
  const stays = await closes(place);
  expect(Math.max(...stays.map((one) => Math.abs(one - place)))).toBeLessThan(1.5);
  await click(button);
  await pictures();
  // At the top of the window. It goes down only as far as it has to, and never jumps.
  const goes = await closes(20);
  // A page scrolls by whole pixels of the screen, so it can be less than one too far.
  expect(goes.slice(1).every((one, i) => one > goes[i]! - 1)).toBe(true);
  expect(largestStep(goes)).toBeLessThan(0.25);
  const top = await page.evaluate((one) => document.querySelector(one)!.parentElement!.getBoundingClientRect().top, box);
  expect(Math.abs(top - (inside ? 60 : 0) - 16)).toBeLessThan(2);
});

test('open from the beginning, it is simply there, and so it is for somebody who wants less motion', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const [button, box] = PARTS['thinking']!;
  await show('thinking');
  await click(button);
  const all = await high(box);
  expect([all > 100, new Set(await pictures(box)).size]).toEqual([true, 1]);
  await click(button);
  expect(await high(box)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});
