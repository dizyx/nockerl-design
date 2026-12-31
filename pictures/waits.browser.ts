// What only a browser can tell about a message that waits: where the focus is, what a second click hits, and whether every word has its room.
// `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

/** What the app says besides `waits`. */
interface More { waitsReason?: string; waitsUntil?: string; canGoBack?: boolean }
interface OfThePage { chosen: () => string[]; put: (next: { waits: string | undefined } & More) => void }
/** After a change, a click counts again from this moment on. */
const COUNTS_AGAIN = 600;

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('waits.tsx')));
afterAll(() => close());

const chosen = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OfThePage).chosen());
const put = (waits: string | undefined, more: More = {}): Promise<void> =>
  page.evaluate(([when, all]) => (globalThis as unknown as OfThePage).put({ waits: when, ...all }), [waits, more] as const);
const button = (name: string) => page.getByRole('button', { name });
/** Which button has the focus, or what else. */
const focused = (): Promise<string> => page.evaluate(() => (document.activeElement?.tagName === 'BUTTON' ? document.activeElement.textContent!.split(':')[0]! : document.activeElement!.tagName));

const selected = (): Promise<string> => page.evaluate(() => getSelection()!.toString());

beforeEach(async () => {
  await page.setViewportSize({ width: 850, height: 900 });
  await put('nextStep');
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    getSelection()!.removeAllRanges();
  });
  await page.waitForTimeout(COUNTS_AGAIN);
  await chosen();
});

test('with the keyboard, the focus stays at its place, and a second Enter takes the choice back', async () => {
  await button('Now').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  expect([await focused(), await chosen()]).toEqual(['Next step', ['whenDone']]);
  await page.waitForTimeout(COUNTS_AGAIN);
  await page.keyboard.press('Enter');
  expect([await focused(), await chosen()]).toEqual(['When done', ['nextStep']]);
});

test('a key that is held down chooses once', async () => {
  await button('When done').focus();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(40);
  }
  await page.keyboard.up('Enter');
  expect(await chosen()).toEqual(['whenDone']);
});

test('after "Now", the focus is on the message, with a ring around its bubble, and nothing scrolls', async () => {
  const ring = () => page.evaluate(() => ['.nk-msg', '.nk-msg__bubble'].map((one) => getComputedStyle(document.querySelector(one)!).outlineStyle));
  await button('Now').focus();
  // So that a key was the last thing that somebody has used.
  await page.keyboard.press('Shift');
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  expect([await focused(), await ring(), (await page.evaluate(() => scrollY)) - before]).toEqual(['ARTICLE', ['none', 'solid'], 0]);
  // It could not be done. The next Tab leads to the first button again.
  await put('nextStep', { waitsReason: 'subagents still work' });
  await page.keyboard.press('Tab');
  expect(await focused()).toBe('Now');
});

test('a double click chooses once, and whoever writes goes on writing', async () => {
  await page.getByRole('textbox').fill('');
  await page.getByRole('textbox').click();
  await page.keyboard.type('And ');
  await button('When done').dblclick();
  expect(await chosen()).toEqual(['whenDone']);
  await page.keyboard.type('then ');
  await page.waitForTimeout(COUNTS_AGAIN);
  // The buttons are gone when the second click comes. It neither takes the focus nor selects a word.
  await button('Now').dblclick();
  expect(await chosen()).toEqual(['now']);
  await page.keyboard.type('stop.');
  expect([await page.getByRole('textbox').inputValue(), await selected()]).toEqual(['And then stop.', '']);
});

test('a double click on "Take back" takes it back once, and selects nothing', async () => {
  await put('nextStep', { canGoBack: true });
  await page.waitForTimeout(COUNTS_AGAIN);
  await button('Take back').dblclick();
  expect([await chosen(), await selected(), await button('Take back').count()]).toEqual([['back'], '', 0]);
});

test('every click after that is a click like any other', async () => {
  await button('When done').click();
  await page.getByRole('textbox').click();
  expect(await focused()).toBe('INPUT');
  await page.waitForTimeout(COUNTS_AGAIN);
  await button('Next step').click();
  await page.getByText('Leave the login alone').dblclick();
  expect((await selected()).trim()).not.toBe('');
});

test('the dot pulses only until it is read', async () => {
  const moves = () => page.evaluate(() => document.querySelector('.nk-msg__dot')!.getAnimations().length);
  const seen: number[] = [];
  for (const when of ['nextStep', 'whenDone', 'now']) {
    await put(when);
    seen.push(await moves());
  }
  expect(seen).toEqual([0, 0, 1]);
});

// 160 is a narrow phone where everything is twice as large.
test.each([160, 320, 411, 850])('every word has its room in a window of %i', async (width) => {
  await page.setViewportSize({ width, height: 900 });
  const later = { waitsUntil: 'Sunday, 11 PM', canGoBack: true };
  for (const [when, more] of [['nextStep'], ['whenDone'], ['now'], ['nextStep', { waitsReason: 'subagents still work' }], ['whenDone', { canGoBack: true }], ['nextStep', later]] as const) {
    await put(when, more);
    const { rows, cut, over, broken, ends } = await page.evaluate(() => {
      const box = document.querySelector('.nk-msg')!.getBoundingClientRect();
      // What a finger hits is larger than what one sees, so the words are what counts here, without those that only a screen reader finds.
      const words = [...document.querySelectorAll('.nk-msg__status, .nk-msg__meta, .nk-msg__action')].flatMap((one) => {
        const texts = document.createTreeWalker(one, NodeFilter.SHOW_TEXT);
        const lines: DOMRect[] = [];
        while (texts.nextNode()) {
          if (texts.currentNode.parentElement!.closest('.nk-waits__said, style')) continue;
          const range = document.createRange();
          range.selectNode(texts.currentNode);
          lines.push(...range.getClientRects());
        }
        return lines;
      });
      const over = words.filter((a, i) => words.some((b, k) => k > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length;
      // The word of a button stays in one line.
      const broken = [...document.querySelectorAll('.nk-msg__action')].filter((one) => one.getBoundingClientRect().height > 24.5).length;
      const ends = new Map<number, number>();
      for (const { top, right } of words) ends.set(Math.round(top), Math.round(box.right - Math.max(right, box.right - (ends.get(Math.round(top)) ?? Infinity))));
      return { rows: ends.size, cut: words.filter((one) => one.left < box.left || one.right > box.right).length, over, broken, ends: [...new Set(ends.values())] };
    });
    expect([width, when, cut, over, broken]).toEqual([width, when, 0, 0, 0]);
    if (more) continue;
    // Every row ends at the right, below the corner of the bubble.
    expect([width, when, ...ends]).toEqual([width, when, 8]);
    if (width >= 411) expect([width, when, rows]).toEqual([width, when, 1]);
  }
});

test('with less motion, the dot stands still for "Now", too', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await put('now');
  expect(await page.evaluate(() => document.querySelector('.nk-msg__dot')!.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});
