/**
 * diff.tsx: a page with one diff, as wide as a test wants it. diff.browser.ts says which.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlDiff, type NockerlDiffProps } from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
const root = createRoot(picture);
let shown = 0;

/** Shows a new diff that is so many pixels wide, and says how many milliseconds it took until it was on the screen. */
async function show(width: number, props: NockerlDiffProps): Promise<number> {
  await fonts;
  picture.style.width = `${width}px`;
  shown++;
  const start = performance.now();
  flushSync(() => root.render(<NockerlDiff key={shown} {...props} />));
  // Drawn, and not only in the page.
  await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
  const took = performance.now() - start;
  await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
  return took;
}

/** The same diff in another width. */
async function resize(width: number): Promise<void> {
  picture.style.width = `${width}px`;
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

Object.assign(globalThis, { show, resize });
