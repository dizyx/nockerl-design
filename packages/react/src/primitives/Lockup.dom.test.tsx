// Which sign stands in front of which name, and what a screen reader says. The drawings themselves come
// from logos/app-icons, and `check:marks` compares them.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LOGO, SIGNS } from '../marks.js';
import { NockerlLockup } from './Lockup.js';
import { NockerlLogo } from './Logo.js';
import { NockerlProductMark } from './ProductMark.js';

function draw(element: ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  return host;
}
const svg = (element: ReactElement): SVGElement => draw(element).querySelector('svg')!;
const words = (element: ReactElement): string | null => draw(element).querySelector('.nk-lock__words')!.textContent;

test.each([
  ['Voice', 'voice'],
  ['CtxMS', 'ctxms'],
  ['Security', 'security'],
  ['Design', 'design'],
  ['voice', 'voice'],
] as const)('"%s" brings its own sign', (product, id) => {
  const sign = svg(<NockerlLockup product={product} size={32} />);
  expect(sign.getAttribute('viewBox')).toBe(SIGNS[id].viewBox);
  expect([sign.getAttribute('width'), sign.getAttribute('height')]).toEqual(['32', '32']);
});

test('any other word keeps the peaks, and so does none', () => {
  for (const product of ['Console', 'Nockerl', 'toString', '']) {
    expect(svg(<NockerlLockup product={product} />).getAttribute('viewBox')).toBe(LOGO.viewBox);
  }
  expect(svg(<NockerlLockup />).getAttribute('viewBox')).toBe(LOGO.viewBox);
});

test('a sign of your own wins', () => {
  const lockup = draw(<NockerlLockup product="Voice" mark={<img src="mine.svg" alt="" />} />);
  expect(lockup.querySelectorAll('img').length).toBe(1);
  expect(lockup.querySelectorAll('svg').length).toBe(0);
});

test('the words say the name, and the sign beside them is decoration', () => {
  expect(words(<NockerlLockup product="Voice" />)).toBe('Nockerl Voice');
  expect(words(<NockerlLockup />)).toBe('Nockerl');
  for (const product of ['Voice', 'Console']) expect(svg(<NockerlLockup product={product} />).getAttribute('aria-hidden')).toBe('true');
});

test('alone, a logo has a name', () => {
  const name = (element: ReactElement): (string | null)[] => ['role', 'aria-label', 'aria-hidden'].map((attribute) => svg(element).getAttribute(attribute));
  expect(name(<NockerlLogo />)).toEqual(['img', 'Nockerl', null]);
  expect(name(<NockerlProductMark product="ctxms" />)).toEqual(['img', 'Nockerl CtxMS', null]);
  expect(name(<NockerlProductMark product="nockerl" />)).toEqual(['img', 'Nockerl', null]);
  expect(name(<NockerlLogo ariaLabel="Nockerl, home" />)).toEqual(['img', 'Nockerl, home', null]);
  expect(name(<NockerlLogo ariaLabel={null} />)).toEqual([null, null, 'true']);
  expect(name(<NockerlProductMark product="voice" ariaLabel={null} />)).toEqual([null, null, 'true']);
});

test('the size is the height, and the line makes the logo wider than high', () => {
  const logo = svg(<NockerlLogo size={56} />);
  expect([logo.getAttribute('width'), logo.getAttribute('height')]).toEqual(['72', '56']);
  expect(logo.querySelectorAll('polygon').length).toBe(3);
  expect(logo.querySelectorAll('.nk-mark__line').length).toBe(1);
});

test('a tone reaches the sign and the words', () => {
  for (const product of ['Voice', 'Console']) {
    const lockup = draw(<NockerlLockup product={product} tone="on-dark" />);
    expect(lockup.querySelector('svg')!.classList.contains('nk-mark--on-dark')).toBe(true);
    expect(lockup.querySelector('.nk-lock')!.classList.contains('nk-lock--on-dark')).toBe(true);
  }
});
