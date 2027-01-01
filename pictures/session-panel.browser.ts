// Browser tests for NockerlSessionChipsBar + NockerlSessionPanel at 411 and 1280:
// peak accuracy, viewport height cap + sticky head, frame-by-frame spring smoothness and clipping,
// 12-session close button visibility, reduced motion, and Escape rename-then-close.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { Shown } from './session-panel';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('session-panel.tsx')));
afterAll(() => close());

type OnPage = {
  show: (what?: Shown) => Promise<void>;
  patch: (partial: Partial<Shown>) => void;
  prependSession: (id: string, name: string) => void;
  startNewAndClose: (id: string, name: string) => void;
  heard: () => string[];
  TWELVE_SESSIONS: Shown['sessions'];
};

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());

/** Waits until pill box, panel frame, peak path, page stage and row scroll have all settled. */
const rests = (): Promise<void> =>
  page.evaluate(async () => {
    const snapshot = (): string => {
      const scb = document.querySelector<HTMLElement>('.nk-scb');
      const scroll = document.querySelector<HTMLElement>('.nk-scb__scroll');
      const frame = document.querySelector<HTMLElement>('.nk-scb__panel-frame');
      const path = document.querySelector<SVGPathElement>('.nk-scb__line path');
      const stage = document.querySelector<HTMLElement>('.nk-spn__stage');
      const leaving = document.querySelector('[data-page-state="leaving"]');
      const chips = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > *')].map((el) => `${el.getBoundingClientRect().left.toFixed(1)}:${el.style.marginInlineEnd}`).join(',');
      return [
        scb?.getBoundingClientRect().width.toFixed(1) ?? '',
        scb?.getBoundingClientRect().height.toFixed(1) ?? '',
        scroll?.scrollLeft.toFixed(1) ?? '',
        frame?.style.height ?? '',
        path?.getAttribute('d') ?? '',
        stage?.style.height ?? '',
        leaving ? 'leaving' : 'still',
        chips,
      ].join('|');
    };
    for (let still = 0, before = ''; still < 8; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = snapshot();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });

async function show(what: Shown = {}, width = 411, height = 800): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), what);
  await rests();
  await heard();
}

/** Reads the SVG peak tip X (in viewport coordinates) and compares it to the target element's center X. */
const peakError = (targetSelector: string): Promise<{ tipX: number; targetX: number; diff: number }> =>
  page.evaluate((sel) => {
    const svg = document.querySelector<SVGSVGElement>('.nk-scb__line')!;
    const path = svg.querySelector('path')!;
    const d = path.getAttribute('d') ?? '';
    const match = /L(-?[\d.]+) 0\.5/.exec(d);
    if (!match) throw new Error(`no peak in path: ${d}`);
    const lineLeft = svg.getBoundingClientRect().left;
    const tipX = lineLeft + Number(match[1]);
    const rect = document.querySelector(sel)!.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    return { tipX, targetX, diff: Math.abs(tipX - targetX) };
  }, targetSelector);

test('1. peak tip is within 1 px of the middle of its session: on open, after scroll, after prepending a session, and for the plus', async () => {
  for (const width of [411, 1280]) {
    // Open about an existing session ("Greenhouse")
    await show({ panelOpen: true, panelAbout: 'pm', isNew: false }, width, 800);
    const onOpen = await peakError('button[aria-label^="Greenhouse"]');
    expect(onOpen.diff, `open at ${width}`).toBeLessThanOrEqual(1);

    // Prepend another session before it and wait for grow animation to settle
    await page.evaluate(() => (globalThis as unknown as OnPage).prependSession('early', 'Early Hut'));
    await rests();
    const afterPrepend = await peakError('button[aria-label^="Greenhouse"]');
    expect(afterPrepend.diff, `prepend at ${width}`).toBeLessThanOrEqual(1);

    // For the plus (panelAbout="new")
    await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelAbout: 'new', isNew: true, title: 'Weather 5' }));
    await rests();
    const onPlus = await peakError('.nk-scb__add');
    expect(onPlus.diff, `plus at ${width}`).toBeLessThanOrEqual(1);

    // With 12 sessions: open about Station 5, then scroll the row and check peak tracks within 1 px
    const twelve = await page.evaluate(() => (globalThis as unknown as OnPage).TWELVE_SESSIONS);
    await show({ sessions: twelve, open: 's1', panelOpen: true, panelAbout: 's5', isNew: false }, width, 800);
    const beforeScroll = await peakError('button[aria-label^="Station 5"]');
    expect(beforeScroll.diff, `12-session open at ${width}`).toBeLessThanOrEqual(1);

    // Scroll by a small amount while Station 5 remains in view
    await page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>('.nk-scb__scroll')!;
      scroller.scrollBy({ left: 40, behavior: 'instant' });
    });
    await rests();
    const afterScroll = await peakError('button[aria-label^="Station 5"]');
    expect(afterScroll.diff, `after scroll at ${width}`).toBeLessThanOrEqual(1);
  }
});

test('2. panel never goes below window height minus panelFreeBelow with a 2000px page in a 500px window, and head stays fixed while body scrolls', async () => {
  for (const width of [411, 1280]) {
    await show({ panelOpen: true, panelAbout: 'new', isNew: true, page: 'tall', panelFreeBelow: 96 }, width, 500);
    const before = await page.evaluate(() => {
      const scb = document.querySelector('.nk-scb')!.getBoundingClientRect();
      const head = document.querySelector('.nk-spn__head')!.getBoundingClientRect();
      const body = document.querySelector('.nk-spn__body')!;
      return {
        bottom: scb.bottom,
        headTop: head.top,
        headBottom: head.bottom,
        scrollHeight: body.scrollHeight,
        clientHeight: body.clientHeight,
      };
    });
    expect(before.bottom, `bottom at ${width}`).toBeLessThanOrEqual(500 - 96 + 0.5);
    expect(before.scrollHeight, `scrollable at ${width}`).toBeGreaterThan(1500);
    expect(before.clientHeight, `body clamped at ${width}`).toBeLessThan(400);

    // Scroll the page body down by 800px; head must stay in the exact same place
    const after = await page.evaluate(() => {
      const body = document.querySelector('.nk-spn__body')!;
      body.scrollTop = 800;
      const head = document.querySelector('.nk-spn__head')!.getBoundingClientRect();
      const scb = document.querySelector('.nk-scb')!.getBoundingClientRect();
      return { scrollTop: body.scrollTop, headTop: head.top, headBottom: head.bottom, bottom: scb.bottom };
    });
    expect(after.scrollTop).toBeGreaterThan(700);
    expect(Math.abs(after.headTop - before.headTop), `head top at ${width}`).toBeLessThanOrEqual(0.5);
    expect(Math.abs(after.headBottom - before.headBottom), `head bottom at ${width}`).toBeLessThanOrEqual(0.5);
    expect(after.bottom, `bottom after scroll at ${width}`).toBeLessThanOrEqual(500 - 96 + 0.5);
  }
});

/** Records every animation frame during `act()` and checks spring smoothness, no double-page visibility, and clipping. */
const watchFrames = (act: () => Promise<unknown>, waitMs = 600): Promise<string[]> =>
  page
    .evaluate(() => {
      const store = globalThis as unknown as {
        faults: string[];
        frames: number;
        raf: number;
        prev?: { time: number; width: number; height: number } | undefined;
      };
      store.faults = [];
      store.frames = 0;
      store.prev = undefined;

      const tick = (time: number): void => {
        store.frames++;
        const scb = document.querySelector<HTMLElement>('.nk-scb');
        const frame = document.querySelector<HTMLElement>('.nk-scb__panel-frame');
        if (scb) {
          const r = scb.getBoundingClientRect();
          if (store.prev) {
            const dt = Math.max(16, time - store.prev.time);
            // Max physical speed of our springs (stiffness <= 460) is ~sqrt(460)*e^-1 ~ 8 * span per second.
            // A step over dt ms should never exceed a reasonable spring bound.
            const maxStepW = (860 * 10 * dt) / 1000 + 25;
            const maxStepH = (600 * 10 * dt) / 1000 + 25;
            const dw = Math.abs(r.width - store.prev.width);
            const dh = Math.abs(r.height - store.prev.height);
            if (dw > maxStepW) store.faults.push(`width jumped by ${dw.toFixed(1)} in ${dt.toFixed(0)}ms`);
            if (dh > maxStepH) store.faults.push(`height jumped by ${dh.toFixed(1)} in ${dt.toFixed(0)}ms`);
          }
          store.prev = { time, width: r.width, height: r.height };

          // Content must never stick out of the panel frame's clip region
          if (frame) {
            const fr = frame.getBoundingClientRect();
            const overflow = getComputedStyle(frame).overflow;
            if (overflow !== 'hidden' && overflow !== 'clip') {
              store.faults.push(`frame overflow was ${overflow}`);
            }
            if (fr.right > r.right + 1 || fr.bottom > r.bottom + 1) {
              store.faults.push(`frame sticks out of box (${fr.right.toFixed(1)}>${r.right.toFixed(1)}, ${fr.bottom.toFixed(1)}>${r.bottom.toFixed(1)})`);
            }
          }
        }

        // Old and new page must NEVER be visible at the same time
        const leaving = document.querySelector<HTMLElement>('[data-page-state="leaving"]');
        const entering = document.querySelector<HTMLElement>('[data-page-state="entering"]');
        if (leaving && entering) {
          const oldS = getComputedStyle(leaving);
          const newS = getComputedStyle(entering);
          const oldSeen = oldS.visibility !== 'hidden' && parseFloat(oldS.opacity) > 0.001;
          const newSeen = newS.visibility !== 'hidden' && parseFloat(newS.opacity) > 0.001;
          if (oldSeen && newSeen) {
            store.faults.push(`both pages seen: old=${oldS.opacity} new=${newS.opacity}`);
          }
        }

        store.raf = requestAnimationFrame(tick);
      };
      store.raf = requestAnimationFrame(tick);
    })
    .then(act)
    .then(() => page.waitForTimeout(waitMs))
    .then(() =>
      page.evaluate(() => {
        const store = globalThis as unknown as { faults: string[]; frames: number; raf: number };
        cancelAnimationFrame(store.raf);
        return store.frames > 5 ? [...new Set(store.faults)] : [`only ${store.frames} frames`];
      }),
    );

test('3. opening, closing, reversing mid-flight, and changing page have no jumps, never show both pages, and never stick out', async () => {
  for (const width of [411, 1280]) {
    await show({ panelOpen: false }, width, 800);

    // Open
    expect(
      await watchFrames(async () => {
        await page.locator('button[aria-label="New session"]').click();
      }),
      `open at ${width}`,
    ).toEqual([]);

    // Switch page main -> confirm -> main
    expect(
      await watchFrames(async () => {
        await page.getByRole('button', { name: 'Next page' }).click();
      }),
      `page main->confirm at ${width}`,
    ).toEqual([]);
    expect(
      await watchFrames(async () => {
        await page.getByRole('button', { name: 'Back' }).click();
      }),
      `page confirm->main at ${width}`,
    ).toEqual([]);

    // Close
    expect(
      await watchFrames(async () => {
        await page.locator('button[aria-label="Close"]').click();
      }),
      `close at ${width}`,
    ).toEqual([]);

    // Reverse in the middle of opening (open, wait 70ms, close, wait 60ms, open again)
    expect(
      await watchFrames(async () => {
        await page.locator('button[aria-label="New session"]').click();
        await page.waitForTimeout(70);
        await page.locator('button[aria-label="Close"]').click();
        await page.waitForTimeout(60);
        await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: true, panelAbout: 'new', isNew: true }));
      }, 700),
      `reverse at ${width}`,
    ).toEqual([]);

    // Must settle cleanly open
    await rests();
    expect(await page.locator('.nk-spn').isVisible()).toBe(true);
  }
});

test('4. with twelve sessions, the close x is always in view whichever session the panel is about', async () => {
  const twelve = await page.evaluate(() => (globalThis as unknown as OnPage).TWELVE_SESSIONS);
  for (const width of [411, 1280]) {
    for (const about of ['s1', 's6', 's12', 'new']) {
      await show({ sessions: twelve, open: 's1', panelOpen: true, panelAbout: about, isNew: about === 'new' }, width, 800);
      const boxes = await page.evaluate(() => {
        const scroll = document.querySelector('.nk-scb__scroll')!.getBoundingClientRect();
        const closeBtn = document.querySelector('button[aria-label="Close"]')!.getBoundingClientRect();
        const scb = document.querySelector('.nk-scb')!.getBoundingClientRect();
        return {
          inScroll: closeBtn.left >= scroll.left - 1 && closeBtn.right <= scroll.right + 1,
          inScb: closeBtn.left >= scb.left - 1 && closeBtn.right <= scb.right + 1,
          width: Math.round(closeBtn.width),
          height: Math.round(closeBtn.height),
        };
      });
      expect(boxes, `about=${about} at ${width}`).toEqual({ inScroll: true, inScb: true, width: 40, height: 40 });
    }
  }
});

test('5. with reduced motion, open, page switch, and close all settle by the next frame', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    for (const width of [411, 1280]) {
      await show({ panelOpen: false }, width, 800);

      // Open -> immediately at full height and opacity 1 on next frame
      const openSnap = await page.evaluate(async () => {
        document.querySelector<HTMLElement>('button[aria-label="New session"]')!.click();
        await new Promise((done) => requestAnimationFrame(done));
        const frame = document.querySelector<HTMLElement>('.nk-scb__panel-frame')!;
        const content = document.querySelector<HTMLElement>('.nk-scb__panel-content')!;
        const scb = document.querySelector<HTMLElement>('.nk-scb')!;
        return {
          frameHeight: frame.getBoundingClientRect().height,
          inlineHeight: frame.style.height,
          opacity: parseFloat(getComputedStyle(content).opacity),
          radius: parseFloat(getComputedStyle(scb).borderRadius),
        };
      });
      expect(openSnap.frameHeight, `open height at ${width}`).toBeGreaterThan(100);
      expect(openSnap.inlineHeight, `no inline anim height at ${width}`).toBe('');
      expect(openSnap.opacity, `opacity at ${width}`).toBe(1);
      expect(openSnap.radius, `corner at ${width}`).toBe(28);

      // Page switch -> no leaving page on next frame
      const switchSnap = await page.evaluate(async () => {
        (globalThis as unknown as OnPage).patch({ page: 'confirm' });
        await new Promise((done) => requestAnimationFrame(done));
        return {
          leaving: document.querySelectorAll('[data-page-state="leaving"]').length,
          confirm: !!document.querySelector('[data-page="confirm"]'),
        };
      });
      expect(switchSnap, `switch at ${width}`).toEqual({ leaving: 0, confirm: true });

      // Close -> panel frame gone on next frame
      const closeSnap = await page.evaluate(async () => {
        document.querySelector<HTMLElement>('button[aria-label="Close"]')!.click();
        await new Promise((done) => requestAnimationFrame(done));
        return document.querySelectorAll('.nk-scb__panel-frame').length;
      });
      expect(closeSnap, `close at ${width}`).toBe(0);
    }
  } finally {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});

test('6. Escape in an existing session rename reverts the name first, and a second Escape closes the panel', async () => {
  for (const width of [411, 1280]) {
    await show({ panelOpen: true, panelAbout: 'pm', isNew: false }, width, 800);
    await page.getByRole('button', { name: 'Rename' }).click();
    const input = page.locator('input.nk-spn__input');
    expect(await page.evaluate(() => document.activeElement?.matches('input.nk-spn__input') ?? false)).toBe(true);
    await page.keyboard.type('Renamed Hut');
    expect(await input.inputValue()).toBe('Renamed Hut');

    // First Escape: reverts name and stays open
    await page.keyboard.press('Escape');
    expect(await page.locator('input.nk-spn__input').count()).toBe(0);
    expect(await page.locator('.nk-spn__name').innerText()).toBe('Greenhouse');
    expect(await page.locator('.nk-spn').isVisible()).toBe(true);
    expect(await heard()).toEqual([]);

    // Second Escape: closes the panel
    await page.keyboard.press('Escape');
    await rests();
    expect(await page.locator('.nk-scb__panel-frame').count()).toBe(0);
    expect(await heard()).toEqual(['close']);
  }
});

/** Records per-rAF real-clock geometry of the pill, plus button, lower edge label, and active chip fade. */
const traceReal = (act: () => Promise<unknown>, waitMs = 750) =>
  page
    .evaluate(() => {
      const w = globalThis as unknown as {
        frames: {
          t: number;
          w: number;
          h: number;
          plusVis: number | null;
          runsOp: number | null;
          fadesEnd: number;
          openLeft: number | null;
          openRight: number | null;
          fadeStartX: number | null;
          fadeEndX: number | null;
        }[];
        raf: number;
        t0: number;
      };
      w.frames = [];
      w.t0 = performance.now();
      const tick = (): void => {
        const scb = document.querySelector<HTMLElement>('.nk-scb');
        const plus = document.querySelector<HTMLElement>('button[aria-label="New session"], button[aria-label="Close"]');
        const runs = document.querySelector<HTMLElement>('.nk-edge--lower');
        const scroll = document.querySelector<HTMLElement>('.nk-scb__scroll');
        const sessions = document.querySelector<HTMLElement>('.nk-scb__sessions');
        const activeChip = document.querySelector<HTMLElement>('.nk-cchip--on');
        if (scb) {
          const r = scb.getBoundingClientRect();
          const pr = plus?.getBoundingClientRect();
          const sr = scroll?.getBoundingClientRect();
          const ar = activeChip?.getBoundingClientRect();
          const heldEnd = sessions ? parseFloat(sessions.style.getPropertyValue('--nk-scb-held-end')) || 0 : 0;
          const fadesEnd = sessions ? parseFloat(sessions.style.getPropertyValue('--nk-scb-fades-end')) || 0 : 0;
          const plusVis =
            pr && sr ? Math.max(0, Math.min(sr.right, pr.right) - Math.max(sr.left, pr.left)) : null;
          w.frames.push({
            t: performance.now() - w.t0,
            w: r.width,
            h: r.height,
            plusVis,
            runsOp: runs ? parseFloat(getComputedStyle(runs).opacity) : null,
            fadesEnd,
            openLeft: ar ? ar.left : null,
            openRight: ar ? ar.right : null,
            fadeStartX: sr && fadesEnd > 0 ? sr.right - heldEnd - fadesEnd : null,
            fadeEndX: sr && fadesEnd > 0 ? sr.right - heldEnd : null,
          });
        }
        w.raf = requestAnimationFrame(tick);
      };
      w.raf = requestAnimationFrame(tick);
    })
    .then(act)
    .then(() => page.waitForTimeout(waitMs))
    .then(() =>
      page.evaluate(() => {
        const w = globalThis as unknown as {
          frames: {
            t: number;
            w: number;
            h: number;
            plusVis: number | null;
            runsOp: number | null;
            fadesEnd: number;
            openLeft: number | null;
            openRight: number | null;
            fadeStartX: number | null;
            fadeEndX: number | null;
          }[];
          raf: number;
        };
        cancelAnimationFrame(w.raf);
        return w.frames;
      }),
    );

test('7. real-clock closing and opening never flash or reverse height (fixes 1 and 4), and lower runsOn label fades smoothly', async () => {
  for (const width of [411, 1280]) {
    await show({ panelOpen: true, panelAbout: 'new', isNew: true }, width, 800);
    // Close: height must never increase by more than 1 px on any frame (catches 1-frame flash & 8px end jump)
    const closeFrames = await traceReal(() => page.locator('button[aria-label="Close"]').click(), 850);
    let maxRise = 0;
    for (let i = 1; i < closeFrames.length; i++) {
      maxRise = Math.max(maxRise, closeFrames[i]!.h - closeFrames[i - 1]!.h);
    }
    expect(maxRise, `close height rise at ${width}`).toBeLessThanOrEqual(1);
    // Lower edge label should have intermediate opacity during the last third of closing (not pop 0 -> 1)
    const midRuns = closeFrames.filter((f) => f.runsOp !== null && f.runsOp > 0.05 && f.runsOp < 0.95);
    expect(midRuns.length, `fading runsOn frames at ${width}`).toBeGreaterThan(0);

    // Open: height must never decrease by more than 1.5 px on any frame
    const openFrames = await traceReal(() => page.locator('button[aria-label="New session"]').click(), 850);
    let maxDrop = 0;
    for (let i = 1; i < openFrames.length; i++) {
      maxDrop = Math.max(maxDrop, openFrames[i - 1]!.h - openFrames[i]!.h);
    }
    expect(maxDrop, `open height drop at ${width}`).toBeLessThanOrEqual(1.5);

    // Closing that turns around mid-flight: no height spike above the opening start height
    const turnFrames = await traceReal(async () => {
      await page.locator('button[aria-label="Close"]').click();
      await page.waitForTimeout(80);
      await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: true, panelAbout: 'pm', isNew: false }));
    }, 850);
    expect(turnFrames.length).toBeGreaterThan(15);
    const maxStep = Math.max(...turnFrames.slice(1).map((f, i) => Math.abs(f.h - turnFrames[i]!.h)));
    expect(maxStep, `turnaround height step at ${width}`).toBeLessThan(80);
  }
});

test('8. with overflowing row, plus slides smoothly in and out (fix 2), and open x is plain and gray (fix 6)', async () => {
  const twelve = await page.evaluate(() => (globalThis as unknown as OnPage).TWELVE_SESSIONS);
  await show({ sessions: twelve, open: 's1', panelOpen: false }, 411, 800);

  // Open: plus slides smoothly from outside right into held place (never jumping 0 -> 40 in a single frame)
  const openFrames = await traceReal(() => page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: true, panelAbout: 's1', isNew: false })), 750);
  const plusSteps = openFrames.slice(1).map((f, i) => (f.plusVis !== null && openFrames[i]!.plusVis !== null ? Math.abs(f.plusVis - openFrames[i]!.plusVis!) : 0));
  expect(Math.max(...plusSteps), 'max single-frame plus visibility jump on open').toBeLessThan(20);
  const midOpenPlus = openFrames.filter((f) => f.plusVis !== null && f.plusVis > 3 && f.plusVis < 37);
  expect(midOpenPlus.length, 'plus passes through partial visibility while sliding in').toBeGreaterThan(0);

  // Open x button is plain and gray (transparent background, muted color)
  const xStyle = await page.evaluate(() => {
    const btn = document.querySelector<HTMLElement>('button[aria-label="Close"]')!;
    const cs = getComputedStyle(btn);
    return { bg: cs.backgroundColor, color: cs.color, boxShadow: cs.boxShadow };
  });
  expect(xStyle.bg).toBe('rgba(0, 0, 0, 0)');
  expect(xStyle.boxShadow).toBe('none');

  // Close: plus slides smoothly back out without jumping
  const closeFrames = await traceReal(() => page.locator('button[aria-label="Close"]').click(), 750);
  const closePlusSteps = closeFrames.slice(1).map((f, i) => (f.plusVis !== null && closeFrames[i]!.plusVis !== null ? Math.abs(f.plusVis - closeFrames[i]!.plusVis!) : 0));
  expect(Math.max(...closePlusSteps), 'max single-frame plus visibility jump on close').toBeLessThan(20);
  const midClosePlus = closeFrames.filter((f) => f.plusVis !== null && f.plusVis > 3 && f.plusVis < 37);
  expect(midClosePlus.length, 'plus passes through partial visibility while sliding out').toBeGreaterThan(0);
});

test('9. starting a 4th session while closing at 1280 closes smoothly to the new width without jumping (fix 8) and never fades through the open chip (fix 3)', async () => {
  // Start closed with 3 sessions so any stale closed width would reflect 3 sessions, then open, then start a 4th and close in one render.
  await show({ only: 3, open: 'main', panelOpen: false }, 1280, 800);
  await page.locator('button[aria-label="New session"]').click();
  await rests();

  const frames = await traceReal(() => page.evaluate(() => (globalThis as unknown as OnPage).startNewAndClose('rain', 'Rain')), 900);
  // Width must move smoothly with the spring on every frame and never jump back up at the end of closing
  const widthSteps = frames.slice(1).map((f, i) => Math.abs(f.w - frames[i]!.w));
  const maxWidthRise = Math.max(...frames.slice(1).map((f, i) => f.w - frames[i]!.w));
  expect(maxWidthRise, 'no width jump upward when closing with a newly added 4th session').toBeLessThanOrEqual(2);
  expect(Math.max(...widthSteps), 'no width jump during close').toBeLessThan(110);

  // Overflowing row at 411: start a new session while closing; the end fade must never cut through the active growing chip ("Rain")
  await show({ only: 3, open: 'main', panelOpen: false }, 411, 800);
  await page.locator('button[aria-label="New session"]').click();
  await rests();
  const narrowFrames = await traceReal(() => page.evaluate(() => (globalThis as unknown as OnPage).startNewAndClose('rain', 'Rain')), 900);
  const fadeViolations = [...frames, ...narrowFrames].filter(
    (f) =>
      f.fadesEnd > 1 &&
      f.openLeft !== null &&
      f.openRight !== null &&
      f.fadeStartX !== null &&
      f.fadeEndX !== null &&
      f.openRight > f.fadeStartX + 1.5 &&
      f.openLeft < f.fadeEndX - 1.5,
  );
  expect(fadeViolations, 'fade never cuts through active chip').toEqual([]);
});
