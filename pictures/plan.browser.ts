// What only a browser can tell about the plan of a session on the line of the message box: row geometry and colors,
// smooth step updates without jumps, 20-step scrolling and following, narrow-room truncation, question handoff,
// Escape, focus preservation, and onOpenHeight. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import type { NockerlTodoItem } from '../packages/react/src/index';
import { boxOf, called, change, click, count, drawn, each, hold, page, PHONE, show, tags, TWO, useBox } from './box';
import type { Given } from './running';

useBox();

const FIVE: NockerlTodoItem[] = [
  { id: 'measure', label: 'Measure the bed at the wall', state: 'done' },
  { id: 'width', label: 'Look up how wide a rose gets', state: 'done' },
  { id: 'count', label: 'Find out how many fit', state: 'running' },
  { id: 'draw', label: 'Draw the three rows', state: 'pending' },
  { id: 'order', label: 'Write the order', state: 'pending' },
];
const stepOf = (i: number, runningAt: number): NockerlTodoItem => ({
  id: `s${i + 1}`,
  label: `Check weather station sensor ${i + 1}`,
  state: i < runningAt ? 'done' : i === runningAt ? 'running' : 'pending',
});
const twenty = (runningAt: number): NockerlTodoItem[] => Array.from({ length: 20 }, (_, i) => stepOf(i, runningAt));
const heights = (): Promise<number[]> => page.evaluate(() => (globalThis as unknown as { heights: number[] }).heights);
const lift = (): Promise<{ high: number; seen: string[]; below: number[] }> =>
  page.evaluate(() => {
    const high = Math.ceil(-(document.querySelector<SVGGraphicsElement>('.nk-ci-line__edge')?.getBBox().y ?? 0)) || 0;
    const seen = [...document.querySelectorAll<HTMLElement>('.nk-ci-line__content')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05);
    const { top } = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
    return { high, seen: seen.map((one) => one.dataset['content']!), below: seen.map((one) => Math.round(one.getBoundingClientRect().top - top + high)) };
  });

test('opens over the page with 44px rows, 24px task signs, muted done/pending ink, full running ink, and reports onOpenHeight', async () => {
  await show({ jobs: [], reply: 'runs', plan: { items: FIVE } });
  const before = await boxOf('.nk-ci-line');
  await hold();
  await click('plan');
  const opens = await each(55, lift);
  expect(await boxOf('.nk-ci-line')).toEqual(before);
  // 5 rows of 44 + 10 top padding = 230.
  expect([opens.at(-1)!.high, await heights()]).toEqual([230, [230]]);

  // Row heights, sign widths, and colors.
  const look = await page.evaluate(() => {
    const color = (token: string): string => {
      const el = document.body.appendChild(document.createElement('i'));
      el.style.color = token;
      const value = getComputedStyle(el).color;
      el.remove();
      return value;
    };
    const [full, muted, cyan] = [color('var(--color-on-chrome)'), color('var(--color-on-chrome-muted)'), color('var(--color-accent-primary)')];
    const rows = [...document.querySelectorAll<HTMLElement>('[data-content="plan"] .nk-ci-line__item')];
    return rows.map((row) => {
      const sign = row.querySelector<SVGElement>('.nk-ts')!;
      const line = row.querySelector<HTMLElement>('.nk-job__line')!;
      const lineColor = getComputedStyle(line).color;
      const signColor = getComputedStyle(sign).color;
      return {
        h: Math.round(row.getBoundingClientRect().height),
        signW: Math.round(sign.getBoundingClientRect().width),
        line: lineColor === full ? 'full' : lineColor === muted ? 'muted' : lineColor,
        sign: signColor === cyan ? 'cyan' : signColor === full ? 'full' : signColor === muted ? 'muted' : signColor,
      };
    });
  });
  expect(look).toEqual([
    { h: 44, signW: 24, line: 'muted', sign: 'muted' },
    { h: 44, signW: 24, line: 'muted', sign: 'muted' },
    { h: 44, signW: 24, line: 'full', sign: 'cyan' },
    { h: 44, signW: 24, line: 'muted', sign: 'full' },
    { h: 44, signW: 24, line: 'muted', sign: 'full' },
  ]);

  await click('plan');
  const closes = await each(55, lift);
  expect([closes.at(-1)!.high, await heights()]).toEqual([0, [230, 0]]);
});

test('blocked step shows a yellow peak and gray 12/16 detail line, and truncated labels unfold on tap without losing focus', async () => {
  const longLabel = 'Check all irrigation valves across the north greenhouse bed and verify the drip rate';
  const items: NockerlTodoItem[] = [
    { id: 'a', label: 'Measure the bed', state: 'done' },
    { id: 'b', label: longLabel, state: 'blocked', detail: 'Waiting for the nursery list' },
  ];
  await show({ jobs: [], plan: { items, expanded: true } });
  const look = await page.evaluate(() => {
    const color = (token: string): string => {
      const el = document.body.appendChild(document.createElement('i'));
      el.style.color = token;
      const value = getComputedStyle(el).color;
      el.remove();
      return value;
    };
    const [yellow, muted, full] = [color('var(--color-status-warning)'), color('var(--color-on-chrome-muted)'), color('var(--color-on-chrome)')];
    const tagSign = getComputedStyle(document.querySelector('[data-tag=plan] .nk-ts')!).color;
    const rowSign = getComputedStyle(document.querySelectorAll('[data-content="plan"] .nk-ts')[1]!).color;
    const detail = getComputedStyle(document.querySelector('.nk-job__detail')!);
    const rowLine = getComputedStyle(document.querySelectorAll('[data-content="plan"] .nk-job__line')[1]!).color;
    return {
      tagYellow: tagSign === yellow,
      rowYellow: rowSign === yellow,
      rowFull: rowLine === full,
      detailMuted: detail.color === muted,
      detailSize: [detail.fontSize, detail.lineHeight],
    };
  });
  expect(look).toEqual({ tagYellow: true, rowYellow: true, rowFull: true, detailMuted: true, detailSize: ['12px', '16px'] });

  // Focus stays in textarea when clicking a truncated step to unfold it.
  await page.locator('textarea').click();
  const beforeH = (await boxOf('[data-content="plan"]')).height;
  await page.locator('.nk-job__more').click();
  await drawn();
  expect([
    (await boxOf('[data-content="plan"]')).height > beforeH,
    await count('.nk-job__more'),
    await page.evaluate(() => document.activeElement!.tagName),
  ]).toEqual([true, 0, 'TEXTAREA']);
});

test('advancing steps while open moves the signs and tag count with zero jump in tag or rows', async () => {
  await show({ jobs: [], reply: 'runs', plan: { items: FIVE, expanded: true } });
  await hold();
  const measure = () =>
    page.evaluate(() => {
      const tag = document.querySelector('[data-tag=plan]')!.getBoundingClientRect();
      const rows = [...document.querySelectorAll('[data-content="plan"] .nk-ci-line__item')].map((one) => Math.round(one.getBoundingClientRect().top));
      const tipOf = (svg: Element): number => {
        const d = svg.querySelector('path:not([class])')?.getAttribute('d') ?? '';
        const ys = [...d.matchAll(/L[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
        return ys.length ? Math.min(...ys) : 24;
      };
      const tagTip = tipOf(document.querySelector('[data-tag=plan] .nk-ts')!);
      const step3Sides = document.querySelectorAll('[data-content="plan"] .nk-ci-line__item')[2]!.querySelectorAll('.nk-ts__light').length;
      const step4Tip = tipOf(document.querySelectorAll('[data-content="plan"] .nk-ci-line__item')[3]!.querySelector('.nk-ts')!);
      return { left: Number(tag.left.toFixed(1)), right: Number(tag.right.toFixed(1)), rows, tagTip, step3Sides, step4Tip };
    });

  const before = await measure();
  const next = FIVE.map((step, i) => (i === 2 ? { ...step, state: 'done' as const } : i === 3 ? { ...step, state: 'running' as const } : step));
  await change({ jobs: [], reply: 'runs', plan: { items: next, expanded: true } });
  const frames = await each(45, measure);

  // Every single frame keeps tag edges and all 5 row tops fixed in place.
  for (const [i, frame] of frames.entries()) {
    expect([frame.left, frame.right, frame.rows], `frame ${i}`).toEqual([before.left, before.right, before.rows]);
  }
  // Tag peak rises higher (smaller y), step 3 becomes a filled mountain, step 4 rises from flat (24) to a peak.
  expect(frames.at(-1)!.tagTip).toBeLessThan(before.tagTip - 1);
  expect(frames.at(-1)!.step3Sides).toBe(1);
  expect([before.step4Tip, frames.at(-1)!.step4Tip < 18]).toEqual([24, true]);
  expect(await page.locator('[data-tag=plan]').innerText()).toBe('4 of 5');
});

test('the tag counts on while the box opens without jumping', async () => {
  await show({ jobs: [], reply: 'runs', plan: { items: FIVE } });
  await hold();
  await click('plan');
  const firstHalf = await each(6, lift);
  const mid = firstHalf.at(-1)!.high;
  expect(mid).toBeGreaterThan(40);
  const next = FIVE.map((step, i) => (i === 2 ? { ...step, state: 'done' as const } : i === 3 ? { ...step, state: 'running' as const } : step));
  await change({ jobs: [], reply: 'runs', plan: { items: next } });
  const secondHalf = await each(50, lift);
  expect(Math.abs(secondHalf[0]!.high - mid)).toBeLessThan(28);
  expect([secondHalf.at(-1)!.high, await page.locator('[data-tag=plan]').innerText()]).toEqual([230, '4 of 5']);
});

test('20 steps with the 14th running: caps at 5.5 rows, opens with the 13th above the 14th, follows until the user scrolls', async () => {
  const listInfo = () =>
    page.locator('[data-content="plan"]').evaluate((el) => {
      const box = el.getBoundingClientRect();
      const rows = [...el.querySelectorAll('.nk-ci-line__item')];
      const rel = (i: number) => Math.round(rows[i]!.getBoundingClientRect().top - box.top);
      return {
        clientH: el.clientHeight,
        scrolls: el.scrollHeight > el.clientHeight,
        scrollTop: Math.round(el.scrollTop),
        step13: rel(12),
        step14: rel(13),
        step15: rel(14),
      };
    });

  await show({ jobs: [], plan: { items: twenty(13), expanded: true } });
  const open14 = await listInfo();
  // 5.5 rows + 10 top padding = 252. Step 13 (index 12) sits right below top padding (10px), step 14 below it (54px).
  expect([open14.clientH, open14.scrolls, open14.step13, open14.step14]).toEqual([252, true, 10, 54]);

  // Half of the window caps it when the viewport shrinks, down to at least one row (54).
  await page.setViewportSize({ ...PHONE, height: 480 });
  await drawn();
  const rowH = (await boxOf('.nk-ci-line')).height;
  expect((await listInfo()).clientH).toBe(240 - rowH);
  await page.setViewportSize({ ...PHONE, height: 200 });
  await drawn();
  expect((await listInfo()).clientH).toBe(54);
  await page.setViewportSize(PHONE);
  await drawn();

  // Advancing to step 15 follows smoothly so step 14 is at the top and step 15 is right below it.
  await hold();
  await change({ jobs: [], plan: { items: twenty(14), expanded: true } });
  await each(45, () => Promise.resolve(0));
  const open15 = await listInfo();
  expect([open15.step14, open15.step15]).toEqual([10, 54]);

  // User scrolls up with the mouse wheel -> advancing to step 16 leaves scrollTop where the user put it.
  const listBox = await boxOf('[data-content="plan"]');
  await page.mouse.move(listBox.x + 80, listBox.y + 80);
  await page.mouse.wheel(0, -220);
  await drawn();
  const scrolled = (await listInfo()).scrollTop;
  expect(scrolled).toBeLessThan(open15.scrollTop - 100);
  await change({ jobs: [], plan: { items: twenty(15), expanded: true } });
  await each(40, () => Promise.resolve(0));
  expect((await listInfo()).scrollTop).toBe(scrolled);

  // Closing and reopening starts following again at step 16 (step 15 above it).
  await change({ jobs: [], plan: { items: twenty(15), expanded: false } });
  await each(50, () => Promise.resolve(0));
  await change({ jobs: [], plan: { items: twenty(15), expanded: true } });
  await each(50, () => Promise.resolve(0));
  const reopened = await page.locator('[data-content="plan"]').evaluate((el) => {
    const box = el.getBoundingClientRect();
    const rows = [...el.querySelectorAll('.nk-ci-line__item')];
    return [Math.round(rows[14]!.getBoundingClientRect().top - box.top), Math.round(rows[15]!.getBoundingClientRect().top - box.top)];
  });
  expect(reopened).toEqual([10, 54]);
});

test('question coming while the plan is open takes over in one movement without closing in between', async () => {
  await show({ ...TWO, reply: 'runs', plan: { items: FIVE } });
  await click('plan');
  const planH = (await lift()).high;
  await hold();
  await change({ ...TWO, reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build', lines: 3 }] });
  const over = await each(50, lift);
  const qH = over.at(-1)!.high;
  expect([planH, qH > 120, over.at(-1)!.seen]).toEqual([230, true, ['question']]);
  // Never closed in between, never showed both at once, never jumped.
  const low = Math.min(planH, qH);
  for (const [i, frame] of over.entries()) {
    expect([frame.seen.length < 2, frame.high >= low - 4], `frame ${i}`).toEqual([true, true]);
  }
  // Clicking the plan tag switches back over in one movement.
  await click('plan');
  const back = await each(50, lift);
  expect(back.at(-1)).toMatchObject({ high: 230, seen: ['plan'] });
  for (const [i, frame] of back.entries()) expect([frame.seen.length < 2, frame.high >= low - 4], `back ${i}`).toEqual([true, true]);
});

test('plan going while open closes the box first, then the tag shrinks back into the line', async () => {
  await show({ jobs: [], plan: { items: FIVE } });
  await click('plan');
  await hold();
  await change({ jobs: [] });
  const frames = await each(70, async () => ({
    ...(await lift()),
    tag: (await tags()).find((t) => t.id === 'plan'),
  }));
  // Early frames: box is closing while tag is still full height (not yet a piece).
  expect(frames[2]!.tag?.isPiece).toBe(false);
  expect([frames.at(-1)!.high, frames.at(-1)!.tag, await count('.nk-ci-line__draw')]).toEqual([0, undefined, 0]);
});

test('narrow rooms: at 443 all four tags fit with dot and 2; with less, longest truncates; then plan shows only its sign; at 240 zero overlap', async () => {
  const allFour: Given = { ...TWO, reply: 'runs', plan: { items: FIVE }, questions: [{ id: 'build' }] };
  await show(allFour);
  await click('question');

  const inspect = () =>
    page.evaluate(() => {
      const box = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.nk-ci-tag')]
        .filter((tag) => tag.getClientRects().length > 0)
        .map((tag) => {
          const r = tag.getBoundingClientRect();
          const text = tag.querySelector<HTMLElement>('.nk-ci-tag__text')!;
          const num = getComputedStyle(tag.querySelector('.nk-ci-tag__words')!, '::after').content;
          return {
            id: tag.dataset['tag']!,
            left: r.left - box.left,
            right: r.right - box.left,
            boxW: box.width,
            textW: Math.round(text.clientWidth),
            cut: text.scrollWidth > text.clientWidth,
            shown: `${tag.innerText.replace(/\s+/g, ' ').trim()}${num === 'none' ? '' : ` ${num}`}`.trim(),
          };
        });
    });

  // Closed Fold (443 viewport): all four fit with running as dot + "2", and plan keeps "3 of 5".
  await page.setViewportSize({ width: 443, height: 700 });
  await drawn();
  const fold = await inspect();
  expect(fold.map(({ id, shown }) => [id, shown])).toEqual([
    ['question', '1 question'],
    ['plan', '3 of 5'],
    ['running', '"2"'],
    ['stop', 'Stop'],
  ]);
  for (let i = 1; i < fold.length; i++) expect(fold[i]!.left - fold[i - 1]!.right).toBeGreaterThanOrEqual(7.9);

  // Narrower: running disappears first; plan still keeps "3 of 5".
  await page.setViewportSize({ width: 380, height: 700 });
  await drawn();
  const mid = await inspect();
  expect(mid.map(({ id, shown }) => [id, shown])).toEqual([
    ['question', '1 question'],
    ['plan', '3 of 5'],
    ['stop', 'Stop'],
  ]);

  // Less room: longest ("1 question") truncates with "...", plan still keeps "3 of 5".
  await page.setViewportSize({ width: 356, height: 700 });
  await drawn();
  const trunc = await inspect();
  expect(trunc.map(({ id, cut, textW }) => [id, cut, textW > 0])).toEqual([
    ['question', true, true],
    ['plan', false, true],
    ['stop', false, true],
  ]);

  // Even less room: plan shows nothing but its sign while question keeps text.
  await page.setViewportSize({ width: 324, height: 700 });
  await drawn();
  const signOnly = await inspect();
  expect(signOnly.find((t) => t.id === 'plan')!.textW).toBe(0);
  expect(signOnly.find((t) => t.id === 'question')!.textW).toBeGreaterThan(20);
  for (let i = 1; i < signOnly.length; i++) expect(signOnly[i]!.left - signOnly[i - 1]!.right).toBeGreaterThanOrEqual(7.9);

  // 240 wide with all four tags: zero overlap, nothing runs outside the box.
  await page.setViewportSize({ width: 256, height: 700 });
  await show({ ...allFour, className: 'narrow240' });
  await click('question');
  await page.addStyleTag({ content: '.narrow240 { width: 240px !important; max-width: 240px !important; }' });
  await drawn();
  const at240 = await inspect();
  expect(at240.map(({ id }) => id)).toEqual(['question', 'plan', 'stop']);
  expect(at240[0]!.boxW).toBeCloseTo(240, 0);
  for (let i = 1; i < at240.length; i++) expect(at240[i]!.left - at240[i - 1]!.right).toBeGreaterThanOrEqual(7.9);
  expect(at240.at(-1)!.right).toBeLessThan(240);
});

test('a shorter plan takes the place of a long one, and the list still follows', async () => {
  const plan = (name: string, many: number, runningAt: number): NockerlTodoItem[] =>
    Array.from({ length: many }, (_, i) => ({
      id: `${name}${i}`,
      label: `${name} ${i + 1}`,
      state: i < runningAt ? 'done' : i === runningAt ? 'running' : 'pending',
    }));
  const top = () => page.locator('[data-content="plan"]').evaluate((el) => Math.round(el.scrollTop));

  await show({ jobs: [], plan: { items: plan('a', 20, 18), expanded: true } });
  await drawn();
  expect(await top()).toBe(638);
  await hold();
  // The same plan, with the first ten steps gone: the browser pulls the list up by itself.
  await change({ jobs: [], plan: { items: plan('a', 20, 18).slice(10), expanded: true } });
  await each(60, () => Promise.resolve(0));
  expect(await top()).toBe(198);
  // A new plan with other steps, the first one runs.
  await change({ jobs: [], plan: { items: plan('b', 14, 0), expanded: true } });
  await each(60, () => Promise.resolve(0));
  expect(await top()).toBe(0);
  // Its tenth step runs: the list follows to 8 * 44 = 352.
  await change({ jobs: [], plan: { items: plan('b', 14, 9), expanded: true } });
  await each(60, () => Promise.resolve(0));
  expect(await top()).toBe(352);
});

test('somebody scrolls while the list still glides to the next step: it lets go at once, and stays where he is', async () => {
  const top = () => page.locator('[data-content="plan"]').evaluate((el) => Math.round(el.scrollTop));
  await show({ jobs: [], plan: { items: twenty(13), expanded: true } });
  await hold();
  const before = await top();
  await change({ jobs: [], plan: { items: twenty(17), expanded: true } });
  await each(6, () => Promise.resolve(0));
  const onTheWay = await top();
  expect([onTheWay > before, onTheWay < before + 4 * 44]).toEqual([true, true]);
  // In a browser, the list hears of a hand before the next picture. With a clock that stands still, the test has to wait for that.
  await page.locator('[data-content="plan"]').evaluate(
    (el) =>
      new Promise<void>((heard) => {
        el.addEventListener('scroll', () => heard(), { once: true });
        el.scrollTop = 100;
      }),
  );
  await each(60, () => Promise.resolve(0));
  expect(await top()).toBe(100);
});

test('less motion opens and closes at once, focus stays in the field on click, and Escape closes it', async () => {
  await show({ jobs: [], plan: { items: FIVE } });
  await page.locator('textarea').click();
  await page.keyboard.type('Write ');
  await click('plan');
  expect([(await boxOf('[data-content="plan"]')).height, await page.evaluate(() => document.activeElement!.tagName)]).toEqual([230, 'TEXTAREA']);
  await page.keyboard.type('on');
  expect(await page.locator('textarea').inputValue()).toBe('Write on');
  await page.keyboard.press('Escape');
  expect([await count('[data-content="plan"]'), await page.evaluate(() => document.activeElement!.tagName), await called()]).toEqual([0, 'TEXTAREA', ['plan opens', 'plan closes']]);
});
