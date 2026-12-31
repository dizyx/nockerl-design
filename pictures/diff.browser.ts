// What only a browser can tell about a diff: where things are, what stays when it scrolls, and how long it takes.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Shown } from './diff';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('diff.tsx')));
afterAll(() => close());

type OnPage = { show: (width: number, props: Shown) => Promise<number>; resize: (width: number) => Promise<void>; copied: () => string[] };
const show = (width: number, props: Shown, on = page): Promise<number> => on.evaluate(([w, p]) => (globalThis as unknown as OnPage).show(w, p), [width, props] as const);
const resize = (width: number): Promise<void> => page.evaluate((to) => (globalThis as unknown as OnPage).resize(to), width);
const front = (at: number): Promise<string | null> => page.locator('.nk-code__row').nth(at).getAttribute('data-front');

const LINES = Array.from({ length: 30 }, (_, i) => `const value${i + 1} = compute(${i + 1}, "a text that is long enough to go beyond the box on a phone");`);
const BEFORE = LINES.join('\n');
const AFTER = LINES.map((line, i) => (i === 14 ? line.replace('compute', 'calculate') : line)).join('\n');

test('from 640 pixels on there is room for two halves, each with its own number', async () => {
  // The page has 16 at both sides.
  await show(639 + 32, { before: BEFORE, after: AFTER, view: 'split' });
  expect([await page.locator('.nk-diff__pair').count(), await front(0)]).toEqual([0, '12  12  ']);
  await resize(640 + 32);
  // Seven lines, and "Before" and "After" above them.
  expect([await page.locator('.nk-diff__pair').count(), await front(0)]).toEqual([8, '12  ']);
});

test.each([300, 1000])('both numbers stand in front of a line, with a thin line between them, also where a line breaks: %d wide', async (width) => {
  for (const wrap of [false, true]) {
    await show(width, { before: BEFORE, after: AFTER, wrap });
    expect([await front(0), await front(3), await front(4)]).toEqual(['12  12  ', '15     -', '    15 +']);
    const look = await page.evaluate(() => {
      const row = document.querySelector('.nk-code__row')!;
      const [front, box] = [getComputedStyle(row, '::before'), row.getBoundingClientRect()];
      const letter = parseFloat(getComputedStyle(row).fontSize) * 0.612;
      // 12 at the side, two digits, and one of the two letters between the numbers.
      return { at: (parseFloat(front.backgroundPositionX) - 12) / letter, high: [parseFloat(front.height), box.height], size: front.backgroundSize };
    });
    expect(look.at).toBeCloseTo(3, 0);
    expect(look.high[0]).toBeCloseTo(look.high[1]!, 0);
    expect(look.size).toBe('1px 100%');
  }
});

/** The check behind the name, how far it is from the last letter and from the middle of its line, and how much of the head is free beside it. */
const check = () =>
  page.evaluate(() => {
    const [name, sign, tools] = ['.nk-diff__file', '.nk-diff__check svg', '.nk-code__tools'].map((one) => document.querySelector(one)!.getBoundingClientRect());
    const letters = document.createRange();
    letters.selectNodeContents(document.querySelector('.nk-diff__file')!.firstChild!);
    const last = [...letters.getClientRects()].at(-1)!;
    const { height, right } = document.querySelector('.nk-code__name')!.getBoundingClientRect();
    return { behind: sign!.left - last.right, middle: (sign!.top + sign!.bottom - last.top - last.bottom) / 2, inside: right - sign!.right, free: sign!.top > tools!.bottom ? 99 : tools!.left - sign!.right, lines: height / 20, from: name!.left };
  });

test('the check stands behind the last letter of the name, or on the end of a name that fills its line, and moves nothing', async () => {
  const wrong: string[] = [];
  const seen = { lines: 0, onIt: 0, behindIt: 0 };
  for (const size of ['regular', 'slim'] as const) {
    for (const path of ['src/net/backoff.ts', 'packages/website/src/components/reconnect/BackoffWithJitter.test.tsx', 'Dockerfile']) {
      for (let width = 260; width < 760; width += 11) {
        await show(width, { path, size, language: 'typescript', before: 'a', after: 'b', opens: width % 2 === 0 });
        const before = await check();
        await page.locator('.nk-diff__file').click({ button: 'right', position: { x: 4, y: 8 } });
        await page.locator('.nk-diff__check.is-there').waitFor();
        const { behind, middle, inside, free, lines, from } = await check();
        const isOnIt = behind < 5.5;
        seen.lines = Math.max(seen.lines, lines);
        seen[isOnIt ? 'onIt' : 'behindIt'] += 1;
        const isRight = isOnIt ? Math.abs(inside) < 0.6 : behind < 7 && inside > -0.6;
        if (!isRight || Math.abs(middle) > 2 || free < 7.4 || lines % 1 !== 0 || lines !== before.lines || from !== before.from) wrong.push(`${path}, ${size} at ${width}: ${[behind, middle, inside, free, lines, before.lines].join(', ')}`);
      }
    }
  }
  expect(wrong).toEqual([]);
  expect([seen.lines > 2, seen.onIt > 5, seen.behindIt > 100]).toEqual([true, true, true]);
}, 90_000);

test('a finger hits 44 of height at the name, and the head is no higher for it. A band below it keeps all of its own', async () => {
  const phone = await open('diff.tsx', [], { hasTouch: true, isMobile: true, viewport: { width: 443, height: 860 } });
  try {
    /** So many pixels down from the edge of the box belong to the name, and to the band below it, in the middle of the name. */
    const hits = () =>
      phone.page.evaluate(() => {
        const [name, box] = ['.nk-diff__file', '.nk-diff'].map((one) => document.querySelector(one)!.getBoundingClientRect());
        const all = Array.from({ length: 80 }, (_, y) => document.elementFromPoint((name!.left + name!.right) / 2, box!.top + y)?.closest('.nk-diff__file, button.nk-diff__band')?.className ?? '');
        return { name: all.filter((one) => one.includes('file')).length, band: all.filter((one) => one.includes('band')).length, head: document.querySelector('.nk-code__head')!.getBoundingClientRect().height };
      });
    for (const [size, head] of [['regular', 33], ['slim', 24]] as const) {
      await show(420, { path: 'src/net/backoff.ts', size, before: 'a\nb\nc', after: 'a\nd\nc', opens: true }, phone.page);
      const alone = await hits();
      expect([size, alone.name >= 44, alone.name <= 48, alone.head]).toEqual([size, true, true, head]);
      // Lines without a change stand folded up right below the head.
      await show(420, { path: 'src/net/backoff.ts', size, showLineNumbers: false, before: BEFORE, after: AFTER, opens: true }, phone.page);
      const { name, band } = await hits();
      expect([size, name === head, band]).toEqual([size, true, await phone.page.evaluate(() => document.querySelector('button.nk-diff__band')!.getBoundingClientRect().height)]);
    }
  } finally {
    await phone.close();
  }
});

test('there is one thin line between two bands, and none at the edge of the box', async () => {
  await show(700, { before: BEFORE, after: AFTER });
  const lines = await page.evaluate(() => [...document.querySelectorAll('.nk-diff__band')].map((band) => [getComputedStyle(band).borderTopWidth, getComputedStyle(band).borderBottomWidth].join(' ')));
  // The place, what is folded up below it, and what is folded up at the end.
  expect(lines).toEqual(['0px 1px', '0px 1px', '1px 0px']);
});

test('when the code scrolls sideways, the numbers and the words of a band stay, and the band and the washes have no end', async () => {
  await show(400, { before: BEFORE, after: AFTER });
  const look = () =>
    page.evaluate(() => {
      const box = document.querySelector('.nk-code__scroll')!;
      const { left, width } = box.getBoundingClientRect();
      const at = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      /** Whether something reaches from one edge of the box to the other. */
      const across = (selector: string): boolean => at(selector).left <= left + 1 && at(selector).right >= left + width - 1;
      return { wide: box.scrollWidth > width + 200, band: across('.nk-diff__band'), wash: across('ins.nk-code__row'), words: Math.round(at('.nk-diff__words').left - left) };
    });
  const before = await look();
  expect(before).toMatchObject({ wide: true, band: true, wash: true, words: 0 });
  await page.evaluate(() => void (document.querySelector('.nk-code__scroll')!.scrollLeft = 200));
  expect(await look()).toEqual(before);
});

test('in a card long lines break beside their sign, and nobody has to scroll', async () => {
  const [before, after] = ['curl --silent --show-error https://nockerl.ai/docs - --output docs.html', 'curl --silent --show-error --fail https://nockerl.ai/docs - --output docs.html'];
  await show(300, { size: 'slim', before, after });
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-code__row')].map((row) => {
      const words = document.createRange();
      words.selectNodeContents(row);
      const all = [...words.getClientRects()].filter((box) => box.width > 0);
      const lines = [...new Set(all.map((box) => Math.round(box.top)))];
      // Where the words of each line begin, seen from the row. The sign stands before that.
      return { lines: lines.length, starts: lines.map((top) => Math.round(Math.min(...all.filter((box) => Math.round(box.top) === top).map((box) => box.left)) - row.getBoundingClientRect().left)) };
    }),
  );
  expect(rows.length).toBe(2);
  for (const { lines, starts } of rows) {
    expect(lines).toBeGreaterThan(1);
    expect(new Set(starts).size).toBe(1);
    expect(starts[0]!).toBeGreaterThan(10 + 7);
  }
  expect(await page.evaluate(() => document.querySelector('.nk-code__scroll')!.scrollWidth - document.querySelector('.nk-code__scroll')!.clientWidth)).toBe(0);
  // A hyphen stays with its word, as in the code box.
  expect(await page.locator('ins .nk-code__glue').allInnerTexts()).toContain('--f');
  // In the regular size they scroll, if nobody says otherwise.
  await show(300, { before, after });
  expect(await page.evaluate(() => document.querySelector('.nk-code__scroll')!.scrollWidth)).toBeGreaterThan(400);
  await show(300, { before, after, wrap: true });
  expect(await page.evaluate(() => document.querySelector('.nk-code__scroll')!.scrollWidth)).toBeLessThan(300);
});

test('side by side, both halves of a row are equally high, and nothing scrolls sideways', async () => {
  await show(700, { before: BEFORE, after: AFTER, view: 'split' });
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-diff__pair')].map((pair) => {
      const [left, right] = [...pair.children].map((half) => half.getBoundingClientRect());
      return { same: left!.top === right!.top && left!.height === right!.height, half: Math.round(left!.width - right!.width), high: Math.round(left!.height / 20) };
    }),
  );
  expect(rows.every((row) => row.same && Math.abs(row.half) <= 1)).toBe(true);
  // Long lines break here.
  expect(Math.max(...rows.map((row) => row.high))).toBeGreaterThan(1);
  expect(await page.evaluate(() => document.querySelector('.nk-code__scroll')!.scrollWidth - document.querySelector('.nk-code__scroll')!.clientWidth)).toBe(0);
});

test('what somebody selects is only the code', async () => {
  await show(700, { before: 'one\ntwo\nthree', after: 'one\n2\nthree' });
  const selected = await page.evaluate(() => {
    getSelection()!.selectAllChildren(document.querySelector('.nk-code__lines')!);
    return getSelection()!.toString();
  });
  expect(selected.trim().split(/\n+/)).toEqual(['one', 'two', '2', 'three']);
});

test('folded lines open where they are, with the keyboard, too', async () => {
  await show(700, { before: BEFORE, after: AFTER });
  const bands = page.locator('button.nk-diff__band');
  expect(await bands.count()).toBe(2);
  await bands.first().focus();
  await page.keyboard.press('Enter');
  expect([await bands.count(), await page.locator('.nk-code__row').count()]).toEqual([1, 19]);
  // The next stop is the band behind it, and not the first button of the page.
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe('Expand 12 unchanged lines');
});

test('5,000 lines are there at once, and only what is on the screen is drawn', async () => {
  const lines = Array.from({ length: 5000 }, (_, i) => (i % 9 ? `const value${i} = compute(${i * 7}, "${(i * 2654435761) % 4096}");` : ''));
  const texts = { 'every hundredth line': lines.map((line, i) => (i % 100 ? line : `${line} // new`)), 'every line': lines.map((line) => `${line} // new`) };
  for (const [name, after] of Object.entries(texts)) {
    const times: number[] = [];
    for (let i = 0; i < 3; i++) times.push(await show(800, { path: 'big.ts', before: lines.join('\n'), after: after.join('\n') }));
    // Below 100 on our own computers. A test runs on others, too, and beside other things.
    expect(Math.min(...times), name).toBeLessThan(400);
    expect(await page.locator('.nk-code__row').count(), name).toBeLessThan(name === 'every line' ? 400 : 2000);
  }
}, 30_000);
