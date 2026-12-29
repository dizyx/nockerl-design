// A small line says something with words, or nothing at all. "Image" alone helps nobody.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlSparkline, type NockerlSparklineProps } from './Sparkline.js';

const says = (props: Partial<NockerlSparklineProps>): (string | null)[] => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<NockerlSparkline data={[1, 3, 2]} {...props} />);
  const line = host.querySelector('svg')!;
  return ['role', 'aria-label', 'aria-labelledby', 'aria-hidden'].map((name) => line.getAttribute(name));
};

test('with words it is a picture that has them', () => {
  expect(says({ ariaLabel: 'Load, rising' })).toEqual(['img', 'Load, rising', null, null]);
  expect(says({ 'aria-label': 'Load, rising' })).toEqual(['img', 'Load, rising', null, null]);
  expect(says({ 'aria-labelledby': 'load' })).toEqual(['img', null, 'load', null]);
});

test('without words a screen reader passes over it', () => {
  expect(says({})).toEqual([null, null, null, 'true']);
});
