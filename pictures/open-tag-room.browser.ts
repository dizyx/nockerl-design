// What only a browser can tell about the tag of an open box when room on the line is tight:
// the open tag never disappears, never touches a neighbor, shows its arrow only when there is
// room for it (with 8px free beside it), keeps its place and width without the arrow, and gains
// or loses the arrow when room changes while open. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import type { NockerlTodoItem } from '../packages/react/src/index';
import { change, click, count, drawn, each, hold, of, page, show, tags, TWO, useBox } from './box';
import type { Given } from './running';

useBox();

const FIVE: NockerlTodoItem[] = [
  { id: 'measure', label: 'Measure the bed at the wall', state: 'done' },
  { id: 'width', label: 'Look up how wide a rose gets', state: 'done' },
  { id: 'count', label: 'Find out how many fit', state: 'running' },
  { id: 'draw', label: 'Draw the three rows', state: 'pending' },
  { id: 'order', label: 'Write the order', state: 'pending' },
];

type TagSnap = {
  id: string;
  left: number;
  right: number;
  width: number;
  arrow: boolean;
  shown: string;
  canTap: boolean;
};

type LineSnap = {
  boxW: number;
  tags: TagSnap[];
  tight: string;
};

const snap = (): Promise<LineSnap> =>
  page.evaluate(() => {
    const line = document.querySelector<HTMLElement>('.nk-ci-line')!;
    const box = line.getBoundingClientRect();
    const list = [...line.querySelectorAll<HTMLElement>('.nk-ci-tag')]
      .filter((tag) => tag.getClientRects().length > 0 && getComputedStyle(tag).visibility !== 'hidden')
      .map((tag) => {
        const r = tag.getBoundingClientRect();
        const arrowEl = tag.querySelector<HTMLElement>('.nk-ci-tag__arrow');
        const arrow = !!arrowEl && getComputedStyle(arrowEl).display !== 'none' && Number(getComputedStyle(arrowEl).opacity) > 0.5;
        const words = tag.querySelector<HTMLElement>('.nk-ci-tag__words')!;
        const num = getComputedStyle(words, '::after').content;
        const shown = `${tag.innerText.replace(/\s+/g, ' ').trim()}${num === 'none' ? '' : ` ${num}`}`.trim();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          id: tag.dataset['tag']!,
          left: +(r.left - box.left).toFixed(1),
          right: +(r.right - box.left).toFixed(1),
          width: +r.width.toFixed(1),
          arrow,
          shown,
          canTap: !!hit && (hit === tag || tag.contains(hit)),
        };
      });
    return { boxW: +box.width.toFixed(1), tags: list, tight: line.dataset['tight'] ?? '' };
  });

/** Minimum gap between adjacent visible tags. */
const minGap = (list: TagSnap[]): number => {
  let least = Infinity;
  for (let i = 1; i < list.length; i++) least = Math.min(least, list[i]!.left - list[i - 1]!.right);
  return least;
};

/** How much spare room the line has beyond the 8px gap to its right neighbor (or the right inset). */
const spareRoom = (line: LineSnap): number => {
  const stop = line.tags.find((t) => t.id === 'stop');
  const leftTags = line.tags.filter((t) => t.id !== 'stop');
  const lastLeft = leftTags.at(-1);
  if (!lastLeft) return line.boxW;
  return stop ? stop.left - lastLeft.right - 8 : line.boxW - 34 - lastLeft.right;
};

const sets: [string, Given][] = [
  ['all four', { ...TWO, reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build' }] }],
  ['no question', { ...TWO, reply: 'runs', plan: { items: FIVE } }],
  ['no plan', { ...TWO, reply: 'runs', questions: [{ id: 'build' }] }],
  ['no running', { jobs: [], reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build' }] }],
  ['no stop', { ...TWO, plan: { items: FIVE }, questions: [{ id: 'build' }] }],
];

const WIDTHS = [443, 435, 427, 410, 360] as const;
const OPENERS = new Set(['question', 'plan', 'running']);

test.each([1, 1.3])('at 443, 435, 427, 410 and 360 with letters %dx: open tag stays, never touches, arrow only with room, closing restores', async (scale) => {
  const sheet = scale === 1 ? null : await page.addStyleTag({ content: `:root { --font-size-12: ${(12 * scale).toFixed(1)}px; }` });
  try {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 700 });
      for (const [name, given] of sets) {
        await show(given);
        if (given.questions?.length) {
          await click('question');
          await drawn();
        }
        const closed = await snap();
        const closedGap = minGap(closed.tags);
        const openers = closed.tags.filter((t) => OPENERS.has(t.id));

        for (const opener of openers) {
          const label = `scale=${scale} w=${width} ${name} tap=${opener.id}`;
          await click(opener.id);
          await drawn();
          const opened = await snap();
          const openTag = opened.tags.find((t) => t.id === opener.id);

          // 1. The tag for which the box is open is still there and can be tapped.
          expect(openTag !== undefined, `${label}: tag disappeared`).toBe(true);
          expect(openTag!.canTap, `${label}: tag cannot be tapped`).toBe(true);
          expect(await count(`.nk-ci-line__content[data-content="${opener.id}"]`), `${label}: box open`).toBe(1);

          // 2. No two tags are closer than 8 (or what the line had before the tap), and all stay inside the box.
          const allowedGap = Math.min(8, closedGap) - 0.5;
          for (let i = 1; i < opened.tags.length; i++) {
            const gap = opened.tags[i]!.left - opened.tags[i - 1]!.right;
            expect(gap, `${label}: ${opened.tags[i - 1]!.id}..${opened.tags[i]!.id} gap=${gap}`).toBeGreaterThanOrEqual(allowedGap);
          }
          expect(opened.tags.at(-1)!.right, `${label}: inside box`).toBeLessThanOrEqual(opened.boxW);

          // 3. No tag that was visible closed disappeared just because one opened.
          expect(opened.tags.map((t) => t.id), `${label}: same tags stay`).toEqual(closed.tags.map((t) => t.id));

          // 4. Arrow is there if and only if there is room for it.
          const spareClosed = spareRoom(closed);
          const runningWasCompact = !closed.tags.some((t) => t.id === 'running') || closed.tight === 'number';
          if (openTag!.arrow) {
            expect(minGap(opened.tags), `${label}: arrow keeps 8px gap`).toBeGreaterThanOrEqual(7.5);
            for (const before of closed.tags) {
              if (before.id === 'running' || before.id === opener.id) continue;
              const now = opened.tags.find((t) => t.id === before.id)!;
              expect(now.width, `${label}: ${before.id} did not shrink for arrow`).toBeGreaterThanOrEqual(before.width - 0.5);
            }
          } else {
            // Without room for the arrow, the tag keeps its exact place, width, and words.
            expect(
              [openTag!.left, openTag!.right, openTag!.width, openTag!.shown],
              `${label}: unchanged without arrow`,
            ).toEqual([opener.left, opener.right, opener.width, opener.shown]);
            // And there really was not room for the +23px arrow.
            if (runningWasCompact) {
              expect(spareClosed, `${label}: spare=${spareClosed} should be < 23`).toBeLessThan(23.5);
            }
          }

          // 5. Closing restores the exact same line as before.
          await click(opener.id);
          await drawn();
          const after = await snap();
          expect(after.tags.map(({ id, left, right, width: w, shown, arrow }) => ({ id, left, right, width: w, shown, arrow })), `${label}: restored`).toEqual(
            closed.tags.map(({ id, left, right, width: w, shown, arrow }) => ({ id, left, right, width: w, shown, arrow })),
          );
        }
      }
    }
  } finally {
    await sheet?.evaluate((el) => (el as Element).remove());
  }
}, 60_000);

test('resizing while open and Stop coming or going brings and removes the arrow, and keeps the open tag at 410 and 360', async () => {
  const allFour: Given = { ...TWO, reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build' }] };
  await page.setViewportSize({ width: 852, height: 700 });
  await show(allFour);
  await click('question');
  await click('running');
  await drawn();

  // Wide (open Fold): running has its arrow.
  const wide = await snap();
  expect(wide.tags.find((t) => t.id === 'running')?.arrow).toBe(true);

  // Fold closes to 443: running stays, loses its arrow, zero overlap.
  await page.setViewportSize({ width: 443, height: 700 });
  await drawn();
  const fold = await snap();
  expect(fold.tags.map((t) => t.id)).toEqual(['question', 'plan', 'running', 'stop']);
  expect(fold.tags.find((t) => t.id === 'running')!.arrow).toBe(false);
  expect(minGap(fold.tags)).toBeGreaterThanOrEqual(7.5);

  // Narrower (410 and 360): open running tag NEVER disappears; other tags give way.
  for (const w of [410, 360]) {
    await page.setViewportSize({ width: w, height: 700 });
    await drawn();
    const narrow = await snap();
    const run = narrow.tags.find((t) => t.id === 'running');
    expect(run !== undefined, `w=${w}: running stays`).toBe(true);
    expect(run!.canTap, `w=${w}: running tappable`).toBe(true);
    expect(minGap(narrow.tags), `w=${w}: gap >= 8`).toBeGreaterThanOrEqual(7.5);
  }

  // Back to 443, then Stop goes away: arrow comes!
  await page.setViewportSize({ width: 443, height: 700 });
  await drawn();
  expect((await snap()).tags.find((t) => t.id === 'running')!.arrow).toBe(false);
  const { reply: _reply, ...withoutStop } = allFour;
  await change(withoutStop);
  await drawn();
  expect((await snap()).tags.find((t) => t.id === 'running')!.arrow).toBe(true);
  // Stop comes back: arrow goes away again, zero overlap.
  await change(allFour);
  await drawn();
  const withStop = await snap();
  expect(withStop.tags.find((t) => t.id === 'running')!.arrow).toBe(false);
  expect(minGap(withStop.tags)).toBeGreaterThanOrEqual(7.5);
});

test('without room for the arrow at 443, nothing about the tag moves while opening or closing, apart from riding up', async () => {
  const allFour: Given = { ...TWO, reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build' }] };
  await page.setViewportSize({ width: 443, height: 700 });
  await show(allFour);
  await click('question');
  await drawn();

  for (const target of ['running', 'plan'] as const) {
    const before = of(target)(await tags());
    await hold();
    await click(target);
    const opening = await each(50, tags);
    for (const [i, frame] of opening.entries()) {
      const t = of(target)(frame);
      expect([+t.left.toFixed(1), +t.right.toFixed(1)], `${target} open frame ${i}`).toEqual([+before.left.toFixed(1), +before.right.toFixed(1)]);
      const stop = of('stop')(frame);
      const run = of('running')(frame);
      expect(stop.left - run.right, `${target} open frame ${i} gap`).toBeGreaterThanOrEqual(7.5);
    }
    await click(target);
    const closing = await each(50, tags);
    for (const [i, frame] of closing.entries()) {
      const t = of(target)(frame);
      expect([+t.left.toFixed(1), +t.right.toFixed(1)], `${target} close frame ${i}`).toEqual([+before.left.toFixed(1), +before.right.toFixed(1)]);
    }
    await page.clock.resume();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await drawn();
  }
});

const LONG = 'The delivery of the roses did not arrive, and nobody at the shop picks up the phone today';

test('words that end with … anyway give the arrow a few of their letters, and so do the ones of a notice', async () => {
  const notice = { line: LONG, fullText: LONG, isError: true, goes: true };
  const sets: [string, 'notice' | 'running', Given][] = [
    ['a notice alone', 'notice', { jobs: [], notice }],
    ['a notice that just has room', 'notice', { jobs: [], notice: { ...notice, line: 'The delivery did not arrive' } }],
    ['a notice beside the others', 'notice', { ...TWO, reply: 'runs', notice: { ...notice, goes: false } }],
    ['what runs, without a number', 'running', { ...TWO, line: LONG, reply: 'runs' }],
  ];
  for (const width of [852, 443, 360])
    for (const [name, id, given] of sets) {
      const label = `w=${width} ${name}`;
      await page.setViewportSize({ width, height: 700 });
      await show(given);
      const closed = await snap();
      // The narrowest window in which the whole notice has room, and no arrow.
      if (name === 'a notice that just has room') {
        const spare = closed.boxW - 34 - closed.tags.at(-1)!.right;
        await page.setViewportSize({ width: Math.ceil(width - spare), height: 700 });
        await drawn();
      }
      const before = await snap();
      await page.evaluate((tag) => document.querySelector<HTMLElement>(`[data-tag="${tag}"]:not(div), [data-tag="${tag}"] .nk-ci-tag__all`)!.click(), id);
      await drawn();
      const opened = await snap();
      expect(opened.tags.find((tag) => tag.id === id)?.arrow, `${label}: arrow`).toBe(true);
      expect(opened.tags.map((tag) => tag.id), `${label}: nobody goes away`).toEqual(before.tags.map((tag) => tag.id));
      expect(opened.tags.length < 2 ? 8 : minGap(opened.tags), `${label}: gap`).toBeGreaterThanOrEqual(7.5);
      expect(opened.tags.at(-1)!.right, `${label}: inside`).toBeLessThanOrEqual(opened.boxW - 33.5);
      // The arrow stands in the place of the cross, and the words never run out of their tag.
      const { cross, runsOut } = await page.evaluate((id) => {
        const tag = document.querySelector<HTMLElement>(`[data-tag="${id}"]`)!;
        const [cross, text] = [tag.querySelector('.nk-ci-tag__cross'), tag.querySelector('.nk-ci-tag__text')!];
        return { cross: cross ? getComputedStyle(cross).display : 'none', runsOut: text.getBoundingClientRect().right - tag.getBoundingClientRect().right };
      }, id);
      expect(cross, `${label}: cross`).toBe('none');
      expect(runsOut, `${label}: inside of its tag`).toBeLessThan(0);
    }
});
