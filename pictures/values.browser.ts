// What only a browser can tell about a list of facts: where the label stands, and what is cut off. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { NockerlKeyValueProps } from '../packages/react/src/index';
import { open } from './serve';
import type { Fact } from './values';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('values.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

type OnPage = { show: (width: number, items: Fact[], props?: Omit<NockerlKeyValueProps, 'items'>) => Promise<void>; resize: (width: number) => Promise<void> };
const show = (width: number, items: Fact[], props: Omit<NockerlKeyValueProps, 'items'> = {}): Promise<void> =>
  page.evaluate(([w, i, p]) => (globalThis as unknown as OnPage).show(w, i, p), [width, items, props] as const);
const resize = (width: number): Promise<void> => page.evaluate((to) => (globalThis as unknown as OnPage).resize(to), width);
/** The boxes of all facts, each with its label and its value. */
const boxes = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.nk-kv__fact')].map((fact) => {
      const [whole, label, value] = [fact, fact.querySelector('dt')!, fact.querySelector('dd')!].map((one) => one.getBoundingClientRect());
      return { top: Math.min(label!.top, value!.top), bottom: Math.max(label!.bottom, value!.bottom), above: label!.bottom <= value!.top, column: value!.left - whole!.left };
    }),
  );

const SENTENCE = 'Find all uses of the storage';
const PARAGRAPH = 'Find every place in the web app that reads or writes localStorage. Say for each one which key it uses, whether a full storage is caught, and what happens in a private window. Do not change anything. When you are done, give me a list with the file and the line.';
const PATH = '/home/patrick/projects/dashboard/packages/web/src/net/reconnect.ts';
const FACTS: Fact[] = [{ label: 'description', value: SENTENCE }, { label: 'file_path', value: PATH, mono: true }, { label: 'limit', value: 40 }];

test.each(['regular', 'compact'] as const)('the label stands beside its value, and above it when the list is narrower than 360: %s', async (size) => {
  await show(360, FACTS, { size });
  // Every value begins in the same column.
  // In a card it is behind the widest label.
  const label = await page.evaluate(() => {
    const words = document.createRange();
    return Math.max(...[...document.querySelectorAll('dt')].map((one) => (words.selectNodeContents(one), words.getBoundingClientRect().width)));
  });
  for (const width of [360, 1000]) {
    await resize(width);
    const column = size === 'compact' ? label + 16 : 16 + 112 + 16;
    expect((await boxes()).map((fact) => [fact.above, Math.abs(fact.column - column) < 1])).toEqual(FACTS.map(() => [false, true]));
  }
  await resize(359);
  expect((await boxes()).map((fact) => fact.above)).toEqual([true, true, true]);
  for (const [layout, above] of [['aligned', false], ['stacked', true]] as const) {
    for (const width of [300, 700]) {
      await show(width, FACTS, { size, layout });
      expect((await boxes()).map((fact) => fact.above)).toEqual([above, above, above]);
    }
  }
});

test('above its value, a label is a small heading in capitals. In a card it stays as it is, because there it is the name of a field', async () => {
  const label = () => page.evaluate(() => ((look) => `${look.fontSize} ${look.textTransform}`)(getComputedStyle(document.querySelector('dt')!)));
  for (const [size, layout, width, look] of [
    ['regular', 'auto', 360, '12px none'],
    ['regular', 'auto', 359, '10px uppercase'],
    ['regular', 'stacked', 700, '10px uppercase'],
    ['regular', 'aligned', 300, '12px none'],
    ['compact', 'auto', 300, '12px none'],
    ['compact', 'stacked', 700, '12px none'],
  ] as const) {
    await show(width, FACTS, { size, layout });
    expect(await label(), `${size} ${layout} ${width}`).toBe(look);
  }
});

test('in a card there are 4 between two facts, and 8 when the labels stand above and around a box', async () => {
  const gaps = async () => (await boxes()).map((fact, i, all) => (i ? fact.top - all[i - 1]!.bottom : 0)).slice(1);
  await show(500, FACTS, { size: 'compact' });
  expect(await gaps()).toEqual([4, 4]);
  await resize(300);
  expect(await gaps()).toEqual([8, 8]);
  await show(500, [FACTS[0]!, { label: 'script', value: 'cd site\nbun run build' }, FACTS[2]!, FACTS[2]!], { size: 'compact' });
  expect(await gaps()).toEqual([8, 8, 4]);
});

test('a text is cut only when there is a button that shows all of it', async () => {
  const look = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.nk-cut__text')].map((text) => ({
        hidden: text.scrollHeight > text.clientHeight + 1,
        lines: Math.round(text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)),
        button: text.nextElementSibling?.matches('button') ?? false,
      })),
    );
  await show(300, [{ label: 'prompt', value: PARAGRAPH }, { label: 'file_path', value: `${PATH}?${PATH}`, mono: true }, FACTS[0]!], { size: 'compact', maxLines: 3 });
  const wrong: string[] = [];
  let cut = 0;
  for (let width = 220; width < 1000; width += 13) {
    await resize(width);
    for (const { hidden, lines, button } of await look()) {
      if (hidden) cut++;
      if (hidden !== button || (button && lines !== 3)) wrong.push(`${width}: ${JSON.stringify({ hidden, lines, button })}`);
    }
  }
  expect(cut).toBeGreaterThan(20);
  expect(wrong).toEqual([]);
});

test('"Show all" shows everything, and "Show less" comes back to the beginning', async () => {
  await page.setViewportSize({ width: 600, height: 400 });
  await show(300, [{ label: 'prompt', value: Array(12).fill(PARAGRAPH).join(' ') }, ...Array<Fact>(40).fill(FACTS[0]!)], { size: 'compact' });
  const button = page.locator('.nk-more');
  expect([await button.innerText(), await button.getAttribute('aria-label')]).toEqual(['Show all', 'Show all: prompt']);
  await button.click();
  expect(await page.locator('.nk-cut__text').first().evaluate((text) => text.scrollHeight - text.clientHeight)).toBe(0);
  await button.scrollIntoViewIfNeeded();
  const top = () => page.locator('.nk-cut').first().evaluate((text) => text.getBoundingClientRect().top);
  expect(await top()).toBeLessThan(-400);
  await button.click();
  expect(await top()).toBeWithin(0, 100);
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('a value stands there as it is, with every space', async () => {
  const value = '    const   wait = 1000;';
  for (const mono of [false, true]) {
    await show(500, [{ label: 'old_string', value, mono }], { size: 'compact' });
    // What somebody sees, and not what is in the page.
    expect(await page.locator('.nk-cut__text').innerText()).toBe(value);
  }
});

test('letters that load late count, too', async () => {
  const prompt = [{ label: 'prompt', value: PARAGRAPH }];
  await show(500, prompt, { size: 'compact', maxLines: 99 });
  const lines = await page.locator('.nk-cut__text').evaluate((text) => text.clientHeight / parseFloat(getComputedStyle(text).lineHeight));
  // It just fits, so its box has the same height as one that is cut.
  await show(500, prompt, { size: 'compact', maxLines: lines });
  expect(await page.locator('.nk-more').count()).toBe(0);
  const wide = await page.addStyleTag({ content: '.nk-cut__text { letter-spacing: 3px; }' });
  await resize(500);
  expect(await page.locator('.nk-more').count()).toBe(1);
  await wide.evaluate((style) => (style as Element).remove());
});

test('the label stands on the line of its value: letters, code, a box, a badge, a link and a picture', async () => {
  await show(600, [FACTS[0]!, FACTS[1]!, { label: 'script', value: 'cd site\nbun run build' }, { label: 'Status', own: 'badge' }, { label: 'Repository', own: 'link' }, { label: 'Owner', own: 'avatar' }, { label: 'Ended' }]);
  /** The middle of the first line of words in something, without the letters of an avatar. */
  const off = await page.evaluate(() => {
    const middle = (box: Element): number => {
      const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('.nk-av, style') || !node.textContent!.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)).nextNode()!;
      const range = document.createRange();
      range.selectNodeContents(words);
      const { top, height } = range.getClientRects()[0]!;
      return top + height / 2;
    };
    return [...document.querySelectorAll('.nk-kv__fact')].map((fact) => Math.abs(middle(fact.querySelector('dt')!) - middle(fact.querySelector('dd')!)));
  });
  expect(off.length).toBe(7);
  expect(Math.max(...off)).toBeLessThanOrEqual(0.5);
});

test('nothing is wider than the list, however long a name, a path or a hash is', async () => {
  const hash = 'a1f9c34d8e2b'.repeat(12);
  const facts: Fact[] = [{ label: 'dangerouslyDisableSandboxForThisOneCommand', value: hash, mono: true }, { label: hash, value: hash }, { label: 'script', value: `${hash}\n${hash}` }, { label: 'file_path', value: PATH, mono: true }];
  /** Labels that reach into the values, and values that end behind the list. */
  const over = () =>
    page.evaluate(() => {
      const end = (of: Element): number => {
        const words = document.createRange();
        words.selectNodeContents(of);
        return Math.max(...[...words.getClientRects()].map((row) => row.right));
      };
      const list = document.querySelector('.nk-kv')!.getBoundingClientRect().right;
      return [...document.querySelectorAll('.nk-kv__fact')].flatMap((fact) => {
        const [label, value] = [fact.querySelector('dt')!, fact.querySelector('dd')!];
        return [...(end(label) > label.getBoundingClientRect().right + 0.5 ? [`label ${label.textContent}`] : []), ...(end(value.querySelector('.nk-cut__text') ?? value) > list ? [`value of ${label.textContent}`] : [])];
      });
    });
  for (const size of ['regular', 'compact'] as const) {
    for (const width of [240, 360, 700]) {
      await show(width, facts, { size });
      expect(await over()).toEqual([]);
    }
  }
});

test('a label in a card takes at most 96, and breaks between its words', async () => {
  await show(600, [{ label: 'dangerouslyDisableSandboxForThisOneCommand', value: 'true' }, FACTS[0]!], { size: 'compact' });
  const columns = (await boxes()).map((fact) => Math.round(fact.column));
  expect(columns).toEqual([96 + 16, 96 + 16]);
  // Where nothing gives it a width, a list is as wide as it needs to be for a label beside its value.
  expect(await page.locator('.nk-kv').evaluate((list) => ((list as HTMLElement).style.width = 'max-content', list.getBoundingClientRect().width))).toBe(360);
});

test('with a mouse, copy comes out under it and with the keyboard', async () => {
  await show(600, [{ label: 'Session', value: 'sess_3kPq9veL2mZ', mono: true }, { label: 'Model', value: 'Large 2.1' }]);
  const button = page.locator('.nk-kv__copy');
  const seen = async () => (await page.waitForTimeout(250), button.evaluate((one) => getComputedStyle(one).opacity));
  await page.locator('.nk-kv__fact').nth(1).hover();
  expect(await seen()).toBe('0');
  await page.locator('.nk-kv__fact').first().hover();
  expect(await seen()).toBe('1');
  await page.mouse.move(0, 700);
  expect(await seen()).toBe('0');
  await page.keyboard.press('Tab');
  expect(await seen()).toBe('1');
  // The check stays for its two seconds, also when the mouse goes on. Then the button goes, too.
  await page.context().grantPermissions(['clipboard-write']);
  await show(600, [{ label: 'Session', value: 'sess_3kPq9veL2mZ', mono: true }]);
  await button.click();
  await page.mouse.move(0, 700);
  expect(await seen()).toBe('1');
  await page.waitForSelector('.nk-kv__copy:not(.is-copied)', { state: 'attached' });
  expect(await seen()).toBe('0');
  // In a card there is none, unless somebody asks for it. Then it is always there.
  await show(600, [{ label: 'file_path', value: PATH, mono: true }, { label: 'prompt', value: PARAGRAPH }, { label: 'call', value: 'call-3', copyText: 'call-3' }], { size: 'compact' });
  expect([await button.count(), await button.getAttribute('aria-label'), await seen()]).toEqual([1, 'Copy call', '1']);
});

test('a finger has nothing to point with, so copy is always there', async () => {
  const { page: phone, close: done } = await open('values.tsx', [], { hasTouch: true, isMobile: true });
  await phone.evaluate((facts) => (globalThis as unknown as OnPage).show(400, facts), [{ label: 'Session', value: 'sess_3kPq9veL2mZ', mono: true }] as Fact[]);
  expect(await phone.locator('.nk-kv__copy').evaluate((one) => getComputedStyle(one).opacity)).toBe('1');
  await done();
});
