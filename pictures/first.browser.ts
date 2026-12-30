// What only a browser can tell about a reply that has nothing to say yet: where the line lies, that the peak costs nothing while it wanders, and that the box
// opens out of the line without a jump. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import type { Reply } from './first';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('first.tsx'));
  await page.evaluate(() => (globalThis as unknown as { ready: Promise<unknown> }).ready);
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.setViewportSize({ width: 411, height: 700 });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
});
afterEach(async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.resume();
});

const show = (reply: Reply, isNew = false): Promise<void> => page.evaluate(([what, anew]) => (globalThis as unknown as { show: (reply: Reply, isNew: boolean) => void }).show(what, anew), [reply, isNew] as const);
/** So long until the line with its peak stands there, and until the box is open. */
const [STANDS, OPEN] = [800, 500];
const waits = async (reply: Reply = {}): Promise<void> => {
  await show({ status: 'working', ...reply }, true);
  await page.clock.runFor(STANDS);
};

interface Look {
  /** The upper edge of the box and its height, as somebody sees it. */
  top: number;
  high: number;
  left: number;
  wide: number;
  /** Where the words below it stand, and the next message. */
  words: number;
  next: number;
  /** The upper edge of what stands above. */
  above: number;
  line: { left: number; wide: number; at: number; seen: number; peak: number; tip: number } | undefined;
  /** How much of the words in the box is hidden, and where the first thing in it stands, below the upper edge. */
  curtain: number;
  inside: { from: number; high: number } | undefined;
}
const look = (): Promise<Look> =>
  page.evaluate(() => {
    const [before, reply, after] = [...document.querySelectorAll('.nk-msg')] as [HTMLElement, HTMLElement, HTMLElement];
    const box = reply.querySelector('.nk-msg__bubble')!;
    const [at, view, strip] = [box.getBoundingClientRect(), reply.querySelector<HTMLElement>('.nk-first__view'), reply.querySelector('.nk-first__strip')];
    const frame = view?.getBoundingClientRect();
    const first = box.firstElementChild?.getBoundingClientRect();
    return {
      top: at.top,
      high: at.height,
      left: at.left,
      wide: at.width,
      words: reply.querySelector('.nk-msg__line')!.getBoundingClientRect().top,
      next: after.getBoundingClientRect().top,
      above: before.getBoundingClientRect().bottom,
      line: frame && { left: frame.left, wide: frame.width, at: frame.bottom - 0.75, seen: Number(view!.style.opacity), peak: strip!.getBoundingClientRect().left + 15, tip: frame.bottom - 1.5 - (globalThis as unknown as { peak: () => number }).peak() },
      curtain: box.hasAttribute('data-opens') ? Number(getComputedStyle(box, '::after').opacity) : 0,
      inside: first && { from: first.top - at.top, high: first.height },
    };
  });
/** How much of the line is cyan, from 0 to 1, as somebody sees it. */
async function cyan(): Promise<number> {
  const { left, wide, top } = await look();
  const { data, width } = PNG.sync.read(await page.screenshot({ clip: { x: left, y: top - 1, width: Math.round(wide), height: 2 } }));
  let seen = 0;
  // Of the two rows of pixels, one has more of the line.
  for (let x = 0; x < width; x++) if ([x, x + width].some((at) => data[at * 4 + 2]! - data[at * 4]! > 60)) seen++;
  return seen / width;
}
/** Goes on from one picture of the screen to the next. */
async function* each(howMany: number): AsyncGenerator<Look> {
  for (let i = 0; i < howMany; i++) {
    await page.clock.runFor(16);
    yield await look();
  }
}

test.each([411, 850, 1680])('nothing in it is no box, and the line is as wide as the box will be, in a window of %i', async (width) => {
  await page.setViewportSize({ width, height: 700 });
  for (const how of ['plain', 'prose', 'alone'] as const) {
    await waits({ how });
    const { top, high, words, line } = await look();
    expect([how, high, line!.at, words - top, line!.seen]).toEqual([how, 0, top, 7, 1]);
    await show({ status: 'working', words: 'Yes' });
    await page.clock.runFor(OPEN);
    const after = await look();
    expect([after.top, after.left, after.wide, after.high]).toEqual([top, line!.left, line!.wide, 46]);
    expect(after.wide).toBeCloseTo(Math.min(730, 0.92 * (width - 24)), 1);
  }
});

test('the line runs to the right, and then the peak rises out of it', async () => {
  await show({ status: 'working' }, true);
  const seen = async (): Promise<[run: number, high: number]> =>
    page.evaluate(() => {
      const view = document.querySelector<HTMLElement>('.nk-first__view')!;
      return [100 - Number(/inset\(\S+ ([\d.]+)%/.exec(view.style.clipPath)?.[1] ?? 0), (globalThis as unknown as { peak: () => number }).peak()];
    });
  const all: [number, number][] = [await seen()];
  for (let i = 0; i < 48; i++) {
    await page.clock.runFor(16);
    all.push(await seen());
    if (i === 13) expect(await cyan()).toBeWithin(0.45, 0.55);
  }
  expect(await cyan()).toBeGreaterThan(0.9);
  expect(all[0]![0]).toBe(0);
  for (const [i, [run, high]] of all.entries()) if (i > 0) expect([run >= all[i - 1]![0], high >= all[i - 1]![1] - 0.01]).toEqual([true, true]);
  // Half of the way after 0.225 seconds, when there is no peak yet.
  expect(all[14]![0]).toBeWithin(45, 55);
  expect(all[14]![1]).toBeLessThan(0.1);
  expect([all.at(-1)![0], Math.round(all.at(-1)![1] * 10) / 10]).toEqual([100, 11]);
});

test.each([411, 1680])('the peak goes from one end to the other, as calm in every window, in a window of %i', async (width) => {
  await page.setViewportSize({ width, height: 700 });
  await waits();
  const { line } = await look();
  const { ends, time, state } = await page.evaluate(() => {
    const strip = document.querySelector('.nk-first__strip')!;
    const [moves] = strip.getAnimations() as [Animation];
    const time = Number(moves.effect!.getTiming().duration);
    const [start, state] = [moves.currentTime, moves.playState];
    moves.pause();
    const ends = [0, time / 2, time].map((at) => {
      moves.currentTime = at;
      return strip.getBoundingClientRect().left + 15;
    });
    moves.currentTime = start;
    moves.play();
    return { ends, time, state };
  });
  expect(state).toBe('running');
  const [left, right] = [line!.left + 40, line!.left + line!.wide - 40];
  expect(ends.map((one) => Math.round(one * 10) / 10)).toEqual([left, (left + right) / 2, right].map((one) => Math.round(one * 10) / 10));
  expect(((right - left) / time) * 1000).toBeWithin(219, 221);
});

test('while it wanders, no code runs, and nothing is drawn anew', async () => {
  await waits();
  // Until the browser has told it how wide it is.
  await page.waitForTimeout(100);
  const [frames, changes, moved] = await page.evaluate(async () => {
    let [frames, changes] = [0, 0];
    const { requestAnimationFrame: next } = window;
    window.requestAnimationFrame = (run) => {
      frames++;
      return next(run);
    };
    const watch = new MutationObserver((all) => void (changes += all.length));
    watch.observe(document.getElementById('picture')!, { attributes: true, childList: true, characterData: true, subtree: true });
    Object.assign(globalThis, { seen: () => [frames, changes] });
    const moved = document.querySelector('.nk-first')!.getAnimations({ subtree: true }).flatMap((one) => (one.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame)));
    return [frames, changes, moved.filter((name) => !['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity'].includes(name))] as const;
  });
  expect([frames, changes, moved]).toEqual([0, 0, []]);
  await page.clock.runFor(5000);
  expect(await page.evaluate(() => (globalThis as unknown as { seen: () => number[] }).seen())).toEqual([0, 0]);
});

test('a message that the app draws anew while it waits does not begin anew', async () => {
  await waits();
  const { line } = await look();
  await show({ status: 'working' });
  expect([(await look()).line!.tip, (await look()).line!.seen, await cyan() > 0.9]).toEqual([line!.tip, 1, true]);
});

test('spaces are no word, also when a part draws them by itself', async () => {
  await waits({ how: 'alone' });
  const say = (words: string): Promise<void> => page.evaluate((what) => (globalThis as unknown as { say: (words: string) => void }).say(what), words);
  await say('\n');
  await page.clock.runFor(OPEN);
  expect([(await look()).high, (await look()).line!.seen]).toEqual([0, 1]);
  await say('\nYes');
  await page.clock.runFor(OPEN);
  expect([(await look()).high, (await look()).line]).toEqual([46, undefined]);
});

test.each(['plain', 'prose', 'alone', 'alone in prose', 'code'] as const)('with the first word, the box opens out of the line, and nothing jumps: %s', async (how) => {
  const isAlone = how === 'alone' || how === 'alone in prose';
  await show({ status: 'working', words: 'Yes, all of them.', how }, true);
  if (isAlone) {
    await page.evaluate(() => (globalThis as unknown as { say: (words: string) => void }).say('Yes, all of them.'));
    await page.clock.runFor(OPEN);
  }
  const end = await look();
  expect([end.line, end.words - end.top - end.high]).toEqual([undefined, 4]);

  await waits(how === 'code' ? {} : { how });
  const before = await look();
  if (isAlone) await page.evaluate(() => (globalThis as unknown as { say: (words: string) => void }).say('Yes, all of them.'));
  else await show({ status: 'working', words: 'Yes, all of them.', how });
  // The moment before the first picture. Nobody sees the words without their box.
  const first = await look();
  expect([first.high, first.curtain, first.line!.at, first.words]).toEqual([0, 1, before.line!.at, before.words]);
  let [last, least] = [first, 1];
  for await (const now of each(32)) {
    expect([now.top, now.high >= last.high, now.next >= last.next, now.next - last.next < end.high / 3 + 2]).toEqual([before.top, true, true, true]);
    // The words below go down with it.
    expect(now.words - now.top - now.high).toBeWithin(3.99, 9.01);
    // The peak sinks where it is. A browser stops it with its next picture.
    if (now.line) expect(Math.abs(now.line.peak - first.line!.peak)).toBeLessThan(5);
    if (now.high < end.high / 2) expect(now.curtain).toBe(1);
    // What is in it stands still, as soon as somebody can see it, and has its height from the beginning.
    if (now.curtain < 1) expect(now.inside).toEqual(end.inside);
    expect(now.inside?.high).toBe(end.inside?.high);
    // The line is above the box, and fades.
    if (now.high > 0 && now.high < 12) expect(await cyan()).toBeGreaterThan(0.9);
    if (now.line) least = now.curtain;
    last = now;
  }
  expect(last).toEqual(end);
  // By then, the words have come out from behind their curtain.
  expect(least).toBeLessThan(0.05);
  // It is a message like every other one.
  expect(await page.evaluate(() => [document.querySelectorAll('.nk-msg')[1]!, document.querySelectorAll('.nk-msg__bubble')[1]!].map((one) => one.getAttributeNames().join(' ')))).toEqual(['class aria-label', 'class']);
});

test('more words may come while it opens, and that takes no longer', async () => {
  await waits();
  await show({ status: 'working', words: 'Yes' });
  await page.clock.runFor(240);
  const words = 'Yes, all 48 of them. The slowest one is the test for the reconnect loop, it takes eleven seconds, because it really waits for so long.';
  await show({ status: 'working', words });
  await page.clock.runFor(OPEN - 240);
  const { high, line } = await look();
  expect([high, line]).toEqual([86, undefined]);
});

test('in a window that gets wider, the line is still as long as the box will be', async () => {
  await waits();
  await page.setViewportSize({ width: 700, height: 700 });
  await page.waitForFunction(() => parseFloat(document.querySelector<SVGElement>('.nk-first__strip')!.style.animationDuration) > 2);
  // On both sides of the peak it is as long as the whole box, so it reaches to both ends wherever the peak is.
  const { wide } = await look();
  expect(wide).toBeCloseTo(0.92 * 676, 1);
  expect(await page.evaluate(() => document.querySelector<SVGPathElement>('.nk-first__strip path')!.getBBox().width)).toBeCloseTo(2 * wide + 30, 0);
});

test('when the words go away again, the line is back, and nothing is left of the box', async () => {
  await waits();
  await show({ status: 'working', words: 'Yes' });
  await page.clock.runFor(300);
  await show({ status: 'working' });
  await page.clock.runFor(STANDS);
  const { high, line } = await look();
  expect([high, line!.seen, await page.evaluate(() => document.querySelectorAll('.nk-msg')[1]!.hasAttribute('style'))]).toEqual([0, 1, false]);
});

test('a reply that is on the page already has its box at once', async () => {
  await show({ status: 'working', words: 'Yes' }, true);
  const { high, line } = await look();
  expect([high, line]).toEqual([46, undefined]);
  // And so has every word after the first one.
  await show({ status: 'working', words: 'Yes, all of them' });
  expect((await look()).high).toBe(46);
});

test.each(['stopped', 'failed'] as const)('%s without a single word is no box, and the words below stay where they are', async (status) => {
  await waits();
  const before = await look();
  await show({ status });
  const seen: (number | undefined)[] = [];
  for await (const { high, words, next, line } of each(32)) {
    expect([high, words, next]).toEqual([0, before.words, before.next]);
    seen.push(line?.seen);
  }
  expect([seen[2]! > 0.9, seen.at(-1)]).toEqual([true, undefined]);
  // It is the same after a reload.
  await show({ status }, true);
  expect([(await look()).high, (await look()).words, (await look()).line]).toEqual([0, before.words, undefined]);
  // Somebody tries it again.
  await show({ status: 'working' });
  await page.clock.runFor(STANDS);
  expect((await look()).line!.seen).toBe(1);
});

test('while it waits for somebody, the line stays and its peak stands still, and after the answer both go on', async () => {
  await waits();
  const before = await look();
  await show({ status: 'needsAnswer' });
  const seen = new Set<string>();
  for await (const { high, words, next, line } of each(20)) seen.add(JSON.stringify([high, words, next, line!.seen, Math.round(line!.peak)]));
  const [only] = [...seen].map((one) => JSON.parse(one) as [number, number, number, number, number]);
  expect([seen.size, only!.slice(0, 4)]).toEqual([1, [0, before.words, before.next, 1]]);
  expect(await page.evaluate(() => document.querySelector('.nk-first__strip')!.getAnimations().map((one) => one.playState))).toEqual(['paused']);
  await show({ status: 'working' });
  expect(await page.evaluate(() => document.querySelector('.nk-first__strip')!.getAnimations().map((one) => one.playState))).toEqual(['running']);
  expect((await look()).line!.seen).toBe(1);
});

test('the first word comes before the line is there, and it still ends as every other one', async () => {
  const run = (): Promise<number> => page.evaluate(() => 100 - Number(/inset\(\S+ ([\d.]+)%/.exec(document.querySelector<HTMLElement>('.nk-first__view')!.style.clipPath)?.[1] ?? 0));
  await show({ status: 'working' }, true);
  await page.clock.runFor(120);
  const [soFar, before] = [await run(), await look()];
  expect(soFar).toBeWithin(5, 60);
  await show({ status: 'working', words: 'Yes' });
  // It goes on from where it is, only quicker.
  expect(await run()).toBe(soFar);
  let last = before;
  for await (const now of each(32)) {
    expect([now.high >= last.high, (now.line?.tip ?? 1000) >= before.line!.tip - 0.5]).toEqual([true, true]);
    last = now;
  }
  expect([last.high, last.line]).toEqual([46, undefined]);
});

test('the peak never reaches what stands above it, also not in a run of messages', async () => {
  for (const isInRun of [false, true]) {
    await waits({ isInRun });
    const { line, above, top } = await look();
    expect([isInRun, line!.tip > above + 1, top - line!.tip > 6]).toEqual([isInRun, true, true]);
  }
});

test('with less motion, the line stands still with its peak in the middle, and the box is there at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ status: 'working' }, true);
  const { line, top } = await look();
  expect([line!.peak, line!.seen, Math.round(top - line!.tip)]).toEqual([line!.left + line!.wide / 2, 1, 12]);
  expect(await page.evaluate(() => document.querySelector('.nk-first__strip')!.getAnimations().length)).toBe(0);
  await show({ status: 'working', words: 'Yes' });
  expect([(await look()).high, (await look()).line]).toEqual([46, undefined]);
});
