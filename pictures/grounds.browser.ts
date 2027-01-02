// Real-browser verification for the shared WebGL 2 ground painter:
// - all eight grounds vs fill() at 443x900@2 and 1180x800@1.5 with two waves (< 0.3 % over 2 steps apart)
// - 20 simultaneous grounds sharing one WebGL 2 OffscreenCanvas context
// - WebGL context loss preserving the last picture and recovering cleanly on restore
// - sending a message in NockerlChatInput changing pixels in a ring around the input
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { NOCKERL_GROUNDS, STILL, type NockerlGround } from '../packages/react/src/ground/grounds';
import type { View } from '../packages/react/src/ground/shapes';
import { open } from './serve';

const CHROMIUM_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const DARK_BASE = [24 / 255, 27 / 255, 32 / 255];

const VIEWS: { label: string; view: View }[] = [
  { label: '443x900@2', view: { w: 443, h: 900, dpr: 2, time: STILL, waves: [] } },
  {
    label: '1180x800@1.5 with two waves',
    view: {
      w: 1180,
      h: 800,
      dpr: 1.5,
      time: 61.3,
      waves: [
        { x: 900, y: 760, age: 0.55, much: 1 },
        { x: 120, y: 700, age: 0.1, much: 0.7 },
      ],
    },
  },
];

let page: Awaited<ReturnType<typeof open>>['page'];
let close: (() => Promise<void>) | undefined;

beforeAll(async () => {
  ({ page, close } = await open('grounds.tsx', CHROMIUM_ARGS, { viewport: { width: 1000, height: 700 } }));
}, 30_000);

afterAll(() => close?.());

interface CompareResult {
  pw: number;
  ph: number;
  over2: number;
  pct: number;
  exactPct: number;
  maxDiff: number;
  hasVariance: boolean;
}

const compareInBrowser = (ground: NockerlGround, view: View, base: number[]): Promise<CompareResult> =>
  page.evaluate(
    ([g, v, b]) =>
      (globalThis as unknown as { compareChipVsFill: (n: NockerlGround, view: View, base: number[]) => CompareResult }).compareChipVsFill(
        g,
        v,
        b,
      ),
    [ground, view, base] as const,
  );

for (const { label, view } of VIEWS) {
  for (const name of NOCKERL_GROUNDS) {
    test(
      `${name} on the chip matches fill() at ${label}`,
      async () => {
        const dark = await compareInBrowser(name, view, DARK_BASE);
        expect(dark.hasVariance).toBe(true);
        expect(dark.pct).toBeLessThan(0.3);
        expect(dark.exactPct).toBeGreaterThan(85);
      },
      30_000,
    );
  }
}

test('a page with 20 grounds paints all 20 without losing the shared WebGL context', async () => {
  const res = await page.evaluate(() =>
    (globalThis as unknown as { mountTwenty: () => { count: number; lostCount: number; nonBlank: number } }).mountTwenty(),
  );
  expect(res).toEqual({ count: 20, lostCount: 0, nonBlank: 20 });
}, 30_000);

test('a lost WebGL context keeps the last picture untouched and repaints when restored', async () => {
  const res = await page.evaluate(() =>
    (
      globalThis as unknown as {
        testContextLoss: () => Promise<{
          beforeMatchesPlates: boolean;
          transfersWhileLost: number;
          afterRestoreChanged: boolean;
          restoreDiffPct: number;
        }>;
      }
    ).testContextLoss(),
  );
  expect(res.beforeMatchesPlates).toBe(true);
  expect(res.transfersWhileLost).toBe(0);
  expect(res.afterRestoreChanged).toBe(true);
  expect(res.restoreDiffPct).toBeLessThan(0.3);
}, 30_000);

test('sending a message in NockerlChatInput changes pixels in a ring around the pill', async () => {
  const res = await page.evaluate(() =>
    (
      globalThis as unknown as {
        testMessageWave: () => Promise<{ ringMean: number; farMean: number; ringPctOver3: number; farPctOver3: number }>;
      }
    ).testMessageWave(),
  );
  expect(res.ringPctOver3).toBeGreaterThan(2);
  expect(res.ringMean).toBeGreaterThan(res.farMean * 2);
}, 30_000);

test('with emulated deviceScaleFactor 2, the ground draws at full backing pixel resolution', async () => {
  const scaled = await page.context().browser()!.newPage({ deviceScaleFactor: 2, viewport: { width: 443, height: 900 } });
  try {
    await scaled.goto(page.url());
    const res = await scaled.evaluate(() =>
      (globalThis as unknown as { mountOne: (w: number, h: number, s?: number) => Promise<{ cssW: number; cssH: number; pw: number; ph: number; dpr: number }> }).mountOne(443, 900),
    );
    expect(res).toEqual({ cssW: 443, cssH: 900, pw: 886, ph: 1800, dpr: 2 });
  } finally {
    await scaled.close();
  }
}, 30_000);

test('a ground inside a box with scale(0.9) keeps its layout backing pixel size', async () => {
  const res = await page.evaluate(() =>
    (globalThis as unknown as { mountOne: (w: number, h: number, s?: number) => Promise<{ cssW: number; cssH: number; pw: number; ph: number; dpr: number }> }).mountOne(400, 300, 0.9),
  );
  expect([Math.round(res.cssW), Math.round(res.cssH), res.pw, res.ph]).toEqual([360, 270, 400, 300]);
}, 30_000);
