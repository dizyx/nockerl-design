// What only a browser can tell about how the window for a file moves: that it grows out of the name and goes back into it without a jump, that no line of a text
// breaks anew on its way, and what a finger does. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { around, boxOf, drawn, each, focused, goes, hold, isOpen, name, near, page, PHONE, press, show, SIDES, THERE, wait, WINDOW, withFiles, type OnPage } from './file-window';

withFiles();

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

test('out of a name over two lines, it grows from the longer piece', async () => {
  await page.setViewportSize(PHONE);
  await show();
  await hold();
  const link = name('wheel.md');
  await link.scrollIntoViewIfNeeded();
  const pieces = await link.evaluate((one) => [...one.getClientRects()].map(({ x, y, width, height }) => ({ x, y, width, height })));
  const longer = pieces.reduce((a, b) => (b.width > a.width ? b : a));
  expect([pieces.length > 1, longer === pieces[0]]).toEqual([true, false]);
  await link.click();
  expect(near((await drawn()).box, around(longer))).toBe(true);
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
  const { box, all, edge, dark } = await drawn();
  expect([box.x > 24 && box.x < 44, box.width > 910 && box.width < 952, all < 0.3, edge, dark < 0.3]).toEqual([true, true, true, 0, true]);
  await wait(1500);
  expect(await drawn()).toMatchObject({ box: { x: 24, y: 24, width: 952, height: 652 }, ...THERE });
  await press('Escape');
  await goes();
  // It comes into view while the window is on its way, and that changes nothing.
  await page.evaluate(() => scrollTo(0, 900));
  await name('notes/pump.md').dispatchEvent('click');
  await wait(48);
  await page.evaluate(() => scrollTo(0, 0));
  await press('Escape');
  expect((await goes()).filter(({ box: { width } }) => width < 900)).toEqual([]);
  await page.evaluate(() => scrollTo(0, 900));
  await name('notes/pump.md').dispatchEvent('click');
  await wait(1500);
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
    /** How far the text is from the middle of the window, and from its left side. */
    const aside = (): Promise<{ middle: number; left: number }> =>
      page.evaluate(() => {
        const [window, text] = ['.nk-fv__window', '.nk-fv__text'].map((one) => document.querySelector(one)!.getBoundingClientRect());
        return { middle: Math.abs(text!.x + text!.width / 2 - window!.x - window!.width / 2), left: Math.abs(text!.x - window!.x) };
      });
    const all = await each(30, async () => ({ lines: await heights(), ...(await aside()) }));
    expect(new Set(all.map(({ lines }) => lines)).size, `${size.width}`).toBe(1);
    // In a large window, the page is always in the middle. In a small one, it begins at the left.
    expect(all.filter(({ middle, left }) => (size === PHONE ? left : middle) > 1).length, `${size.width}`).toBe(0);
    await press('Escape');
    await wait(1500);
    await page.clock.resume();
  }
});

/** One finger does something at the head. */
const touch = (type: string, y: number, pointerType = 'touch'): Promise<void> =>
  page.evaluate(
    ([name, top, pointer]) =>
      void document.querySelector('.nk-fv__head')!.dispatchEvent(new PointerEvent(name, { pointerId: 90, pointerType: pointer, isPrimary: true, bubbles: true, button: name === 'pointermove' ? -1 : 0, buttons: name === 'pointerup' ? 0 : 1, clientX: 150, clientY: top })),
    [type, y, pointerType] as const,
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
  // A finger is never quite still, and a mouse marks words.
  await name('notes/pump.md').click();
  await pull(7, 1);
  expect((await drawn()).box.y).toBe(0);
  for (const [type, y] of [['pointerdown', 30], ['pointermove', 400], ['pointerup', 400]] as const) await touch(type, y, 'mouse');
  expect((await drawn()).box.y).toBe(0);
  await press('Escape');
  // In a large window there is a cross, and no finger pulls.
  await page.setViewportSize(WINDOW);
  await name('notes/pump.md').click();
  await pull(400);
  expect((await drawn()).box.y).toBe(24);
  await press('Escape');
  await page.setViewportSize(PHONE);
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
  // It stands where the finger was, and still goes down for a moment.
  expect([all[0]!.box.y, all[1]!.box.y > 310]).toEqual([300, true]);
  for (const [i, { box }] of all.entries()) if (i > 0) expect(Math.abs(box.y - all[i - 1]!.box.y), `picture ${i}`).toBeLessThan(110);
  expect(near(all.at(-1)!.box, place, 4)).toBe(true);
});

test('another name opens a window of its own, also while the first one still goes away', async () => {
  await show();
  await hold();
  await name('notes/pump.md').click();
  await wait(1500);
  await press('Escape');
  await wait(48);
  const from = around(await boxOf('.nk-fl >> nth=4'));
  await name('pictures/gone.png').dispatchEvent('click');
  expect(near((await drawn()).box, from)).toBe(true);
  await wait(1500);
  expect(await drawn()).toMatchObject(THERE);
});

test('with less motion, it is there and gone at once', async () => {
  await show();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await name('src/pumps.ts').click();
  expect([await drawn(), await page.locator('.nk-code__part').count()]).toMatchObject([{ box: { x: 24, y: 24, width: 952, height: 652 }, round: 16, ...THERE }, 600]);
  await press('Escape');
  expect(await isOpen()).toBe(false);
});

test('it grows out of a row in a list as well', async () => {
  await show();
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
