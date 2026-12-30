// What only a browser can tell about the window for a file: that it grows out of the name and goes back into it without a jump, that no line of a text breaks
// anew on its way, where the keyboard is, and what a finger does. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import type { NockerlFileContent } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
const WINDOW = { width: 1000, height: 700 };
const PHONE = { width: 443, height: 900 };
beforeAll(async () => {
  ({ page, close } = await open('file.tsx', [], { viewport: WINDOW, hasTouch: true }));
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(WINDOW);
});
afterEach(async () => {
  await page.clock.resume();
  await page.mouse.move(1, 1);
});

type OnPage = { show: (late: string[], isStrict: boolean) => Promise<void>; called: string[]; code: (lines: number) => string; give: (path: string, content?: NockerlFileContent) => void; push: (height: number) => void; take: () => void };
const show = async (late: string[] = [], isStrict = false): Promise<void> => {
  await page.evaluate(([all, strict]) => (globalThis as unknown as OnPage).show(all, strict), [late, isStrict] as const);
  await page.evaluate(() => scrollTo(0, 0));
};
const give = (path: string, content?: NockerlFileContent): Promise<void> => page.evaluate(([where, what]) => (globalThis as unknown as OnPage).give(where, what), [path, content] as const);
/** The clock of the page only goes on when a test says so, and nobody has anything against motion. */
const hold = async (): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
};
const wait = (ms: number): Promise<void> => page.clock.runFor(ms);
async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < howMany; i++) {
    await wait(16);
    all.push(await look());
  }
  return all;
}
const name = (path: string) => page.locator('.nk-fl', { hasText: path }).first();
const isOpen = async (): Promise<boolean> => (await page.locator('.nk-fv').count()) > 0;
const press = (key: string): Promise<void> => page.keyboard.press(key);
type Box = { x: number; y: number; width: number; height: number };
const SIDES = ['x', 'y', 'width', 'height'] as const;
const boxOf = async (selector: string): Promise<Box> => (await page.locator(selector).first().boundingBox())!;
/** Whether two boxes are the same, or nearly. */
const near = (a: Box, b: Box, far = 0.6): boolean => SIDES.every((side) => Math.abs(a[side] - b[side]) < far);
/** Out of this box it grows. */
const around = ({ x, y, width, height }: Box): Box => ({ x: x - 3, y: y - 3, width: width + 6, height: height + 6 });
/** The window in this moment, and how much one sees of its parts. */
const drawn = () =>
  page.evaluate(() => {
    const seen = (part: string): number => Math.round(Number(getComputedStyle(document.querySelector(`.nk-fv__${part}`)!).opacity) * 100) / 100;
    const { x, y, width, height } = document.querySelector('.nk-fv__window')!.getBoundingClientRect();
    return { box: { x, y, width, height }, round: parseFloat(getComputedStyle(document.querySelector('.nk-fv__window')!).borderTopLeftRadius), all: seen('window'), ground: seen('ground'), edge: seen('edge'), head: seen('head'), page: seen('page'), dark: seen('dark') };
  });
type Drawn = Awaited<ReturnType<typeof drawn>>;
/** It stands there and nothing of its way is left. */
const THERE = { all: 1, ground: 1, edge: 0, head: 1, page: 1, dark: 1 };
/** Every picture until it is gone. */
async function goes(): Promise<Drawn[]> {
  const all: Drawn[] = [];
  for (let i = 0; i < 80 && (await isOpen()); i++) {
    all.push(await drawn());
    await wait(16);
  }
  return all;
}
const focused = (): Promise<string> =>
  page.evaluate(() => {
    const one = document.activeElement!;
    return `${one.getAttribute('aria-label') ?? one.textContent!.slice(0, 40)}${one.matches(':focus-visible') ? ', with its ring' : ''}`;
  });

test('it grows out of the name of the file, and goes back into it', async () => {
  await show();
  await hold();
  const from = around(await boxOf('.nk-fl'));
  await name('notes/pump.md').click();
  const first = await drawn();
  // At first there is only the box around the name, and nothing covers the name.
  expect([near(first.box, from), first]).toMatchObject([true, { round: 8, ground: 0, edge: 0, head: 0, page: 0, dark: 0 }]);
  const all = await each(60, drawn);
  let was = first;
  for (const [i, now] of all.entries()) {
    expect(Math.max(...SIDES.map((side) => Math.abs(now.box[side] - was.box[side]))), `picture ${i}`).toBeLessThan(150);
    // Its ground comes first, then its head, and then the page in it. The cyan edge is there on the way.
    expect([now.ground >= now.head, now.head >= now.page], `picture ${i}`).toEqual([true, true]);
    was = now;
  }
  expect(Math.max(...all.map(({ edge }) => edge))).toBe(1);
  expect(was).toMatchObject({ box: { x: 24, y: 24, width: 952, height: 652 }, round: 16, ...THERE });
  await press('Escape');
  const last = (await goes()).at(-1)!;
  expect([near(last.box, from, 3), last.edge < 0.6, await isOpen()]).toEqual([true, true, false]);
});

test('it goes to where the name is now', async () => {
  await show();
  await hold();
  await name('notes/pump.md').click();
  await wait(1500);
  // A new message has come above it.
  await page.evaluate(() => (globalThis as unknown as OnPage).push(120));
  await press('Escape');
  await wait(48);
  await page.evaluate(() => (globalThis as unknown as OnPage).push(60));
  expect(near((await goes()).at(-1)!.box, around(await boxOf('.nk-fl')), 3)).toBe(true);
});

test('it can turn around at any moment, without a jump', async () => {
  await show();
  await hold();
  await name('notes/pump.md').click();
  const up = await each(6, drawn);
  await press('Escape');
  // It still goes on for a moment, as something with a weight does.
  const down = [...(await each(5, drawn))];
  const speeds = [...up, ...down].map(({ box }, i, all) => (i === 0 ? 0 : box.width - all[i - 1]!.box.width)).slice(1);
  for (const [i, speed] of speeds.entries()) if (i > 0) expect(Math.abs(speed - speeds[i - 1]!), `picture ${i}`).toBeLessThan(75);
  expect([speeds.some((one) => one > 0), speeds.at(-1)! < 0]).toEqual([true, true]);
  // And once more, before it is back in the name.
  await name('notes/pump.md').dispatchEvent('click');
  await wait(1500);
  expect(await drawn()).toMatchObject({ box: { x: 24, y: 24, width: 952, height: 652 }, ...THERE });
});

test('without a name that somebody can see, it comes and goes where it stands', async () => {
  await show();
  await hold();
  await page.evaluate(() => scrollTo(0, 900));
  await name('notes/pump.md').dispatchEvent('click');
  await wait(16);
  const { box, all, edge } = await drawn();
  expect([box.x > 24 && box.x < 44, box.width > 910 && box.width < 952, all < 0.3, edge]).toEqual([true, true, true, 0]);
  await wait(1500);
  expect(await drawn()).toMatchObject({ box: { x: 24, y: 24, width: 952, height: 652 }, ...THERE });
  // The message is gone meanwhile, and it says nothing about where the name was.
  await page.evaluate(() => scrollTo(0, 0));
  await page.evaluate(() => (globalThis as unknown as OnPage).take());
  await press('Escape');
  const last = (await goes()).at(-1)!;
  expect([last.box.width > 900, last.all < 0.2]).toEqual([true, true]);
});

test('no line of a text breaks anew on the way', async () => {
  for (const size of [WINDOW, PHONE]) {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show();
    await hold();
    await name('notes/pump.md').click();
    const heights = (): Promise<string> => page.locator('.nk-fv__text > p').evaluateAll((all) => all.map((one) => `${one.clientWidth} × ${one.clientHeight}`).join());
    const all = await each(30, heights);
    expect(new Set(all).size, `${size.width}`).toBe(1);
    // In a large window, the page is always in the middle.
    await press('Escape');
    await wait(1500);
    await page.clock.resume();
  }
});

test('how much room it has says how it stands there', async () => {
  const look = async (width: number, height: number): Promise<unknown> => {
    await page.setViewportSize({ width, height });
    await show();
    await name('notes/pump.md').click();
    const { box, round } = await drawn();
    const [head, words] = [await boxOf('.nk-fv__head'), await boxOf('.nk-fv__text > p')];
    await press('Escape');
    return [box, round, head.height, words.x, words.width];
  };
  expect(await look(1680, 1000)).toEqual([{ x: 200, y: 24, width: 1280, height: 952 }, 16, 73, 480, 720]);
  expect(await look(852, 883)).toEqual([{ x: 24, y: 24, width: 804, height: 835 }, 16, 73, 66, 720]);
  expect(await look(600, 700)).toEqual([{ x: 24, y: 24, width: 552, height: 652 }, 16, 73, 49, 502]);
  expect(await look(599, 700)).toEqual([{ x: 0, y: 0, width: 599, height: 700 }, 0, 68, 20, 559]);
  expect(await look(443, 970)).toEqual([{ x: 0, y: 0, width: 443, height: 970 }, 0, 68, 20, 403]);
});

test('a long name is cut in front of its ending, and its folder at its beginning, and nothing lies on something else', async () => {
  const look = async (path: string, width: number): Promise<unknown> => {
    await page.setViewportSize({ width, height: 700 });
    await show();
    await name(path).click();
    const seen = await page.evaluate(() => {
      const box = (selector: string): DOMRect => document.querySelector(selector)!.getBoundingClientRect();
      /** Whether one sees the first letter of a text, and its last one. */
      const ends = (selector: string): [boolean, boolean] | 'gone' => {
        const around = box(selector);
        const text = document.createTreeWalker(document.querySelector(selector)!, NodeFilter.SHOW_TEXT).nextNode() as Text;
        const isSeen = (at: number): boolean => {
          const letter = document.createRange();
          letter.setStart(text, at);
          letter.setEnd(text, at + 1);
          const { left, right } = letter.getBoundingClientRect();
          return left >= around.left - 0.5 && right <= around.right + 0.5;
        };
        return around.width < 1 ? 'gone' : [isSeen(0), isSeen(text.length - 1)];
      };
      const row = [...document.querySelectorAll('.nk-fv__head > :not(style)')].map((one) => one.getBoundingClientRect());
      const [stem, ending] = [box('.nk-fv__stem'), box('.nk-fv__name > :last-child')];
      const isInARow = Math.abs(ending.left - stem.right) < 0.5 && row.every((one, i) => i === 0 || one.left >= row[i - 1]!.right - 0.5) && row.at(-1)!.right <= box('.nk-fv__head').right;
      return [document.querySelector('.nk-fv__name')!.lastElementChild!.textContent, ends('.nk-fv__stem'), ends('.nk-fv__folder'), isInARow];
    });
    await press('Escape');
    return seen;
  };
  const [ALL, BEGINNING, END] = [[true, true], [true, false], [false, true]];
  for (const width of [340, 443, 599]) expect(await look('a-very-long-name', width), `${width}`).toEqual(['.notes.md', BEGINNING, END, true]);
  // In a head of one line, the folder goes before the name gives away any of its room.
  for (const width of [600, 852, 1400]) expect(await look('a-very-long-name', width), `${width}`).toEqual(['.notes.md', BEGINNING, 'gone', true]);
  for (const width of [340, 600, 852]) expect(await look('wheel.md', width), `${width}`).toEqual(['.md', ALL, END, true]);
  expect(await look('notes/pump.md', 600)).toEqual(['.md', ALL, ALL, true]);
});

test('the keyboard opens it, reads in it, goes around in it, and is back at the name after it', async () => {
  await show();
  await press('Tab');
  expect(await focused()).toBe('notes/pump.md, open the file, with its ring');
  await press('Enter');
  expect(await focused()).toBe('pump.md, with its ring');
  // The arrows and Page Down work at once.
  await press('PageDown');
  await page.waitForFunction(() => document.querySelector('.nk-fv__scroll')!.scrollTop > 200);
  const way: string[] = [];
  for (let i = 0; i < 7; i++) {
    await press('Tab');
    way.push(await focused());
  }
  // The link below the last one of them is folded away.
  const AROUND = ['notes/parts.md, open the file', 'Where it came from', 'Preview', 'Copy', 'Close', 'pump.md'].map((one) => `${one}, with its ring`);
  expect(way).toEqual([...AROUND, AROUND[0]!]);
  const back: string[] = [];
  for (let i = 0; i < 6; i++) {
    await press('Shift+Tab');
    back.push(await focused());
  }
  expect(back).toEqual(AROUND.toReversed());
  await press('Escape');
  expect([await isOpen(), await focused()]).toEqual([false, 'notes/pump.md, open the file, with its ring']);
  // With the mouse there is no ring, here and there.
  await name('src/pump.ts').click();
  expect(await focused()).toBe('pump.ts');
  await press('Escape');
  expect(await focused()).toBe('src/pump.ts:60, open the file');
});

test('a click beside it closes it, and so do the x and the arrow. The page behind it is asleep only as long as it is open', async () => {
  await show();
  const asleep = (): Promise<boolean> => page.evaluate(() => !!document.querySelector('.nk-msg')!.closest('[inert]'));
  await name('notes/pump.md').click();
  expect(await asleep()).toBe(true);
  // A click in it does nothing, also on its head.
  await page.mouse.click(500, 40);
  await page.mouse.click(500, 400);
  expect(await isOpen()).toBe(true);
  await page.mouse.click(500, 8);
  expect([await isOpen(), await asleep()]).toEqual([false, false]);
  await name('notes/pump.md').click();
  await page.getByRole('button', { name: 'Close' }).click();
  expect(await isOpen()).toBe(false);
  await page.setViewportSize(PHONE);
  await name('notes/pump.md').click();
  await page.getByRole('button', { name: 'Close' }).click();
  expect(await isOpen()).toBe(false);
  // While it goes, the page is awake already.
  await hold();
  await name('notes/pump.md').click();
  await wait(1500);
  await press('Escape');
  await wait(16);
  expect([await isOpen(), await asleep()]).toEqual([true, false]);
});

test('a file with a line behind its name opens there, however long it is, and that line stands at a third of the height', async () => {
  for (const size of [WINDOW, PHONE]) {
    await page.setViewportSize(size);
    await show();
    for (const [path, line] of [['src/pump.ts', 60], ['src/pumps.ts', 15_000]] as const) {
      await name(path).click();
      const row = page.locator(`.nk-code__row[data-line="${line}"]`);
      expect(await row.getAttribute('class'), path).toContain('marked');
      const [scroll, { y }] = [await boxOf('.nk-code__scroll'), (await row.boundingBox())!];
      expect(Math.abs(y - scroll.y - scroll.height / 3), path).toBeLessThan(1);
      await press('Escape');
    }
  }
});

test('a long file comes when the window stands still, and a short one is there at once', async () => {
  await show();
  await hold();
  const lines = (): Promise<number> => page.locator('.nk-code__part').count();
  await name('src/pump.ts').click();
  expect(await lines()).toBe(3);
  await press('Escape');
  await wait(1500);
  await name('src/pumps.ts').click();
  const all = await each(60, async () => [(await drawn()).box.width === 952, await lines()] as const);
  expect(all.filter(([isThere, howMany]) => isThere !== howMany > 0)).toEqual([]);
  expect(all.at(-1)).toEqual([true, 600]);
  // Its ground is there before it, and nothing changes from light to dark.
  await press('Escape');
  await wait(1500);
  await name('src/pumps.ts').click();
  await wait(200);
  const ground = (selector: string): Promise<string> => page.locator(selector).evaluate((one) => getComputedStyle(one).backgroundColor);
  const before = await ground('.nk-fv__panes');
  await wait(1500);
  expect([await ground('.nk-fv__panes'), await ground('.nk-code')]).toEqual([before, before]);
});

test('"Preview" and "Code" keep their places, and so does a text that somebody changes meanwhile', async () => {
  await show();
  await name('notes/pump.md').click();
  const scrolled = (selector: string): Promise<number> => page.locator(selector).evaluate((one) => one.scrollTop);
  await page.locator('.nk-fv__scroll').evaluate((one) => one.scrollTo(0, 700));
  await page.getByRole('radio', { name: 'Code' }).click();
  expect(await page.locator('.nk-fv__pane[data-shown] .nk-code').count()).toBe(1);
  await page.getByRole('radio', { name: 'Preview' }).click();
  expect(await scrolled('.nk-fv__scroll')).toBe(700);
  await press('Escape');
  await name('src/pump.ts').click();
  await page.locator('.nk-code__scroll').evaluate((one) => one.scrollTo(0, 400));
  await give('src/pump.ts', { kind: 'text', text: await page.evaluate(() => `${(globalThis as unknown as OnPage).code(130)}// The end\n`) });
  expect([await scrolled('.nk-code__scroll'), await page.locator('.nk-code__scroll').innerText()]).toEqual([400, expect.stringContaining('// The end')]);
});

/** One finger does something at the head. */
const touch = (type: string, y: number): Promise<void> =>
  page.evaluate(
    ([name, top]) =>
      void document.querySelector('.nk-fv__head')!.dispatchEvent(new PointerEvent(name, { pointerId: 90, pointerType: 'touch', isPrimary: true, bubbles: true, button: name === 'pointermove' ? -1 : 0, buttons: name === 'pointerup' ? 0 : 1, clientX: 150, clientY: top })),
    [type, y] as const,
  );
/** It goes down from the head, in so many steps. */
async function pull(down: number, steps = 6, ends: 'pointerup' | 'pointercancel' | 'stays' = 'pointerup'): Promise<void> {
  await touch('pointerdown', 30);
  for (let i = 1; i <= steps; i++) await touch('pointermove', 30 + (down * i) / steps);
  if (ends !== 'stays') await touch(ends, 30 + down);
}
test('on a phone, a finger pulls it down at its head', async () => {
  await page.setViewportSize(PHONE);
  await show();
  await name('notes/pump.md').click();
  // It follows the finger, gets its edge and its corners, and the page behind it gets brighter.
  await pull(90, 4, 'stays');
  const { box, edge, round, dark } = await drawn();
  expect([box, edge, round, dark < 0.95]).toEqual([{ x: 0, y: 90, width: 443, height: 900 }, 1, 16, true]);
  // Not far enough, and not quick: it goes back.
  await page.waitForTimeout(150);
  await touch('pointerup', 120);
  expect(await drawn()).toMatchObject({ box: { x: 0, y: 0, width: 443, height: 900 }, round: 0, ...THERE });
  // More than a quarter of its height, slowly.
  await pull(240, 4, 'stays');
  await page.waitForTimeout(150);
  await touch('pointerup', 270);
  expect(await isOpen()).toBe(false);
  // A little, but quickly.
  await name('notes/pump.md').click();
  await pull(60, 2);
  expect(await isOpen()).toBe(false);
  // Nobody closes it by pushing it up, and one that the browser takes away does nothing.
  await name('notes/pump.md').click();
  await pull(-25);
  await pull(400, 6, 'pointercancel');
  expect(await drawn()).toMatchObject({ box: { x: 0, y: 0, width: 443, height: 900 }, ...THERE });
  await press('Escape');
});

test('a window that a finger has let go of goes on from there into the name, as quickly as the finger was', async () => {
  await page.setViewportSize(PHONE);
  await show();
  await hold();
  const place = around(await boxOf('.nk-fl'));
  await name('notes/pump.md').click();
  await wait(1500);
  await pull(300, 6);
  const all = await goes();
  expect(Math.abs(all[0]!.box.y - 300)).toBeLessThan(80);
  for (const [i, { box }] of all.entries()) if (i > 0) expect(Math.abs(box.y - all[i - 1]!.box.y), `picture ${i}`).toBeLessThan(110);
  expect(near(all.at(-1)!.box, place, 4)).toBe(true);
});

test('with less motion, it is there and gone at once', async () => {
  await show();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await name('src/pumps.ts').click();
  expect([await drawn(), await page.locator('.nk-code__part').count()]).toMatchObject([{ box: { x: 24, y: 24, width: 952, height: 652 }, round: 16, ...THERE }, 600]);
  await press('Escape');
  expect(await isOpen()).toBe(false);
});

test('while a file loads, there is nothing for a moment, and then gray lines. The text comes softly', async () => {
  await show(['notes/pump.md', 'src/pump.ts', 'pictures/pump.png']);
  await hold();
  /** A style sheet has a clock of its own. */
  const comes = async (selector: string): Promise<string[]> => {
    const its = await page.locator(selector).evaluate((one) => [getComputedStyle(one).opacity, getComputedStyle(one).animationDelay]);
    await page.waitForFunction((one) => getComputedStyle(document.querySelector(one)!).opacity === '1', selector);
    return its;
  };
  await name('notes/pump.md').click();
  expect([await comes('.nk-fv__lines'), await page.locator('.nk-fv [role=status]').innerText()]).toEqual([['0', '0.3s'], 'Loading pump.md']);
  await wait(1000);
  // The keyboard waits for the page, and then it is there.
  expect(await focused()).toBe('pump.md, notes');
  await give('notes/pump.md', { kind: 'text', text: '# The pump\n' });
  expect(await focused()).toBe('pump.md');
  await wait(1000);
  expect(await page.locator('.nk-fv__pane').count()).toBe(2);
  await press('Escape');
  await wait(1500);
  await name('src/pump.ts').click();
  await wait(1500);
  expect(await page.locator('.nk-fv__lines--code').count()).toBe(1);
  await press('Escape');
  await wait(1500);
  // For a picture, nobody knows its shape.
  await name('pictures/pump.png').click();
  expect([await comes('.nk-fv__picture .nk-spin'), await page.locator('.nk-fv__lines').count()]).toEqual([['0', '0.3s'], 0]);
});

test('a picture says how large it is, and one that has not come says so, too', async () => {
  await show();
  const facts = (): Promise<string> => page.locator('.nk-fv__folder').innerText();
  await name('pictures/pump.png').click();
  await page.locator('.nk-fv__picture img[data-loaded]').waitFor();
  expect([await facts(), await boxOf('.nk-fv__picture img')]).toEqual(['1600 × 900 · 214 KB', { x: 25, y: 118.8125, width: 950, height: 534.375 }]);
  await press('Escape');
  await name('pictures/gone.png').click();
  await page.getByText("It can't be opened").waitFor();
  expect([await facts(), await page.getByRole('button', { name: 'Copy its path' }).count(), await page.getByRole('button', { name: 'Try again' }).count()]).toEqual(['pictures', 1, 0]);
  await press('Escape');
  await name('notes/lost.md').click();
  await page.getByRole('button', { name: 'Try again' }).click();
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).called)).toEqual(['again']);
});

test('a name in the page opens the next file in the same window, and at the end it goes back into the first name', async () => {
  await show();
  await hold();
  const from = around(await boxOf('.nk-fl'));
  await name('notes/pump.md').click();
  await wait(1500);
  await page.locator('.nk-fv .nk-fl').click();
  // The keyboard goes along, or it would be nowhere.
  expect([await page.locator('.nk-fv__window').getAttribute('aria-label'), await focused(), (await drawn()).box.width]).toEqual(['parts.md, notes', 'parts.md', 952]);
  await wait(1000);
  expect(await page.locator('.nk-fv__text').innerText()).toBe('The parts');
  await press('Escape');
  expect(near((await goes()).at(-1)!.box, from, 3)).toBe(true);
  expect(await focused()).toBe('notes/pump.md, open the file');
});

test('it grows out of a row in a list as well, and React may try everything twice', async () => {
  await show([], true);
  await page.evaluate(() => document.getElementById('list')!.scrollIntoView({ block: 'center' }));
  await hold();
  const row = await boxOf('#list button');
  await page.locator('#list button').click();
  await wait(16);
  const { box } = await drawn();
  expect([Math.abs(box.x - row.x) < 30, Math.abs(box.y - row.y) < 60, box.height < 200]).toEqual([true, true, true]);
  await wait(1500);
  expect([await drawn(), await focused()]).toMatchObject([{ box: { x: 24, y: 24, width: 952, height: 652 }, ...THERE }, 'pump.md']);
  await press('Escape');
  expect(near((await goes()).at(-1)!.box, around(row), 3)).toBe(true);
  expect(await page.evaluate(() => document.activeElement === document.querySelector('#list button'))).toBe(true);
});
