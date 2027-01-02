import { describe, expect, test } from 'bun:test';
import {
  CUT_BESIDE_HIGH,
  CUT_COMES_MS,
  CUT_COMES_WAIT_MS,
  CUT_GOES_MS,
  CUT_HEAD_BESIDE,
  CUT_HEAD_STACK,
  CUT_LEAST_STACK,
  CUT_SIGN_DELAY_MS,
  createStripMotion,
  cutDepthFor,
  cutHeadLower,
  headPose,
  stepStripMotion,
  stripSizesFor,
} from './cutCardMotion.js';

describe('cutCardMotion geometry', () => {
  test('uses one 3-degree angle everywhere: 22 at 419, 39 at 752, and 26 beside', () => {
    expect(cutDepthFor(419, false)).toBe(22);
    expect(cutDepthFor(752, false)).toBe(39);
    expect(cutDepthFor(1280, true)).toBe(26);
    expect(cutDepthFor(980, true)).toBe(26);
  });

  test('computes stacked closed head poses along the slanted line with quarter-cut end shift', () => {
    const cut = cutDepthFor(419, false);
    const first = headPose({
      index: 0, count: 5, isBeside: false, isOpen: false, isRtl: false,
      wide: 419, high: 886, stripSize: 192, cut, headHigh: CUT_HEAD_STACK, wordsW: 120, wordsH: 34,
    });
    const mid = headPose({
      index: 2, count: 5, isBeside: false, isOpen: false, isRtl: false,
      wide: 419, high: 886, stripSize: 192, cut, headHigh: CUT_HEAD_STACK, wordsW: 120, wordsH: 34,
    });
    const last = headPose({
      index: 4, count: 5, isBeside: false, isOpen: false, isRtl: false,
      wide: 419, high: 886, stripSize: 192, cut, headHigh: CUT_HEAD_STACK, wordsW: 120, wordsH: 34,
    });
    // First shifts -cut/4, last shifts +cut/4 relative to middle.
    expect(mid.wy - first.wy).toBeCloseTo(cut / 4, 2);
    expect(last.wy - mid.wy).toBeCloseTo(cut / 4, 2);
    // Name starts at 20, sign center at 419 - 44 = 375, both rotated by -atan(cut / wide).
    expect(mid.wx).toBe(20);
    expect(mid.sx).toBe(419 - 44);
    expect(mid.wr).toBeCloseTo(-Math.atan(cut / 419), 5);
    expect(mid.sr).toBeCloseTo(mid.wr, 5);
    // Line between name center (wy + 17) and sign center (sy) has slope -cut / wide.
    const slope = (mid.sy - (mid.wy + 17)) / (mid.sx - mid.wx);
    expect(slope).toBeCloseTo(-cut / 419, 5);
  });

  test('mirrors stacked and beside head poses in RTL', () => {
    const cut = cutDepthFor(419, false);
    const stackRtl = headPose({
      index: 2, count: 5, isBeside: false, isOpen: false, isRtl: true,
      wide: 419, high: 886, stripSize: 192, cut, headHigh: CUT_HEAD_STACK, wordsW: 100, wordsH: 34,
    });
    expect(stackRtl.wx).toBe(419 - 20 - 100);
    expect(stackRtl.sx).toBe(44);
    expect(stackRtl.wr).toBeCloseTo(Math.atan(cut / 419), 5);

    const besideCut = cutDepthFor(1280, true);
    const besideLtr = headPose({
      index: 1, count: 5, isBeside: true, isOpen: false, isRtl: false,
      wide: 1280, high: 500, stripSize: 104, cut: besideCut, headHigh: CUT_HEAD_BESIDE, wordsW: 80, wordsH: 34,
    });
    const besideRtl = headPose({
      index: 1, count: 5, isBeside: true, isOpen: false, isRtl: true,
      wide: 1280, high: 500, stripSize: 104, cut: besideCut, headHigh: CUT_HEAD_BESIDE, wordsW: 80, wordsH: 34,
    });
    expect(besideLtr.wr).toBeCloseTo(Math.atan(besideCut / 500) - Math.PI / 2, 5);
    expect(besideRtl.wr).toBeCloseTo(Math.PI / 2 - Math.atan(besideCut / 500), 5);
    expect(besideRtl.sx).toBeCloseTo(104 - besideLtr.sx, 4);
    expect(besideRtl.sr).toBeCloseTo(-besideLtr.sr, 5);
  });

  test('the name of an open part has the same distance to the line above it and to its rows at every width', () => {
    const openAt = (wide: number, index: number) => {
      const cut = cutDepthFor(wide, false);
      const headHigh = CUT_HEAD_STACK + cutHeadLower(index, cut, false);
      const { wy, sy } = headPose({
        index, count: 5, isBeside: false, isOpen: true, isRtl: false,
        wide, high: 886, stripSize: 400, cut, headHigh, wordsW: 120, wordsH: 34,
      });
      // The line, where the name begins. The first part has a straight edge above it.
      const line = index === 0 ? 0 : cut * (1 - 20 / wide);
      return { air: wy - line, rows: headHigh - (wy + 34), sign: sy - (wy + 17) };
    };
    for (const index of [0, 1, 2, 4]) {
      const phone = openAt(419, index);
      expect(phone).toEqual({ air: index === 0 ? 34 : 34 - 22 * (1 - 20 / 419), rows: 28, sign: 0 });
      for (const wide of [420, 600, 717, 829, 940, 979]) {
        const it = openAt(wide, index);
        expect(Math.abs(it.air - phone.air)).toBeLessThan(0.5);
        expect([it.rows, it.sign]).toEqual([28, 0]);
      }
    }
    // A narrower phone, and parts beside each other, stay as they are.
    expect(cutHeadLower(2, cutDepthFor(366, false), false)).toBe(0);
    expect(cutHeadLower(2, cutDepthFor(1280, true), true)).toBe(0);
  });

  test('computes stacked fill-page and floor heights, and beside equal/open widths', () => {
    const stackedClosed = stripSizesFor({
      count: 5, openIndex: -1, isBeside: false, wide: 419, roomHigh: 886,
      openContentHigh: 0, headHigh: CUT_HEAD_STACK, leastStack: CUT_LEAST_STACK,
    });
    expect(stackedClosed.cardHigh).toBeCloseTo(886, 1);

    const stackedOverflow = stripSizesFor({
      count: 5, openIndex: 0, isBeside: false, wide: 419, roomHigh: 886,
      openContentHigh: 800, headHigh: CUT_HEAD_STACK, leastStack: CUT_LEAST_STACK,
    });
    expect(stackedOverflow.sizes[0]).toBe(CUT_HEAD_STACK + 800 + 22);
    expect(stackedOverflow.sizes[1]).toBe(CUT_LEAST_STACK + 22);
    expect(stackedOverflow.cardHigh).toBeGreaterThan(886);

    const besideClosed = stripSizesFor({
      count: 5, openIndex: -1, isBeside: true, wide: 1200, roomHigh: 700,
      openContentHigh: 0, headHigh: CUT_HEAD_BESIDE, leastStack: CUT_LEAST_STACK,
    });
    expect(besideClosed.cardHigh).toBe(CUT_BESIDE_HIGH);
    expect(new Set(besideClosed.sizes.map((s) => Math.round(s))).size).toBe(1);

    const besideOpen = stripSizesFor({
      count: 5, openIndex: 2, isBeside: true, wide: 1200, roomHigh: 700,
      openContentHigh: 450, headHigh: CUT_HEAD_BESIDE, leastStack: CUT_LEAST_STACK,
    });
    expect(besideOpen.cardHigh).toBe(CUT_HEAD_BESIDE + 450 + 34);
    expect(besideOpen.sizes[0]).toBe(104);
    expect(besideOpen.sizes[2]).toBeGreaterThan(800);
  });
});

describe('cutCardMotion springs', () => {
  test('stacked rotation overshoots gently (damping 0.55) and sign waits 60ms behind name', () => {
    const startPose = { wx: 20, wy: 80, wr: -0.052, sx: 375, sy: 60, sr: -0.052 };
    const endPose = { wx: 20, wy: 34, wr: 0, sx: 375, sy: 51, sr: 0 };
    const m = createStripMotion(180, startPose, false);
    m.sizeTo = 420;
    m.poseTo = endPose;
    m.isOpen = true;
    m.hasContent = true;
    m.signWait = CUT_SIGN_DELAY_MS;
    m.contentWait = CUT_COMES_WAIT_MS;

    let maxWr = -Infinity;
    let srAt50 = 0;
    let wrAt50 = 0;
    let contentAt100 = 0;
    let contentAt500 = 0;
    for (let ms = 1; ms <= 900; ms++) {
      stepStripMotion(m, false);
      if (m.wr.at > maxWr) maxWr = m.wr.at;
      if (ms === 50) {
        wrAt50 = m.wr.at;
        srAt50 = m.sr.at;
      }
      if (ms === 100) contentAt100 = m.content;
      if (ms === CUT_COMES_WAIT_MS + CUT_COMES_MS + 10) contentAt500 = m.content;
    }
    expect(srAt50).toBeCloseTo(startPose.sr, 6); // sign still waiting at 50ms (< 60ms)
    expect(wrAt50).toBeGreaterThan(startPose.wr + 0.005); // name already turning
    expect(maxWr).toBeGreaterThan(0.004); // overshoots 0 before settling
    expect(Math.abs(m.wr.at)).toBeLessThan(0.001);
    expect(contentAt100).toBe(0);
    expect(contentAt500).toBe(1);
  });

  test('beside spring barely overshoots (damping 0.82) and closing content fades in 200ms', () => {
    const startPose = { wx: 52, wy: 455, wr: -1.518, sx: 52, sy: 56, sr: 0.052 };
    const endPose = { wx: 44, wy: 39, wr: 0, sx: 800, sy: 56, sr: 0 };
    const m = createStripMotion(104, startPose, false);
    m.sizeTo = 860;
    m.poseTo = endPose;
    m.isOpen = true;
    m.hasContent = true;

    let maxWr = -Infinity;
    for (let ms = 1; ms <= 800; ms++) {
      stepStripMotion(m, true);
      if (m.wr.at > maxWr) maxWr = m.wr.at;
    }
    // Theoretical overshoot for damping 0.82 is ~1.1% of 1.518 rad (~0.017 rad).
    expect(maxWr).toBeGreaterThan(0.005);
    expect(maxWr).toBeLessThan(0.03);

    // Close and check 200ms fade out.
    m.isOpen = false;
    m.poseTo = startPose;
    m.sizeTo = 104;
    for (let ms = 1; ms <= CUT_GOES_MS / 2; ms++) stepStripMotion(m, true);
    expect(m.content).toBeCloseTo(0.5, 2);
    for (let ms = 1; ms <= CUT_GOES_MS / 2; ms++) stepStripMotion(m, true);
    expect(m.content).toBe(0);
  });
});
