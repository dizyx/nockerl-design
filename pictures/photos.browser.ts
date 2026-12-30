// What only a browser can tell about photos in a message: that all of them are there, however little room there is, that a photo grows out of its place and
// goes back into it without a jump, and what a trackpad, a finger and the keyboard do. `bun run pictures:browser`.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import type { Drawn } from './photos';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
const WINDOW = { width: 900, height: 700 };
beforeAll(async () => {
  ({ page, close } = await open('photos.tsx', [], { viewport: WINDOW, hasTouch: true }));
  await page.clock.install();
});
afterAll(() => close());
beforeEach(async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(WINDOW);
  await page.evaluate(() => scrollTo(0, 0));
});
afterEach(async () => {
  await page.clock.resume();
  await page.mouse.move(1, 1);
});

const PHONE: Drawn = { width: 390, height: 844 };
const WIDE: Drawn = { width: 1280, height: 800 };
const TEN = [PHONE, WIDE, PHONE, PHONE, WIDE, PHONE, PHONE, WIDE, PHONE, PHONE];
type OnPage = { show: (photos: Drawn[], ownViewer?: boolean) => Promise<void>; called: string[] };
const show = async (photos: Drawn[], ownViewer = false): Promise<void> => {
  await page.evaluate(([all, own]) => (globalThis as unknown as OnPage).show(all, own), [photos, ownViewer] as const);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.nk-photos img')].every((one) => one.complete));
};
/** From now on, the clock of the page only goes on when a test says so. */
const stopClock = async (): Promise<void> => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
/** The same, and nobody has anything against motion. */
const hold = async (): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await stopClock();
};
async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < howMany; i++) {
    await page.clock.runFor(16);
    all.push(await look());
  }
  return all;
}
/** Where all photos of the strip are, from its left end. */
const strip = (): Promise<{ room: number; all: [from: number, to: number][] }> =>
  page.evaluate(() => {
    const box = document.querySelector('.nk-photos')!.getBoundingClientRect();
    return { room: box.width, all: [...document.querySelectorAll('.nk-photos__one')].map((one) => (({ left, right }) => [Math.round((left - box.left) * 10) / 10, Math.round((right - box.left) * 10) / 10] as [number, number])(one.getBoundingClientRect())) };
  });
/** The numbers on the two buttons, and nothing for one that nobody sees. */
const numbers = (): Promise<(string | null)[]> => page.locator('.nk-photos__more').evaluateAll((all) => all.map((one) => (getComputedStyle(one).visibility === 'hidden' || getComputedStyle(one).opacity === '0' ? null : one.textContent)));
const more = (side: 'before' | 'after') => page.locator(`.nk-photos__more--${side}`);
const photo = (i: number) => page.locator(`.nk-photos [data-photo=p${i}]`);
const large = (): Promise<number> => page.locator('.nk-view').count();

test('all ten are there in every window, and a message is never wider than it may be', async () => {
  for (const width of [270, 340, 411, 700, 900, 1400]) {
    await page.setViewportSize({ width, height: 700 });
    await show(TEN);
    const { room, all } = await strip();
    const bubble = (await page.locator('.nk-msg__bubble').boundingBox())!;
    expect([all.length, bubble.x >= 0, bubble.x + bubble.width <= width, all.at(-1)![1] <= room + 0.1], `${width}`).toEqual([10, true, true, true]);
    for (const [i, [from, to]] of all.entries()) {
      expect(to - from, `${width}, ${i}`).toBeGreaterThanOrEqual(6.9);
      if (i > 0) expect(from - all[i - 1]![1]).toBeGreaterThanOrEqual(2.9);
    }
  }
  // Three have room, so the message is only as wide as they are, and there is nothing to move.
  await show(TEN.slice(0, 3));
  const { room, all } = await strip();
  expect([Math.round(room), Math.round(all.at(-1)![1]), await numbers()]).toEqual([345, 345, [null, null]]);
});

test('a button is there in full, also when it has only a little to show', async () => {
  // Three photos need 345, and here a message has 14 less for them.
  await page.setViewportSize({ width: 411, height: 700 });
  await show(TEN.slice(0, 3));
  const look = async (): Promise<unknown> => [await numbers(), await page.locator('.nk-photos__more').evaluateAll((all) => all.map((one) => getComputedStyle(one).opacity))];
  expect(await look()).toEqual([[null, '1'], ['0', '1']]);
  await more('after').click();
  await page.clock.runFor(2000);
  expect(await look()).toEqual([['1', null], ['1', '0']]);
});

test('the buttons move it on, and say how many are hidden', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  const seen = [await numbers()];
  while ((await numbers())[1] !== null) {
    await more('after').click();
    seen.push(await numbers());
  }
  expect([seen[0]![0], seen.at(-1)![1], seen.length > 2]).toEqual([null, null, true]);
  // Whoever clicks once more in the same place does not open the photo below it. A moment later, that is a photo as every other one.
  const { x, y, width, height } = await boxOf('.nk-photos__more--after');
  const last = [x + width / 2, y + height / 2] as const;
  await page.mouse.click(...last);
  expect(await large()).toBe(0);
  while ((await numbers())[0] !== null) await more('before').click();
  expect((await strip()).all[0]).toEqual([0, 61]);
  while ((await numbers())[1] !== null) await more('after').click();
  await page.clock.runFor(1100);
  await page.mouse.click(...last);
  expect(await large()).toBe(1);
  await page.keyboard.press('Escape');
  while ((await numbers())[0] !== null) await more('before').click();
  // On its way, nothing jumps.
  await hold();
  await more('after').click();
  let before = (await strip()).all;
  for (const { all } of await each(40, strip)) {
    for (const [i, [from]] of all.entries()) expect(Math.abs(from - before[i]![0]), `${i}`).toBeLessThan(60);
    before = all;
  }
  expect(before[0]).toEqual([0, 7]);
});

test('a trackpad moves it, and it comes to rest with a whole photo at the left', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  await stopClock();
  const box = (await page.locator('.nk-photos').boundingBox())!;
  await page.mouse.move(box.x + 150, box.y + 60);
  await page.mouse.wheel(90, 4);
  expect((await strip()).all[1]![0]).toBeLessThan(30);
  // The browser would take it for "one page back" otherwise.
  const isTaken = await page.evaluate(() => !document.querySelector('.nk-photos__one')!.dispatchEvent(new WheelEvent('wheel', { deltaX: 5, bubbles: true, cancelable: true })));
  expect(isTaken).toBe(true);
  const moved = (await strip()).all;
  // Down and up, the wheel is for the page.
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => scrollY > 50);
  expect((await strip()).all).toEqual(moved);
  await page.clock.runFor(400);
  const { all } = await strip();
  expect(all.some(([from, to], i) => from === i * 10 && Math.abs(to - from - (TEN[i]!.width / TEN[i]!.height) * 132) < 1)).toBe(true);
});

test('the keyboard stops there once, and the arrows lead from one to the next and bring it into view', async () => {
  await page.setViewportSize({ width: 610, height: 700 });
  await show(TEN);
  const at = (): Promise<string | null> => page.evaluate(() => document.activeElement!.getAttribute('data-photo') ?? document.activeElement!.textContent);
  await page.keyboard.press('Tab');
  expect(await at()).toBe('p0');
  for (let i = 1; i < 10; i++) {
    await page.keyboard.press('ArrowRight');
    const [from, to] = (await strip()).all[i]!;
    expect([await at(), Math.abs(to - from - (TEN[i]!.width / TEN[i]!.height) * 132) < 1]).toEqual([`p${i}`, true]);
  }
  await page.keyboard.press('ArrowRight');
  expect(await at()).toBe('p9');
  await page.keyboard.press('Home');
  expect([await at(), (await strip()).all[0]]).toEqual(['p0', [0, 61]]);
  await page.keyboard.press('Tab');
  expect(await at()).toBe('Behind it');
});

/** The photo that is on its way or large: where it is seen, and the color in its right half. */
const flying = (): Promise<{ x: number; y: number; width: number; height: number; round: number }> =>
  page.evaluate(() => {
    const one = document.querySelector<HTMLElement>('.nk-view__photo:not([aria-hidden])')!;
    const { x, y, width, height } = one.getBoundingClientRect();
    return { x, y, width, height, round: parseFloat(getComputedStyle(one).borderTopLeftRadius) };
  });
const boxOf = async (selector: string) => (await page.locator(selector).first().boundingBox())!;

test('a photo grows out of its place until it is as large as the window, and goes back into it', async () => {
  await show(TEN);
  await hold();
  const place = await boxOf('.nk-photos [data-photo=p1]');
  await photo(1).click();
  const first = await flying();
  // At first it lies exactly where it was, with the same corners.
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(first[side] - place[side]), side).toBeLessThan(0.6);
  expect(first.round).toBe(10);
  // The buttons come at the end.
  const tools = (): Promise<string> => page.locator('.nk-view__tools').evaluate((one) => getComputedStyle(one).opacity);
  expect(await tools()).toBe('0');
  // And that place is empty now.
  expect(await photo(1).evaluate((one) => getComputedStyle(one).visibility)).toBe('hidden');
  const grows = await each(45, flying);
  for (const [i, now] of grows.entries()) {
    const was = grows[i - 1] ?? first;
    expect(Math.abs(now.width - was.width), `picture ${i}`).toBeLessThan(150);
  }
  expect([grows.at(-1), await tools()]).toEqual([{ x: 0, y: 68.75, width: 900, height: 562.5, round: 0 }, '1']);
  await page.keyboard.press('Escape');
  const goes: Awaited<ReturnType<typeof flying>>[] = [];
  for (let i = 0; i < 60 && (await large()) > 0; i++) {
    goes.push(await flying());
    await page.clock.runFor(16);
  }
  const last = goes.at(-1)!;
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(last[side] - place[side]), side).toBeLessThan(3);
  expect([await large(), await photo(1).evaluate((one) => getComputedStyle(one).visibility), await page.evaluate(() => document.activeElement!.getAttribute('data-photo'))]).toEqual([0, 'visible', 'p1']);
});

test('one that is only an edge in the strip shows its own part of the photo while it grows', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  await hold();
  // The left half of each photo is darker. The edge at the right shows the left end of it, so it begins dark.
  const edge = await boxOf('.nk-photos [data-photo=p9]');
  await page.evaluate(() => document.querySelector<HTMLElement>('.nk-photos [data-photo=p9]')!.click());
  const whole = await page.locator('.nk-view__photo:not([aria-hidden]) .nk-view__whole').boundingBox();
  expect([Math.abs(whole!.x - edge.x) < 0.6, Math.abs(whole!.width - 61) < 0.6, Math.abs((await flying()).width - 7) < 0.6]).toEqual([true, true, true]);
});

test('one at the left, which has gone by, shows its right end', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  while ((await numbers())[1] !== null) await more('after').click();
  const [edge, whole] = [await boxOf('.nk-photos [data-photo=p1]'), await boxOf('.nk-photos [data-photo=p1] [data-whole]')];
  expect([Math.round(edge.width), Math.round(whole.width), Math.abs(edge.x + edge.width - whole.x - whole.width) < 0.6]).toEqual([7, 211, true]);
});

test('in the moment in which it goes back, the strip has a place for all of it, also for one that was only an edge', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  for (const moves of [7, 0]) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show(TEN);
    if (moves) await photo(0).click();
    else {
      // The edge of the last but two, with the mouse. The strip stands still below it, so the click hits it.
      const edge = await boxOf('.nk-photos [data-photo=p7]');
      await page.mouse.click(edge.x + 3, edge.y + 10);
    }
    for (let i = 0; i < moves; i++) await page.keyboard.press('ArrowRight');
    expect(await page.locator('.nk-view__place span').innerText()).toBe('8 of 10');
    await hold();
    await page.keyboard.press('Escape');
    await page.clock.runFor(16);
    const [from, to] = (await strip()).all[7]!;
    expect([await large(), Math.round(to - from)]).toEqual([1, 211]);
    await page.clock.runFor(1500);
    await page.clock.resume();
    expect(await large()).toBe(0);
  }
}, 40_000);

test('a double click on a photo opens it, and nothing more', async () => {
  await show(TEN);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await photo(1).dblclick();
  await page.waitForTimeout(900);
  expect([await large(), await flying()]).toEqual([1, { x: 0, y: 68.75, width: 900, height: 562.5, round: 0 }]);
  // While it still grows, a wheel stops nothing.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelectorAll('.nk-view').length === 0);
  await photo(1).click();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -10);
  await page.keyboard.up('Control');
  await page.waitForTimeout(900);
  expect((await flying()).width).toBe(900);
}, 20_000);

test('in another window, no edge of a close one comes in', async () => {
  await show([WIDE]);
  await photo(0).click();
  await page.mouse.click(3, 200);
  expect(await flying()).toMatchObject({ x: 0 - 3, width: 1800 });
  await page.setViewportSize({ width: 1400, height: 700 });
  await page.waitForFunction(() => document.querySelector('.nk-view')!.clientWidth === 1400);
  await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next))));
  const { x, y, width, height } = await flying();
  expect([x <= 0, x + width >= 1400, y <= 0, y + height >= 700]).toEqual([true, true, true, true]);
});

test('two fingers on a trackpad in Safari go closer, and the page stays as large as it is', async () => {
  await show([WIDE]);
  await photo(0).click();
  const pinch = (name: string, scale: number): Promise<boolean> =>
    page.evaluate(([type, by]) => !document.querySelector('.nk-view')!.dispatchEvent(Object.assign(new Event(type as string, { bubbles: true, cancelable: true }), { scale: by, clientX: 450, clientY: 350 })), [name, scale] as const);
  expect([await pinch('gesturestart', 1), await pinch('gesturechange', 1.5), await pinch('gesturechange', 2)]).toEqual([true, true, true]);
  expect(await flying()).toMatchObject({ x: -450, width: 1800 });
});

test('from one to the next, and back into the place of the one that was shown last, wherever the strip was', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  await photo(0).click();
  const says = (): Promise<string> => page.locator('.nk-view__place span').innerText();
  expect(await says()).toBe('1 of 10');
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'The next photo' }).click();
  expect(await says()).toBe('8 of 10');
  await page.keyboard.press('Escape');
  const [from, to] = (await strip()).all[7]!;
  expect([await large(), Math.round(to - from), await page.evaluate(() => document.activeElement!.getAttribute('data-photo'))]).toEqual([0, 211, 'p7']);
});

test('while the next one comes, both are seen side by side, and nothing jumps', async () => {
  await show([WIDE, WIDE, WIDE]);
  await hold();
  await photo(0).click();
  await page.clock.runFor(1500);
  await page.keyboard.press('ArrowRight');
  const both = (): Promise<number[]> => page.locator('.nk-view__photo').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().left));
  let last = await both();
  // The first moment looks as before: the one that goes is still in its place, and the next one waits beside it.
  expect(last.slice(0, 2)).toEqual([0, 920]);
  for (const now of await each(70, both)) {
    expect([Math.abs(now[1]! - now[0]! - 920) < 0.5, Math.abs(now[0]! - last[0]!) < 200]).toEqual([true, true]);
    last = now;
  }
  expect(last.slice(0, 2)).toEqual([-920, 0]);
});

/** The colors of a few places in the window. */
const colors = async (places: [number, number][]): Promise<string[]> => {
  const picture = PNG.sync.read(await page.screenshot());
  return places.map(([x, y]) => [...picture.data.subarray((y * picture.width + x) * 4, (y * picture.width + x) * 4 + 3)].join());
};
test('a click goes closer, right there, and the wheel moves it then', async () => {
  await show([WIDE, PHONE]);
  await photo(0).click();
  await page.mouse.click(700, 300);
  const near = await flying();
  expect([near.width, Math.round(700 - near.x), Math.round((700 / 900) * near.width)]).toEqual([1800, 1400, 1400]);
  // One can take it and move it now.
  const cursor = (): Promise<string> => page.locator('.nk-view__photo:not([aria-hidden]) .nk-view__whole').evaluate((one) => getComputedStyle(one).cursor);
  expect(await cursor()).toBe('grab');
  // Not every browser has done that already when the test goes on.
  const isAt = (x: number) => page.waitForFunction((to) => document.querySelector('.nk-view__photo:not([aria-hidden])')!.getBoundingClientRect().x === to, x);
  await page.mouse.wheel(200, 0);
  await isAt(near.x - 200);
  // At its edge it stops, and it does not go on to the next one.
  await page.mouse.wheel(5000, 0);
  await isAt(-900);
  expect(await page.locator('.nk-view__place span').innerText()).toBe('1 of 2');
  await page.mouse.click(300, 300);
  expect([await cursor(), await flying()]).toMatchObject(['zoom-in', { x: 0, width: 900 }]);
  // The next one is as far away as every other one.
  await page.mouse.click(300, 300);
  await page.keyboard.press('ArrowRight');
  expect((await flying()).height).toBe(700);
});

test('two fingers to the side lead to the next one, once for each time', async () => {
  await show([WIDE, WIDE, WIDE]);
  await photo(0).click();
  const says = (): Promise<string> => page.locator('.nk-view__place span').innerText();
  await stopClock();
  await page.mouse.move(400, 300);
  // A little to the side is nothing, and a long way is one photo.
  await page.mouse.wheel(20, 0);
  expect(await says()).toBe('1 of 3');
  for (let i = 0; i < 6; i++) await page.mouse.wheel(60, 0);
  expect(await says()).toBe('2 of 3');
  await page.clock.runFor(300);
  await page.mouse.wheel(-90, 0);
  expect(await says()).toBe('1 of 3');
  // The browser would take it for "one page back" otherwise.
  expect(await page.evaluate(() => !document.querySelector('.nk-view')!.dispatchEvent(new WheelEvent('wheel', { deltaX: 5, bubbles: true, cancelable: true })))).toBe(true);
});

test('Ctrl and the wheel go closer where the mouse is, and a drag moves it', async () => {
  await show([WIDE]);
  await photo(0).click();
  await page.mouse.move(225, 350);
  await page.keyboard.down('Control');
  // One notch of a wheel is a hundred, and goes only a little closer. A trackpad has small steps.
  await page.mouse.wheel(0, -100);
  expect((await flying()).width / 900).toBeWithin(1.3, 1.6);
  await page.mouse.wheel(0, 100);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -20);
  await page.keyboard.up('Control');
  const { x, width } = await flying();
  // What lay below the mouse still does: a quarter of the way from the left end.
  expect([width > 2000, Math.abs((225 - x) / width - 0.25) < 0.01]).toEqual([true, true]);
  await page.mouse.down();
  await page.mouse.move(285, 350, { steps: 4 });
  // A hand that is not quite still moves nothing.
  await page.mouse.up();
  expect([Math.round((await flying()).x - x), await large(), (await flying()).width]).toEqual([60, 1, width]);
  await page.mouse.down();
  await page.mouse.move(289, 352);
  expect(Math.round((await flying()).x - x)).toBe(60);
  await page.mouse.up();
});

/** One finger does something. */
const touch = (type: string, [x, y]: [number, number], finger = 90): Promise<void> =>
  page.evaluate(
    ([name, left, top, id]) => {
      const target = name === 'pointerdown' ? document.elementFromPoint(left, top)! : document.querySelector('.nk-view')!;
      target.dispatchEvent(new PointerEvent(name, { pointerId: id, pointerType: 'touch', isPrimary: id === 90, bubbles: true, button: name === 'pointermove' ? -1 : 0, buttons: name === 'pointerup' ? 0 : 1, clientX: left, clientY: top }));
    },
    [type, x, y, finger] as const,
  );
/** It goes somewhere, in so many steps. */
async function swipe(from: [number, number], to: [number, number], steps = 6, ends: 'pointerup' | 'pointercancel' | 'stays' = 'pointerup'): Promise<void> {
  await touch('pointerdown', from);
  for (let i = 1; i <= steps; i++) await touch('pointermove', [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
  if (ends !== 'stays') await touch(ends, to);
}
test('a finger leads to the next one, and pulls it down to close it', async () => {
  await show([WIDE, WIDE, WIDE]);
  await photo(0).click();
  const says = (): Promise<string> => page.locator('.nk-view__place span').innerText();
  await swipe([700, 350], [500, 360]);
  expect(await says()).toBe('2 of 3');
  await swipe([300, 350], [500, 340]);
  expect(await says()).toBe('1 of 3');
  // Before the first one there is nothing, and it follows only a little.
  await swipe([300, 350], [500, 350], 4, 'stays');
  expect((await flying()).x).toBe(50);
  await touch('pointerup', [500, 350]);
  // One that the browser takes away changes nothing, however far it has gone.
  await swipe([450, 300], [460, 500], 6, 'pointercancel');
  expect([await large(), (await flying()).y]).toEqual([1, 68.75]);
  await swipe([300, 350], [600, 350]);
  expect([await says(), (await flying()).x]).toEqual(['1 of 3', 0]);
  // It follows the finger down, and the page behind it comes through.
  await swipe([450, 300], [460, 380], 4, 'stays');
  const ground = (): Promise<number> => page.locator('.nk-view__ground').evaluate((one) => Number(getComputedStyle(one).opacity));
  expect([(await flying()).y, (await flying()).x, (await ground()) < 0.95]).toEqual([148.75, 10, true]);
  await page.waitForTimeout(150);
  await touch('pointerup', [460, 380]);
  // Not far enough, and it goes back.
  expect([await large(), (await flying()).y, await ground()]).toEqual([1, 68.75, 1]);
  await swipe([450, 300], [460, 500]);
  expect(await large()).toBe(0);
});

test('a finger catches a photo on its way, and when it lets go, the photo comes to rest where it belongs', async () => {
  await show([WIDE, WIDE, WIDE, WIDE]);
  await photo(0).click();
  await hold();
  const left = (i: number): Promise<number> => page.locator(`.nk-view [data-photo=p${i}]`).evaluate((one) => one.getBoundingClientRect().left);
  /** Goes on to one, and catches it half way. */
  const caught = async (i: number): Promise<number> => {
    await page.keyboard.press('ArrowRight');
    await page.clock.runFor(100);
    await touch('pointerdown', [450, 350]);
    const at = await left(i);
    expect(at, `${i}`).toBeWithin(100, 800);
    await page.clock.runFor(200);
    expect(await left(i)).toBe(at);
    return at;
  };
  // Only a tap.
  await caught(1);
  await touch('pointerup', [450, 350]);
  await page.clock.runFor(1500);
  expect(await left(1)).toBe(0);
  // It takes the photo along from where that is. In between it rests, or it would count as a quick one.
  const at = await caught(2);
  await touch('pointermove', [430, 350]);
  expect(Math.round(at - (await left(2)))).toBe(20);
  await page.clock.runFor(200);
  await touch('pointerup', [430, 350]);
  await page.clock.runFor(1500);
  expect([await left(2), await page.locator('.nk-view__place span').innerText()]).toEqual([0, '3 of 4']);
  // The same on its way back up.
  await swipe([450, 300], [450, 370], 4, 'stays');
  await page.clock.runFor(200);
  await touch('pointerup', [450, 370]);
  await page.clock.runFor(50);
  await touch('pointerdown', [450, 350]);
  const { y } = await flying();
  expect(y).toBeWithin(75, 130);
  await touch('pointermove', [430, 350]);
  expect([(await flying()).y, (await flying()).x]).toEqual([y, -20]);
  await page.clock.runFor(200);
  await touch('pointerup', [430, 350]);
  await page.clock.runFor(1500);
  expect([(await flying()).y, (await flying()).x]).toEqual([68.75, 0]);
  // Two of them go closer, and the photo is at its place after that.
  await caught(3);
  await touch('pointerdown', [500, 350], 91);
  await touch('pointermove', [600, 350], 91);
  await touch('pointerup', [600, 350], 91);
  await touch('pointerup', [450, 350]);
  await page.clock.runFor(1500);
  const { x, width } = await flying();
  expect([width > 1000, x <= 0, x + width >= 900]).toEqual([true, true, true]);
});

test('the next photo goes on as quickly as the finger was, and stops where it belongs', async () => {
  await show([WIDE, WIDE]);
  await photo(0).click();
  await hold();
  await swipe([700, 350], [500, 350], 6, 'stays');
  const x = (): Promise<number> => page.locator('.nk-view__photo').first().evaluate((one) => one.getBoundingClientRect().left);
  await touch('pointerup', [500, 350]);
  const goes = await each(45, x);
  // From rest, a spring would come 35 far in the first picture. And from one picture to the next, nothing jumps.
  expect(-200 - goes[0]!).toBeWithin(55, 120);
  for (const [i, at] of goes.entries()) expect((goes[i - 1] ?? -200) - at, `picture ${i}`).toBeWithin(-3, 160);
  expect(Math.round(goes.at(-1)!)).toBe(-920);
});

test('a mouse that drags a photo of normal size moves nothing, and that is no click', async () => {
  await show([WIDE, WIDE]);
  await photo(0).click();
  await page.mouse.move(600, 300);
  await page.mouse.down();
  await page.mouse.move(300, 320, { steps: 5 });
  await page.mouse.up();
  expect([await flying(), await page.locator('.nk-view__place span').innerText()]).toEqual([{ x: 0, y: 68.75, width: 900, height: 562.5, round: 0 }, '1 of 2']);
});

test('a quick finger needs less way, one that rests before it lets go does not count as quick, and nobody leaves by pushing it up', async () => {
  await show([WIDE, WIDE, WIDE]);
  await photo(0).click();
  const says = (): Promise<string> => page.locator('.nk-view__place span').innerText();
  // 60 is less than what a slow one needs. In a test, all of these events come right after each other.
  await swipe([400, 350], [340, 350], 3, 'stays');
  await page.waitForTimeout(150);
  await touch('pointerup', [340, 350]);
  expect(await says()).toBe('1 of 3');
  await swipe([400, 350], [340, 350], 2);
  expect(await says()).toBe('2 of 3');
  await swipe([450, 500], [455, 200]);
  expect(await large()).toBe(1);
});

test('whoever closes it while he is close sees it go back from there', async () => {
  await show(TEN);
  const place = await boxOf('.nk-photos [data-photo=p1]');
  await photo(1).click();
  await page.mouse.click(300, 300);
  await hold();
  await page.keyboard.press('Escape');
  const goes: number[] = [];
  for (let i = 0; i < 60 && (await large()) > 0; i++) {
    goes.push((await flying()).width);
    await page.clock.runFor(16);
  }
  for (const [i, width] of goes.entries()) expect((goes[i - 1] ?? 1800) - width, `picture ${i}`).toBeLessThan(260);
  expect([goes[0]! > 1700, Math.abs(goes.at(-1)! - place.width) < 4]).toEqual([true, true]);
});

test('an arrow key while it still grows leads to the next one, and both are as large as the window then', async () => {
  await show([WIDE, WIDE]);
  await hold();
  await photo(0).click();
  await page.clock.runFor(48);
  await page.keyboard.press('ArrowRight');
  const both = await page.locator('.nk-view__photo').evaluateAll((all) => all.map((one) => (({ left, width }) => [Math.round(left), Math.round(width)])(one.getBoundingClientRect())));
  expect(both).toEqual([[0, 900], [920, 900]]);
  await page.clock.runFor(1500);
  expect(await flying()).toMatchObject({ x: 0, width: 900 });
});

/** A picture that arrives when `arrive` is called. */
async function lateOne(times: number): Promise<{ src: string; arrive: () => void }> {
  const picture = PNG.sync.write(new PNG({ width: 1280, height: 800 }));
  let arrive = (): void => {};
  const there = new Promise<void>((done) => (arrive = done));
  let asked = 0;
  const src = `/late-${times}.png`;
  await page.route(`**${src}*`, async (route) => {
    if (++asked >= times) await there;
    await route.fulfill({ body: picture, contentType: 'image/png', headers: { 'cache-control': 'no-store' } }).catch(() => {});
  });
  return { src, arrive };
}
test('a picture that arrives late has its shape then, and until then a square', async () => {
  const { src, arrive } = await lateOne(1);
  await page.evaluate((all) => (globalThis as unknown as { showAlone: (photos: Drawn[]) => Promise<void> }).showAlone(all), [{ ...WIDE, isUnknown: true, src }]);
  await page.getByRole('button', { name: 'Show it' }).click();
  expect(await flying()).toMatchObject({ width: 700, height: 700 });
  arrive();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.nk-view img')!.naturalWidth > 0);
  await page.waitForTimeout(50);
  expect(await flying()).toMatchObject({ width: 900, height: 562.5 });
});

test('a photo that is already seen in the strip has its shape at once, also when the large picture is still on its way', async () => {
  const { src, arrive } = await lateOne(2);
  await show([PHONE, { ...WIDE, isUnknown: true, src }]);
  await page.waitForFunction(() => Math.round(document.querySelector('[data-photo=p1]')!.getBoundingClientRect().width) === 211);
  // The browser keeps a picture that it has just shown, so the second one has another address.
  await page.evaluate(() => (globalThis as unknown as { another: (words: string) => void }).another('?large'));
  await photo(1).click();
  expect(await flying()).toMatchObject({ width: 900, height: 562.5 });
  arrive();
});

test('a chat that draws itself anew disturbs no photo on its way', async () => {
  await page.setViewportSize({ width: 560, height: 700 });
  await show(TEN);
  await hold();
  const edge = await boxOf('.nk-photos [data-photo=p9]');
  await page.mouse.click(edge.x + 3, edge.y + 10);
  await page.clock.runFor(64);
  const before = await flying();
  await page.evaluate(() => (globalThis as unknown as { another: (words: string) => void }).another(''));
  expect([await flying(), (await strip()).all[9]!.map(Math.round)]).toEqual([before, (await strip()).all[9]!.map(Math.round)]);
  // It grows out of the edge, so the strip stands still until it goes back.
  const [from, to] = (await strip()).all[9]!;
  expect(Math.round(to - from)).toBe(7);
  await page.clock.runFor(1500);
  expect(await flying()).toMatchObject({ height: 700 });
});

test('one that stands nowhere else on the page comes and goes in the middle, and gets its shape as soon as it is there', async () => {
  await page.evaluate((all) => (globalThis as unknown as { showAlone: (photos: Drawn[]) => Promise<void> }).showAlone(all), [{ ...WIDE, isUnknown: true }]);
  await hold();
  await page.getByRole('button', { name: 'Show it' }).click();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.nk-view img')!.naturalWidth > 0);
  const clear = (): Promise<number> => page.locator('.nk-view__photo').evaluate((one) => Number(getComputedStyle(one).opacity));
  const comes = await each(45, clear);
  expect([comes[0]! < 0.2, comes.at(-1)]).toEqual([true, 1]);
  expect(await flying()).toMatchObject({ width: 900, height: 562.5 });
  await page.keyboard.press('Escape');
  await page.clock.runFor(96);
  expect(await clear()).toBeLessThan(0.9);
  await page.clock.runFor(1500);
  expect([await large(), await page.evaluate(() => document.activeElement!.textContent)]).toEqual([0, 'Show it']);
});

test('two fingers go closer around their middle, and the one that stays moves it on', async () => {
  await show([WIDE, WIDE]);
  await photo(0).click();
  await touch('pointerdown', [400, 350], 90);
  await touch('pointerdown', [500, 350], 91);
  for (const far of [75, 100, 125]) {
    await touch('pointermove', [450 - far, 350], 90);
    await touch('pointermove', [450 + far, 350], 91);
  }
  const { x, width } = await flying();
  expect([Math.round(width), Math.round((450 - x) / width * 100)]).toEqual([2250, 50]);
  await touch('pointerup', [575, 350], 91);
  await touch('pointermove', [425, 350], 90);
  await touch('pointerup', [425, 350], 90);
  expect([Math.round((await flying()).x - x), Math.round((await flying()).width), await page.locator('.nk-view__place span').innerText()]).toEqual([100, 2250, '1 of 2']);
});

test('a finger goes closer with a double tap, and one tap does nothing', async () => {
  await show([WIDE, WIDE]);
  await photo(0).click();
  await page.touchscreen.tap(300, 300);
  expect((await flying()).width).toBe(900);
  await page.clock.runFor(1000);
  await page.touchscreen.tap(300, 300);
  await page.touchscreen.tap(302, 301);
  expect((await flying()).width).toBeGreaterThan(1700);
});

test('a click on the black beside it closes it, and so does the cross', async () => {
  await show([PHONE, WIDE]);
  for (const away of [() => page.mouse.click(60, 350), () => page.getByRole('button', { name: 'Close' }).click()]) {
    await photo(0).click();
    expect(await large()).toBe(1);
    await away();
    expect(await large()).toBe(0);
  }
});

test('the page behind it holds still, and the keyboard stays among the three buttons', async () => {
  await show([WIDE, WIDE, WIDE]);
  await photo(1).focus();
  await page.keyboard.press('Enter');
  const names: (string | null)[] = [await page.evaluate(() => document.activeElement!.getAttribute('aria-label'))];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab');
    names.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label')));
  }
  expect(names).toEqual(['Close', 'The photo before', 'The next photo', 'Close']);
  await page.keyboard.press('Shift+Tab');
  const name = (): Promise<string | null> => page.evaluate(() => document.activeElement!.getAttribute('aria-label'));
  expect(await name()).toBe('The next photo');
  // After a click on the photo, nobody is at a button. Tab leads to the first one, and back to the last one.
  for (const [key, to] of [['Tab', 'Close'], ['Shift+Tab', 'The next photo']] as const) {
    await page.mouse.click(400, 300);
    await page.keyboard.press(key);
    expect(await name()).toBe(to);
  }
  await page.mouse.wheel(0, 300);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('its buttons fade after three seconds, and come back with the mouse', async () => {
  await show([WIDE, WIDE]);
  await photo(0).click();
  await page.mouse.move(400, 300);
  const clear = (): Promise<boolean[]> => page.locator('.nk-view__tools > *').evaluateAll((all) => all.map((one) => one.parentElement!.hasAttribute('data-quiet')));
  expect(await clear()).toEqual([false, false]);
  await page.clock.runFor(3100);
  expect(await clear()).toEqual([true, true]);
  await page.mouse.move(420, 310);
  expect(await clear()).toEqual([false, false]);
});

test('a finger that touches the place of a faded button only brings the buttons back', async () => {
  await show([PHONE, PHONE, PHONE]);
  await photo(1).click();
  const [close, next] = [await boxOf('.nk-view__close'), await boxOf('.nk-view__place button:last-child')];
  const faded = (): Promise<boolean> => page.locator('.nk-view__tools').evaluate((one) => one.hasAttribute('data-quiet'));
  const says = (): Promise<string | undefined> => page.evaluate(() => document.querySelector('.nk-view__place span')?.textContent ?? undefined);
  const middle = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => [x + width / 2, y + height / 2] as const;
  for (const place of [close, next]) {
    await page.clock.runFor(4000);
    expect(await faded()).toBe(true);
    await page.touchscreen.tap(...middle(place));
    expect([await large(), await says(), await faded()]).toEqual([1, '2 of 3', false]);
  }
  // Now they can be seen, and they work.
  await page.touchscreen.tap(...middle(next));
  expect(await says()).toBe('3 of 3');
  // Whoever has the mouse on a button goes on with it, also after a while.
  await page.mouse.move(...middle(await boxOf('.nk-view__place button:first-child')));
  await page.clock.runFor(4000);
  expect(await faded()).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  expect(await says()).toBe('2 of 3');
  // And so does whoever has the keyboard there, also right after a touch that has only brought them back.
  await page.clock.runFor(4000);
  await page.touchscreen.tap(...middle(close));
  await page.locator('.nk-view__place button:last-child').press('Enter');
  expect(await says()).toBe('3 of 3');
  await page.clock.runFor(4000);
  await page.touchscreen.tap(...middle(close));
  await page.touchscreen.tap(...middle(close));
  expect(await large()).toBe(0);
  // The black beside the photo closes it at once, with or without buttons.
  await photo(1).click();
  await page.clock.runFor(4000);
  await page.touchscreen.tap(60, 350);
  expect(await large()).toBe(0);
});

test('it is dark in both themes', async () => {
  await show([PHONE, WIDE]);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((name) => void (document.documentElement.dataset['theme'] = name), theme);
    await photo(0).click();
    const [ground] = await colors([[40, 350]]);
    expect(Math.max(...ground!.split(',').map(Number)), theme).toBeLessThan(12);
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => void delete document.documentElement.dataset['theme']);
});

test('one alone keeps its shape, at most 288 wide and 256 high', async () => {
  for (const [one, expected] of [[WIDE, [288, 180]], [PHONE, [118, 256]], [{ width: 60, height: 80 }, [60, 80]]] as const) {
    await show([one]);
    const { width, height } = await boxOf('.nk-photos__one');
    expect([Math.round(width), Math.round(height)]).toEqual([...expected]);
  }
  await photo(0).click();
  expect([await large(), await page.locator('.nk-view__place').count()]).toEqual([1, 0]);
});

test('one without a size takes its own when it is there, and one that has not loaded or is gone says so', async () => {
  await show([PHONE, { ...WIDE, isUnknown: true }, { ...WIDE, isUnknown: true, src: '/nowhere.png' }, { ...WIDE, isGone: true }]);
  await page.waitForFunction(() => document.querySelectorAll('.nk-photos__gone').length === 2);
  const { all } = await strip();
  expect(all.map(([from, to]) => Math.round(to - from))).toEqual([61, 211, 132, 120]);
  expect(await page.locator('.nk-photos__gone').allInnerTexts()).toEqual(['Not loaded\nTry again', 'No longer stored']);
  await page.evaluate(() => document.querySelector<HTMLElement>('.nk-photos [data-photo=p3]')!.click());
  expect(await large()).toBe(0);
  // From one to the next, the ones that cannot be shown are left out.
  await photo(1).click();
  expect(await page.locator('.nk-view__place span').innerText()).toBe('2 of 2');
});

test('one that has not loaded keeps its place, and a click tries it again, as often as it takes', async () => {
  let asked = 0;
  // The first two times there is nothing, and then it is there.
  await page.route('**/again.svg', async (route) => {
    asked++;
    await new Promise((later) => setTimeout(later, 150));
    await (asked < 3 ? route.abort() : route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><rect width="1280" height="800" fill="#34d399"/></svg>' }));
  });
  await page.evaluate((all) => (globalThis as unknown as OnPage).show(all), [PHONE, { ...WIDE, src: '/again.svg' }, PHONE]);
  const failed = page.locator('.nk-photos__one--failed');
  const heard = (): Promise<number> => page.locator('#nockerl-announcements > div', { hasText: 'Photo 2: not loaded' }).count();
  await failed.waitFor();
  const places = await strip();
  const before = await heard();
  expect(places.all.map(([from, to]) => Math.round(to - from))).toEqual([61, 211, 61]);
  expect([await photo(1).getAttribute('aria-label'), asked]).toEqual(['Photo 2, not loaded, try again, 2 of 3', 1]);
  await photo(1).click();
  // On its way, it is a gray shape again.
  expect([await failed.count(), await page.locator('.nk-photos__loading').count(), await strip()]).toEqual([0, 1, places]);
  await failed.waitFor();
  // Whoever does not see it hears that it has not worked.
  expect([asked, (await heard()) - before, await strip()]).toEqual([2, 1, places]);
  await photo(1).click();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-photo=p1] img')?.naturalWidth === 1280);
  expect([await failed.count(), await page.locator('.nk-photos__loading').count(), await strip(), await photo(1).getAttribute('aria-label')]).toEqual([0, 0, places, 'Photo 2, 2 of 3']);
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).called)).toEqual(['again p1', 'again p1']);
  // And now a click opens it.
  await photo(1).click();
  expect(await large()).toBe(1);
});

test('what has not loaded says so in a place of any shape, and nothing of it is cut off', async () => {
  const [LINE, LONG]: Drawn[] = [{ width: 1200, height: 60 }, { width: 1080, height: 8000 }];
  for (const [all, words] of [
    [[PHONE, WIDE, LINE!, LONG!], ['Not loaded', 'Not loaded\nTry again', 'Not loaded\nTry again', 'Not loaded']],
    [[LINE!], ['Not loaded\nTry again']],
    [[LONG!], ['Not loaded']],
    [[PHONE], ['Not loaded\nTry again']],
  ] as const) {
    await show(all.map((one) => ({ ...one, hasFailed: true })));
    expect(await page.locator('.nk-photos__gone').allInnerTexts()).toEqual([...words]);
    const out = await page.evaluate(() =>
      [...document.querySelectorAll('.nk-photos__one')].flatMap((one) => {
        const place = one.getBoundingClientRect();
        const words = document.createRange();
        words.selectNodeContents(one.querySelector('.nk-photos__says')!);
        return [...words.getClientRects(), one.querySelector('svg')!.getBoundingClientRect()].filter(({ width, left, right, top, bottom }) => width > 0 && (left < place.left || right > place.right || top < place.top || bottom > place.bottom)).map(({ width, height }) => [width, height]);
      }),
    );
    expect(out).toEqual([]);
  }
});

test('one that is still on its way is a gray shape, and a very high one is wide enough for a finger', async () => {
  await page.route('**/slow.png', () => {});
  await page.evaluate((all) => (globalThis as unknown as OnPage).show(all), [{ ...WIDE, src: '/slow.png' }, { width: 100, height: 4000 }]);
  await page.waitForFunction(() => document.querySelectorAll('.nk-photos__loading').length === 1);
  expect((await strip()).all.map(([from, to]) => Math.round(to - from))).toEqual([211, 44]);
});

test('a line of text and a long page are not cut off, neither in their place nor on their way out of it', async () => {
  const [LINE, LONG]: Drawn[] = [{ width: 1200, height: 60 }, { width: 1080, height: 8000 }];
  for (const [all, i, size] of [[[PHONE, LINE!, LONG!], 1, [288, 14.4]], [[PHONE, LINE!, LONG!], 2, [17.8, 132]], [[LINE!], 0, [288, 14.4]], [[LONG!], 0, [34.6, 256]]] as const) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show([...all]);
    const [place, picture] = [await boxOf(`.nk-photos [data-photo=p${i}]`), await boxOf(`.nk-photos [data-photo=p${i}] img`)];
    // The photo is in the middle of its place, with the shape that it has.
    expect(Math.max(Math.abs(picture.width - size[0]), Math.abs(picture.height - size[1]))).toBeLessThan(0.2);
    expect([Math.abs(place.x + place.width / 2 - picture.x - picture.width / 2), Math.abs(place.y + place.height / 2 - picture.y - picture.height / 2)].every((far) => far < 0.6)).toBe(true);
    await hold();
    await photo(i).click();
    const first = await boxOf('.nk-view__photo:not([aria-hidden]) img');
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(first[side] - picture[side]), `${i} ${side}`).toBeLessThan(0.6);
    // On its way it keeps its shape, too.
    for (const { width, height } of await each(30, () => boxOf('.nk-view__photo:not([aria-hidden]) img'))) expect(Math.abs(width / height / (size[0] / size[1]) - 1)).toBeLessThan(0.03);
    await page.clock.runFor(1500);
    await page.keyboard.press('Escape');
    await page.clock.runFor(1500);
    await page.clock.resume();
  }
}, 40_000);

test('a wider window shows more of them, and the ones at the left stay', async () => {
  await page.setViewportSize({ width: 610, height: 700 });
  await show(TEN);
  await more('after').click();
  const [before, first] = [await numbers(), (await strip()).all.findIndex(([from, to], i) => from === i * 10 && to - from > 40)];
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.waitForFunction(() => document.querySelector('.nk-photos')!.getBoundingClientRect().width > 600);
  await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next))));
  const { room, all } = await strip();
  expect([first > 0, all[first]![0], Number((await numbers())[1]) < Number(before[1]), all.at(-1)![1] <= room + 0.1]).toEqual([true, first * 10, true, true]);
});

test('an app can open its own', async () => {
  await show(TEN, true);
  await photo(1).click();
  expect([await large(), await page.evaluate(() => (globalThis as unknown as OnPage).called)]).toEqual([0, ['p1']]);
});
