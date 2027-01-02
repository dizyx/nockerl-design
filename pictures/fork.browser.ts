// Browser tests for the fork flight (part 1): geometry at start and end for 1/2/3 rows at 443 and 1280,
// no double or missing visibility, fade curves (58% / 35% / 20%), solid ground over chat, no-from/unknown/close-only parity,
// and cloned textarea text, scroll position, and full inertness. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import { PNG } from 'pngjs';
import type { ForkRowDef, ForkStageState } from './fork';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;

type Box = { left: number; top: number; width: number; height: number };
type FlySample = {
  x: number;
  box: Box;
  fromOp: number;
  toOp: number;
  visibility: string;
  clipPath: string;
  toBg: string;
  toBorderWidth: number;
  toShadow: string;
};
type FrameSnapshot = {
  flying: FlySample[];
  chips: { label: string; box: Box; opacity: number; flyingAttr: boolean }[];
  panelContentOp: number | null;
  hasFrame: boolean;
  hasFlightLayer: boolean;
};

type OnPage = {
  show: (initial?: ForkStageState) => Promise<void>;
  patch: (partial: Partial<ForkStageState>) => void;
  triggerFork: (opts?: { omitFrom?: boolean; unknownFrom?: boolean; insertAt?: number; openFirst?: boolean; withHarness?: boolean }) => void;
  DEFAULT_ROWS: ForkRowDef[];
};

beforeAll(async () => {
  ({ page, close } = await open('fork.tsx', ['--disable-lcd-text']));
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

const rowBoxes = (): Promise<Record<string, Box>> =>
  page.evaluate(() => {
    const out: Record<string, Box> = {};
    for (const el of document.querySelectorAll<HTMLElement>('[data-nk-panel-row]')) {
      const id = el.getAttribute('data-nk-panel-row')!;
      const inner = el.querySelector<HTMLElement>('.nk-well') ?? (el.firstElementChild as HTMLElement);
      const r = inner.getBoundingClientRect();
      out[id] = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    return out;
  });

const snapshot = (): Promise<FrameSnapshot> =>
  page.evaluate(() => {
    const flying = [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')].map((el) => {
      const r = el.getBoundingClientRect();
      const fromLayer = el.querySelector<HTMLElement>('.nk-scb__fly-from')!;
      const toLayer = el.querySelector<HTMLElement>('.nk-scb__fly-to')!;
      const toBody = toLayer.querySelector<HTMLElement>('.nk-cchip__body') ?? toLayer;
      const csBody = getComputedStyle(toBody);
      return {
        x: parseFloat(el.style.getPropertyValue('--nk-fly-x') || '0'),
        box: { left: r.left, top: r.top, width: r.width, height: r.height },
        fromOp: parseFloat(getComputedStyle(fromLayer).opacity),
        toOp: parseFloat(getComputedStyle(toLayer).opacity),
        visibility: getComputedStyle(el).visibility,
        clipPath: getComputedStyle(el).clipPath,
        toBg: csBody.backgroundColor,
        toBorderWidth: parseFloat(csBody.borderTopWidth) || 0,
        toShadow: csBody.boxShadow,
      };
    });
    const chips = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        label: (el.getAttribute('aria-label') ?? '').split(',')[0]!,
        box: { left: r.left, top: r.top, width: r.width, height: r.height },
        opacity: parseFloat(getComputedStyle(el).opacity),
        flyingAttr: el.hasAttribute('data-nk-flying'),
      };
    });
    const content = document.querySelector<HTMLElement>('.nk-scb__panel-content');
    return {
      flying,
      chips,
      panelContentOp: content ? parseFloat(getComputedStyle(content).opacity) : null,
      hasFrame: !!document.querySelector('.nk-scb__panel-frame'),
      hasFlightLayer: !!document.querySelector('.nk-scb__flight'),
    };
  });

async function recordFlight(opts?: { omitFrom?: boolean; unknownFrom?: boolean; insertAt?: number; openFirst?: boolean }): Promise<FrameSnapshot[]> {
  await page.evaluate((o) => (globalThis as unknown as OnPage).triggerFork(o), opts);
  const frames: FrameSnapshot[] = [await snapshot()];
  for (let i = 0; i < 120; i++) {
    await page.clock.runFor(16);
    const s = await snapshot();
    frames.push(s);
    if (!s.hasFlightLayer && !s.hasFrame && frames.length > 3) break;
  }
  return frames;
}

const maxDiff = (a: Box, b: Box): number =>
  Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height));

const THREE_ROWS: ForkRowDef[] = [
  { id: 'one', name: 'South Ridge', text: 'Check the rain gauge along the south ridge' },
  { id: 'two', name: 'East Fence', text: 'Read the soil sensors by the east fence' },
  { id: 'three', name: 'Cistern', text: 'Check the valve on the lower cistern' },
];

test('1. first picture lies on each row and last picture lies on each chip (<= 1px) for 1, 2, and 3 rows at 443 and 1280', async () => {
  for (const width of [443, 1280]) {
    for (const count of [1, 2, 3]) {
      const rows = THREE_ROWS.slice(0, count);
      await setup({ rows }, width, 800);
      const starts = await rowBoxes();

      // At 1280 with >= 2 rows, verify two rows stand beside each other (same top, different left).
      if (width === 1280 && count >= 2) {
        expect(Math.abs(starts['one']!.top - starts['two']!.top)).toBeLessThan(1);
        expect(starts['two']!.left).toBeGreaterThan(starts['one']!.left + starts['one']!.width);
      }

      const frames = await recordFlight();
      const first = frames[0]!;
      expect(first.flying.length, `count=${count} width=${width}`).toBe(count);

      // Frame 0: each flying row lies within 1 px of its row.
      for (let i = 0; i < count; i++) {
        const id = rows[i]!.id;
        expect(maxDiff(first.flying[i]!.box, starts[id]!), `start row ${id} at ${width}`).toBeLessThanOrEqual(1);
      }

      // Last frame while still flying vs first settled frame: lands within 1 px of its real chip.
      const lastFlying = [...frames].reverse().find((f) => f.flying.length === count)!;
      const settled = frames.at(-1)!;
      expect(settled.hasFlightLayer).toBe(false);
      expect(settled.hasFrame).toBe(false);

      for (let i = 0; i < count; i++) {
        const name = rows[i]!.name;
        const chip = settled.chips.find((c) => c.label === name)!;
        expect(chip.opacity).toBe(1);
        expect(maxDiff(lastFlying.flying[i]!.box, chip.box), `end row ${name} at ${width}`).toBeLessThanOrEqual(1);
      }
    }
  }
});

test('2. in no picture is a session seen twice or missing, and the later row stacks above the earlier row', async () => {
  await setup({ rows: THREE_ROWS.slice(0, 2) }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());

  let sawFlight = false;
  for (let step = 0; step < 110; step++) {
    const state = await page.evaluate(() => {
      const names = ['South Ridge', 'East Fence'];
      const ids = ['one', 'two'];
      const flyEls = [...document.querySelectorAll<HTMLElement>('.nk-scb__fly')];
      const originals = ids.map((id) => {
        const el = document.querySelector<HTMLElement>(`[data-nk-panel-row="${id}"] .nk-well`);
        return el ? getComputedStyle(el).visibility === 'visible' && parseFloat(getComputedStyle(el).opacity) > 0 : false;
      });
      const chips = names.map((name) => {
        const el = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
          (c.getAttribute('aria-label') ?? '').startsWith(name),
        );
        return el ? parseFloat(getComputedStyle(el).opacity) > 0.01 : false;
      });
      const flyVis = flyEls.map((el) => getComputedStyle(el).visibility !== 'hidden');
      // Later row must come after earlier row in DOM order inside .nk-scb__flight (so it paints on top).
      const laterOnTop = flyEls.length === 2 ? Boolean(flyEls[0]!.compareDocumentPosition(flyEls[1]!) & Node.DOCUMENT_POSITION_FOLLOWING) : true;
      return { flyCount: flyEls.length, originals, chips, flyVis, laterOnTop };
    });

    if (state.flyCount > 0) {
      sawFlight = true;
      expect(state.laterOnTop).toBe(true);
      for (let i = 0; i < 2; i++) {
        // Count how many visual representations exist: original + flying + real chip MUST equal exactly 1!
        const shown = Number(state.originals[i]) + Number(state.flyVis[i]) + Number(state.chips[i]);
        expect(shown, `step ${step} row ${i}`).toBe(1);
      }
    } else {
      for (let i = 0; i < 2; i++) {
        expect(state.chips[i], `settled step ${step} row ${i}`).toBe(true);
      }
      break;
    }
    await page.clock.runFor(16);
  }
  expect(sawFlight).toBe(true);
});

test('3. words fade out by 58%, chip comes from 35% on, panel rest gone after 20%, and never a pill in a pill', async () => {
  await setup({ rows: THREE_ROWS.slice(0, 2) }, 443, 800);
  const frames = await recordFlight();
  const flyingFrames = frames.filter((f) => f.flying.length === 2);
  expect(flyingFrames.length).toBeGreaterThan(20);

  let sawWordsVisible = false;
  let sawWordsGoneBeforeEnd = false;
  let sawChipHiddenAtStart = false;
  let sawChipVisibleMid = false;
  let sawPanelRestGone = false;

  for (const frame of flyingFrames) {
    const f = frame.flying[0]!;
    // Never a pill inside a pill: inner chip body has transparent background, 0 border, and no shadow.
    expect(f.toBg).toBe('rgba(0, 0, 0, 0)');
    expect(f.toBorderWidth).toBe(0);
    expect(f.toShadow).toBe('none');

    if (f.x <= 0.15) {
      expect(f.fromOp).toBeCloseTo(1, 2);
      sawWordsVisible = true;
    }
    if (f.x >= 0.58) {
      expect(f.fromOp).toBe(0);
      sawWordsGoneBeforeEnd = true;
    }
    if (f.x <= 0.34) {
      expect(f.toOp).toBe(0);
      sawChipHiddenAtStart = true;
    }
    if (f.x >= 0.36 && f.x <= 0.72) {
      expect(f.toOp).toBeGreaterThan(0);
      sawChipVisibleMid = true;
    }
    if (f.x >= 0.74) {
      expect(f.toOp).toBeCloseTo(1, 2);
    }
    if (f.x >= 0.21 && frame.panelContentOp !== null) {
      expect(frame.panelContentOp).toBe(0);
      sawPanelRestGone = true;
    }
  }
  expect([sawWordsVisible, sawWordsGoneBeforeEnd, sawChipHiddenAtStart, sawChipVisibleMid, sawPanelRestGone]).toEqual([
    true, true, true, true, true,
  ]);
});

test('4. nothing of the chat shines through the flying row (pixel check over red/cyan stripes)', async () => {
  await setup({ rows: [{ id: 'one', name: 'South Ridge', text: '' }], showStripe: true, customRows: true }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());

  // Check three points during flight: early, middle, and late.
  for (const steps of [4, 10, 12]) {
    for (let i = 0; i < steps; i++) await page.clock.runFor(16);
    const box = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.nk-scb__fly');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
    });
    expect(box).not.toBeNull();
    // Sample a horizontal strip in the top padding (below border, above chip label) spanning red (#ff3b30) and cyan (#00e5ff) stripes.
    const sampleY = box!.y + 4;
    const sampleX = box!.x + 20;
    const sampleW = Math.min(60, Math.max(36, box!.width - 40));
    const png = PNG.sync.read(await page.screenshot({ clip: { x: sampleX, y: sampleY, width: sampleW, height: 1 } }));
    const r0 = png.data[0]!;
    const g0 = png.data[1]!;
    const b0 = png.data[2]!;
    for (let px = 1; px < sampleW; px++) {
      const idx = px * 4;
      expect(Math.abs(png.data[idx]! - r0), `red channel bleed at x=${px}`).toBeLessThanOrEqual(2);
      expect(Math.abs(png.data[idx + 1]! - g0), `green channel bleed at x=${px}`).toBeLessThanOrEqual(2);
      expect(Math.abs(png.data[idx + 2]! - b0), `blue channel bleed at x=${px}`).toBeLessThanOrEqual(2);
    }
  }
});

test('5. without from, with unknown from, and plain close: no flight layer and normal fast close (460/0.96)', async () => {
  for (const mode of ['omitFrom', 'unknownFrom', 'closeOnly'] as const) {
    await setup({ rows: THREE_ROWS.slice(0, 2) }, 443, 800);
    if (mode === 'closeOnly') {
      await page.evaluate(() => (globalThis as unknown as OnPage).patch({ panelOpen: false }));
    } else {
      await page.evaluate((m) => (globalThis as unknown as OnPage).triggerFork({ [m]: true }), mode);
    }
    let framesToClose = 0;
    let sawFlight = false;
    for (let i = 0; i < 80; i++) {
      await page.clock.runFor(16);
      framesToClose++;
      const s = await snapshot();
      if (s.hasFlightLayer) sawFlight = true;
      if (!s.hasFrame) break;
    }
    expect(sawFlight, mode).toBe(false);
    // PANEL_CLOSE (460/0.96) settles in ~25-35 frames (~450ms), much faster than FORK_FLIGHT (95/0.95, ~50+ frames).
    expect(framesToClose, `${mode} settles fast with PANEL_CLOSE`).toBeLessThan(40);
  }
});

test('6. cloned textarea preserves text and scrollTop, and the flying copy cannot do anything', async () => {
  const longText = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}: measure moisture at south ridge`).join('\n');
  await setup({ rows: [{ id: 'one', name: 'South Ridge', text: longText }] }, 443, 800);

  // Focus textarea and let its focus-expand spring settle, then scroll it down by 44px.
  await page.evaluate(() => {
    document.querySelector<HTMLTextAreaElement>('[data-nk-panel-row="one"] textarea')!.focus();
  });
  await page.clock.runFor(600);
  const scrollBefore = await page.evaluate(() => {
    const ta = document.querySelector<HTMLTextAreaElement>('[data-nk-panel-row="one"] textarea')!;
    ta.scrollTop = 44;
    return ta.scrollTop;
  });
  expect(scrollBefore).toBeGreaterThan(20);

  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork());
  await page.clock.runFor(32);

  const audit = await page.evaluate(() => {
    const layer = document.querySelector<HTMLElement>('.nk-scb__flight')!;
    const fly = layer.querySelector<HTMLElement>('.nk-scb__fly')!;
    const clonedTa = layer.querySelector<HTMLTextAreaElement>('textarea')!;
    const withId = layer.querySelectorAll('[id]').length;
    const withName = layer.querySelectorAll('[name]').length;
    const withAutoFocus = layer.querySelectorAll('[autofocus]').length;
    const allIds = [...document.querySelectorAll('[id]')].map((el) => el.id);
    const dupIds = allIds.length - new Set(allIds).size;
    const csFly = getComputedStyle(fly);
    const csChild = getComputedStyle(layer.querySelector('.nk-scb__fly-from > *')!);
    const hasText = clonedTa.value.includes('Line 1: measure moisture');
    const scrollTop = clonedTa.scrollTop;
    const screenReaderChip = document.querySelector('button[aria-label^="South Ridge"]') !== null;
    return {
      ariaHidden: layer.getAttribute('aria-hidden'),
      inert: layer.inert,
      pointerEvents: csFly.pointerEvents,
      animName: csChild.animationName,
      withId,
      withName,
      withAutoFocus,
      dupIds,
      hasText,
      scrollTop,
      screenReaderChip,
    };
  });

  expect(audit).toEqual({
    ariaHidden: 'true',
    inert: true,
    pointerEvents: 'none',
    animName: 'none',
    withId: 0,
    withName: 0,
    withAutoFocus: 0,
    dupIds: 0,
    hasText: true,
    scrollTop: scrollBefore,
    screenReaderChip: true,
  });
});

test('7. last picture of flight and first picture of real chip match pixel by pixel (except the turning ring), both open and not open', async () => {
  for (const openFirst of [true, false]) {
    await setup({ rows: THREE_ROWS.slice(0, 2) }, 443, 800);
    await page.evaluate((of) => (globalThis as unknown as OnPage).triggerFork({ openFirst: of }), openFirst);

    let lastShot: Buffer | null = null;
    let clip: { x: number; y: number; width: number; height: number } | null = null;
    let ring: { x: number; y: number; width: number; height: number } | null = null;

    for (let step = 0; step < 120; step++) {
      const info = await page.evaluate(() => {
        const fly = document.querySelector<HTMLElement>('.nk-scb__fly');
        const chip = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
          (c.getAttribute('aria-label') ?? '').startsWith('South Ridge'),
        );
        if (!chip) return null;
        const cr = chip.getBoundingClientRect();
        const does = chip.querySelector('.nk-cchip__does')?.getBoundingClientRect();
        return {
          flying: !!fly,
          x: fly ? parseFloat(fly.style.getPropertyValue('--nk-fly-x') || '0') : 1,
          chip: { x: Math.floor(cr.left), y: Math.floor(cr.top), width: Math.ceil(cr.width), height: Math.ceil(cr.height) + 2 },
          ring: does ? { x: Math.floor(does.left) - 1, y: Math.floor(does.top) - 1, width: Math.ceil(does.width) + 2, height: Math.ceil(does.height) + 2 } : null,
        };
      });
      if (!info) break;
      if (info.flying) {
        if (info.x >= 0.99) {
          clip = info.chip;
          ring = info.ring;
          lastShot = await page.screenshot({ clip });
        }
        await page.clock.runFor(16);
      } else {
        expect(lastShot, `captured last flying frame (open=${openFirst})`).not.toBeNull();
        const firstReal = await page.screenshot({ clip: clip! });
        const a = PNG.sync.read(lastShot!);
        const b = PNG.sync.read(firstReal);
        let maxDiffChannel = 0;
        let diffPixels = 0;
        for (let py = 0; py < a.height; py++) {
          for (let px = 0; px < a.width; px++) {
            const vx = clip!.x + px;
            const vy = clip!.y + py;
            if (ring && vx >= ring.x && vx < ring.x + ring.width && vy >= ring.y && vy < ring.y + ring.height) continue;
            const idx = (py * a.width + px) * 4;
            const d = Math.max(
              Math.abs(a.data[idx]! - b.data[idx]!),
              Math.abs(a.data[idx + 1]! - b.data[idx + 1]!),
              Math.abs(a.data[idx + 2]! - b.data[idx + 2]!),
            );
            if (d > maxDiffChannel) maxDiffChannel = d;
            if (d > 5) diffPixels++;
          }
        }
        expect(diffPixels, `open=${openFirst}, maxChannelDiff=${maxDiffChannel}`).toBe(0);
        break;
      }
    }
  }
});

test('8. fork flight into a chip with a harness carries its 20x20 logo sign and lands within 1px', async () => {
  await setup({ rows: THREE_ROWS.slice(0, 1) }, 443, 800);
  await page.evaluate(() => (globalThis as unknown as OnPage).triggerFork({ withHarness: true }));

  let sawHarnessInFlight = false;
  let lastFlyBox: Box | null = null;
  for (let step = 0; step < 120; step++) {
    const info = await page.evaluate(() => {
      const fly = document.querySelector<HTMLElement>('.nk-scb__fly');
      const chip = [...document.querySelectorAll<HTMLElement>('.nk-scb__row > .nk-cchip')].find((c) =>
        (c.getAttribute('aria-label') ?? '').startsWith('South Ridge, Leaf'),
      );
      if (!fly) {
        const cr = chip?.getBoundingClientRect();
        return {
          flying: false,
          hasHarness: chip?.querySelector('.nk-cchip__does--harness .nk-cchip__logo svg') !== null,
          box: cr ? { left: cr.left, top: cr.top, width: cr.width, height: cr.height } : null,
        };
      }
      const fr = fly.getBoundingClientRect();
      const hasHarness = fly.querySelector('.nk-scb__fly-to .nk-cchip__does--harness .nk-cchip__logo svg') !== null;
      return {
        flying: true,
        hasHarness,
        box: { left: fr.left, top: fr.top, width: fr.width, height: fr.height },
      };
    });
    if (info.flying) {
      if (info.hasHarness) sawHarnessInFlight = true;
      lastFlyBox = info.box;
      await page.clock.runFor(16);
    } else {
      expect(sawHarnessInFlight).toBe(true);
      expect(info.hasHarness).toBe(true);
      expect(lastFlyBox).not.toBeNull();
      expect(info.box).not.toBeNull();
      expect(maxDiff(lastFlyBox!, info.box!)).toBeLessThanOrEqual(1);
      break;
    }
  }
});
