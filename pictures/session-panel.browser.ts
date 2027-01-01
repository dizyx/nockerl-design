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
