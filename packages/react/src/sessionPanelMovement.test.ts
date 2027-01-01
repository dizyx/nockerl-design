// Pure math tests for the panel out of the session pill: springs, corner, peak path and non-overlapping page fades.
import { expect, test } from 'bun:test';
import { clampedTipX, CORNER_CLOSED, CORNER_OPEN, lineOpacity, pageOpacities, PANEL_CLOSE, PANEL_OPEN, PANEL_SWITCH, panelCorner, panelOpacity, PEAK_HALF_W, peakPath, plusAngle, runsOpacity } from './sessionPanelMovement.js';
import { isStill, pull } from './spring.js';

test('corner, opacity and plus angle follow the open progress', () => {
  expect([panelCorner(0), panelCorner(0.5), panelCorner(1)]).toEqual([CORNER_CLOSED, 29.5, CORNER_OPEN]);
  expect([panelOpacity(0), panelOpacity(0.3), panelOpacity(1)]).toEqual([0, 0, 1]);
  expect(panelOpacity(0.65)).toBeGreaterThan(0.4);
  expect([lineOpacity(0), lineOpacity(0.35), lineOpacity(1)]).toEqual([0, 1, 1]);
  expect([runsOpacity(0), runsOpacity(1 / 3), runsOpacity(1)]).toEqual([1, 0, 0]);
  expect(runsOpacity(0.15)).toBeGreaterThan(0.3);
  expect(runsOpacity(0.15)).toBeLessThan(0.8);
  expect([plusAngle(0), plusAngle(0.5), plusAngle(1)]).toEqual([0, 22.5, 45]);
});

test('during a page switch, the old and the new page are never seen at once', () => {
  expect(pageOpacities(0)).toEqual({ oldOpacity: 1, newOpacity: 0 });
  expect(pageOpacities(1)).toEqual({ oldOpacity: 0, newOpacity: 1 });
  for (let i = 0; i <= 1000; i++) {
    const p = i / 1000;
    const { oldOpacity, newOpacity } = pageOpacities(p);
    expect(oldOpacity > 0 && newOpacity > 0, `at ${p}`).toBe(false);
    if (p >= 1 / 3) expect(oldOpacity).toBe(0);
    if (p <= 0.4) expect(newOpacity).toBe(0);
  }
});

test('the peak path has straight sides of 22 by 11 and clamps to the line ends', () => {
  expect(peakPath(400, 100)).toBe('M0 11.5 H89 L100 0.5 L111 11.5 H400');
  expect(peakPath(400, 0)).toBe('M0 11.5 H0 L11 0.5 L22 11.5 H400');
  expect(peakPath(400, 420)).toBe('M0 11.5 H378 L389 0.5 L400 11.5 H400');
  expect(peakPath(400, undefined)).toBe('M0 11.5 H400');
  expect(peakPath(16, 8)).toBe('M0 11.5 H16');
});

test('clampedTipX stops at the ends when the session is scrolled out of view', () => {
  // scroll viewport: [20, 320], line starts at 26, width 380
  expect(clampedTipX(100, 20, 320, 26, 380)).toBe(74);
  expect(clampedTipX(10, 20, 320, 26, 380)).toBe(PEAK_HALF_W);
  expect(clampedTipX(350, 20, 320, 26, 380)).toBe(380 - PEAK_HALF_W);
  // inside scroll viewport, but closer to left edge than PEAK_HALF_W
  expect(clampedTipX(30, 20, 320, 26, 380)).toBe(PEAK_HALF_W);
});

test('the three springs settle cleanly without blowing up', () => {
  for (const spring of [PANEL_OPEN, PANEL_CLOSE, PANEL_SWITCH]) {
    const one = { at: 0, speed: 0 };
    let ms = 0;
    while (!isStill(one, 1, 400) && ms < 2000) {
      pull(one, 1, spring);
      ms++;
    }
    expect(ms).toBeLessThan(1500);
    expect(Math.abs(one.at - 1)).toBeLessThan(0.01);
  }
});
