// What only a browser can tell about a part that stands above the page: nothing cuts it off, it finds the side with room, and it looks
// the same everywhere. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
type OnPage = { grow: () => void; frames: number };
type Box = { x: number; y: number; right: number; bottom: number; width: number; height: number };

beforeAll(async () => void ({ page, close } = await open('above.tsx', [], { viewport: { width: 1000, height: 720 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(async () => {
  await page.mouse.move(700, 600);
  await page.evaluate(() => { window.scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur(); });
  await gone();
});

const box = (selector: string): Promise<Box> => page.evaluate((one) => {
  const { x, y, right, bottom, width, height } = document.querySelector(one)!.getBoundingClientRect();
  return { x, y, right, bottom, width, height };
}, selector);
/** Waits until there is one tooltip, and not the one before it, which is still on its way out. */
const arrived = async (): Promise<void> => void (await page.waitForFunction(() => {
  const tips = document.querySelectorAll<HTMLElement>('[role=tooltip]');
  return tips.length === 1 && tips[0]!.dataset['shown'] === 'true';
}));
const gone = async (): Promise<void> => void (await page.waitForFunction(() => !document.querySelector('[role=tooltip]')));
/** Points at a button, and says where the button and its tooltip are then. */
async function point(id: string): Promise<{ button: Box; tip: Box }> {
  await page.mouse.move(700, 600);
  await gone();
  // By hand, because a button that is off refuses `hover`. And it has to be this one, and not one that lies on top of it.
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  const { x, y, width, height } = await box(`#${id}`);
  await page.mouse.move(x + width / 2, y + height / 2);
  expect(await page.evaluate(([left, top]) => document.elementFromPoint(left!, top!)?.closest('[id]:not([role=tooltip])')?.id, [x + width / 2, y + height / 2])).toBe(id);
  await arrived();
  return { button: await box(`#${id}`), tip: await box('[role=tooltip]') };
}
/** Comes to the button "page" with the keyboard. */
async function tabToPage(): Promise<void> {
  await page.focus('#stage');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => document.activeElement?.id === 'page');
  await arrived();
}

test('it looks the same in a stage, above the page, out of a column that cuts off, and in the head of a table', async () => {
  const below = async (button: Box): Promise<PNG> =>
    PNG.sync.read(await page.screenshot({ clip: { x: button.x - 100, y: button.bottom + 2, width: 240, height: 70 }, animations: 'disabled' }));
  const inStage = await below((await point('stage')).button);
  const different: Record<string, number> = {};
  for (const id of ['page', 'column', 'turned', 'head']) different[id] = compare(inStage, await below((await point(id)).button)).changed;
  // The browser rounds a few pixels in the round corners differently in a layer. Without the tooltip, there are thousands.
  expect(Object.entries(different).filter(([, pixels]) => pixels > 10)).toEqual([]);
  await page.mouse.move(700, 600);
  await gone();
  expect(compare(inStage, await below(await box('#page'))).changed).toBeGreaterThan(5000);
});

test('at every edge of the window it stands inside, beside its button, on the side with room', async () => {
  const wrong: string[] = [];
  const sides: Record<string, string> = {};
  for (const y of ['top', 'middle', 'bottom'])
    for (const x of ['left', 'center', 'right']) {
      const { button, tip } = await point(`${y}-${x}`);
      const inside = tip.x >= 8 && tip.y >= 8 && tip.right <= 1000 - 8 && tip.bottom <= 720 - 8;
      const apart = tip.y - button.bottom === 8 || button.y - tip.bottom === 8;
      if (!inside || !apart) wrong.push(`${y}-${x}: ${JSON.stringify(tip)}`);
      sides[y] = (await page.getAttribute('[role=tooltip]', 'data-side'))!;
    }
  expect([wrong, sides]).toEqual([[], { top: 'bottom', middle: 'bottom', bottom: 'top' }]);
});

test('no button of a row moves when a tooltip opens', async () => {
  const row = async (): Promise<number[]> => [(await box('#one')).x, (await box('#two')).x, (await box('#three')).x];
  const before = await row();
  for (const id of ['one', 'two', 'three']) {
    await point(id);
    expect([id, await row()]).toEqual([id, before]);
  }
});

test('it goes along when the page above its button grows, and looks no more once it is closed', async () => {
  await page.evaluate(() => {
    const ask = window.requestAnimationFrame.bind(window);
    (globalThis as unknown as OnPage).frames = 0;
    window.requestAnimationFrame = (run) => { (globalThis as unknown as OnPage).frames += 1; return ask(run); };
  });
  const frames = (): Promise<number> => page.evaluate(() => (globalThis as unknown as OnPage).frames);
  // With the keyboard, because the mouse is not on the button any more when the button moves.
  await tabToPage();
  const before = await box('[role=tooltip]');
  await page.evaluate(() => (globalThis as unknown as OnPage).grow());
  await page.waitForTimeout(120);
  const [tip, button] = [await box('[role=tooltip]'), await box('#page')];
  expect([tip.y - before.y, tip.y - button.bottom]).toEqual([37, 8]);

  await page.keyboard.press('Escape');
  await gone();
  const then = await frames();
  await page.waitForTimeout(200);
  expect((await frames()) - then).toBe(0);
});

test('it goes when somebody scrolls, and does not hold the page', async () => {
  // With the keyboard again: the mouse leaves a button by itself when the page moves below it.
  await tabToPage();
  await page.mouse.wheel(0, 300);
  await gone();
  expect(await page.evaluate(() => window.scrollY > 0)).toBe(true);
});

test('a button that is off has one too, and a long word breaks in it', async () => {
  await point('off');
  expect(await page.textContent('[role=tooltip]')).toBe('Finish the running task first');
  const { tip } = await point('word');
  expect(await page.textContent('[role=tooltip]')).toStartWith('OneSingleWord');
  const runsOut = await page.evaluate(() => { const one = document.querySelector('[role=tooltip]')!; return one.scrollWidth > one.clientWidth; });
  expect([tip.width, runsOut]).toEqual([220, false]);
});

test('a click goes through it to what lies below', async () => {
  await tabToPage();
  const tip = await box('[role=tooltip]');
  const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('.nk-above'), [tip.x + tip.width / 2, tip.y + tip.height / 2]);
  expect(hit).toBe(false);
});
