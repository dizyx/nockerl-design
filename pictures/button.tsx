/**
 * button.tsx: the page for button.browser.ts. The scenes of page.tsx, and two buttons that nobody can press,
 * a primary and a secondary with the same words, on a card and on the ground.
 */
import './page';
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlFacetedBackground, NockerlSurface } from '../packages/react/src/index';

const holder = document.createElement('div');
holder.id = 'pressed';
holder.style.padding = '16px';
holder.style.background = 'var(--color-canvas)';
document.body.appendChild(holder);
const root = createRoot(holder);
const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

/** One button that nobody can press, of a variant, on a card or directly on the ground with the shapes, always in the same place. */
async function showPressed(theme: 'light' | 'dark', onTriangles: boolean, variant: 'primary' | 'secondary'): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = theme;
  const one = (
    <div data-one>
      <NockerlButton variant={variant} text="Next" disabled />
    </div>
  );
  flushSync(() =>
    root.render(
      <div key={`${theme} ${onTriangles} ${variant}`} style={{ position: 'relative' }}>
        {onTriangles && <NockerlFacetedBackground bare reduced />}
        <div style={{ position: 'relative' }}>{onTriangles ? one : <NockerlSurface level={2} style={{ padding: 16 }}>{one}</NockerlSurface>}</div>
      </div>,
    ),
  );
  await frame();
  await frame();
}

Object.assign(globalThis, { showPressed });
