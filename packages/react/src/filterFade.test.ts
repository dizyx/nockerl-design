import { describe, expect, test } from 'bun:test';
import { fadeStrength, isOpaque } from './filterFade.js';

describe('how strongly the cards fade towards the filter', () => {
  test('it is whole while the pill stands there and there is room below the page', () => {
    expect(fadeStrength(900, 1, 150)).toBe(1);
  });

  test('nothing fades at the end of a page, or on one that does not scroll', () => {
    expect(fadeStrength(0, 1, 150)).toBe(0);
    expect(fadeStrength(-12, 1, 150)).toBe(0);
    expect(fadeStrength(4, 1, 150)).toBeCloseTo(4 / 150, 6);
  });

  test('it goes with the pill while that falls off the page', () => {
    expect(fadeStrength(900, 0, 150)).toBe(0);
    expect(fadeStrength(900, 0.5, 150)).toBe(0.5);
    expect(fadeStrength(75, 0.5, 150)).toBe(0.25);
    expect(fadeStrength(900, 1.7, 150)).toBe(1);
  });

  test('without a strip there is nothing to fade', () => {
    expect(fadeStrength(900, 1, 0)).toBe(0);
  });
});

describe('what hides everything behind it', () => {
  test('a colour with no room left in it', () => {
    expect(isOpaque('rgb(10, 11, 13)')).toBe(true);
    expect(isOpaque('rgba(10, 11, 13, 1)')).toBe(true);
    expect(isOpaque('rgb(10 11 13 / 1)')).toBe(true);
    expect(isOpaque('#0a0b0d')).toBe(true);
    expect(isOpaque('#0a0b0dff')).toBe(true);
    expect(isOpaque('color(srgb 0.1 0.2 0.3)')).toBe(true);
    expect(isOpaque('hsl(210 20% 10%)')).toBe(true);
  });

  test('one that lets what is behind it through', () => {
    expect(isOpaque('rgba(0, 0, 0, 0)')).toBe(false);
    expect(isOpaque('rgba(10, 11, 13, 0.5)')).toBe(false);
    expect(isOpaque('rgb(10 11 13 / 0.5)')).toBe(false);
    expect(isOpaque('color(srgb 0.1 0.2 0.3 / 0.5)')).toBe(false);
    expect(isOpaque('hsl(210 20% 10% / 0.5)')).toBe(false);
    expect(isOpaque('#0a0b0d80')).toBe(false);
    expect(isOpaque('transparent')).toBe(false);
  });
});
