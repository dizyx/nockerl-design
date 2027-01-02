// Real-browser verification for NockerlCard:
// - long unbroken title, 200-char note, two-word title at 224px with 3 actions, 200% font scale at 320px, RTL
// - stretched grid card pins foot to the bottom (static and expandable)
// - two expandable cards opening/closing together + mid-flight tap reversal without jumping
// - pressable / href card rises on hover, outlines on focus-visible, keeps nested controls independently clickable
// - flush removes padding and clips to corners
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { MountCardOpts } from './card';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: (() => Promise<void>) | undefined;

beforeAll(async () => {
  ({ page, close } = await open('card.tsx', ['--disable-3d-apis'], {
    viewport: { width: 900, height: 900 },
    reducedMotion: 'reduce',
  }));
}, 30_000);

afterAll(() => close?.());

const mount = (opts: MountCardOpts): Promise<void> =>
  page.evaluate((o) => (globalThis as unknown as { mountCard: (o: MountCardOpts) => Promise<void> }).mountCard(o), opts);
const log = (): Promise<string[]> =>
  page.evaluate(() => (globalThis as unknown as { cardLog: () => string[] }).cardLog());

test('stress: long unbroken title, 200-letter note, 3 actions at 224px and 320px, and 200% text scale never overflow', async () => {
  for (const cfg of [
    { width: 224, fontScale: 1 },
    { width: 320, fontScale: 1 },
    { width: 320, fontScale: 2 },
  ]) {
    await mount({ mode: 'stress', ...cfg });
    const check = await page.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLElement>('.nk-card')];
      return cards.map((card) => {
        const cr = card.getBoundingClientRect();
        const title = card.querySelector<HTMLElement>('.nk-card__title-text')!;
        const tr = title.getBoundingClientRect();
        const btns = [...card.querySelectorAll<HTMLElement>('.nk-card__actions button')].map((b) => b.getBoundingClientRect());
        return {
          id: card.id,
          overflowsX: card.scrollWidth > card.clientWidth + 1,
          titleVisible: tr.width > 40 && tr.right <= cr.right + 1 && tr.left >= cr.left - 1,
          allActionsInside: btns.every((b) => b.left >= cr.left - 1 && b.right <= cr.right + 1 && b.width >= 30),
          // A name without an end never squeezes the number behind it.
          countWhole: [...card.querySelectorAll<HTMLElement>('.nk-badge')].every((b) => b.scrollWidth <= b.clientWidth),
        };
      });
    });
    for (const item of check) {
      expect({ ...cfg, ...item }).toEqual({ ...cfg, id: item.id, overflowsX: false, titleVisible: true, allActionsInside: true, countWhole: true });
    }
    // At 224px the two-word title is not cut off because actions wrap neatly onto a second row.
    if (cfg.width === 224) {
      const cut = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('#two-words .nk-card__title-text')!;
        return el.scrollWidth > el.clientWidth + 1;
      });
      expect(cut).toBe(false);
    }
  }
});

test('RTL flips icon, actions, chevron, and foot cleanly without overflow', async () => {
  await mount({ mode: 'stress', width: 360, dir: 'rtl' });
  const rtl = await page.evaluate(() => {
    const card = document.getElementById('two-words')!;
    const icon = card.querySelector<HTMLElement>('.nk-inset')!.getBoundingClientRect();
    const title = card.querySelector<HTMLElement>('.nk-card__title')!.getBoundingClientRect();
    const actions = card.querySelector<HTMLElement>('.nk-card__actions')!.getBoundingClientRect();
    return {
      iconRightOfTitle: icon.left >= title.right - 1,
      titleRightOfActions: title.left >= actions.right - 1,
      overflowsX: card.scrollWidth > card.clientWidth + 1,
    };
  });
  expect(rtl).toEqual({ iconRightOfTitle: true, titleRightOfActions: true, overflowsX: false });
});

test('stretched card in a grid pins its foot to the bottom (static and expandable)', async () => {
  await mount({ mode: 'grid', width: 640 });
  const pinned = await page.evaluate(() => {
    const check = (id: string) => {
      const card = document.getElementById(id)!;
      const foot = card.querySelector<HTMLElement>('.nk-card__foot');
      const cr = card.getBoundingClientRect();
      const fr = foot?.getBoundingClientRect();
      return { height: Math.round(cr.height), gapAtBottom: fr ? Math.round(cr.bottom - fr.bottom) : 0 };
    };
    return {
      short: check('short-card'),
      tall: check('tall-card'),
      shortExp: check('short-exp'),
      tallRef: check('tall-ref'),
    };
  });
  expect(pinned.short.height).toBe(pinned.tall.height);
  expect(pinned.short.gapAtBottom).toBeLessThanOrEqual(2);
  expect(pinned.shortExp.height).toBe(pinned.tallRef.height);
  expect(pinned.shortExp.gapAtBottom).toBeLessThanOrEqual(2);
});

test('two expandable cards animate smoothly together and handle mid-flight reversal without jumping', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await mount({ mode: 'expandable', width: 380 });
    // Closed: no panel, no border-bottom on head.
    const closed = await page.evaluate(() => {
      const c1 = document.getElementById('exp-1')!;
      const head = c1.querySelector<HTMLElement>('.nk-card__head')!;
      return {
        h1: Math.round(c1.getBoundingClientRect().height),
        panels: c1.querySelectorAll('.nk-card__panel').length,
        headBorderBottom: parseFloat(getComputedStyle(head).borderBottomWidth),
      };
    });
    expect(closed.panels).toBe(0);
    expect(closed.headBorderBottom).toBe(0);

    // Clicking action inside expandable head does not open the card.
    await page.locator('#exp-1 .nk-card__actions button').click();
    expect(await log()).toEqual(['act1']);
    expect(await page.locator('#exp-1 .nk-card__panel').count()).toBe(0);

    // Open both cards at the same time, tap card 1 again mid-flight to reverse it.
    const trace = await page.evaluate(async () => {
      const c1 = document.getElementById('exp-1')!;
      const c2 = document.getElementById('exp-2')!;
      const t1 = c1.querySelector<HTMLButtonElement>('.nk-card__toggle')!;
      const t2 = c2.querySelector<HTMLButtonElement>('.nk-card__toggle')!;
      const h1s: number[] = [c1.getBoundingClientRect().height];
      const h2s: number[] = [c2.getBoundingClientRect().height];
      t1.click();
      t2.click();
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        h1s.push(c1.getBoundingClientRect().height);
        h2s.push(c2.getBoundingClientRect().height);
        if (i === 5) t1.click(); // reverse mid-flight
      }
      return {
        h1Start: h1s[0]!,
        h1Peak: Math.max(...h1s),
        h1End: h1s.at(-1)!,
        h2Start: h2s[0]!,
        h2End: h2s.at(-1)!,
        maxJump1: Math.max(...h1s.slice(1).map((h, i) => Math.abs(h - h1s[i]!))),
        maxJump2: Math.max(...h2s.slice(1).map((h, i) => Math.abs(h - h2s[i]!))),
        c1PanelsAtEnd: c1.querySelectorAll('.nk-card__panel').length,
        c2PanelsAtEnd: c2.querySelectorAll('.nk-card__panel').length,
      };
    });
    expect(trace.h1Peak).toBeGreaterThan(trace.h1Start + 5);
    expect(Math.abs(trace.h1End - trace.h1Start)).toBeLessThanOrEqual(2);
    expect(trace.h2End).toBeGreaterThan(trace.h2Start + 80);
    expect(trace.c1PanelsAtEnd).toBe(0);
    expect(trace.c2PanelsAtEnd).toBe(1);
    // Neither card jumps instantaneously by its full height in a single frame.
    expect(trace.maxJump1).toBeLessThan(80);
    expect(trace.maxJump2).toBeLessThan(80);
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
});

test('pressable and link cards rise on hover, outline on focus-visible, and keep nested controls independent', async () => {
  await mount({ mode: 'press', width: 380 });
  await page.mouse.move(0, 0);
  const beforeTop = await page.evaluate(() => document.getElementById('link-card')!.getBoundingClientRect().top);
  // Hover over card body (away from buttons) lifts card by 2px.
  const bodyBox = await page.locator('#link-card .nk-card__body').boundingBox();
  await page.mouse.move(bodyBox!.x + 20, bodyBox!.y + 10);
  const hoverTop = await page.evaluate(() => document.getElementById('link-card')!.getBoundingClientRect().top);
  expect(beforeTop - hoverTop).toBeCloseTo(2, 0);

  // Clicking body triggers card onSelect; clicking action or foot button triggers ONLY that button.
  await page.mouse.click(bodyBox!.x + 20, bodyBox!.y + 10);
  await page.locator('#link-card .nk-card__actions button').click();
  await page.locator('#link-card .nk-card__foot button').click();
  await page.locator('#bare-press').click();
  expect(await log()).toEqual(['link-select', 'link-action', 'link-foot', 'bare-select']);

  // Keyboard focus shows outline ring on the card itself.
  await page.keyboard.press('Tab');
  await page.locator('#link-card .nk-card__cover').focus();
  const outline = await page.evaluate(() => getComputedStyle(document.getElementById('link-card')!).outlineStyle);
  expect(outline).toBe('solid');
});

test('flush removes content padding so rows reach the clipped card edges', async () => {
  await mount({ mode: 'flush', width: 360 });
  const edges = await page.evaluate(() => {
    const card = document.getElementById('flush-card')!;
    const row = card.querySelector<HTMLElement>('.nk-li')!;
    const cr = card.getBoundingClientRect();
    const rr = row.getBoundingClientRect();
    return {
      leftDiff: Math.round(rr.left - cr.left),
      rightDiff: Math.round(cr.right - rr.right),
      overflow: getComputedStyle(card).overflow,
    };
  });
  // 1px card border on each side.
  expect(edges).toEqual({ leftDiff: 1, rightDiff: 1, overflow: 'hidden' });
});
