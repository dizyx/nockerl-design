// Browser tests for NockerlSessionPanel `foot`: sticky foot on solid panel ground in a 300px panel with 4 rows,
// exact gap/padding when scrolled to the end, cursor/field staying above the foot on click, Tab, and typing growth,
// Tab order (rows -> foot -> start arrow), and fork flight fading foot and clipping rows hidden behind it.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { ForkRowDef, ForkStageState } from './fork';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

type OnPage = {
  show: (initial?: ForkStageState) => Promise<void>;
  triggerFork: () => void;
};

const FOUR_ROWS: ForkRowDef[] = [
  { id: 'r1', name: 'North Meadow', text: 'Check north meadow sensors' },
  { id: 'r2', name: 'South Ridge', text: 'Check south ridge rain gauge' },
  { id: 'r3', name: 'West Cistern', text: 'Check west cistern level' },
  { id: 'r4', name: 'East Fence', text: 'Check east fence moisture' },
];

beforeAll(async () => {
  ({ page, close } = await open('fork.tsx'));
});
afterAll(() => close());

async function setupSmall(width: number): Promise<void> {
  // Pill top is 16px, closed bar ~56px, divider ~12px; with height 468 and panelFreeBelow 96 the panel has ~300px of room.
  await page.setViewportSize({ width, height: 468 });
  await page.evaluate(
    (arg) => (globalThis as unknown as OnPage).show(arg),
    { rows: FOUR_ROWS, panelOpen: true, panelFreeBelow: 96 } satisfies ForkStageState,
  );
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

test('1. foot stays at the lower edge on solid ground while 4 rows scroll behind it, and scrolled to the end keeps exact gap and bottom room', async () => {
  for (const width of [443, 1280]) {
    await setupSmall(width);
    const expectedGap = width >= 600 ? 16 : 14;
    const expectedBottom = width >= 600 ? 20 : 14;

    const initial = await page.evaluate(() => {
      const spn = document.querySelector<HTMLElement>('.nk-spn')!;
      const headStarts = spn.querySelectorAll('.nk-spn__head .nk-spn__start').length;
      const body = spn.querySelector<HTMLElement>('.nk-spn__body')!;
      const foot = spn.querySelector<HTMLElement>('.nk-spn__foot')!;
      const start = foot.querySelector<HTMLElement>('.nk-spn__start')!;
      const scbBg = getComputedStyle(document.querySelector('.nk-scb')!).backgroundColor;
      const footBg = getComputedStyle(foot).backgroundColor;
      const fr = foot.getBoundingClientRect();
      const br = body.getBoundingClientRect();
      const sr = start.getBoundingClientRect();
      const hit = document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2);
      return {
        panelH: spn.getBoundingClientRect().height,
        headStarts,
        scrollable: body.scrollHeight > body.clientHeight + 20,
        footBottomDiff: Math.abs(fr.bottom - br.bottom),
        footTop0: fr.top,
        startW: Math.round(sr.width),
        startH: Math.round(sr.height),
        bgMatches: footBg === scbBg && !footBg.endsWith(', 0)'),
        footCoversRows: !!hit?.closest('.nk-spn__foot'),
      };
    });

    expect(initial.panelH, `panel height ~300px at ${width}`).toBeGreaterThan(240);
    expect(initial.panelH, `panel height ~300px at ${width}`).toBeLessThan(340);
    expect(initial.headStarts, `no start in head at ${width}`).toBe(0);
    expect(initial.scrollable, `4 rows overflow 300px panel at ${width}`).toBe(true);
    expect(initial.footBottomDiff, `foot stuck to bottom at ${width}`).toBeLessThanOrEqual(1);
    expect([initial.startW, initial.startH]).toEqual([48, 48]);
    expect(initial.bgMatches, `foot uses solid panel ground at ${width}`).toBe(true);
    expect(initial.footCoversRows, `foot sits above scrolled rows at ${width}`).toBe(true);

    // Scroll part way: foot stays pinned at the exact same Y while rows move behind it.
    const mid = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
      const r1Before = document.querySelector<HTMLElement>('[data-nk-panel-row="r1"] .nk-well')!.getBoundingClientRect().top;
      body.scrollTop = 80;
      const r1After = document.querySelector<HTMLElement>('[data-nk-panel-row="r1"] .nk-well')!.getBoundingClientRect().top;
      const foot = document.querySelector<HTMLElement>('.nk-spn__foot')!;
      const fr = foot.getBoundingClientRect();
      const hit = document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2);
      return {
        moved: r1Before - r1After,
        footTop: fr.top,
        footCoversRows: !!hit?.closest('.nk-spn__foot'),
      };
    });
    expect(mid.moved, `rows moved at ${width}`).toBeGreaterThan(60);
    expect(Math.abs(mid.footTop - initial.footTop0), `foot stayed put at ${width}`).toBeLessThanOrEqual(1);
    expect(mid.footCoversRows, `foot still covers rows mid-scroll at ${width}`).toBe(true);

    // Scrolled all the way to the end: gap above the start button equals page block gap, room below equals page bottom padding.
    const atEnd = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
      body.scrollTop = body.scrollHeight;
      const bodyRect = body.getBoundingClientRect();
      const rows = document.querySelector<HTMLElement>('.fk-rows')!.getBoundingClientRect();
      const start = document.querySelector<HTMLElement>('.nk-spn__foot .nk-spn__start')!.getBoundingClientRect();
      return {
        gapAboveButton: start.top - rows.bottom,
        roomBelowButton: bodyRect.bottom - start.bottom,
      };
    });
    expect(Math.abs(atEnd.gapAboveButton - expectedGap), `gap above foot button at ${width}`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(atEnd.roomBelowButton - expectedBottom), `room below foot button at ${width}`).toBeLessThanOrEqual(1.5);
  }
});

test('2. cursor and focused field stay above the foot on click, on Tab, and while a field grows by typing, and Tab visits rows then foot then arrow', async () => {
  await setupSmall(443);

  // A. Click a row that is partially covered by the sticky foot -> scrolls so the textarea stays above the foot.
  const partialPos = await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
    const footTop = document.querySelector<HTMLElement>('.nk-spn__foot')!.getBoundingClientRect().top;
    const r2 = document.querySelector<HTMLElement>('[data-nk-panel-row="r2"] textarea')!;
    const r2Rect = r2.getBoundingClientRect();
    // Position r2 so its top is 14px above footTop (clickable) while its bottom lies behind the foot.
    const delta = r2Rect.top - (footTop - 14);
    if (delta > 0) body.scrollTop += delta;
    const now = r2.getBoundingClientRect();
    return { x: now.left + 20, y: Math.min(now.top + 8, footTop - 4), behindBefore: now.bottom > footTop };
  });
  expect(partialPos.behindBefore).toBe(true);
  await page.mouse.click(partialPos.x, partialPos.y);
  await page.waitForTimeout(80);
  const afterClick = await page.evaluate(() => {
    const r2 = document.querySelector<HTMLElement>('[data-nk-panel-row="r2"] textarea')!;
    const foot = document.querySelector<HTMLElement>('.nk-spn__foot')!.getBoundingClientRect();
    return { focused: document.activeElement === r2, bottom: r2.getBoundingClientRect().bottom, footTop: foot.top };
  });
  expect(afterClick.focused).toBe(true);
  expect(afterClick.bottom).toBeLessThanOrEqual(afterClick.footTop);

  // B. Type newlines so the field grows while focused -> bottom of textarea stays strictly above the foot.
  await page.keyboard.press('End');
  for (let line = 1; line <= 3; line++) {
    await page.keyboard.press('Enter');
    await page.keyboard.type(`Extra line ${line}`);
    await page.waitForTimeout(60);
    const grown = await page.evaluate(() => {
      const r2 = document.querySelector<HTMLElement>('[data-nk-panel-row="r2"] textarea')!.getBoundingClientRect();
      const foot = document.querySelector<HTMLElement>('.nk-spn__foot')!.getBoundingClientRect();
      return { bottom: r2.bottom, footTop: foot.top };
    });
    expect(grown.bottom, `after line ${line}`).toBeLessThanOrEqual(grown.footTop);
  }

  // C. Tab from row 1 through every row and then to foot ("Another one") and then start arrow ("Start all").
  await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
    body.scrollTop = 0;
    document.querySelector<HTMLElement>('[data-nk-panel-row="r1"] textarea')!.focus();
  });
  await page.waitForTimeout(50);

  const visited: string[] = [];
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(40);
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      const foot = document.querySelector<HTMLElement>('.nk-spn__foot')!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const rowId = el.tagName === 'TEXTAREA' ? el.closest<HTMLElement>('[data-nk-panel-row]')?.getAttribute('data-nk-panel-row') ?? null : null;
      return {
        rowId,
        label: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '',
        inFoot: !!el.closest('.nk-spn__foot'),
        isStart: el.classList.contains('nk-spn__start'),
        bottom: r.bottom,
        footTop: foot.top,
      };
    });
    if (!info) break;
    if (info.rowId) {
      expect(info.bottom, `Tab to ${info.rowId} stays above foot`).toBeLessThanOrEqual(info.footTop);
      visited.push(info.rowId);
    } else if (info.inFoot) {
      visited.push(info.isStart ? 'start' : info.label);
      if (info.isStart) break;
    }
  }
  expect(visited).toEqual(['r2', 'r3', 'r4', 'Another one', 'start']);
});

test('3. fork flight fades the foot with the page and does not fly rows hidden behind the sticky foot', async () => {
  await page.clock.install();
  try {
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.setViewportSize({ width: 443, height: 468 });
    await page.evaluate(
      (arg) => (globalThis as unknown as OnPage).show(arg),
      { rows: FOUR_ROWS, panelOpen: true, panelFreeBelow: 96 } satisfies ForkStageState,
    );
    await page.clock.runFor(32);

    // Scroll so r3 sits behind the sticky foot while still inside body's lower edge (above body.bottom).
    const r3InFootZone = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
      const footTop = document.querySelector<HTMLElement>('.nk-spn__foot')!.getBoundingClientRect().top;
      const r3 = document.querySelector<HTMLElement>('[data-nk-panel-row="r3"] .nk-well')!;
      const delta = r3.getBoundingClientRect().top - (footTop + 4);
      body.scrollTop += delta;
      const br = body.getBoundingClientRect();
      const r3r = r3.getBoundingClientRect();
      return { behindFoot: r3r.top >= footTop, stillInsideBody: r3r.top < br.bottom - 10 };
    });
    expect(r3InFootZone).toEqual({ behindFoot: true, stillInsideBody: true });

    await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
    const flyingTexts = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')].map((el) => el.textContent ?? ''),
    );
    expect(flyingTexts.some((t) => t.includes('west cistern'))).toBe(false);
    expect(flyingTexts.some((t) => t.includes('east fence'))).toBe(false);
    expect(flyingTexts.length).toBeGreaterThanOrEqual(1);

    // Foot fades out along with the rest of the panel once x >= 0.21.
    let sawFootGone = false;
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(16);
      const state = await page.evaluate(() => {
        const fly = document.querySelector<HTMLElement>('.nk-scb__fly');
        const content = document.querySelector<HTMLElement>('.nk-scb__panel-content');
        return {
          x: fly ? parseFloat(fly.style.getPropertyValue('--nk-fly-x') || '0') : 1,
          op: content ? parseFloat(getComputedStyle(content).opacity) : 0,
        };
      });
      if (state.x >= 0.21) {
        expect(state.op).toBe(0);
        sawFootGone = true;
        break;
      }
    }
    expect(sawFootGone).toBe(true);
  } finally {
    await page.clock.resume();
  }
});
