/**
 * page.tsx: the page that the pictures are taken of. run.ts asks it for one scene after the other.
 */
import '@fontsource/outfit/100.css';
import '@fontsource/outfit/200.css';
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/400-italic.css';
import '@fontsource/space-mono/700.css';
import './page.css';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { SCENES } from './scenes';

const root = createRoot(document.getElementById('picture')!);
const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
// Normally a font loads when the first letter needs it. In a picture nothing may depend on how fast.
const fonts = Promise.all([...document.fonts].map((font) => font.load()));

async function show(name: string, theme: string): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = theme;
  const scene = SCENES.find((one) => one.name === name)!;
  // The key makes every scene start from nothing, also when the same one comes twice.
  flushSync(() => root.render(<div key={`${name} ${theme} ${innerWidth}`}>{scene.show()}</div>));
  // Two frames, for a part that measures itself first.
  await frame();
  await frame();
}

Object.assign(globalThis, { show });
