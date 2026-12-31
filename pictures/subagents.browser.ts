// What only a browser can tell about the cards for subagents: what has no room, and where things are. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';
import type { Card } from './subagents';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('subagents.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

type OnPage = { show: (cards: Card[], group: boolean) => Promise<number>; drawn: () => Promise<void>; stopped: () => number; clicked: string[] };
/** A narrow phone, and a big window. */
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

test('on a narrow phone nobody has to scroll sideways to read what a tool was given and what came back', async () => {
  await show(NARROW, [{ ...CARD, tools: [{ name: 'grep', input: `{ "pattern": "${'a'.repeat(90)}" }`, result: 'src/lib/theme.ts:12:  localStorage.setItem(KEY, theme); // the only place that writes it' }] }]);
  await page.locator('.nk-opens__all').click();
  expect(await page.locator('.nk-code__scroll').evaluateAll((boxes) => boxes.map((box) => box.scrollWidth - box.clientWidth))).toEqual([0, 0]);
});

/** How many lines of a result or a prompt can be seen. */
const lines = () => page.locator('.nk-cut__text').evaluate((text) => Math.round(text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)));

test('alone, a long result shows two lines, and a button below it all of them', async () => {
  await show(NARROW, [{ ...CARD, result: `${LONG} ${LONG}` }], false);
  expect([await lines(), await page.locator('.nk-more').innerText()]).toEqual([2, 'Show the whole result']);
  await page.locator('.nk-more').click();
  expect(await lines()).toBeGreaterThan(2);
  expect(await page.locator('.nk-more').innerText()).toBe('Show less');
});

test('there is a button exactly when something is hidden, also with paragraphs', async () => {
  const seen = () =>
    page.locator('.nk-cut').evaluate((cut) => {
      const text = cut.querySelector('.nk-cut__text')!;
      const [first, second] = [...text.querySelectorAll('p')].map((one) => one.getBoundingClientRect());
      return { hidden: text.scrollHeight - text.clientHeight, between: second ? Math.round(second.top - first!.bottom) : 0, button: cut.querySelector('button')?.textContent };
    });
  const [ONE, TWO] = ['Look for every use of the storage.', 'Change nothing.'];
  // Two lines with room between them are higher than two lines, and still all of it can be seen. A line break between them is no empty line.
  await show(WIDE, [{ ...CARD, paragraphs: [ONE, TWO] }], false);
  expect(await seen()).toEqual({ hidden: 0, between: 8, button: undefined });
  // As soon as the first one needs a second line, the last one is hidden.
  await resize(250);
  const { hidden, button } = await seen();
  expect([hidden > 1, button]).toEqual([true, 'Show the whole prompt']);
  await page.locator('.nk-cut button').click();
  expect(await seen()).toEqual({ hidden: 0, between: 8, button: 'Show less' });
  // With room for all of it again, there is nothing to close.
  await resize(WIDE);
  expect(await seen()).toEqual({ hidden: 0, between: 8, button: undefined });
  await show(WIDE, [{ ...CARD, paragraphs: [ONE, TWO, 'Then write a list.'] }], false);
  expect([(await seen()).hidden > 1, (await seen()).button]).toEqual([true, 'Show the whole prompt']);
  // The same words as a text keep their line breaks.
  await show(WIDE, [{ ...CARD, prompt: `${ONE}\n${TWO}` }], false);
  expect([await lines(), await seen()]).toEqual([2, { hidden: 0, between: 0, button: undefined }]);
});

test('in a group there is no button for it: a click on the text shows all of it, and "Show less" stands below then', async () => {
  await show(NARROW, [{ ...CARD, result: `${LONG} ${LONG}` }]);
  expect([await lines(), await count('.nk-more')]).toEqual([2, 0]);
  // The whole text can be hit, and the keyboard goes along.
  const { x, y, width, height } = (await page.locator('.nk-cut__text').boundingBox())!;
  await page.mouse.click(x + width - 2, y + height - 2);
  expect(await lines()).toBeGreaterThan(2);
  const here = () => page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent);
  expect(await here()).toBe('Show less');
  await page.keyboard.press('Enter');
  expect([await lines(), await count('.nk-more'), await here()]).toEqual([2, 0, 'Show the whole result']);
  await page.keyboard.press('Enter');
  expect(await lines()).toBeGreaterThan(2);
  // A short one has nothing to click on.
  await show(WIDE, [{ ...CARD, result: 'Two files write to the storage.' }]);
  expect(await count('.nk-cut button')).toBe(0);
});

/** Clicked since the page is there. */
const clicked = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).clicked);
/** The place of the first sign that copies in such a box: how far it ends before the lines do, how far it is from the middle of the first line, and whether it lies on a word. */
const signIn = (box: string, words?: string) =>
  page.evaluate(
    ([one, its]) => {
      const all = document.querySelector(one!)!;
      const [sign, line] = [all.querySelector('.nk-copies svg')!.getBoundingClientRect(), all.getBoundingClientRect()];
      const letters = document.createRange();
      letters.selectNodeContents(its ? all.querySelector(its)! : all.firstChild!);
      const rows = [...letters.getClientRects()].filter(({ width }) => width > 0);
      return { end: line.right - sign.right, middle: Math.abs(sign.top + sign.bottom - rows[0]!.top - rows[0]!.bottom) / 2 <= 0.5, free: rows.every(({ right, top, bottom }) => right <= sign.left || bottom <= sign.top || top >= sign.bottom) };
    },
    [box, words] as const,
  );

test('alone, the sign that copies stands in the row of the word, and nothing else moves for it', async () => {
  const card: Card = { ...CARD, prompt: `${LONG} ${LONG}`, result: LONG, error: 'No answer' };
  const parts = () => page.locator('.nk-sub__part').evaluateAll((all) => all.map((part) => [part.clientHeight, part.querySelector('.nk-cut__text')!.clientWidth, part.querySelectorAll('.nk-copies').length]));
  for (const width of [NARROW, WIDE]) {
    await show(width, [card], false);
    const before = await parts();
    await show(width, [{ ...card, copies: true }], false);
    expect(await parts()).toEqual(before.map(([high, wide]) => [high!, wide!, 1]));
    expect(await signIn('.nk-sub__name')).toEqual({ end: 0, middle: true, free: true });
  }
});

test('in a group, the sign that copies comes with the click that opens a text, and no word moves for it', async () => {
  /** Where the first two lines are. */
  const lines = () =>
    page.locator('.nk-sub__own').evaluate((text) => {
      const words = document.createRange();
      words.selectNodeContents(text);
      return [...words.getClientRects()].slice(0, 2).map(({ left, right, top }) => [left, right, top].map(Math.round));
    });
  await show(NARROW, [{ ...CARD, result: `${LONG} ${LONG}`, copies: true }]);
  const before = await lines();
  expect(await count('.nk-copies')).toBe(0);
  await page.locator('.nk-cut__all').click();
  expect([await lines(), await signIn('.nk-cut', '.nk-sub__own')]).toEqual([before, { end: 0, middle: true, free: true }]);
  const already = (await clicked()).length;
  await page.locator('.nk-copies').click();
  expect([(await clicked()).slice(already), await page.locator('.nk-more').innerText()]).toEqual([['result'], 'Show less']);
  await page.locator('.nk-more').click();
  expect([await lines(), await count('.nk-copies')]).toEqual([before, 0]);
  // A short one has nothing to open, and all of its words can be selected.
  await show(WIDE, [{ ...CARD, result: 'Two files write to the storage.', copies: true }]);
  expect(await count('.nk-copies')).toBe(0);
});

test('a step can be copied while it is open, and copying does not close it', async () => {
  const steps: Card['latest'] = [{ kind: 'said', text: LONG }, { kind: 'tool', name: 'bash', status: 'running', line: `bun test ${'src/lib/search '.repeat(6)}` }, { kind: 'task', text: LONG }];
  const long = ['.nk-step', '.nk-step:nth-child(2)', '.nk-task'];
  await show(NARROW, [{ ...CARD, latest: steps, copies: true }]);
  expect(await count('.nk-copies')).toBe(0);
  const already = (await clicked()).length;
  for (const one of long) {
    await page.locator(`${one} > button`).first().click();
    await page.locator(`${one} > .nk-copies`).click();
  }
  expect([(await clicked()).slice(already), await count('.nk-copies'), await count('[aria-expanded="true"]')]).toEqual([['said', 'tool', 'task'], 3, 3]);
  expect(await signIn(long[0]!, '.nk-step__words')).toEqual({ end: 0, middle: true, free: true });
  // The word "running" and the arrow of a task keep their places beside it.
  const at = (one: string) => page.locator(one).evaluate((box) => box.getBoundingClientRect()).then(({ left, right }) => [Math.round(left), Math.round(right)]);
  const [tool, word, sign, arrow] = [await at(`${long[1]} .nk-copies svg`), await at('.nk-step__word'), await at('.nk-task .nk-copies svg'), await at('.nk-task__arrow')];
  expect([tool[0]! - word[1]!, arrow[0]! - sign[1]!]).toEqual([13, 8]);
  // In the opened list each of them stands in full, and one line stays as high as it is.
  const short: Card['steps'] = [{ kind: 'thought', text: 'First the direct calls.' }];
  const high = () => page.locator('.nk-opens__in > .nk-step').evaluate((step) => step.getBoundingClientRect().height);
  await show(NARROW, [{ ...CARD, steps: short }]);
  await page.locator('.nk-opens__all').click();
  const before = await high();
  await show(NARROW, [{ ...CARD, steps: short, copies: true }]);
  await page.locator('.nk-opens__all').click();
  expect([await high(), await signIn('.nk-opens__in > .nk-step', '.nk-step__words')]).toEqual([before, { end: 20, middle: true, free: true }]);
});

test('among all steps, every sign that copies stands in one column', async () => {
  const steps: Card['steps'] = [{ kind: 'thought', text: LONG }, { kind: 'said', text: 'The first one is easy.' }, { kind: 'tool', name: 'read', line: 'src/theme.ts' }];
  for (const width of [411, 443, 1100, WIDE]) {
    await show(width, [{ ...CARD, steps, copies: true, tools: [{ name: 'bash', input: 'bun test', result: 'All of them pass.', status: 'done' }] }]);
    await page.locator('.nk-opens__all').click();
    const middles = await page.locator('.nk-opens__in .nk-copy svg').evaluateAll((signs) => signs.map((one) => one.getBoundingClientRect()).map(({ left, right }) => (left + right) / 2));
    expect([width, middles]).toEqual([width, Array.from({ length: 5 }, () => middles[0]!)]);
  }
});

test('what a subagent says is as white as a reply, also its three dots, and its sign is gray', async () => {
  await show(NARROW, [{ ...CARD, latest: [{ kind: 'said', text: LONG }, { kind: 'thought', text: LONG }] }]);
  const inks = await page.locator('.nk-step').evaluateAll((steps) => steps.map((step) => ['.nk-step__sign', '.nk-step__words', '.nk-step__text'].map((one) => getComputedStyle(step.querySelector(one)!).color)));
  const [title, gray] = await page.evaluate(() => [getComputedStyle(document.querySelector('.nk-sub__title')!).color, getComputedStyle(document.querySelector('.nk-sub__fact')!).color]);
  expect(inks).toEqual([[gray!, title!, title!], [gray!, gray!, gray!]]);
});

test('the task is one line, also in the opened steps, and a click shows all of it', async () => {
  const task = 'Find every place that reads or writes localStorage.\n\nDo not change anything.';
  const text = page.locator('.nk-task__text');
  const seen = () => text.evaluate((box) => Math.round(box.clientHeight / 18));
  await show(WIDE, [{ ...CARD, steps: [{ kind: 'task', text: task }, { kind: 'thought', text: LONG }] }]);
  await page.locator('.nk-opens__all').click();
  expect([await seen(), await count('.nk-task__arrow')]).toEqual([1, 1]);
  await page.locator('.nk-task').click();
  expect([await seen(), await text.innerText()]).toEqual([3, task]);
  // Open, its words can be selected. The rest of the row closes it again.
  await text.click({ position: { x: 20, y: 9 } });
  expect(await seen()).toBe(3);
  await page.locator('.nk-task__word').click({ force: true });
  expect(await seen()).toBe(1);
  // One that fits has no arrow, and one that is too long for the row has one.
  await show(NARROW, [{ ...CARD, latest: [{ kind: 'task', text: 'Write the tests.' }, { kind: 'task', text: LONG }] }]);
  expect([await count('.nk-task'), await count('.nk-task__arrow')]).toEqual([2, 1]);
});

test('the buttons of a row are only there while it is open, and stand at the right below everything', async () => {
  await show(WIDE, [{ ...CARD, steps: [{ kind: 'thought', text: LONG }], actions: ['Load more', 'Refresh'] }]);
  expect(await count('.nk-btn--xs')).toBe(0);
  await page.locator('.nk-opens__all').click();
  const [last, card, step] = await page.evaluate(() => ['.nk-btn--xs:last-of-type', '.nk-opens__in', '.nk-opens__in .nk-step'].map((one) => document.querySelector(one)!.getBoundingClientRect()).map(({ right, top, bottom }) => ({ right, top, bottom })));
  expect([Math.round(last!.right), last!.top >= step!.bottom]).toEqual([Math.round(card!.right), true]);
  await page.locator('.nk-btn--xs').last().click();
  expect((await clicked()).at(-1)).toBe('Refresh');
});

test('the record of a call opens below everything else', async () => {
  await show(WIDE, [{ ...CARD, calls: [{ name: 'coder-small', status: 'done', children: 'All facts', record: '{ "max_tokens": 8192 }', recordLabel: 'What was sent', defaultExpanded: true }] }]);
  await page.locator('.nk-opens__all').click();
  expect(await page.locator('.nk-call__in').innerText()).toBe('All facts\nWhat was sent');
  await page.locator('.nk-more').click();
  expect(await page.locator('.nk-call__in').innerText()).toBe('All facts\nWhat was sent\n{ "max_tokens": 8192 }');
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

test.each([true, false])('on a narrow phone nothing of the first rows is cut off, and nothing sticks out (in a group: %p)', async (group) => {
  await show(NARROW, [{ ...CARD, id: 'b41c7d20', model: 'a'.repeat(70), stops: true, status: 'running' }], group);
  expect(await lost('.nk-sub')).toEqual([]);
});

test('on a narrow phone everything of a model call can be read', async () => {
  await show(NARROW, [{ ...CARD, calls: [{ name: 'a'.repeat(50), line: 'openrouter · iteration 12', when: '12:03:00 PM', facts: 'first output 640ms · 8.4s · 12.1k in · 412 out · 2 tool calls: grep, read', error: 'The model server closed the connection.', status: 'failed', statusText: 'Error', children: 'All facts' }] }]);
  await page.locator('.nk-opens__all').click();
  expect(await lost('.nk-call')).toEqual([]);
  // The whole upper part opens it, also below the words. Closer to the edge is the round corner.
  const { x, y, width, height } = (await page.locator('.nk-call').boundingBox())!;
  await page.mouse.click(x + width - 6, y + height - 6);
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

test('alone and without room, tokens and status go below the title, and the tile stays beside the title', async () => {
  const at = () =>
    page.evaluate(() =>
      ['.nk-head__tile', '.nk-head__words', '.nk-head__end'].map((part) => document.querySelector(part)!.getBoundingClientRect()).map(({ top, bottom, left, right }) => ({ top, bottom, left, right, middle: (top + bottom) / 2 })),
    );
  // Also where the title itself has hardly any room.
  for (const width of [NARROW, 260]) {
    await show(width, [{ ...CARD, id: 'b41c7d20' }], false);
    const [tile, words, end] = await at();
    expect([Math.abs(tile!.middle - words!.middle) < 1, words!.left - tile!.right], `${width} wide`).toEqual([true, 10]);
    expect([Math.round(end!.top - words!.bottom), end!.left], `${width} wide`).toEqual([10, words!.left]);
  }
  await resize(WIDE);
  const [tile, words, end] = await at();
  expect([Math.abs(tile!.middle - words!.middle) < 1, Math.abs(tile!.middle - end!.middle) < 1]).toEqual([true, true]);
});

test('two clicks on Stop never stop anything, wherever they are', async () => {
  for (const place of [0.05, 0.25, 0.5, 0.95]) {
    await show(WIDE, [{ ...CARD, status: 'running', stops: true }]);
    const { x, y, width, height } = (await page.locator('.nk-btn--xs').boundingBox())!;
    await page.mouse.dblclick(x + width * place, y + height / 2);
    await page.evaluate(() => (globalThis as unknown as OnPage).drawn());
    expect(await page.evaluate(() => (globalThis as unknown as OnPage).stopped()), `at ${place}`).toBe(0);
  }
  // Every one of the buttons can be hit within 24 by 24.
  await show(WIDE, [{ ...CARD, status: 'running', stops: true }]);
  await page.locator('.nk-btn--xs').click();
  const hit = await page.evaluate(() =>
    [...document.querySelectorAll('.nk-btn--xs')].map((button) => {
      const box = button.getBoundingClientRect();
      const [middle, top] = [box.left + box.width / 2, box.top + box.height / 2 - 11.5];
      return document.elementFromPoint(middle, top) === button && document.elementFromPoint(middle, top + 23) === button && box.width >= 24;
    }),
  );
  expect(hit).toEqual([true, true]);
});

test('the sign that copies comes with the text, and goes with it', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await show(NARROW, [{ ...CARD, result: `${LONG} ${LONG}`, latest: [{ kind: 'said', text: LONG }], copies: true }]);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  /** How much of the sign one sees in each picture, and nothing without one. */
  const pictures = async (box: string): Promise<(number | undefined)[]> => {
    const all: (number | undefined)[] = [];
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(16);
      all.push(await page.evaluate((one) => [...document.querySelectorAll(`${one} > .nk-copies`)].map((sign) => Number(getComputedStyle(sign).opacity))[0], box));
    }
    return all;
  };
  const rises = (all: (number | undefined)[]): boolean => all.every((at, i) => i === 0 || at! >= all[i - 1]!);
  for (const [box, opens, closes] of [['.nk-cut__text', '.nk-cut__all', '.nk-more'], ['.nk-step', '.nk-step__all', '.nk-step__all']] as const) {
    await page.locator(opens).evaluate((button) => (button as HTMLElement).click());
    const comes = await pictures(box);
    expect([comes[0]! < 0.3, rises(comes), comes.at(-1)], `${box} opens`).toEqual([true, true, 1]);
    await page.locator(closes).evaluate((button) => (button as HTMLElement).click());
    const goes = await pictures(box);
    const seen = goes.filter((at) => at !== undefined);
    expect([seen[0]! > 0.7, rises(seen.toReversed()), seen.at(-1)! < 0.1, goes.at(-1)], `${box} closes`).toEqual([true, true, true, undefined]);
  }
  await page.clock.resume();
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('200 cards are there at once', async () => {
  const steps: Card['latest'] = [{ kind: 'tool', name: 'bash', line: 'bun test src/lib', status: 'failed' }, { kind: 'thought', text: LONG }, { kind: 'tool', name: 'bash', line: 'bun test src/search', status: 'running' }];
  const cards = Array.from({ length: 200 }, (_, i): Card => ({ ...CARD, title: `Find all uses of the storage ${i}`, latest: steps, steps, calls: [{ name: 'coder-small' }], result: LONG }));
  const times: number[] = [];
  for (let i = 0; i < 3; i++) times.push(await show(WIDE, cards));
  expect(Math.min(...times)).toBeLessThan(1500);
});
