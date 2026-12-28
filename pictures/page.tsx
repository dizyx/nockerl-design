/**
 * page.tsx: the page that the pictures are taken of. run.ts asks it for one scene after the other.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { SCENES } from './scenes';

const root = createRoot(document.getElementById('picture')!);
const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

async function show(name: string, theme: string): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = theme;
  const scene = SCENES.find((one) => one.name === name)!;
  // The key makes every scene start from nothing, also when the same one comes twice.
  document.getElementById('picture')!.className = scene.on ?? '';
  flushSync(() => root.render(<div key={`${name} ${theme} ${innerWidth}`}>{scene.show()}</div>));
  // Two frames, for a part that measures itself first.
  await frame();
  await frame();
}

Object.assign(globalThis, { show });
