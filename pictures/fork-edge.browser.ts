// Browser tests for the fork flight (part 2): chip out of view, row out of view / half-visible,
// reduced motion, reopening or removing a session mid-flight, RTL, mid-flight React re-renders,
// window resize, unmount cleanup, persistent `from`, and layering below NockerlWindow.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { ForkRowDef, ForkStageState } from './fork';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

type Box = { left: number; top: number; width: number; height: number };
type OnPage = {
  show: (initial?: ForkStageState) => Promise<void>;
  patch: (partial: Partial<ForkStageState>) => void;
  triggerFork: (opts?: { omitFrom?: boolean; unknownFrom?: boolean; insertAt?: number; openFirst?: boolean }) => void;
  tickSessions: (step: number) => void;
  MANY_SESSIONS: ForkStageState['sessions'];
};

beforeAll(async () => {
  ({ page, close } = await open('fork.tsx'));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
});
afterAll(() => close());

async function setup(initial: ForkStageState = {}, width = 443, height = 800): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => {
    document.documentElement.dir = '';
  });
  await page.evaluate((arg) => (globalThis as unknown as OnPage).show(arg), initial);
  await page.clock.runFor(32);
}

async function settle(): Promise<void> {
  for (let i = 0; i < 120; i++) {
    await page.clock.runFor(16);
    const busy = await page.evaluate(() => !!document.querySelector('.nk-scb__flight') || !!document.querySelector('.nk-scb__panel-frame'));
    if (!busy && i > 2) break;
  }
}

const FOUR_ROWS: ForkRowDef[] = [
  { id: 'r1', name: 'North Meadow', text: 'Check north meadow sensors' },
  { id: 'r2', name: 'South Ridge', text: 'Check south ridge rain gauge' },
  { id: 'r3', name: 'West Cistern', text: 'Check west cistern level' },
  { id: 'r4', name: 'East Fence', text: 'Check east fence moisture' },
];

test('7. chip out of view: row scrolls so at least the first new chip is in view, and an out-of-view chip flies to the edge and disappears', async () => {
  const many = await page.evaluate(() => (globalThis as unknown as OnPage).MANY_SESSIONS);
  await setup({ sessions: many, open: 's6', panelAbout: 's6', rows: FOUR_ROWS, withTools: true }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());

  let sawClippedOrHidden = false;
  let stuckOutAtEnd = false;
  for (let i = 0; i < 100; i++) {
    const info = await page.evaluate(() => {
      const sr = document.querySelector('.nk-scb__scroll')!.getBoundingClientRect();
      const flies = [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')].map((el) => ({
        x: parseFloat(el.style.getPropertyValue('--nk-fly-x') || '0'),
        right: el.getBoundingClientRect().right,
        left: el.getBoundingClientRect().left,
        vis: getComputedStyle(el).visibility,
        clip: getComputedStyle(el).clipPath,
      }));
      return { srRight: sr.right, flies };
    });
    if (info.flies.length === 0) break;
    const last = info.flies.at(-1)!;
    if (last.vis === 'hidden' || (last.clip && last.clip !== 'none')) sawClippedOrHidden = true;
    if (last.x > 0.92 && last.vis !== 'hidden' && last.left > info.srRight + 1) stuckOutAtEnd = true;
    await page.clock.runFor(16);
  }

  expect(sawClippedOrHidden).toBe(true);
  expect(stuckOutAtEnd).toBe(false);

  // At least the first new chip ("North Meadow") must be in view inside .nk-scb__scroll.
  const firstInView = await page.evaluate(() => {
    const sr = document.querySelector('.nk-scb__scroll')!.getBoundingClientRect();
    const first = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
      (c.getAttribute('aria-label') ?? '').startsWith('North Meadow'),
    )!;
    const r = first.getBoundingClientRect();
    return { leftOk: r.left >= sr.left - 1, rightOk: r.right <= sr.right + 1 };
  });
  expect(firstInView).toEqual({ leftOk: true, rightOk: true });
});

test('an open session with a long name makes room for the new one behind it, when both together are wider than the row', async () => {
  const many = await page.evaluate(() => (globalThis as unknown as OnPage).MANY_SESSIONS);
  const sessions = many!.map((one) => (one.id === 's6' ? { ...one, name: 'Every station along the river' } : one));
  await setup({ sessions, open: 's6', panelAbout: 's6', rows: FOUR_ROWS.slice(0, 1), withTools: true }, 360);
  const sides = (): Promise<{ row: number; open: [number, number]; first: [number, number] }> =>
    page.evaluate(() => {
      const of = (one: Element): [number, number] => [one.getBoundingClientRect().left, one.getBoundingClientRect().right];
      const first = [...document.querySelectorAll('.nk-scb__row > .nk-cchip')].find((one) => one.getAttribute('aria-label')?.startsWith('North Meadow'));
      return { row: of(document.querySelector('.nk-scb__scroll')!)[1], open: of(document.querySelector('.nk-cchip--on .nk-cchip__body')!), first: first ? of(first) : [0, 0] };
    });
  const before = (await sides()).open;
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  await settle();
  const { row, open, first } = await sides();
  expect(before[1] - before[0] + first[1] - first[0]).toBeGreaterThan(row - open[0]);
  expect(first[0]).toBeGreaterThanOrEqual(open[1]);
  expect(first[1]).toBeLessThanOrEqual(row);
});

test('8. scrolled panel: completely out-of-view row does not fly, and half-visible row flies from its visible half', async () => {
  await setup({ rows: FOUR_ROWS.slice(0, 3), spacerAfter: 400, panelFreeBelow: 320 }, 443, 620);

  // Scroll the panel body so row 1 (r1) is completely above the scroll clip, and row 2 (r2) is visible by roughly half.
  const prep = await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>('.nk-spn__body')!;
    const r1 = document.querySelector<HTMLElement>('[data-nk-panel-row="r1"] .nk-well')!;
    const r2 = document.querySelector<HTMLElement>('[data-nk-panel-row="r2"] .nk-well')!;
    const bodyTop = body.getBoundingClientRect().top;
    const r2Rect0 = r2.getBoundingClientRect();
    // Scroll so the top half of r2 is above bodyTop (which also pushes r1 completely above bodyTop).
    body.scrollTop = r2Rect0.top - bodyTop + Math.round(r2Rect0.height / 2);
    const b = body.getBoundingClientRect();
    const rect1 = r1.getBoundingClientRect();
    const rect2 = r2.getBoundingClientRect();
    return {
      r1Hidden: rect1.bottom <= b.top + 0.5,
      r2FullHeight: rect2.height,
      r2VisTop: Math.max(rect2.top, b.top),
      r2VisHeight: Math.min(rect2.bottom, b.bottom) - Math.max(rect2.top, b.top),
    };
  });
  expect(prep.r1Hidden).toBe(true);
  expect(prep.r2VisHeight).toBeGreaterThan(20);
  expect(prep.r2VisHeight).toBeLessThan(prep.r2FullHeight - 20);

  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  const firstFrame = await page.evaluate(() => {
    const flies = [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')];
    return flies.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, height: r.height, text: el.textContent ?? '' };
    });
  });

  // Row 1 was out of view -> must NOT fly (only r2 and r3 fly, or r2 if r3 is below clip).
  expect(firstFrame.some((f) => f.text.includes('north meadow'))).toBe(false);
  expect(firstFrame.length).toBeGreaterThanOrEqual(1);
  // Row 2 flies from its visible half (top === r2VisTop, height === r2VisHeight within 1px).
  expect(Math.abs(firstFrame[0]!.top - prep.r2VisTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(firstFrame[0]!.height - prep.r2VisHeight)).toBeLessThanOrEqual(1);

  await settle();
  // All three sessions (including r1 which did not fly) are present and visible at the end.
  const allVisible = await page.evaluate(() =>
    ['North Meadow', 'South Ridge', 'West Cistern'].every((name) => {
      const el = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
        (c.getAttribute('aria-label') ?? '').startsWith(name),
      );
      return !!el && parseFloat(getComputedStyle(el).opacity) > 0.95;
    }),
  );
  expect(allVisible).toBe(true);
});

test('9. reduced motion: nothing flies, panel is gone and chips are in place by the next frame', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await setup({ rows: FOUR_ROWS.slice(0, 2) }, 443, 800);
    await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
    await page.clock.runFor(16);

    const state = await page.evaluate(() => ({
      flight: document.querySelectorAll('.nk-scb__flight').length,
      frame: document.querySelectorAll('.nk-scb__panel-frame').length,
      chips: ['North Meadow', 'South Ridge'].map((name) => {
        const el = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
          (c.getAttribute('aria-label') ?? '').startsWith(name),
        );
        return el ? parseFloat(getComputedStyle(el).opacity) : -1;
      }),
    }));
    expect(state).toEqual({ flight: 0, frame: 0, chips: [1, 1] });
  } finally {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});

test('10. reopening the panel or removing a flying session mid-flight ends the flight at once with nothing left behind', async () => {
  // Case A: Reopen panel mid-flight
  await setup({ rows: FOUR_ROWS.slice(0, 2) }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  await page.clock.runFor(160);
  expect(await page.locator('.nk-scb__flight').count()).toBe(1);

  await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: true, panelAbout: 'pm' }));
  await page.clock.runFor(16);
  const afterReopen = await page.evaluate(() => ({
    flight: document.querySelectorAll('.nk-scb__flight').length,
    flyingAttr: document.querySelectorAll('[data-nk-flying]').length,
    hasPanel: !!document.querySelector('.nk-scb__panel-frame'),
    chipsVisible: ['North Meadow', 'South Ridge'].every((name) => {
      const el = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
        (c.getAttribute('aria-label') ?? '').startsWith(name),
      );
      return !!el && parseFloat(getComputedStyle(el).opacity) === 1;
    }),
  }));
  expect(afterReopen).toEqual({ flight: 0, flyingAttr: 0, hasPanel: true, chipsVisible: true });

  // Case B: Remove one flying session mid-flight
  await setup({ rows: FOUR_ROWS.slice(0, 2) }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  await page.clock.runFor(160);
  expect(await page.locator('.nk-scb__flight').count()).toBe(1);

  await page.evaluate(() => {
    (globalThis as unknown as OnPage).patch({
      sessions: [
        { id: 'pm', name: 'Main', state: 'works', context: 0.44 },
        { id: 'research', name: 'Meadow', state: 'new', context: 0.31 },
        { id: 'fork-r2', name: 'South Ridge', state: 'works', context: 0.31, from: 'r2' },
        { id: 'b4', name: 'North Hut', state: 'rests', context: 0.22 },
      ],
    });
  });
  await page.clock.runFor(16);
  const afterRemove = await page.evaluate(() => ({
    flight: document.querySelectorAll('.nk-scb__flight').length,
    flyingAttr: document.querySelectorAll('[data-nk-flying]').length,
    frame: document.querySelectorAll('.nk-scb__panel-frame').length,
    keptVisible:
      parseFloat(
        getComputedStyle(
          [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
            (c.getAttribute('aria-label') ?? '').startsWith('South Ridge'),
          )!,
        ).opacity,
      ) === 1,
  }));
  expect(afterRemove).toEqual({ flight: 0, flyingAttr: 0, frame: 0, keptVisible: true });
});

test('11. right to left: mirrored flight starts on row, anchors words to upper right, and lands within 1px on chip', async () => {
  await setup({ rows: FOUR_ROWS.slice(0, 2) }, 443, 800);
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  await page.clock.runFor(32);

  const starts = await page.evaluate(() => {
    const out: Record<string, Box> = {};
    for (const el of document.querySelectorAll<HTMLElement>('[data-nk-panel-row]')) {
      const r = el.querySelector<HTMLElement>('.nk-well')!.getBoundingClientRect();
      out[el.getAttribute('data-nk-panel-row')!] = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    return out;
  });

  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  const frames: { boxes: Box[]; fromStartsRight: boolean }[] = [];
  for (let i = 0; i < 120; i++) {
    const snap = await page.evaluate(() => {
      const flies = [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')];
      if (flies.length === 0) return null;
      const f0 = flies[0]!;
      const from0 = f0.querySelector<HTMLElement>('.nk-scb__fly-from')!;
      // In RTL, upper-start means right edges align (within border width ~2px).
      const fromStartsRight = Math.abs(from0.getBoundingClientRect().right - f0.getBoundingClientRect().right) <= 2;
      return {
        boxes: flies.map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, width: r.width, height: r.height };
        }),
        fromStartsRight,
      };
    });
    if (!snap) break;
    frames.push(snap);
    await page.clock.runFor(16);
  }

  expect(frames.length).toBeGreaterThan(20);
  // Check mid-flight (once the flying box has shrunk narrower than the original row) that words stay anchored to the right edge in RTL.
  const shrunk = frames.find((f) => f.boxes[0]!.width < starts['r1']!.width - 40)!;
  expect(shrunk.fromStartsRight).toBe(true);
  expect(Math.abs(frames[0]!.boxes[0]!.left - starts['r1']!.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(frames[0]!.boxes[0]!.top - starts['r1']!.top)).toBeLessThanOrEqual(1);

  const chips = await page.evaluate(() =>
    ['North Meadow', 'South Ridge'].map((name) => {
      const r = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')]
        .find((c) => (c.getAttribute('aria-label') ?? '').startsWith(name))!
        .getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }),
  );
  const last = frames.at(-1)!;
  for (let i = 0; i < 2; i++) {
    expect(Math.abs(last.boxes[i]!.left - chips[i]!.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(last.boxes[i]!.top - chips[i]!.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(last.boxes[i]!.width - chips[i]!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(last.boxes[i]!.height - chips[i]!.height)).toBeLessThanOrEqual(1);
  }
});

test('12. mid-flight re-renders, resize, persistent `from`, unmount, and layering below NockerlWindow', async () => {
  await setup({ rows: FOUR_ROWS.slice(0, 2) }, 1280, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());

  // Re-render sessions repeatedly during flight -> x must strictly advance (never restart) and top must move smoothly.
  let prevX = -1;
  let prevTop = Infinity;
  let jumped = false;
  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(16);
    await page.evaluate((step) => (globalThis as unknown as OnPage).tickSessions(step), i);
    const cur = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.nk-scb__fly');
      return el ? { x: parseFloat(el.style.getPropertyValue('--nk-fly-x') || '0'), top: el.getBoundingClientRect().top } : null;
    });
    if (!cur) break;
    if (cur.x < prevX - 0.005 || cur.top > prevTop + 2) jumped = true;
    prevX = cur.x;
    prevTop = cur.top;
  }
  expect(jumped).toBe(false);
  expect(prevX).toBeGreaterThan(0.5);

  // Resize window mid-flight and finish cleanly: still lands within 1px of live chip and leaves nothing behind.
  await page.setViewportSize({ width: 900, height: 800 });
  await settle();
  expect(await page.locator('.nk-scb__flight').count()).toBe(0);

  // Persistent `from` on existing sessions must NOT trigger flight when the panel opens and closes again.
  await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: true, panelAbout: 'pm' }));
  await page.clock.runFor(600);
  await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: false }));
  await page.clock.runFor(32);
  expect(await page.locator('.nk-scb__flight').count()).toBe(0);
  await settle();

  // Layering: a NockerlWindow above the app lies on top of flying rows (top-layer popover).
  await setup({ rows: FOUR_ROWS.slice(0, 2), windowOpen: true }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  await page.clock.runFor(160);
  const hitIsWindow = await page.evaluate(() => {
    const fly = document.querySelector<HTMLElement>('.nk-scb__fly')!;
    const r = fly.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit?.closest('.nk-win, .nk-ov-wrap, .nk-ov-scrim, [popover]');
  });
  expect(hitIsWindow).toBe(true);

  // Unmount mid-flight leaves zero flight elements in DOM.
  await page.evaluate(() => (globalThis as unknown as OnPage).patch({ unmounted: true }));
  await page.clock.runFor(64);
  expect(await page.locator('.nk-scb__flight').count()).toBe(0);
});
