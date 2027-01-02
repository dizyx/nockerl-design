// Real-browser checks for a row in a large widget that opens: smooth unfolding without jumps, graph shrinking to 80 with
// names and highest number, scrolling into sight, long names, five pairs at 328 wide, 2x letters, RTL, and keyboard focus.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';
import type { RowOpensCase } from './widget-row-opens';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
let turn = 0;

beforeAll(async () => {
  ({ page, close } = await open('widget-row-opens.tsx'));
  await page.setViewportSize({ width: 520, height: 900 });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());

type OnPage = {
  put: (next: RowOpensCase) => void;
  given: () => RowOpensCase;
  finishRun: (ok: boolean, text: string) => void;
  runCalls: () => number;
  resetCalls: () => void;
};

async function show(next: RowOpensCase): Promise<void> {
  turn++;
  await page.evaluate((all) => {
    const host = globalThis as unknown as OnPage;
    host.resetCalls();
    host.put(all);
  }, { ...next, turn });
  await page.clock.runFor(100);
}

async function update(patch: Partial<RowOpensCase>): Promise<void> {
  await page.evaluate((more) => {
    const host = globalThis as unknown as OnPage;
    host.put({ ...host.given(), ...more });
  }, patch);
  await page.clock.runFor(48);
}

const largestStep = (values: number[]): number => {
  const span = Math.abs(values.at(-1)! - values[0]!);
  if (span < 1) return 0;
  return Math.max(...values.slice(1).map((v, i) => Math.abs(v - values[i]!))) / span;
};

interface Frame {
  rowHigh: number;
  nextTop: number;
  graphHigh: number;
}

const measure = (rowIndex: number): Promise<Frame> =>
  page.evaluate((idx) => {
    const items = [...document.querySelectorAll<HTMLElement>('.nk-wr__rows > li')];
    const row = items[idx]!;
    const next = items[idx + 1];
    const graph = document.querySelector<HTMLElement>('.nk-pkc');
    return {
      rowHigh: row.getBoundingClientRect().height,
      nextTop: next ? next.getBoundingClientRect().top : 0,
      graphHigh: graph ? graph.getBoundingClientRect().height : 0,
    };
  }, rowIndex);

async function frames(rowIndex: number): Promise<Frame[]> {
  const all = [await measure(rowIndex)];
  for (let still = 0; still < 10 && all.length < 120; ) {
    await page.clock.runFor(16);
    all.push(await measure(rowIndex));
    const last = all.at(-1)!;
    const prev = all.at(-2)!;
    const same = Math.abs(last.rowHigh - prev.rowHigh) < 0.05 && Math.abs(last.graphHigh - prev.graphHigh) < 0.05;
    still = same ? still + 1 : 0;
  }
  return all;
}

const clickRow = (index: number): Promise<void> =>
  page.evaluate((idx) => document.querySelectorAll<HTMLElement>('.nk-wr__rows > li > button.nk-wr__row')[idx]!.click(), index);

test('opening and closing unfolds smoothly without jumps, and the graph shrinks down to 80 with names and highest number', async () => {
  await show({ wide: 419, withGraph: true });
  const before = await measure(1);
  expect(before.graphHigh).toBeGreaterThan(110);

  await clickRow(1);
  const opens = await frames(1);
  const rowHeights = opens.map((f) => f.rowHigh);
  const graphHeights = opens.map((f) => f.graphHigh);
  expect(rowHeights.at(-1)!).toBeGreaterThan(before.rowHigh + 50);
  // Frame 0 starts right where the closed row was (zero jump when says disappears).
  expect(Math.abs(rowHeights[0]! - before.rowHigh)).toBeLessThan(2);
  expect(largestStep(rowHeights)).toBeLessThan(0.25);
  expect(rowHeights).toEqual([...rowHeights].sort((a, b) => a - b));
  // Graph shrinks smoothly down to 80 and keeps its names and highest number visible.
  expect(Math.abs(graphHeights[0]! - before.graphHigh)).toBeLessThan(2);
  expect(graphHeights.at(-1)!).toBeGreaterThanOrEqual(79);
  expect(graphHeights.at(-1)!).toBeLessThanOrEqual(82);
  expect(largestStep(graphHeights)).toBeLessThan(0.25);
  const graphWords = await page.evaluate(() => ({
    highest: document.querySelector('.nk-pkc__said')?.textContent?.trim(),
    names: [...document.querySelectorAll('.nk-pkc__names > span:not([data-tight])')].map((el) => el.textContent?.trim()),
  }));
  expect(graphWords.highest).toBe('83');
  expect(graphWords.names.length).toBeGreaterThanOrEqual(2);

  // Closing folds back smoothly without jumping.
  await clickRow(1);
  const closes = await frames(1);
  const closeHeights = closes.map((f) => f.rowHigh);
  expect(Math.abs(closeHeights[0]! - rowHeights.at(-1)!)).toBeLessThan(2);
  expect(Math.abs(closeHeights.at(-1)! - before.rowHigh)).toBeLessThan(1);
  expect(largestStep(closeHeights)).toBeLessThan(0.25);
  expect(Math.abs(closes.at(-1)!.graphHigh - before.graphHigh)).toBeLessThan(1);
});

test('reduced motion opens and closes at once without intermediate frames', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ wide: 419, withGraph: true });
  const before = await measure(1);
  await clickRow(1);
  const opens = await frames(1);
  expect(new Set(opens.map((f) => Math.round(f.rowHigh))).size).toBe(1);
  expect(opens[0]!.rowHigh).toBeGreaterThan(before.rowHigh + 50);
  expect(opens[0]!.graphHigh).toBeGreaterThanOrEqual(79);
  expect(opens[0]!.graphHigh).toBeLessThanOrEqual(82);
  await clickRow(1);
  const closes = await frames(1);
  expect(new Set(closes.map((f) => Math.round(f.rowHigh))).size).toBe(1);
  expect(Math.abs(closes[0]!.rowHigh - before.rowHigh)).toBeLessThan(1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('closed rows are no higher than plain rows and end numbers line up across mixed rows', async () => {
  await show({ wide: 419, withGraph: true, mixed: true });
  const geometry = await page.evaluate(() => {
    const items = [...document.querySelectorAll<HTMLElement>('.nk-wr__rows > li')];
    return items.map((li) => ({
      height: li.getBoundingClientRect().height,
      endRight: li.querySelector('.nk-wr__end')!.getBoundingClientRect().right,
      hasArrow: li.querySelectorAll('.nk-wr__chev svg').length > 0,
    }));
  });
  expect(geometry.map((g) => g.hasArrow)).toEqual([true, true, false, true]);
  const [first, , plain] = geometry;
  expect(Math.abs(first!.height - plain!.height)).toBeLessThan(1.5);
  expect(Math.abs(first!.endRight - plain!.endRight)).toBeLessThan(0.5);
});

test('long name truncates cleanly, five pairs at 328 wide stay inside the card with addresses on their own line', async () => {
  await show({ wide: 360, withGraph: true, longName: true, fivePairs: true, defaultOpen: 'shop' });
  const layout = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('[data-id="cdn"]')!.getBoundingClientRect();
    const graphHigh = document.querySelector<HTMLElement>('.nk-pkc')!.getBoundingClientRect().height;
    const firstName = document.querySelector<HTMLElement>('.nk-wr__rows > li:first-child .nk-wr__name')!;
    const pairs = [...document.querySelectorAll<HTMLElement>('.nk-wr__pair')];
    const rects = pairs.map((el) => el.getBoundingClientRect());
    const longPair = pairs.at(-1)!;
    const addresses = longPair.querySelector<HTMLElement>('.nk-wr__val')!.getBoundingClientRect();
    const overRight = [...document.querySelectorAll<HTMLElement>('.nk-wr__row, .nk-wr__pair, .nk-wr__act button')].some(
      (el) => el.getBoundingClientRect().right > card.right + 0.5,
    );
    return {
      cardWidth: card.width,
      graphHigh,
      nameClipped: firstName.scrollWidth > firstName.clientWidth,
      shortShareRow: Math.abs(rects[0]!.top - rects[1]!.top) < 1,
      addressesBelow: addresses.top >= rects[0]!.bottom,
      addressesMultiLine: addresses.height > 70,
      overRight,
    };
  });
  // 360 card width gives 328px inner width (16px padding each side on phone).
  expect(layout.cardWidth).toBe(360);
  // Starting already open via defaultOpen shrinks the graph to 80 right away.
  expect(layout.graphHigh).toBeGreaterThanOrEqual(79);
  expect(layout.graphHigh).toBeLessThanOrEqual(82);
  expect(layout.nameClipped).toBe(true);
  expect(layout.shortShareRow).toBe(true);
  expect(layout.addressesBelow).toBe(true);
  expect(layout.addressesMultiLine).toBe(true);
  expect(layout.overRight).toBe(false);
});

test('letters twice as large and RTL stay within the card with mirrored alignment', async () => {
  await show({ wide: 419, withGraph: true, fivePairs: true, fontScale: 2, defaultOpen: 'shop' });
  const largeFont = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('[data-id="cdn"]')!.getBoundingClientRect();
    const overRight = [...document.querySelectorAll<HTMLElement>('.nk-wr__pair, .nk-wr__act button')].some(
      (el) => el.getBoundingClientRect().right > card.right + 0.5,
    );
    const valSize = parseFloat(getComputedStyle(document.querySelector('.nk-wr__val')!).fontSize);
    return { overRight, valSize };
  });
  expect(largeFont.overRight).toBe(false);
  expect(largeFont.valSize).toBeGreaterThanOrEqual(30);

  await show({ wide: 419, withGraph: true, fivePairs: true, dir: 'rtl', fontScale: 1, defaultOpen: 'shop' });
  const rtl = await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('.nk-wr__rows > li:first-child .nk-wr__row')!;
    const name = row.querySelector<HTMLElement>('.nk-wr__name')!.getBoundingClientRect();
    const chev = row.querySelector<HTMLElement>('.nk-wr__chev')!.getBoundingClientRect();
    const pairs = [...document.querySelectorAll<HTMLElement>('.nk-wr__pair')].map((el) => el.getBoundingClientRect());
    return {
      chevOnLeft: chev.right < name.left,
      pairsRightToLeft: pairs[0]!.left > pairs[1]!.left,
    };
  });
  expect(rtl).toEqual({ chevOnLeft: true, pairsRightToLeft: true });
});

test('a list longer than the card scrolls and brings an open row into sight, with and without a graph', async () => {
  for (const withGraph of [true, false]) {
    await show({ wide: 419, withGraph, manyRows: 10 });
    await page.evaluate(() => {
      const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
      ws.scrollTop = ws.scrollHeight;
    });
    await page.clock.runFor(48);
    await clickRow(9);
    await frames(9);
    const seen = await page.evaluate(() => {
      const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
      const view = ws.getBoundingClientRect();
      const open = document.querySelector<HTMLElement>('li[data-open]')!.getBoundingClientRect();
      const graph = document.querySelector<HTMLElement>('.nk-pkc')?.getBoundingClientRect().height ?? 0;
      return { scrolls: ws.scrollHeight > ws.clientHeight, inView: open.bottom <= view.bottom + 1 && open.top >= view.top - 1, graph };
    });
    expect(seen.scrolls).toBe(true);
    expect(seen.inView).toBe(true);
    if (withGraph) expect(seen.graph).toBeGreaterThanOrEqual(79);
  }
});

test('keyboard focus stays on the row when opened, Tab goes straight to the button, and new numbers clear the outcome', async () => {
  await show({ wide: 419, withGraph: true });
  await page.locator('.nk-wr__rows > li:nth-child(2) > button.nk-wr__row').focus();
  await page.keyboard.press('Enter');
  await frames(1);
  const focusedAfterOpen = await page.evaluate(() => [
    document.activeElement?.classList.contains('nk-wr__row'),
    document.activeElement?.getAttribute('aria-expanded'),
  ]);
  expect(focusedAfterOpen).toEqual([true, 'true']);

  await page.keyboard.press('Tab');
  const focusedAfterTab = await page.evaluate(() => [
    document.activeElement?.classList.contains('nk-btn'),
    document.activeElement?.textContent?.trim(),
  ]);
  expect(focusedAfterTab).toEqual([true, 'Empty the cache']);

  // Trigger run, resolve, verify result appears, then send new numbers while open.
  await page.keyboard.press('Enter');
  await page.clock.runFor(32);
  const runningState = await page.evaluate(() => [
    (globalThis as unknown as OnPage).runCalls(),
    document.querySelector<HTMLButtonElement>('.nk-wr__act button')?.disabled,
    document.querySelector<HTMLButtonElement>('.nk-wr__act button')?.getAttribute('aria-busy'),
  ]);
  expect(runningState).toEqual([1, true, 'true']);
  await page.evaluate(() => (globalThis as unknown as OnPage).finishRun(true, 'Emptied just now'));
  await page.waitForFunction(() => document.querySelector('.nk-wr__status')?.textContent === 'Emptied just now');
  expect(await page.locator('.nk-wr__status').textContent()).toBe('Emptied just now');

  await update({ requests: '12,900' });
  expect(await page.locator('.nk-wr__status').textContent()).toBe('');
  expect(await page.locator('li[data-open] dd').first().textContent()).toBe('12,900');
});

test('nothing fades at the lower edge when all rows fit, and scrolling away stays put when a row is added or the open row grows', async () => {
  // At 424 wide all four rows fit inside the scroll box, while the 12px ::after empty room still extends past it:
  // nothing may fade and no keyboard scroll stop is added when only empty room lies behind the lower edge.
  await show({ wide: 424, withGraph: true, defaultOpen: 'shop' });
  const whole = await page.evaluate(() => {
    const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
    const low = parseFloat(getComputedStyle(ws, '::after').height) || 0;
    const rawOverflow = ws.scrollHeight - ws.clientHeight;
    const view = ws.getBoundingClientRect();
    const lastSays = document.querySelector<HTMLElement>('.nk-wr__rows > li:last-child .nk-wr__says')!.getBoundingClientRect();
    return {
      onlyEmptyRoom: rawOverflow > 0 && rawOverflow <= low,
      moreFade: parseFloat(ws.style.getPropertyValue('--nk-ws-more') || '0'),
      tabIndex: ws.getAttribute('tabindex'),
      lastVisible: lastSays.bottom <= view.bottom + 0.5,
    };
  });
  expect(whole).toEqual({ onlyEmptyRoom: true, moreFade: 0, tabIndex: null, lastVisible: true });

  // At 419 wide the last row's words ("940 requests") stay completely above any bottom fade.
  await show({ wide: 419, withGraph: true, defaultOpen: 'shop' });
  const atFold = await page.evaluate(() => {
    const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
    const view = ws.getBoundingClientRect();
    const lastSays = document.querySelector<HTMLElement>('.nk-wr__rows > li:last-child .nk-wr__says')!.getBoundingClientRect();
    const fadePx = parseFloat(ws.style.getPropertyValue('--nk-ws-more') || '0') * 26;
    return { lastVisible: lastSays.bottom <= view.bottom + 0.5, wordsAboveFade: lastSays.bottom <= view.bottom - fadePx + 2.5 };
  });
  expect(atFold).toEqual({ lastVisible: true, wordsAboveFade: true });

  // In a scrolling list, open the first row, scroll away to the bottom, then add a row and make the open row taller.
  await show({ wide: 419, withGraph: true, manyRows: 10, defaultOpen: 'r0' });
  await page.evaluate(() => {
    const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
    ws.scrollTop = ws.scrollHeight;
    ws.dispatchEvent(new Event('scroll'));
  });
  await page.clock.runFor(48);
  const beforeScroll = await page.evaluate(() => {
    const ws = document.querySelector<HTMLElement>('.nk-ws--large')!;
    return {
      top: ws.scrollTop,
      moreFade: parseFloat(ws.style.getPropertyValue('--nk-ws-more') || '0'),
      goneFade: parseFloat(ws.style.getPropertyValue('--nk-ws-gone') || '0'),
    };
  });
  expect(beforeScroll.top).toBeGreaterThan(100);
  expect(beforeScroll.moreFade).toBe(0);
  expect(beforeScroll.goneFade).toBe(1);

  await update({ manyRows: 11, fivePairs: true });
  await page.clock.runFor(48);
  const afterTop = await page.evaluate(() => document.querySelector<HTMLElement>('.nk-ws--large')!.scrollTop);
  expect(Math.abs(afterTop - beforeScroll.top)).toBeLessThan(2);
});
