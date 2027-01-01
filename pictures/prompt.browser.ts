// What only a browser can tell about a field for a prompt: that it keeps its height while somebody speaks, that the pill stands in its middle, that nothing
// lies on anything else, also with little room, and that it grows with the words and shows the last ones. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { Given } from './prompt';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('prompt.tsx', [], { viewport: { width: 900, height: 900 } }));
  await page.evaluate(() => (globalThis as unknown as { ready: Promise<unknown> }).ready);
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
});
afterEach(async () => {
  await page.evaluate(() => void (document.documentElement.dir = 'ltr'));
  await page.clock.resume();
});

type OnPage = { show: (given: Given, width?: number, isNew?: boolean) => void };
const show = (given: Given, width = 380, isNew = false): Promise<void> =>
  page.evaluate(([what, wide, anew]) => (globalThis as unknown as OnPage).show(what, wide, anew), [given, width, isNew] as const);
/** By then, every movement is over. */
const OVER = 700;
const begin = async (given: Given, width = 380): Promise<void> => {
  await show(given, width, true);
  await page.clock.runFor(OVER);
  // What the style sheets move has a clock of its own.
  await page.evaluate(() => document.getAnimations().forEach((one) => (one.effect?.getTiming().iterations === Infinity ? undefined : one.finish())));
};

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const look = () =>
  page.evaluate(() => {
    const boxOf = (what: string): Box | undefined => {
      const one = document.querySelector(what)?.getBoundingClientRect();
      return one && { left: one.left, right: one.right, top: one.top, bottom: one.bottom };
    };
    const field = document.querySelector('textarea')!;
    const pill = document.querySelector('.nk-hud');
    return {
      well: boxOf('.nk-area__well')!,
      field: boxOf('textarea')!,
      cancel: boxOf('.nk-area__row > .nk-btn:first-child'),
      again: boxOf('.nk-area__row > .nk-btn:last-child'),
      pill: boxOf('.nk-hud'),
      end: boxOf('.nk-area__end'),
      account: boxOf('.nk-area__with'),
      corner: boxOf('.nk-area__corner'),
      cross: boxOf('.nk-area__corner .nk-ico'),
      /** How much of its words is above and below what one sees of them. */
      above: field.scrollTop,
      below: field.scrollHeight - field.scrollTop - field.clientHeight,
      /** Something in the pill has no room. */
      isCut: pill ? pill.scrollWidth > pill.clientWidth + 1 : false,
    };
  });
const highOf = ({ top, bottom }: Box): number => bottom - top;
const middle = ({ left, right, top, bottom }: Box): [number, number] => [(left + right) / 2, (top + bottom) / 2];
const apart = (one: Box, other: Box): boolean => one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top;

const PHASES = ['recording', 'paused', 'transcribing', 'error'] as const;
const LINES = (many: number): string => Array.from({ length: many }, (_, i) => `Line ${i + 1}`).join('\n');

test('it keeps its height while somebody speaks, and the pill stands in the middle of the field. Only a long error makes it higher', async () => {
  for (const [text, high] of [['', 88], ['Water it', 88], [LINES(5), 176]] as const) {
    await begin({ text });
    expect([text, highOf((await look()).well)]).toEqual([text, high]);
    for (const phase of PHASES) {
      await begin({ text, phase, error: 'No sound' });
      const { well, field, pill, end } = await look();
      expect([text, phase, highOf(well)]).toEqual([text, phase, high]);
      expect(Math.abs(middle(pill!)[0] - middle(well)[0])).toBeLessThan(phase === 'error' ? 9 : 1);
      if (text) expect(pill!.top).toBeGreaterThanOrEqual(field.bottom);
      else expect(Math.abs(middle(pill!)[1] - middle(well)[1])).toBeLessThan(1);
      // The check stands on the line of the pill, and has the place of the microphone.
      if (end) expect(Math.abs(middle(end)[1] - middle(pill!)[1])).toBeLessThan(1.01);
      expect(end !== undefined).toBe(phase === 'recording' || phase === 'paused');
    }
  }
});

test('nothing lies on anything else and nothing is cut off, also with little room and from right to left', async () => {
  for (const dir of ['ltr', 'rtl'])
    for (const width of [230, 300, 341, 380, 860])
      for (const text of ['', LINES(2)])
        for (const phase of PHASES) {
          await page.evaluate((to) => void (document.documentElement.dir = to), dir);
          await begin({ text, phase, error: 'The microphone belongs to another app right now' }, width);
          const { well, field, cancel, again, pill, end, isCut } = await look();
          const name = [dir, width, text && 'words', phase].join(' ');
          const all = [cancel, again, pill, end, text ? field : undefined].filter((one) => one !== undefined);
          const lies = all.flatMap((one, i) => all.slice(i + 1).filter((other) => !apart(one, other)));
          const out = all.filter((one) => one.left < well.left || one.right > well.right || one.top < well.top || one.bottom > well.bottom);
          expect([name, lies, out, isCut]).toEqual([name, [], [], false]);
        }
});

test('with 40 lines it ends at the eighth and shows the last one, as soon as they are there', async () => {
  await begin({ text: 'Water it', phase: 'transcribing' });
  await show({ text: LINES(40) });
  await page.clock.runFor(OVER);
  const { well, field, above, below } = await look();
  expect([highOf(field), highOf(well), below]).toEqual([176, 242, 0]);
  expect(above).toBe(32 * 22);
});

test('it grows little by little with the words, and at once with what somebody types', async () => {
  await begin({ text: '', phase: 'transcribing' });
  await show({ text: LINES(6) });
  const highs: number[] = [];
  for (let i = 0; i < 45; i++) {
    highs.push(highOf((await look()).well));
    await page.clock.runFor(16);
  }
  const steps = highs.slice(1).map((one, i) => one - highs[i]!);
  expect([highs[0], highs.at(-1)]).toEqual([88, 88 + 5 * 22]);
  // The spring goes a hair too far. No step is larger than a third of the way.
  expect([Math.min(...steps) > -2, Math.max(...steps) < 37, steps.filter((one) => one > 0.5).length > 6]).toEqual([true, true, true]);
});

/** What has the keyboard after a click, and where the cursor of the field stands. */
interface Where {
  tag: string;
  name: string;
  /** Where the cursor is, and -1 when it is not the field. */
  from: number;
}
const holding = (): Promise<Where> =>
  page.evaluate(() => {
    const one = document.activeElement;
    const tag = one?.tagName ?? '';
    return {
      tag,
      // The page itself has no name of its own, only all of its words.
      name: tag === 'BODY' ? '' : (one?.getAttribute('aria-label') ?? one?.textContent?.trim() ?? ''),
      from: one instanceof HTMLTextAreaElement ? one.selectionStart : -1,
    };
  });
/** The cursor goes back to the first letter, so that its place behind the words is a place that a click went to. */
const home = (): Promise<void> => page.evaluate(() => void document.querySelector('textarea')?.setSelectionRange(0, 0));
const press = async ([x, y]: [number, number]): Promise<Where> => {
  await page.mouse.click(x, y);
  await page.clock.runFor(16);
  return holding();
};
const cursor = (): Promise<string> => page.evaluate(() => getComputedStyle(document.querySelector('.nk-area__well')!).cursor);

test('a click beside the words goes into the field, and what has a place of its own keeps it', async () => {
  const TEXT = 'Water it';
  const into: Where = { tag: 'TEXTAREA', name: 'What should it do?', from: TEXT.length };
  const nowhere: Where = { tag: 'BODY', name: '', from: -1 };
  await begin({ text: TEXT });
  const { well, account, end } = await look();
  // The lower line, between what the accessory holds and the microphone, and the thin space above the words.
  const line: [number, number] = [(account!.right + end!.left) / 2, (middle(account!)[1] + middle(end!)[1]) / 2];
  const above: [number, number] = [middle(well)[0], well.top + 4];
  const reads: unknown[] = [await cursor()];
  // It often stands in a window, and that can have the focus itself.
  await page.evaluate(() => void (document.getElementById('picture')!.tabIndex = -1));
  await home();
  reads.push(await press(line));
  await home();
  reads.push(await press(above));
  // The microphone, and what the accessory holds, are their own.
  reads.push(await press(middle(end!)));
  reads.push(await press(middle(account!)));
  await page.evaluate(() => document.getElementById('picture')!.removeAttribute('tabindex'));
  expect(reads).toEqual(['text', into, into, { tag: 'BUTTON', name: 'Voice input, What should it do?', from: -1 }, { tag: 'BUTTON', name: 'Personal 2', from: -1 }]);
  // While somebody speaks, a click beside the words does nothing to the field.
  await begin({ text: TEXT, phase: 'recording' });
  const speaking = await look();
  expect([await cursor(), await press(middle(speaking.pill!))]).toEqual(['auto', nowhere]);
  // What nobody can write in takes no click either.
  await begin({ text: TEXT, more: { disabled: true } });
  const off = await look();
  expect([await cursor(), await press([(off.account!.right + off.end!.left) / 2, (middle(off.account!)[1] + middle(off.end!)[1]) / 2])]).toEqual(['not-allowed', nowhere]);
  // A field without a microphone is as it was: it takes no click of its own.
  await begin({ text: TEXT, more: { onMic: undefined, accessory: undefined } });
  const plain = await look();
  expect([await cursor(), await press([middle(plain.well)[0], plain.well.top + 4])]).toEqual(['auto', nowhere]);
});

test('the pill goes away where it stood, also while the field grows with the words', async () => {
  const fade = async (was: string, to: Given, name: string): Promise<[string, boolean, number]> => {
    await begin({ text: was, phase: 'recording' });
    const stood = (await look()).pill!.top;
    await show(to);
    let far = 0;
    // Nine steps of 16 ms, through the 160 ms in which it goes away.
    for (let i = 0; i < 9; i++) {
      await page.clock.runFor(16);
      const pill = (await look()).pill;
      far = Math.max(far, pill ? Math.abs(pill.top - stood) : Infinity);
    }
    return [name, far < 1, Math.round(far)];
  };
  expect(await fade('', { text: LINES(6) }, 'words come')).toEqual(['words come', true, 0]);
  expect(await fade('', { text: '' }, 'cancelled')).toEqual(['cancelled', true, 0]);
  expect(await fade(LINES(2), { text: LINES(2) }, 'words were there')).toEqual(['words were there', true, 0]);
});

test('the words keep their width and their lines while somebody speaks, also with something in the corner', async () => {
  const TEXT = LINES(3);
  /** How wide the words are, and how high all of them stand. */
  const words = (): Promise<{ width: number; lines: number }> =>
    page.evaluate(() => {
      const field = document.querySelector('textarea')!;
      return { width: field.clientWidth, lines: field.scrollHeight };
    });
  await begin({ text: TEXT, hasCorner: true });
  const rest = await words();
  await begin({ text: TEXT, hasCorner: true, phase: 'recording' });
  expect(await words()).toEqual(rest);
  await begin({ text: TEXT, hasCorner: true, phase: 'transcribing' });
  expect(await words()).toEqual(rest);
});

/** How often the app heard the cross of the corner. */
const cornerClicks = (): Promise<number> => page.evaluate(() => (globalThis as unknown as { cornerClicks: () => number }).cornerClicks());

test('a click on the cross calls the app once, and the field does not get the focus', async () => {
  await begin({ text: 'Water it', hasCorner: true });
  const { cross } = await look();
  await home();
  const atTheMiddle = await press(middle(cross!));
  // Also on its lowest row, which is where the room of a finger around the microphone reaches.
  const atItsLowestRow = await press([middle(cross!)[0], cross!.bottom - 1]);
  // What has the keyboard is the cross itself, and not the field with its cursor at the first letter.
  const onTheCross: Where = { tag: 'BUTTON', name: 'Take it away', from: -1 };
  expect([await cornerClicks(), atTheMiddle, atItsLowestRow]).toEqual([2, onTheCross, onTheCross]);
});

/** How far the corner and the words stand from the inside of the edge that the layout calls its end, and the corner from the top. */
const atTheEdge = (): Promise<{ corner: number; high: number; words: number }> =>
  page.evaluate(() => {
    const well = document.querySelector('.nk-area__well')!;
    const style = getComputedStyle(well);
    const box = well.getBoundingClientRect();
    const isRtl = style.direction === 'rtl';
    const end = isRtl ? box.left + parseFloat(style.borderLeftWidth) : box.right - parseFloat(style.borderRightWidth);
    const of = (what: string): DOMRect => document.querySelector(what)!.getBoundingClientRect();
    const away = (one: DOMRect): number => Math.round(Math.abs((isRtl ? one.left : one.right) - end) * 100) / 100;
    return {
      corner: away(of('.nk-area__corner')),
      high: Math.round((of('.nk-area__corner').top - (box.top + parseFloat(style.borderTopWidth))) * 100) / 100,
      words: away(of('textarea')),
    };
  });

test('the corner stands on the edge of the field and the words end 40 before it, also from right to left', async () => {
  for (const dir of ['ltr', 'rtl']) {
    await page.evaluate((to) => void (document.documentElement.dir = to), dir);
    await begin({ text: 'Water it', hasCorner: true });
    expect([dir, await atTheEdge()]).toEqual([dir, { corner: 0, high: 0, words: 40 }]);
  }
});

test('a finger hits the microphone on 48, and it becomes the check', async () => {
  await begin({ hasAccount: false });
  const { end } = await look();
  const isIt = (x: number, y: number): Promise<boolean> => page.evaluate(([at, down]) => document.elementFromPoint(at, down)?.closest('.nk-area__end') != null, [x, y] as const);
  const [x, y] = middle(end!);
  expect([await isIt(x - 23, y), await isIt(x, y - 23), await isIt(x - 26, y)]).toEqual([true, true, false]);
  await page.evaluate(() => void ((globalThis as unknown as { was: Element | null }).was = document.querySelector('.nk-area__end')));
  await show({ phase: 'recording', hasAccount: false });
  expect(await page.evaluate(() => (globalThis as unknown as { was: Element | null }).was === document.querySelector('.nk-area__end[aria-label=Done]'))).toBe(true);
});

/** The sign over a long text at rest, and what it says. */
const restOver = (): Promise<{ text: string | null; clamp: string; high: number; cut: boolean; color: string } | undefined> =>
  page.evaluate(() => {
    const one = document.querySelector('.nk-area__rest');
    if (!one) return undefined;
    const style = getComputedStyle(one);
    return {
      text: one.textContent,
      clamp: style.webkitLineClamp,
      high: Math.round(one.getBoundingClientRect().height),
      cut: one.scrollHeight > one.clientHeight,
      color: getComputedStyle(document.querySelector('textarea')!).color,
    };
  });

test('at rest a long text shows its first two lines with a sign that there is more, and a short one is as before', async () => {
  const TEXT = LINES(6);
  await begin({ text: TEXT, restRows: 2, hasAccount: false });
  const six = await look();
  expect([highOf(six.field), six.above, await restOver()]).toEqual([
    44,
    0,
    { text: TEXT, clamp: '2', high: 44, cut: true, color: 'rgba(0, 0, 0, 0)' },
  ]);
  await begin({ text: 'Water it', restRows: 2, hasAccount: false });
  expect([highOf((await look()).field), await restOver()]).toEqual([22, undefined]);
  await begin({ text: 'Water it', hasAccount: false });
  expect(highOf((await look()).field)).toBe(22);
});

test('a click on the second line shows all six lines, keeps the top, and the cursor stays on that line', async () => {
  const TEXT = LINES(6);
  await begin({ text: TEXT, restRows: 2, hasAccount: false });
  const { field } = await look();
  await page.mouse.click(field.left + 12, field.top + 22 + 11);
  await page.clock.runFor(OVER);
  const after = await look();
  const where = await page.evaluate(() => {
    const one = document.querySelector('textarea')!;
    return {
      scrollTop: one.scrollTop,
      line: one.value.slice(0, one.selectionStart).split('\n').length,
      rest: document.querySelector('.nk-area__rest') !== null,
    };
  });
  expect([highOf(after.field), after.above, after.below, where]).toEqual([132, 0, 0, { scrollTop: 0, line: 2, rest: false }]);
});

test('a click moves no word: the first line is the same picture before and after', async () => {
  const text = `Water the tomatoes when it is warmer than 30 degrees outside, and open a window there\n${LINES(3)}`;
  for (const [dir, width, hasCorner] of [['ltr', 380, false], ['ltr', 300, true], ['rtl', 380, true]] as const) {
    await page.evaluate((to) => void (document.documentElement.dir = to), dir);
    await begin({ text, restRows: 2, hasAccount: false, hasCorner }, width);
    const { field } = await look();
    const line = (): Promise<Buffer> => page.screenshot({ clip: { x: field.left, y: field.top, width: field.right - field.left, height: 20 } });
    const before = await line();
    await page.mouse.click(field.left + 60, field.top + 33);
    await page.clock.runFor(OVER);
    expect([dir, width, (await line()).equals(before)]).toEqual([dir, width, true]);
  }
});

test('the focus on the microphone keeps it large, and when the focus leaves the field it rests again', async () => {
  await begin({ text: LINES(6), restRows: 2, hasAccount: false });
  const rest = await look();
  expect(highOf(rest.field)).toBe(44);
  await page.mouse.click(rest.field.left + 12, rest.field.top + 22 + 11);
  await page.clock.runFor(OVER);
  await page.keyboard.press('Tab');
  await page.clock.runFor(OVER);
  const held = await look();
  const on = await page.evaluate(() => ({ name: document.activeElement?.getAttribute('aria-label'), rest: document.querySelector('.nk-area__rest') !== null }));
  expect([highOf(held.field), on]).toEqual([132, { name: 'Voice input, What should it do?', rest: false }]);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.clock.runFor(OVER);
  const small = await look();
  expect([highOf(small.field), await restOver() !== undefined]).toEqual([44, true]);
});

test('on the way the height only goes one way and no picture jumps', async () => {
  await begin({ text: LINES(6), restRows: 2, hasAccount: false });
  const { field } = await look();
  /** How high the field is in every picture, from the beginning to the end of a movement. */
  const trace = async (move: () => Promise<void>): Promise<number[]> => {
    await page.evaluate(() => {
      const one = document.querySelector('textarea')!;
      const seen: number[] = [];
      let on = true;
      const look = (): void => {
        seen.push(one.getBoundingClientRect().height);
        if (on) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      const store = globalThis as unknown as { seen: number[]; stop: () => void };
      store.seen = seen;
      store.stop = () => void (on = false);
    });
    await move();
    await page.clock.runFor(OVER);
    return page.evaluate(() => {
      const store = globalThis as unknown as { seen: number[]; stop: () => void };
      store.stop();
      return store.seen.map((one) => Math.round(one));
    });
  };
  const up = await trace(() => page.mouse.click(field.left + 12, field.top + 22 + 11));
  const down = await trace(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()));
  /** Where it began and ended, whether it left that range, and whether one picture jumped. */
  const path = (heights: number[], from: number, to: number): [number, number, boolean, boolean] => {
    const steps = heights.slice(1).map((one, i) => Math.abs(one - heights[i]!));
    return [heights[0]!, heights.at(-1)!, heights.some((one) => one < Math.min(from, to) || one > Math.max(from, to)), Math.max(...steps) > 40];
  };
  expect([path(up, 44, 132), path(down, 132, 44)]).toEqual([
    [44, 132, false, false],
    [132, 44, false, false],
  ]);
});

test('with less motion the next picture has the new height', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await begin({ text: LINES(6), restRows: 2, hasAccount: false });
    const { field } = await look();
    expect(highOf(field)).toBe(44);
    await page.mouse.click(field.left + 12, field.top + 22 + 11);
    await page.clock.runFor(16);
    const grown = await look();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.clock.runFor(16);
    const small = await look();
    expect([highOf(grown.field), highOf(small.field)]).toEqual([132, 44]);
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
});
