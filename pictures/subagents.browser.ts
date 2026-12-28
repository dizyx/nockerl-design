// What only a browser can tell about the cards for subagents: what has no room, and where things are. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';
import type { Card } from './subagents';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('subagents.tsx')));
afterAll(() => close());

type OnPage = { show: (cards: Card[], group: boolean) => Promise<number>; drawn: () => Promise<void>; stopped: () => number };
/** A folded Fold, and a big window. */
const [NARROW, WIDE] = [411, 1680];
const show = async (width: number, cards: Card[], group = true): Promise<number> => {
  await page.setViewportSize({ width, height: 900 });
  return page.evaluate(([c, g]) => (globalThis as unknown as OnPage).show(c, g), [cards, group] as const);
};
const resize = async (width: number): Promise<void> => {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => (globalThis as unknown as OnPage).drawn());
};
const count = (selector: string): Promise<number> => page.locator(selector).count();

const LONG = 'The theme already has a safe way to write, so I can use the same one here, and nothing else has to change for it.';
const CARD: Card = { title: 'Find all uses of the storage', type: 'code-explore', model: 'coder-small', place: 'openrouter (not local)', placeDiffers: true, status: 'done', time: '20m 5s', tokens: '128.4k tok' };

test('a step that has no room opens in full with a click, and with room there is nothing to click', async () => {
  await show(NARROW, [{ ...CARD, latest: [{ kind: 'thought', text: LONG }, { kind: 'tool', name: 'bash', line: 'bun test' }] }]);
  // Only the long one is a button.
  expect(await count('.nk-step__all')).toBe(1);
  const words = page.locator('.nk-step__words').first();
  const hidden = () => words.evaluate((text) => text.scrollWidth - text.clientWidth);
  expect(await hidden()).toBeGreaterThan(20);
  await page.locator('.nk-step__all').click();
  expect([await hidden(), await words.innerText()]).toEqual([0, LONG]);
  await page.locator('.nk-step__all').click();
  expect(await hidden()).toBeGreaterThan(20);
  await resize(WIDE);
  expect([await count('.nk-step__all'), await hidden()]).toEqual([0, 0]);
});

test('in the opened list every step stands there in full', async () => {
  await show(NARROW, [{ ...CARD, steps: [{ kind: 'thought', text: LONG }, { kind: 'tool', name: 'bash', line: 'cd site\nbun run build' }] }]);
  await page.locator('.nk-opens__all').click();
  expect([await count('.nk-step__all'), await page.locator('.nk-step__words').allInnerTexts()]).toEqual([0, [LONG, 'bash cd site\nbun run build']]);
});

test('on a folded Fold nobody has to scroll sideways to read what a tool was given and what came back', async () => {
  await show(NARROW, [{ ...CARD, tools: [{ name: 'grep', input: `{ "pattern": "${'a'.repeat(90)}" }`, result: 'src/lib/theme.ts:12:  localStorage.setItem(KEY, theme); // the only place that writes it' }] }]);
  await page.locator('.nk-opens__all').click();
  expect(await page.locator('.nk-code__scroll').evaluateAll((boxes) => boxes.map((box) => box.scrollWidth - box.clientWidth))).toEqual([0, 0]);
});

test('a long result shows two lines, and all of it after a click', async () => {
  await show(NARROW, [{ ...CARD, result: `${LONG} ${LONG}` }]);
  const high = () => page.locator('.nk-cut__text').evaluate((text) => Math.round(text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)));
  expect([await high(), await page.locator('.nk-cut__more').innerText()]).toEqual([2, 'Show the whole result']);
  await page.locator('.nk-cut__more').click();
  expect([await high(), await page.locator('.nk-cut__more').innerText()]).toEqual([await high(), 'Show less']);
  expect(await high()).toBeGreaterThan(2);
});

/** Every text in something that is cut off, or that stands outside of it. */
const lost = (selector: string): Promise<string[]> =>
  page.evaluate((one) => {
    const card = [...document.querySelectorAll(one)].at(-1)!;
    const { left, right } = card.getBoundingClientRect();
    const words = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('style, .nk-sub__said, .nk-head__said, .nk-call__said') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    const out: string[] = [];
    while (words.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(words.currentNode);
      for (const row of range.getClientRects()) if (row.left < left || row.right > right) out.push(words.currentNode.textContent!);
      const box = words.currentNode.parentElement!;
      if (getComputedStyle(box).textOverflow === 'ellipsis' && box.scrollWidth > box.clientWidth) out.push(`cut off: ${words.currentNode.textContent}`);
    }
    return out;
  }, selector);

test.each([true, false])('on a folded Fold nothing of the first rows is cut off, and nothing sticks out (in a group: %p)', async (group) => {
  await show(NARROW, [{ ...CARD, id: 'b41c7d20', model: 'a'.repeat(70), stops: true, status: 'running' }], group);
  expect(await lost('.nk-sub')).toEqual([]);
});

test('on a folded Fold everything of a model call can be read', async () => {
  await show(NARROW, [{ ...CARD, calls: [{ name: 'a'.repeat(50), line: 'openrouter · iteration 12', when: '12:03:00 PM', facts: 'first output 640ms · 8.4s · 12.1k in · 412 out · 2 tool calls: grep, read', error: 'The model server closed the connection.', status: 'failed', statusText: 'Error', children: 'All facts' }] }]);
  await page.locator('.nk-opens__all').click();
  expect(await lost('.nk-call')).toEqual([]);
  // The whole upper part opens it, also below the words.
  const { x, y, width, height } = (await page.locator('.nk-call').boundingBox())!;
  await page.mouse.click(x + width - 4, y + height - 4);
  expect(await page.locator('.nk-call__in').innerText()).toBe('All facts');
});

test('without room, tokens, status and Stop go below the type, the model and the place', async () => {
  const at = () => page.evaluate(() => ['.nk-sub__who', '.nk-sub__end'].map((part) => document.querySelector(part)!.getBoundingClientRect()).map(({ top, bottom, left }) => ({ top, bottom, left })));
  await show(NARROW, [{ ...CARD, stops: true, status: 'running' }]);
  const [who, end] = await at();
  expect([end!.top >= who!.bottom, end!.left]).toEqual([true, who!.left]);
  await resize(WIDE);
  const [first, last] = await at();
  expect(last!.top).toBeLessThan(first!.bottom);
});

test('two clicks on Stop never stop anything, wherever they are', async () => {
  for (const place of [0.05, 0.25, 0.5, 0.95]) {
    await show(WIDE, [{ ...CARD, status: 'running', stops: true }]);
    const { x, y, width, height } = (await page.locator('.nk-stop__button').boundingBox())!;
    await page.mouse.dblclick(x + width * place, y + height / 2);
    await page.evaluate(() => (globalThis as unknown as OnPage).drawn());
    expect(await page.evaluate(() => (globalThis as unknown as OnPage).stopped()), `at ${place}`).toBe(0);
  }
  // Every one of the buttons can be hit within 24 by 24.
  await show(WIDE, [{ ...CARD, status: 'running', stops: true }]);
  await page.locator('.nk-stop__button').click();
  const hit = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-stop__button')].map((button) => {
      const box = button.getBoundingClientRect();
      const [middle, top] = [box.left + box.width / 2, box.top + box.height / 2 - 11.5];
      return document.elementFromPoint(middle, top) === button && document.elementFromPoint(middle, top + 23) === button && box.width >= 24;
    }),
  );
  expect(hit).toEqual([true, true]);
});

test('200 cards are there at once', async () => {
  const steps: Card['latest'] = [{ kind: 'tool', name: 'bash', line: 'bun test src/lib', status: 'failed' }, { kind: 'thought', text: LONG }, { kind: 'tool', name: 'bash', line: 'bun test src/search', status: 'running' }];
  const cards = Array.from({ length: 200 }, (_, i): Card => ({ ...CARD, title: `Find all uses of the storage ${i}`, latest: steps, steps, calls: [{ name: 'coder-small' }], result: LONG }));
  const times: number[] = [];
  for (let i = 0; i < 3; i++) times.push(await show(WIDE, cards));
  expect(Math.min(...times)).toBeLessThan(1500);
});
