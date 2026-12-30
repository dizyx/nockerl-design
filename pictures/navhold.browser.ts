// A project on the line of an app that somebody holds, with a mouse, with a finger and with the keyboard: another order, and off the line.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import type { Shown } from './navline';
import { open } from './serve';

// Some of them hold a project three times, and a busy computer needs more than five seconds for that.
setDefaultTimeout(20_000);
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('navline.tsx', [], { hasTouch: true })));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown = { moves: true, closes: true }, width = 1280, height = 800, dir = 'ltr'): Promise<void> {
  await page.mouse.move(width - 1, height - 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((way) => void (document.documentElement.dir = way), dir);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
  await heard();
}
const change = (what: Shown): Promise<void> => page.evaluate((one) => (globalThis as unknown as OnPage).show(one, false), what);
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const look = (): string => [...document.querySelectorAll<HTMLElement>('.nk-nl__edge, .nk-nl__signs *')].map((one) => `${one.getAttribute('d')}${one.style.cssText}`).join('') + document.querySelectorAll('.nk-np__page').length;
    for (let still = 0, before = ''; still < 6; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });
/** Where every project is, from the left and from the top. */
const signs = (): Promise<Record<string, [number, number]>> =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>('.nk-nl__signs > li')].map((one) => {
        const { x, y, width, height } = one.querySelector('.nk-ns')!.getBoundingClientRect();
        return [one.dataset.sign!, [Math.round(x + width / 2), Math.round(y + height / 2)]];
      }),
    ),
  );
/** The projects at the side, from top to bottom. */
const PROJECTS = ['greenhouse', 'watering', 'voice', 'weather', 'pond', 'kitchen', 'sails', 'seeds'];
const inOrder = async (): Promise<string> => {
  const at = await signs();
  return PROJECTS.filter((id) => id in at).sort((one, other) => at[one]![1] - at[other]![1]).join(' ');
};
const heldOne = (): Promise<string | undefined> => page.evaluate(() => document.querySelector<HTMLElement>('[data-held]')?.dataset.sign);
/** Presses on a project and stays there until it comes up. */
async function hold(x: number, y: number): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForSelector('[data-held]');
  await rests();
}
/** The point of the line at the side that is farthest away from its place: how far, and how far from the top. Its place is 44, and the middle of a sharp line. */
const farthest = (): Promise<[number, number]> =>
  page.evaluate(() => {
    const points = document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/[\d.]+ [\d.]+/g)!.map((one) => one.split(' ').map(Number) as [number, number]);
    const [x, y] = points.reduce((far, one) => (one[0] > far[0] ? one : far));
    return [x - 44.5, y];
  });
const farOut = async (): Promise<number> => (await farthest())[0];
const hint = (): Promise<string> => page.evaluate(() => (document.querySelector<HTMLElement>('.nk-nl__lets-go')!.style.opacity === '1' ? document.querySelector('.nk-nl__lets-go')!.textContent! : ''));

test('whoever stays on a project has it in his hand, and along the line the others make room for it', async () => {
  await show();
  await page.mouse.move(44, 228);
  await page.mouse.down();
  await page.waitForTimeout(250);
  expect(await heldOne()).toBeUndefined();
  await page.waitForSelector('[data-held]');
  await rests();
  // It is a fifth larger, on a disc with an edge, and its name does not stand beside it any more.
  const up = await page.evaluate(() => {
    const one = document.querySelector('[data-held] .nk-ns')!;
    const disc = getComputedStyle(one, '::before');
    return [Math.round(one.getBoundingClientRect().width * 10) / 10, disc.opacity, disc.outlineStyle, document.querySelectorAll('[role="tooltip"]').length];
  });
  expect(up).toEqual([57.6, '1', 'solid', 0]);
  await page.mouse.move(64, 137, { steps: 6 });
  await rests();
  const { weather, watering, voice, greenhouse, pond } = await signs();
  expect({ weather, watering, voice, greenhouse, pond }).toEqual({ weather: [64, 137], watering: [44, 180], voice: [44, 228], greenhouse: [44, 84], pond: [44, 276] });
  await page.mouse.up();
  await rests();
  expect([await heard(), await inOrder(), (await signs())['weather'], await heldOne()]).toEqual([['moves greenhouse weather watering voice pond kitchen sails seeds'], 'greenhouse weather watering voice pond kitchen sails seeds', [44, 132], undefined]);
});

test('nothing jumps: it comes to the finger, and goes back to the line from where it was let go', async () => {
  await show();
  /** How far it goes at most from one picture to the next, and where it was first. */
  const film = (): Promise<{ first: number[]; step: number }> =>
    page.evaluate(async () => {
      const at = (): number[] => {
        const { x, y, width, height } = document.querySelector('[data-sign="weather"] .nk-ns')!.getBoundingClientRect();
        return [x + width / 2, y + height / 2];
      };
      const all = [at()];
      for (let i = 0; i < 30; i++) {
        await new Promise((done) => requestAnimationFrame(done));
        all.push(at());
      }
      return { first: all[0]!.map(Math.round), step: Math.max(...all.slice(1).map(([x, y], i) => Math.hypot(x! - all[i]![0]!, y! - all[i]![1]!))) };
    });
  await page.mouse.move(56, 240);
  await page.mouse.down();
  await page.waitForSelector('[data-held]');
  expect((await film()).step).toBeLessThan(8);
  await page.mouse.move(110, 240, { steps: 10 });
  await rests();
  const [flight] = await Promise.all([film(), page.mouse.up()]);
  expect(flight.first).toEqual([110, 240]);
  expect(flight.step).toBeLessThan(26);
  await rests();
  expect([await heard(), (await signs())['weather']]).toEqual([[], [44, 228]]);
});

test('a click stays a click, and whoever goes on at once holds nothing', async () => {
  await show();
  await page.mouse.click(44, 228, { delay: 200 });
  expect(await heard()).toEqual(['opens weather']);
  await page.mouse.move(44, 276);
  await page.mouse.down();
  await page.mouse.move(44, 290, { steps: 3 });
  await page.waitForTimeout(450);
  expect(await heldOne()).toBeUndefined();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await rests();
  // Pressed on the line, and gone into the page. That pulls the line.
  await page.mouse.move(44, 276);
  await page.mouse.down();
  await page.mouse.move(300, 276);
  await page.waitForTimeout(450);
  expect(await heldOne()).toBeUndefined();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await heard()).toEqual([]);
  // One that was in his hand is not opened, also when it is back at its place.
  await rests();
  await heard();
  await hold(44, 180);
  await page.mouse.up();
  await rests();
  expect(await heard()).toEqual([]);
  await page.mouse.click(44, 180);
  expect(await heard()).toEqual(['opens voice']);
});

test('the line bends after it, and far away from the line, letting go takes it off', async () => {
  await show();
  await hold(44, 276);
  await page.mouse.move(44 + 80, 276, { steps: 4 });
  await rests();
  expect([await farOut(), await hint(), await inOrder()]).toEqual([54, '', PROJECTS.join(' ')]);
  await page.mouse.move(44 + 120, 276, { steps: 4 });
  await rests();
  const { kitchen, seeds } = await signs();
  expect([await farOut(), await hint(), kitchen, seeds]).toEqual([94, 'Let go to close it', [44, 276], [44, 372]]);
  await page.mouse.move(44 + 220, 276, { steps: 4 });
  await rests();
  expect(await farOut()).toBe(27); // only the peak of the open one is left
  await page.mouse.up();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect((await signs())['pond']).toEqual([264, 276]); // it goes where it was let go
  await rests();
  expect([await heard(), 'pond' in (await signs()), await hint()]).toEqual([['closes pond'], false, '']);
  // The mouse is not at the line any more, so nothing there is larger, and nothing of that is left.
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-nl__signs > li')].filter((one) => one.style.zIndex || one.querySelector<HTMLElement>('.nk-ns')!.style.transform).length)).toBe(0);
});

test('the open one takes its peak along, and leaves it at the line when it is off', async () => {
  await show();
  await hold(44, 84);
  await page.mouse.move(60, 180, { steps: 6 });
  await rests();
  expect([await farthest(), (await signs())['watering']]).toEqual([[27, 180], [44, 84]]);
  await page.mouse.move(44 + 200, 180, { steps: 6 });
  await rests();
  expect(await farOut()).toBe(0);
  await page.mouse.move(60, 180, { steps: 6 });
  await rests();
  expect(await farthest()).toEqual([27, 180]);
  await page.mouse.up();
  await rests();
  expect([await farthest(), await heard()]).toEqual([[27, 180], ['moves watering voice greenhouse weather pond kitchen sails seeds']]);
});

test('Escape puts it back, and so does an app that does not take the new order', async () => {
  await show();
  await hold(44, 228);
  await page.mouse.move(60, 84, { steps: 4 });
  await page.keyboard.press('Escape');
  await rests();
  expect([await heldOne(), await inOrder()]).toEqual([undefined, PROJECTS.join(' ')]);
  await page.mouse.up();
  expect(await heard()).toEqual([]);
  // The browser takes the mouse away, for something of its own.
  await hold(44, 228);
  await page.mouse.move(60, 84, { steps: 4 });
  await page.evaluate(() => document.querySelector('.nk-nl__line')!.releasePointerCapture(1));
  await page.mouse.move(62, 84);
  await rests();
  expect([await heldOne(), await inOrder()]).toEqual([undefined, PROJECTS.join(' ')]);
  await page.mouse.up();
  expect(await heard()).toEqual([]);
  await show({ moves: 'deaf' });
  await hold(44, 228);
  await page.mouse.move(60, 84, { steps: 4 });
  await page.mouse.up();
  await rests();
  expect([await heard(), await inOrder()]).toEqual([['moves weather greenhouse watering voice pond kitchen sails seeds'], PROJECTS.join(' ')]);
});

test('only a project can be held, and only for what the app can do', async () => {
  const comesUp = async (y: number): Promise<boolean> => {
    await page.mouse.move(44, y);
    await page.mouse.down();
    await page.waitForTimeout(450);
    const is = await heldOne();
    await page.mouse.up();
    await rests();
    return is !== undefined;
  };
  await show({ adds: true, moves: true, closes: true });
  const { inbox, 'nockerl:plus': plus, 'nockerl:logo': logo } = await signs();
  for (const one of [inbox, plus, logo]) {
    expect(await comesUp(one![1])).toBe(false);
    await show({ adds: true, moves: true, closes: true });
  }
  await show({});
  expect(await comesUp(228)).toBe(false);
  // Nobody can take it off, so it is never off.
  await show({ moves: true });
  await hold(44, 228);
  await page.mouse.move(200, 228, { steps: 4 });
  await rests();
  expect([await hint(), await inOrder()]).toEqual(['', PROJECTS.join(' ')]);
  await page.mouse.up();
  // Nobody can change the order, so the others stay where they are.
  await show({ closes: true });
  await hold(44, 228);
  await page.mouse.move(60, 84, { steps: 4 });
  await rests();
  expect((await signs())['greenhouse']).toEqual([44, 84]);
  await page.mouse.up();
  await rests();
  expect([await heard(), await inOrder()]).toEqual([[], PROJECTS.join(' ')]);
  // The last one stays.
  await show({ closes: true, only: ['weather'], open: 'weather' });
  expect(await comesUp(84)).toBe(false);
});

test('whoever has no room keeps his place among the others', async () => {
  await show(undefined, 1280, 620);
  const seen = PROJECTS.filter((id) => ['greenhouse', 'watering', 'voice', 'pond', 'kitchen', 'seeds'].includes(id));
  const at = await signs();
  const here = PROJECTS.filter((id) => id in at);
  expect(here.length).toBeLessThan(PROJECTS.length);
  const [first, last] = [here[0]!, here.at(-1)!];
  await hold(44, at[first]![1]);
  await page.mouse.move(50, at[last]![1], { steps: 6 });
  await page.mouse.up();
  await rests();
  const now = (await heard())[0]!.replace('moves ', '').split(' ');
  expect(now.filter((id) => !here.includes(id))).toEqual(PROJECTS.filter((id) => !here.includes(id)));
  expect(now.filter((id) => here.includes(id))).toEqual([...here.slice(1), first]);
  expect(seen.length).toBeGreaterThan(0);
});

test('an app that says something new meanwhile takes nothing out of his hand, unless that project is gone', async () => {
  await show();
  await hold(44, 228);
  await page.mouse.move(70, 180, { steps: 4 });
  await change({ moves: true, closes: true, others: { pond: { mark: 'asks', works: true } } });
  await rests();
  expect([await heldOne(), (await signs())['weather']]).toEqual(['weather', [70, 180]]);
  await change({ moves: true, closes: true, only: PROJECTS.filter((id) => id !== 'weather') });
  await rests();
  expect([await heldOne(), await inOrder()]).toEqual([undefined, PROJECTS.filter((id) => id !== 'weather').join(' ')]);
  await page.mouse.up();
  expect(await heard()).toEqual([]);
});

test('with a finger it is the same, also on the line across the top', async () => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  await show(undefined, 411);
  const at = await signs();
  const ticks = await page.evaluateHandle(() => {
    const all: number[] = [];
    navigator.vibrate = (time) => all.push(Number(time)) > 0;
    return all;
  });
  await touch('touchStart', at['watering'] as [number, number]);
  await page.waitForSelector('[data-held]');
  const [x, y] = at['weather'] as [number, number];
  for (let i = 1; i <= 6; i++) await touch('touchMove', [at['watering']![0] + ((x - at['watering']![0]) * i) / 6, y + 4 * i]);
  await rests();
  expect((await signs())['watering']).toEqual([x, y + 24]);
  await touch('touchEnd');
  await rests();
  expect(await heard()).toEqual(['moves greenhouse voice weather watering pond kitchen sails seeds']);
  // It feels when it has the project, and each place that it passes.
  expect(await ticks.evaluate((all) => all.splice(0))).toEqual([16, 7, 7]);
  // Far below the line it is off, and the hint stays inside of the window.
  await touch('touchStart', (await signs())['greenhouse'] as [number, number]);
  await page.waitForSelector('[data-held]');
  for (let i = 1; i <= 6; i++) await touch('touchMove', [30, 27 + 25 * i]);
  await rests();
  const box = (await page.locator('.nk-nl__lets-go').boundingBox())!;
  expect([await hint(), box.x, box.y]).toEqual(['Let go to close it', 8, 177 + 44]);
  await touch('touchEnd');
  await rests();
  expect([await heard(), await ticks.evaluate((all) => all)]).toEqual([['closes greenhouse'], [16, 12]]);
  await cdp.detach();
});

test('with the keyboard, Alt with up and down puts it one place on, and a screen reader hears where', async () => {
  await show();
  await page.locator('[data-sign="watering"] .nk-nl-stop').focus();
  await page.keyboard.press('Alt+ArrowDown');
  await rests();
  const said = (): Promise<string | null> => page.locator('.nk-nl__said').textContent();
  const focused = (): Promise<string | undefined> => page.evaluate(() => document.activeElement!.closest<HTMLElement>('[data-sign], [data-name]')?.getAttribute('data-sign') ?? undefined);
  expect([await heard(), await focused(), await said()]).toEqual([['moves greenhouse voice watering weather pond kitchen sails seeds'], 'watering', 'Watering, 3 of 8']);
  await page.keyboard.press('Alt+ArrowUp');
  await page.keyboard.press('Alt+ArrowUp');
  await page.keyboard.press('Alt+ArrowUp'); // it is the first one already
  await rests();
  expect([(await heard()).length, await inOrder(), await said()]).toEqual([2, 'watering greenhouse voice weather pond kitchen sails seeds', 'Watering, 1 of 8']);
  // Also with the names, beside their signs and in the list below the top.
  for (const [width, what] of [[1280, 'sign'], [411, 'name']] as const) {
    await show(undefined, width);
    await page.mouse.click(width === 411 ? 105 : 10, width === 411 ? 50 : 108);
    await page.locator(`[data-${what}="pond"] .nk-nl-stop`).focus();
    await rests();
    await heard();
    await page.keyboard.press('Alt+ArrowDown');
    await rests();
    const [pond, kitchen] = await Promise.all(['pond', 'kitchen'].map(async (id) => (await page.locator(`[data-${what}="${id}"]`).boundingBox())!.y));
    const isAt = await page.evaluate((name) => document.activeElement!.closest(`[data-${name}]`)!.getAttribute(`data-${name}`), what);
    expect([await heard(), await said(), isAt, Math.round(pond! - kitchen!)]).toEqual([['moves greenhouse watering voice weather kitchen pond sails seeds'], 'Pond, 6 of 8', 'pond', 48]);
  }
  // Without onMove the browser keeps its keys.
  await show({});
  await page.locator('[data-sign="watering"] .nk-nl-stop').focus();
  await page.keyboard.press('Alt+ArrowDown');
  expect([await heard(), await focused()]).toEqual([[], 'watering']);
});

test('from right to left it is mirrored, and for somebody who wants less motion everything is there at once', async () => {
  await show(undefined, 1280, 800, 'rtl');
  await hold(1280 - 44, 228);
  await page.mouse.move(1280 - 44 - 120, 228, { steps: 4 });
  await rests();
  const box = (await page.locator('.nk-nl__lets-go').boundingBox())!;
  expect([(await signs())['weather'], await hint(), Math.round(box.x + box.width)]).toEqual([[1280 - 164, 228], 'Let go to close it', 1280 - 164 - 48]);
  await page.mouse.up();
  await rests();
  expect(await heard()).toEqual(['closes weather']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show();
  await page.mouse.move(44, 228);
  await page.mouse.down();
  await page.waitForSelector('[data-held]');
  await page.mouse.move(60, 180);
  const now = await signs();
  expect([now['weather'], now['voice']]).toEqual([[60, 180], [44, 228]]);
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: null });
});
