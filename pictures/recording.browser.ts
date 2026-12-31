// What only a browser can tell about the pill of a recording: that it is equally high in every phase, that it gets wider and narrower without a jump, and that
// a long error is not cut off. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { Given } from './recording';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('recording.tsx', [], { viewport: { width: 411, height: 700 } }));
  await page.evaluate(() => (globalThis as unknown as { ready: Promise<unknown> }).ready);
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
});
afterEach(async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.resume();
});

type OnPage = { show: (given: Given, isNew: boolean, inBox: boolean) => void; drawn: () => Promise<void> };
/** Another phase, or more of the same one. */
const show = (given: Given, isNew = false, inBox = false): Promise<void> => page.evaluate(([what, anew, box]) => (globalThis as unknown as OnPage).show(what, anew, box), [given, isNew, inBox] as const);
/** One that is there already. */
const begin = async (given: Given, inBox = false): Promise<void> => {
  await show(given, true, inBox);
  await page.evaluate(() => (globalThis as unknown as OnPage).drawn());
};
const look = () =>
  page.evaluate(() => {
    const [box, inside] = [document.querySelector('.nk-hud')!, document.querySelector('.nk-hud__in')!];
    const [pill, content] = [box.getBoundingClientRect(), box.querySelector('.nk-hud__content')!.getBoundingClientRect()];
    return {
      wide: pill.width,
      high: pill.height,
      /** Where the words begin, seen from the pill, and how much room they have. */
      from: content.left - pill.left,
      content: content.width,
      /** Whether one can point at something of it right beside the pill. */
      sticksOut: box.contains(document.elementFromPoint(pill.right + 1, pill.top + pill.height / 2)),
      style: [box, inside].map((one) => one.getAttribute('style') ?? '').join(''),
    };
  });
type Look = Awaited<ReturnType<typeof look>>;

/** Nobody sees less than half a pixel. */
const isSame = (one: number, other: number): boolean => Math.abs(one - other) < 0.5;

const LIVE = { elapsedLabel: '0:12', amplitudes: [0.02, 0.1, 0.5, 0.1, 0.02] };
const ALL: Given[] = [{ phase: 'recording', ...LIVE }, { phase: 'recording' }, { phase: 'paused', ...LIVE }, { phase: 'transcribing' }, { phase: 'result' }, { phase: 'result', pasted: false }, { phase: 'error', errorMessage: 'No microphone' }];
/** By then, every movement is over. */
const OVER = 600;

test('it is equally high in every phase, with and without its sign, and also with a button', async () => {
  const highs: Record<string, number[]> = {};
  for (const [name, more] of Object.entries<Given>({ 'with its sign': {}, without: { showBrand: false }, 'with a button': { cancels: true } })) {
    highs[name] = [];
    for (const one of ALL) {
      await begin({ ...one, ...more });
      highs[name].push((await look()).high);
    }
  }
  expect(Object.fromEntries(Object.entries(highs).map(([name, all]) => [name, [...new Set(all)]]))).toEqual({ 'with its sign': [42], without: [42], 'with a button': [50] });
});

test('what is in it stands in its middle, also with a button at its end', async () => {
  for (const direction of ['ltr', 'rtl'])
    for (const cancels of [false, true])
      for (const one of ALL) {
        await page.evaluate((dir) => void (document.documentElement.dir = dir), direction);
        await begin({ ...one, cancels });
        const [left, right] = await page.evaluate(() => {
          const pill = document.querySelector('.nk-hud')!.getBoundingClientRect();
          const all = document.createRange();
          all.selectNodeContents(document.querySelector('.nk-hud__cancel') ?? document.querySelector('.nk-hud__content')!);
          const [first, last] = [document.querySelector('.nk-hud__mark svg')!.getBoundingClientRect(), all.getBoundingClientRect()];
          return [Math.min(first.left, last.left) - pill.left, pill.right - Math.max(first.right, last.right)] as const;
        });
        // The button has an edge of 1 that nobody sees.
        expect(Math.abs(left - right), `${direction} ${one.phase} ${cancels}: ${left}, ${right}`).toBeLessThan(1.5);
      }
  await page.evaluate(() => void (document.documentElement.dir = 'ltr'));
});

/** Goes on from one picture of the screen to the next until it is over, and looks at each of them. None is more than `most` wider or narrower than the one before. */
async function moves(start: Look, end: Look, most: number): Promise<number[]> {
  const widths = [start.wide];
  let now = await look();
  for (let i = 0; i <= OVER / 16; i++) {
    // What stands in it has its place and all of its room already, and nothing of it sticks out.
    expect([Math.abs(now.wide - widths.at(-1)!) <= most, now.high, now.from, now.content, now.sticksOut]).toEqual([true, end.high, end.from, end.content, false]);
    widths.push(now.wide);
    await page.clock.runFor(16);
    now = await look();
  }
  expect(now).toEqual(end);
  return widths;
}

test('in another phase it gets as wide as that one needs, without a jump', async () => {
  for (const cancels of [false, true]) {
    for (const [from, to] of [[ALL[0]!, ALL[3]!], [ALL[3]!, ALL[4]!], [ALL[4]!, ALL[2]!], [ALL[2]!, ALL[0]!]] as const) {
      await begin({ ...to, cancels });
      const end = await look();
      await begin({ ...from, cancels });
      const start = await look();
      const way = end.wide - start.wide;
      expect(Math.abs(way)).toBeGreaterThan(5);
      await show({ ...to, cancels });
      const widths = await moves(start, end, Math.abs(way) / 6 + 0.5);
      // Never back again.
      expect(widths.filter((wide, i) => i > 0 && (wide - widths[i - 1]!) * Math.sign(way) < -0.5)).toEqual([]);
    }
  }
});

test('a phase that comes while it still moves goes on from there', async () => {
  // Further in the same direction, and back again.
  for (const [first, then, last] of [[ALL[4]!, ALL[3]!, ALL[2]!], [ALL[2]!, ALL[4]!, ALL[2]!]] as const) {
    await begin(last);
    const end = await look();
    await begin(first);
    await show(then);
    await page.clock.runFor(80);
    const between = await look();
    expect(isSame(between.wide, end.wide)).toBe(false);
    await show(last);
    await moves(between, end, 12);
  }
});

test('nothing moves while the seconds go on, and it moves for what comes later, like the bars, or a second digit for the minutes', async () => {
  await begin({ phase: 'recording' });
  let { wide } = await look();
  for (const more of [{ ...LIVE, elapsedLabel: '9:59' }, { ...LIVE, elapsedLabel: '10:00' }, { ...LIVE, elapsedLabel: '10:00', cancels: true }]) {
    await page.clock.runFor(16);
    await show({ phase: 'recording', ...more });
    const before = await look();
    await page.clock.runFor(OVER);
    const after = await look();
    expect([isSame(before.wide, wide), after.wide > wide + 5, after.style]).toEqual([true, true, '']);
    wide = after.wide;
  }
  await show({ phase: 'recording', elapsedLabel: '10:01', amplitudes: [1, 1, 1, 1, 1], cancels: true });
  expect([(await look()).wide, (await look()).style]).toEqual([wide, '']);
});

test('with less motion everything is there at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await begin(ALL[3]!);
  const end = await look();
  await begin(ALL[0]!);
  await show(ALL[3]!);
  expect(await look()).toEqual(end);
  await show(ALL[0]!);
  expect(await page.evaluate(() => document.querySelector('.nk-hud')!.getAnimations({ subtree: true }).length)).toBe(0);
});

test('a long error breaks and nothing of it is cut off, also above the message box and beside a button', async () => {
  const errorMessage = 'The microphone is not there any more. Is another app using it, or was the headset switched off in the middle of a sentence?';
  for (const [inBox, cancels] of [[false, false], [false, true], [true, true]] as const) {
    await begin({ phase: 'error', errorMessage, cancels }, inBox);
    const { wide, high } = await look();
    const words = await page.evaluate(() => {
      const all = document.createRange();
      all.selectNodeContents(document.querySelector('.nk-hud__end > span')!);
      const [text, pill] = [all.getBoundingClientRect(), document.querySelector('.nk-hud')!.getBoundingClientRect()];
      return [text.left > pill.left, text.right < pill.right, text.top > pill.top, text.bottom < pill.bottom];
    });
    expect([inBox, cancels, wide <= 411, high > 60, ...words]).toEqual([inBox, cancels, true, true, true, true, true, true]);
  }
});
