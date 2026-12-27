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

async function show(name: string, theme: string): Promise<void> {
  document.documentElement.dataset['theme'] = theme;
  const scene = SCENES.find((one) => one.name === name)!;
  // The key makes every scene start from nothing, also when the same one comes twice.
  flushSync(() => root.render(<div key={`${name} ${theme} ${innerWidth}`}>{scene.show()}</div>));
  await frame();
  // A font only loads once a letter needs it, and the letters are there now.
  await document.fonts.ready;
  await frame();
}

Object.assign(globalThis, { show });
