// Browser tests for quiet NockerlSelect and closed-field note: geometry parity with small ghost button,
// 44px hit target without inflating the line, truncation (note first, then name), open list placement
// (6px below, left-aligned, content-sized, flips above, unclipped over panel edge), textarea tap behavior,
// Escape / outside click closing only the list with focus restored, panel scrolling, row stability, and fork flight.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { QuietState } from './quiet-select';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

type OnPage = {
  show: (initial?: QuietState) => Promise<void>;
  patch: (partial: Partial<QuietState>) => void;
  triggerFork: () => void;
};

beforeAll(async () => {
  ({ page, close } = await open('quiet-select.tsx', [], { viewport: { width: 443, height: 800 }, reducedMotion: 'reduce' }));
});
afterAll(() => close());

async function setup(initial: QuietState = {}, width = 443, height = 800): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.evaluate((arg) => (globalThis as unknown as OnPage).show(arg), initial);
  await page.waitForTimeout(30);
}

const openLists = (): Promise<number> =>
  page.evaluate(() => [...document.querySelectorAll('[role=listbox]')].filter((el) => !el.closest('[inert]')).length);

test('closed quiet select has 14/20 light label, 12/16 note on one baseline, 16px arrow (8px drawn), 32px height, 44px touch, and ghost hover', async () => {
  await setup({ mode: 'lab' }, 640, 640);
  const metrics = await page.evaluate(() => {
    const ghost = document.querySelector<HTMLButtonElement>('#ghost-btn')!;
    const quiet = document.querySelector<HTMLButtonElement>('#quiet-note-line button[role=combobox]')!;
    const ghostRect = ghost.getBoundingClientRect();
    const quietRect = quiet.getBoundingClientRect();
    const valEl = quiet.querySelector<HTMLElement>('.nk-sel__value')!;
    const noteEl = quiet.querySelector<HTMLElement>('.nk-sel__note')!;
    const valRect = valEl.getBoundingClientRect();
    const noteRect = noteEl.getBoundingClientRect();
    const quietSvg = quiet.querySelector('svg')!;
    const svgRect = quietSvg.getBoundingClientRect();
    const pathRect = quietSvg.querySelector('path')!.getBoundingClientRect();
    const vcs = getComputedStyle(valEl);
    const ncs = getComputedStyle(noteEl);
    const qcs = getComputedStyle(quiet);
    const gcs = getComputedStyle(ghost);
    const afterCs = getComputedStyle(quiet, '::after');
    // Compare rendered text baselines using Range rects on the text nodes themselves.
    const valRange = document.createRange();
    valRange.selectNodeContents(valEl.firstChild!);
    const noteRange = document.createRange();
    noteRange.selectNodeContents(noteEl.firstChild!);
    const vr = valRange.getBoundingClientRect();
    const nr = noteRange.getBoundingClientRect();
    return {
      ghostHeight: ghostRect.height,
      quietHeight: quietRect.height,
      ghostLineHeight: document.querySelector('#ghost-line')!.getBoundingClientRect().height,
      quietLineHeight: document.querySelector('#quiet-note-line')!.getBoundingClientRect().height,
      valFont: `${vcs.fontWeight} ${vcs.fontSize}/${vcs.lineHeight}`,
      noteFont: `${ncs.fontWeight} ${ncs.fontSize}/${ncs.lineHeight}`,
      noteGap: Math.round(noteRect.left - valRect.right),
      arrowGap: Math.round(svgRect.left - noteRect.right),
      drawnArrowGap: Math.round(pathRect.left - noteRect.right),
      svgSize: [Math.round(svgRect.width), Math.round(svgRect.height)],
      drawnArrowWidth: Math.round(pathRect.width),
      baselineDiff: Math.abs(vr.bottom - nr.bottom),
      quietRadius: qcs.borderRadius,
      ghostRadius: gcs.borderRadius,
      quietBg: qcs.backgroundColor,
      afterTop: parseFloat(afterCs.top),
      afterBottom: parseFloat(afterCs.bottom),
    };
  });
  expect(metrics.quietHeight).toBe(32);
  expect(metrics.quietHeight).toBe(metrics.ghostHeight);
  expect(metrics.quietLineHeight).toBe(metrics.ghostLineHeight);
  expect(metrics.valFont).toBe('300 14px/20px');
  expect(metrics.noteFont).toBe('300 12px/16px');
  // 14px and 12px Outfit on one baseline have text-box bottoms within 1px (descent delta ~0.4px).
  expect(metrics.baselineDiff).toBeLessThanOrEqual(1);
  expect(metrics.noteGap).toBe(8);
  expect(metrics.arrowGap).toBe(6);
  expect(metrics.drawnArrowGap).toBe(10);
  expect(metrics.svgSize).toEqual([16, 16]);
  expect(metrics.drawnArrowWidth).toBe(8);
  expect(metrics.quietRadius).toBe(metrics.ghostRadius);
  expect(metrics.quietBg).toBe('rgba(0, 0, 0, 0)');
  // 32px button + 6px above + 6px below = 44px touch target without changing the 32px line height.
  expect([metrics.afterTop, metrics.afterBottom]).toEqual([-6, -6]);

  // Verify the 44px hit target responds 4px above the 32px visual button.
  const box = (await page.locator('#quiet-note-line button[role=combobox]').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y - 4);
  expect(await openLists()).toBe(1);
  await page.keyboard.press('Escape');
  expect(await openLists()).toBe(0);

  // Hover wash matches the small ghost button.
  await page.locator('#ghost-btn').hover();
  const ghostHoverBg = await page.locator('#ghost-btn').evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.locator('#quiet-line button[role=combobox]').hover();
  const quietHoverBg = await page.locator('#quiet-line button[role=combobox]').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(quietHoverBg).toBe(ghostHoverBg);
});

test('width fits its words, and when narrowed, first the note truncates and then the name', async () => {
  await setup({ mode: 'lab', narrowWidth: 300 }, 640, 640);
  const measureNarrow = () =>
    page.evaluate(() => {
      const btn = document.querySelector<HTMLElement>('#narrow-box button[role=combobox]')!;
      const val = btn.querySelector<HTMLElement>('.nk-sel__value')!;
      const note = btn.querySelector<HTMLElement>('.nk-sel__note')!;
      return {
        btnWidth: Math.round(btn.getBoundingClientRect().width),
        valCut: val.scrollWidth > val.clientWidth,
        noteCut: note.scrollWidth > note.clientWidth,
        noteWidth: Math.round(note.getBoundingClientRect().width),
      };
    });

  const full = await measureNarrow();
  // As wide as its words, not stretched to the 300px parent.
  expect(full.btnWidth).toBeLessThan(240);
  expect([full.valCut, full.noteCut]).toEqual([false, false]);

  // Narrow enough to cut the note, while keeping the full label intact.
  await page.evaluate((w) => (globalThis as unknown as OnPage).patch({ narrowWidth: w }), full.btnWidth - 22);
  const noteCut = await measureNarrow();
  expect([noteCut.valCut, noteCut.noteCut, noteCut.noteWidth > 0]).toEqual([false, true, true]);

  // Narrower than the label itself: now the label truncates with ellipsis too.
  await page.evaluate(() => (globalThis as unknown as OnPage).patch({ narrowWidth: 72 }));
  const nameCut = await measureNarrow();
  expect(nameCut.valCut).toBe(true);
});

test('open list begins 6 below the words, left-aligned, sized to its names, flips above, and renders note in normal select', async () => {
  await setup({ mode: 'lab' }, 640, 640);

  // Short list: as wide as its names need (narrower than a wide field, not stretched).
  await page.getByRole('combobox', { name: 'Short list' }).click();
  const shortPop = await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  const shortMetrics = await shortPop.evaluate((pop) => {
    const btn = document.querySelector('#short-box button[role=combobox]')!.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    return {
      leftDiff: Math.round(pr.left - btn.left),
      gapBelow: Math.round(pr.top - btn.bottom),
      width: Math.round(pr.width),
    };
  });
  expect([shortMetrics.leftDiff, shortMetrics.gapBelow]).toEqual([0, 6]);
  expect(shortMetrics.width).toBeLessThan(160);
  await page.keyboard.press('Escape');

  // Near the bottom of the viewport: opens 6 above the words.
  await page.getByRole('combobox', { name: 'Bottom account' }).click();
  const bottomPop = await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  const aboveMetrics = await bottomPop.evaluate((pop) => {
    const btn = document.querySelector('#bottom-box button[role=combobox]')!.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    return {
      side: pop.getAttribute('data-side'),
      leftDiff: Math.round(pr.left - btn.left),
      gapAbove: Math.round(btn.top - pr.bottom),
    };
  });
  expect([aboveMetrics.side, aboveMetrics.leftDiff, aboveMetrics.gapAbove]).toEqual(['top', 0, 6]);
  await page.keyboard.press('Escape');

  // Normal select with note shows muted gray note behind the chosen label.
  const normal = await page.evaluate(() => {
    const box = document.querySelector('#normal-box')!;
    const val = box.querySelector<HTMLElement>('.nk-sel__value')!;
    const note = box.querySelector<HTMLElement>('.nk-sel__note')!;
    return {
      valText: val.textContent,
      noteText: note.textContent,
      differentColors: getComputedStyle(val).color !== getComputedStyle(note).color,
    };
  });
  expect(normal).toEqual({ valText: 'Personal 2', noteText: '38% left', differentColors: true });
});

test('in a fork row: tap does not focus textarea, list extends past panel edge, Escape and outside click close only list, and choosing keeps text and layout', async () => {
  await setup({ mode: 'fork' }, 443, 800);

  // Words of the quiet select begin at the exact same x as the words of the field above.
  const wordAlignDiff = await page.evaluate(() => {
    const well = document.querySelectorAll('.nk-area__well')[0]!;
    const fieldLeft = well.querySelector('textarea')!.getBoundingClientRect().left;
    const quietLeft = well.querySelector('.nk-sel__value')!.getBoundingClientRect().left;
    return Math.round(quietLeft - fieldLeft);
  });
  expect(wordAlignDiff).toBe(0);

  // Type extra text into the second row first.
  const ta = page.getByRole('textbox', { name: 'Idea 2' });
  await ta.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' now');
  const typedText = await ta.inputValue();
  expect(typedText).toBe('Read the soil sensors by the east fence now');

  const beforeRow = await page.evaluate(() => {
    const well = document.querySelectorAll('.nk-area__well')[1]!.getBoundingClientRect();
    const mic = document.querySelectorAll('.nk-area__well')[1]!.querySelector('.nk-area__end')!.getBoundingClientRect();
    return { height: Math.round(well.height), micTop: Math.round(mic.top), micRight: Math.round(mic.right) };
  });

  // Tap quiet select in the second row: opens list, cursor leaves textarea (not focused), list extends below panel edge unclipped.
  const secondSelect = page.getByRole('combobox', { name: 'Account for East Fence' });
  await secondSelect.click();
  const pop = await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  const checkOpen = await pop.evaluate((el) => {
    const pr = el.getBoundingClientRect();
    const panel = document.querySelector('.nk-scb')!.getBoundingClientRect();
    const taEl = document.querySelectorAll('textarea')[1]!;
    const selEl = document.querySelectorAll('button[role=combobox]')[1]!;
    const sr = selEl.getBoundingClientRect();
    const lastOpt = el.querySelectorAll('[role=option]')[2]!;
    const lr = lastOpt.getBoundingClientRect();
    return {
      taFocused: document.activeElement === taEl,
      selFocused: document.activeElement === selEl,
      gapBelow: Math.round(pr.top - sr.bottom),
      leftDiff: Math.round(pr.left - sr.left),
      extendsBelowPanel: pr.bottom > panel.bottom,
      lastOptionHittable: lastOpt.contains(document.elementFromPoint(lr.left + lr.width / 2, lr.top + lr.height / 2)),
    };
  });
  expect(checkOpen).toEqual({
    taFocused: false,
    selFocused: true,
    gapBelow: 6,
    leftDiff: 0,
    extendsBelowPanel: true,
    lastOptionHittable: true,
  });

  // Escape closes ONLY the list, panel stays open, select keeps focus.
  await page.keyboard.press('Escape');
  expect(await openLists()).toBe(0);
  expect(await page.locator('.nk-spn').count()).toBe(1);
  expect(await page.evaluate(() => document.activeElement === document.querySelectorAll('button[role=combobox]')[1])).toBe(true);

  // Tap beside the open list closes ONLY the list, panel stays open, select keeps focus.
  await secondSelect.click();
  await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  await page.mouse.click(400, 760);
  expect(await openLists()).toBe(0);
  expect(await page.locator('.nk-spn').count()).toBe(1);
  expect(await page.evaluate(() => document.activeElement === document.querySelectorAll('button[role=combobox]')[1])).toBe(true);

  // Choosing another account updates the words at once without moving the row or losing typed text.
  await secondSelect.click();
  await page.getByRole('option', { name: /Personal 1/ }).click();
  expect(await openLists()).toBe(0);
  expect(await secondSelect.textContent()).toBe('Personal 126% left');
  expect(await ta.inputValue()).toBe('Read the soil sensors by the east fence now');
  const afterRow = await page.evaluate(() => {
    const well = document.querySelectorAll('.nk-area__well')[1]!.getBoundingClientRect();
    const mic = document.querySelectorAll('.nk-area__well')[1]!.querySelector('.nk-area__end')!.getBoundingClientRect();
    return { height: Math.round(well.height), micTop: Math.round(mic.top), micRight: Math.round(mic.right) };
  });
  expect(afterRow).toEqual(beforeRow);
});

test('when the panel scrolls, the open list moves along with its words', async () => {
  await setup({ mode: 'fork', extraRows: 5 }, 443, 640);
  const firstSelect = page.getByRole('combobox', { name: 'Account for South Ridge' });
  await firstSelect.click();
  const pop = await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  const beforeTop = await pop.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.nk-spn__body')!.scrollTop = 40;
  });
  await page.waitForFunction(
    (expected) => Math.abs(document.querySelector('.nk-sel__pop')!.getBoundingClientRect().top - expected) <= 1,
    beforeTop - 40,
  );
  const afterTop = await pop.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(afterTop).toBe(beforeTop - 40);
});

test('when a fork row flies up into the pill while its list is open, the list goes away first', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await setup({ mode: 'fork' }, 443, 800);
  await page.getByRole('combobox', { name: 'Account for South Ridge' }).click();
  await page.waitForSelector('.nk-sel__pop[data-shown=true]');
  expect(await openLists()).toBe(1);

  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  // Immediately as flight begins, the open list is already gone (not left floating over the flying row).
  const duringFlight = await page.evaluate(() => ({
    openLists: [...document.querySelectorAll('[role=listbox]')].filter((el) => !el.closest('[inert]')).length,
    anyPopoverOpen: document.querySelectorAll('.nk-above:popover-open').length,
    flyingCount: document.querySelectorAll('.nk-scb__fly').length,
  }));
  expect(duringFlight.openLists).toBe(0);
  expect(duringFlight.anyPopoverOpen).toBe(0);
  expect(duringFlight.flyingCount).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});
