// Pure math tests for forkFlight.ts: curves, visibility clipping, out-of-view targets, and row scroll targeting.
import { describe, expect, test } from 'bun:test';
import {
  chipContentOpacity,
  FORK_FLIGHT,
  forkLineOpacity,
  interpolateFlightBox,
  mix,
  panelRestOpacity,
  resolveFlightTarget,
  rowContentOpacity,
  scrollTargetForNew,
  visiblePortion,
} from './forkFlight.js';
import { isStill, pull, type Moving } from './spring.js';

describe('forkFlight curves and spring', () => {
  test('spring uses 95 and 0.95 and settles cleanly from 0 to 1', () => {
    expect(FORK_FLIGHT).toEqual({ stiffness: 95, damping: 0.95 });
    const m: Moving = { at: 0, speed: 0 };
    let ms = 0;
    while (!isStill(m, 1, 300) && ms < 3000) {
      pull(m, 1, FORK_FLIGHT);
      ms++;
    }
    expect(ms).toBeGreaterThan(400);
    expect(ms).toBeLessThan(1200);
    expect(Math.abs(m.at - 1)).toBeLessThan(0.002);
  });

  test('row words fade with 1.5 - 2.6x and are gone by 58 percent', () => {
    expect(rowContentOpacity(0)).toBe(1);
    expect(rowContentOpacity(0.15)).toBe(1);
    expect(rowContentOpacity(0.35)).toBeCloseTo(1.5 - 2.6 * 0.35, 5);
    expect(rowContentOpacity(0.57)).toBeGreaterThan(0);
    expect(rowContentOpacity(0.58)).toBe(0);
    expect(rowContentOpacity(1)).toBe(0);
  });

  test('chip content comes with 2.6x - 0.9 from 35 percent on', () => {
    expect(chipContentOpacity(0)).toBe(0);
    expect(chipContentOpacity(0.34)).toBe(0);
    expect(chipContentOpacity(0.35)).toBeGreaterThan(0);
    expect(chipContentOpacity(0.5)).toBeCloseTo(2.6 * 0.5 - 0.9, 5);
    expect(chipContentOpacity(0.74)).toBe(1);
    expect(chipContentOpacity(1)).toBe(1);
  });

  test('panel rest is gone after a fifth (1 - 5x) and divider line fades with it', () => {
    expect(panelRestOpacity(0)).toBe(1);
    expect(panelRestOpacity(0.1)).toBeCloseTo(0.5, 5);
    expect(panelRestOpacity(0.2)).toBe(0);
    expect(forkLineOpacity(0)).toBe(1);
    expect(forkLineOpacity(0.25)).toBe(0);
  });
});

describe('visiblePortion', () => {
  const clip = { left: 20, top: 100, width: 380, height: 200 };

  test('returns full box when fully inside clip', () => {
    const box = { left: 30, top: 120, width: 360, height: 88 };
    expect(visiblePortion(box, clip)).toEqual(box);
  });

  test('returns null when scrolled completely out of view', () => {
    expect(visiblePortion({ left: 30, top: 10, width: 360, height: 88 }, clip)).toBeNull();
    expect(visiblePortion({ left: 30, top: 305, width: 360, height: 88 }, clip)).toBeNull();
  });

  test('returns only the visible half when scrolled halfway out of view', () => {
    expect(visiblePortion({ left: 30, top: 56, width: 360, height: 88 }, clip)).toEqual({
      left: 30,
      top: 100,
      width: 360,
      height: 44,
    });
    expect(visiblePortion({ left: 30, top: 256, width: 360, height: 88 }, clip)).toEqual({
      left: 30,
      top: 256,
      width: 360,
      height: 44,
    });
  });
});

describe('resolveFlightTarget and interpolateFlightBox', () => {
  const edges = { left: 20, right: 320 };
  const from = { left: 24, top: 220, width: 380, height: 88 };

  test('in-view chip interpolates linearly from row to chip with zero clipping', () => {
    const chip = { left: 110, top: 20, width: 100, height: 40 };
    const target = resolveFlightTarget(chip, edges);
    expect(target.outOfView).toBeNull();
    expect(target.clipLeft).toBeNull();
    expect(target.clipRight).toBeNull();

    expect(interpolateFlightBox(from, target, 0)).toEqual({ ...from, cutLeft: 0, cutRight: 0, hidden: false });
    const mid = interpolateFlightBox(from, target, 0.5);
    expect(mid.left).toBeCloseTo(mix(from.left, chip.left, 0.5), 5);
    expect(mid.top).toBeCloseTo(mix(from.top, chip.top, 0.5), 5);
    expect(mid.width).toBeCloseTo(mix(from.width, chip.width, 0.5), 5);
    expect(mid.height).toBeCloseTo(mix(from.height, chip.height, 0.5), 5);
    expect(interpolateFlightBox(from, target, 1)).toEqual({ ...chip, cutLeft: 0, cutRight: 0, hidden: false });
  });

  test('chip completely past right edge aims at right edge and disappears behind it by x=1', () => {
    const chip = { left: 480, top: 20, width: 100, height: 40 };
    const target = resolveFlightTarget(chip, edges);
    expect(target.outOfView).toBe('right');
    expect(target.to.left).toBe(edges.right);

    const start = interpolateFlightBox(from, target, 0);
    expect([start.cutLeft, start.cutRight, start.hidden]).toEqual([0, 0, false]);

    const end = interpolateFlightBox(from, target, 1);
    expect(end.hidden).toBe(true);
    expect(end.left).toBe(edges.right);
  });

  test('chip completely past left edge aims at left edge and disappears behind it by x=1', () => {
    const chip = { left: -180, top: 20, width: 100, height: 40 };
    const target = resolveFlightTarget(chip, edges);
    expect(target.outOfView).toBe('left');
    expect(target.to.left).toBe(edges.left - chip.width);

    const end = interpolateFlightBox(from, target, 1);
    expect(end.hidden).toBe(true);
  });
});

describe('scrollTargetForNew', () => {
  const places = [
    { from: 0, to: 80 },
    { from: 88, to: 188 },
    { from: 196, to: 296 },
    { from: 304, to: 404 },
    { from: 412, to: 512 },
  ];

  test('stays put when new chips already fit in view', () => {
    expect(scrollTargetForNew(places, [1, 2], 0, 360, 0, 30, 72)).toBe(0);
  });

  test('scrolls so both new chips fit when room allows', () => {
    const scroll = scrollTargetForNew(places, [2, 3], 1, 340, 0, 30, 72);
    expect(scroll).toBeGreaterThanOrEqual(64);
    expect(scroll + 340).toBeGreaterThanOrEqual(places[3]!.to);
    expect(places[2]!.from).toBeGreaterThanOrEqual(scroll + 100);
  });

  test('when new chips together exceed view width, keeps at least the first one in view', () => {
    const scroll = scrollTargetForNew(places, [2, 3, 4], 1, 220, 0, 30, 72);
    expect(places[2]!.from).toBeGreaterThanOrEqual(scroll);
    expect(places[2]!.to).toBeLessThanOrEqual(scroll + 220);
  });

  test('a long open chip gets narrower at the edge, so the new one behind it has room', () => {
    // 40 percent of 360 are 144. With all of its 300 the open one would push the new one out of view.
    const long = [{ from: 0, to: 80 }, { from: 88, to: 388 }, { from: 396, to: 496 }];
    for (const from of [0, 200]) {
      const scroll = scrollTargetForNew(long, [2], 1, 360, from, 30, 72);
      expect(long[2]!.from).toBeGreaterThanOrEqual(scroll + 144);
      expect(long[2]!.to + 30).toBeLessThanOrEqual(scroll + 360);
    }
  });
});
