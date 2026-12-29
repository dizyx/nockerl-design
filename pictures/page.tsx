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
  // The finest edge of a letter can lie a pixel outside of its box, and a browser draws only the boxes anew that are new. So it was up to the
  // scene before whether that pixel is there. With another ground in between, the browser draws everything anew.
  document.documentElement.style.background = 'red';
  await frame();
  await frame();
  document.documentElement.style.background = '';
  document.documentElement.dataset['theme'] = theme;
  const scene = SCENES.find((one) => one.name === name)!;
  // The key makes every scene start from nothing, also when the same one comes twice.
  document.getElementById('picture')!.className = scene.on ?? '';
  flushSync(() => root.render(<div key={`${name} ${theme} ${innerWidth}`}>{scene.show()}</div>));
  // Two frames, for a part that measures itself first.
  await frame();
  await frame();
  await rest();
}

/**
 * What moves for ever stands at its beginning, and everything else at its end. A sign that turns has a layer of its own in the browser, and so has all that comes
 * after it. Such a layer cuts off the finest edge of a letter, but only in some of the pictures, depending on how quick the machine is.
 */
async function rest(): Promise<void> {
  for (const one of document.getAnimations()) if (one.effect?.getComputedTiming().endTime === Infinity) one.cancel(); else one.finish();
  await frame();
  await frame();
}

Object.assign(globalThis, { show, rest });
