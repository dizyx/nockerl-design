// An app can hide a page for a moment, for example while something else has the whole window. Whoever comes back sees every part as he left it, from the
// first picture on, and nothing in it begins anew. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => {
  ({ page, close } = await open('page.tsx'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});
afterAll(() => close());

type OnPage = { show: (name: string, theme: string) => Promise<void> };

test.each([
  ['system-line-opens', 411],
  ['system-line-opens', 850],
  ['inbox-open', 443],
  ['tabs', 560],
  ['nav-line', 411],
  ['message-box-open', 411],
  ['photos', 411],
  ['diff-split', 850],
  ['filter-pill', 443],
  ['filter-pill-open', 443],
  ['widget-cards', 900],
  ['widget-grid', 443],
  ['widget-grown', 443],
  ['widget-grown', 1000],
])('%s at %d is as before', async (name, width) => {
  await page.setViewportSize({ width, height: 900 });
  const others = await page.evaluate(async (scene) => {
    await (globalThis as unknown as OnPage).show(scene, 'dark');
    await new Promise((done) => setTimeout(done, 600));
    const picture = document.getElementById('picture')!, around = picture.parentElement!;
    const moves = new Set<Element>();
    /** Every part and its place. */
    const look = (): { part: Element; is: string }[] => {
      for (const one of document.getAnimations()) if (one instanceof CSSAnimation) moves.add((one.effect as KeyframeEffect).target!);
      return Array.from(picture.querySelectorAll('*'), (part) => {
        const { x, y, width, height } = part.getBoundingClientRect();
        return { part, is: `${part.tagName} ${part.getAttribute('class')} ${[x, y, width, height].map((n) => Math.round(n * 10) / 10).join(' ')}` };
      });
    };
    const before = look();
    around.style.display = 'none';
    for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
    const pictures: ReturnType<typeof look>[] = [];
    await new Promise<void>((done) => {
      // Whoever asks last is told last, so this is what the browser draws.
      const sizes = new ResizeObserver(() => {
        pictures.push(look());
        sizes.disconnect();
        done();
      });
      requestAnimationFrame(() => {
        around.style.display = '';
        sizes.observe(picture);
      });
    });
    for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
    pictures.push(look());
    await new Promise((done) => setTimeout(done, 400));
    pictures.push(look());
    // What moves for ever would be somewhere else anyway.
    const rests = ({ part }: { part: Element }): boolean => ![...moves].some((one) => one.contains(part));
    return pictures.map((after) => after.filter((one, i) => rests(one) && one.is !== before[i]?.is).map(({ is }) => is).slice(0, 2));
  }, name);
  expect(others).toEqual([[], [], []]);
}, 10_000);

// A dialog and the window of a file make what is in them before anybody can see it, and so does an app with a page that it hides.
test.each([
  ['tabs', 560],
  ['file-viewer-page', 850],
])('an edge of %s that nobody has seen yet does not come in from the side', async (name, width) => {
  await page.setViewportSize({ width, height: 900 });
  const away = await page.evaluate(async (scene) => {
    const around = document.getElementById('picture')!.parentElement!;
    around.style.display = 'none';
    await (globalThis as unknown as OnPage).show(scene, 'dark');
    around.style.display = '';
    const far = new Set<string>();
    let seen = 0;
    for (let i = 0; i < 24; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      for (const [edge, chosen] of [['.nk-sg__pill', '[aria-checked="true"]'], ['.nk-tb__ind', '[aria-selected="true"] .nk-tb__lbl']] as const) {
        for (const one of document.querySelectorAll(edge)) {
          const [its, place] = [one.getBoundingClientRect(), one.parentElement!.querySelector(chosen)!.getBoundingClientRect()];
          seen++;
          if (Math.abs(its.x - place.x) > 0.6 || Math.abs(its.width - place.width) > 0.6) far.add(`${edge} ${Math.round(its.x - place.x)} ${Math.round(its.width - place.width)}`);
        }
      }
    }
    return { isSeen: seen > 15, far: [...far].slice(0, 3) };
  }, name);
  expect(away).toEqual({ isSeen: true, far: [] });
});
