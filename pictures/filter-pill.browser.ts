// The filter of a page: where it stands, how it moves, and what a finger, a mouse and the keyboard do there. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import { PNG } from 'pngjs';
import type { Shown } from './filter-pill';
import { open } from './serve';

setDefaultTimeout(60_000);

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('filter-pill.tsx')));
afterAll(() => close());

type OnPage = { show: (what: object) => Promise<void>; count: (to: number) => void; heard: () => string[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
/** Nothing moves any more: neither the filter nor the page. */
const rests = (on = page): Promise<unknown> =>
  on.evaluate(async () => {
    const isMoving = (): boolean => document.getAnimations().some(({ effect, playState }) => playState === 'running' && effect?.getComputedTiming().endTime !== Infinity);
    const look = (): string => (isMoving() ? `${performance.now()}` : '') + document.querySelector('main')!.scrollTop + [...document.querySelectorAll<HTMLElement>('.nk-fp__box, .nk-fp__edge, .nk-fc [data-row], .nk-fc__ring')].map((one) => one.getAttribute('d') ?? one.style.cssText).join();
    for (let still = 0, before = ''; still < 8; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });
async function show(what: Partial<Shown> = {}, width = 443, height = 860, dir = 'ltr'): Promise<void> {
  await page.mouse.move(1, 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((way) => void (document.documentElement.dir = way), dir);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), { says: 'widgets', ...what });
  await rests();
  await heard();
}

const PILL = '.nk-fp__press';
const thing = (pick: string): string => `[data-pick="${pick}"]`;
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const boxOf = (css: string): Promise<Box> =>
  page.evaluate((one) => {
    const { left, right, top, bottom } = document.querySelector(one)!.getBoundingClientRect();
    return { left: Math.round(left), right: Math.round(right), top: Math.round(top), bottom: Math.round(bottom) };
  }, css);
const middleOf = async (css: string): Promise<[number, number]> => {
  const { left, right, top, bottom } = await boxOf(css);
  return [(left + right) / 2, (top + bottom) / 2];
};
const said = (): Promise<string | null> => page.locator(PILL).getAttribute('aria-label');
const isOpen = async (): Promise<boolean> => (await page.locator(PILL).getAttribute('aria-expanded')) === 'true';
/** Somebody scrolls there with a wheel. */
const scrollTo = (top: number): Promise<void> =>
  page.evaluate((to) => {
    const main = document.querySelector('main')!;
    main.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    main.scrollTop = to;
  }, top);
/** The app moves the page there. */
const goesTo = (top: number): Promise<void> => page.evaluate((to) => document.querySelector('main')!.scrollTo({ top: to, behavior: 'instant' }), top);
const scrolled = (): Promise<number> => page.evaluate(() => Math.round(document.querySelector('main')!.scrollTop));
/** How far the pill is below its place. */
const fallen = (): Promise<number> => page.evaluate(() => Math.round(new DOMMatrix(getComputedStyle(document.querySelector('.nk-fp__box')!).transform).f));
const focused = (): Promise<string | undefined> => page.evaluate(() => (document.activeElement as HTMLElement).dataset['pick'] ?? document.activeElement!.className);

test('it stands in the middle of its page, as far from the edges as it should', async () => {
  for (const [width, height, beside, foot, card] of [[443, 860, 0, 16, 419], [852, 883, 0, 20, 812], [800, 1280, 0, 20, 760], [1280, 800, 76, 20, 1000]] as const) {
    await show({ beside }, width, height);
    const middle = beside + (width - beside) / 2;
    const pill = await boxOf(PILL);
    // Half a pixel can be missing, because the pill is as wide as its words.
    expect(Math.abs((pill.left + pill.right) / 2 - middle)).toBeLessThan(1);
    expect([height - pill.bottom, pill.bottom - pill.top]).toEqual([foot, 52]);
    await page.locator(PILL).click();
    await rests();
    const its = await boxOf('.nk-fp__card');
    expect([(its.left + its.right) / 2, its.right - its.left, height - its.bottom]).toEqual([middle, card, foot]);
    // The pill stays where it was.
    expect(await boxOf(PILL)).toEqual(pill);
  }
});

test('the end of the page is above it, and a page that is not full has it at its lower edge', async () => {
  await show();
  await scrollTo(99_999);
  await page.waitForTimeout(100);
  const [last, room] = await page.evaluate(() => {
    const its = [...document.querySelectorAll('[data-widget]')].at(-1)!.getBoundingClientRect();
    const main = document.querySelector('main')!;
    return [Math.round(main.clientHeight - its.bottom), main.scrollHeight - main.scrollTop - main.clientHeight];
  });
  // 16 below the pill, 52 for itself and 28 above it. Nothing scrolls beyond that.
  expect([last, room]).toEqual([96, 0]);
  await show({ isShort: true });
  expect((await boxOf(PILL)).bottom).toBe(844);
  expect(await page.evaluate(() => document.querySelector('main')!.scrollHeight)).toBe(860);
});

// On a wide page it stands a little higher, and a window can get wide at once. When the filter lies right in what scrolls, nothing else there changes with it.
test('a page that gets wide at once has it as far from its edge as one that always was', async () => {
  for (const isGrid of [false, true]) {
    await show({ isShort: true, isGrid });
    for (const [width, foot] of [[1280, 20], [443, 16], [852, 20]] as const) {
      await page.setViewportSize({ width, height: 860 });
      await rests();
      expect([isGrid, width, 860 - (await boxOf(PILL)).bottom]).toEqual([isGrid, width, foot]);
    }
  }
});

test('it stays in its place when things come and go right beside it', async () => {
  for (const isWindow of [false, true]) {
    await show({ isGrid: true, isWindow, value: { projects: ['doorbell'] } });
    for (const pick of ['clear', 'group:boat', 'kind:web', 'group:garden', 'clear']) {
      if (pick === 'clear') await page.locator('.nk-fp__clear').click();
      else {
        if (!(await isOpen())) await page.locator(PILL).click();
        await rests();
        await page.locator(thing(pick)).click();
      }
      await rests();
      const pill = await boxOf(PILL);
      expect([pill.bottom, Math.abs((pill.left + pill.right) / 2 - 221.5) < 1], pick).toEqual([844, true]);
    }
  }
});

/** Looks at each picture while something moves, and says what is wrong in one of them. */
const watch = (act: () => Promise<unknown>, long = 700): Promise<string[]> =>
  page
    .evaluate(() => {
      const its = globalThis as unknown as { faults: Set<string>; pictures: number; places: Map<Element, [number, number][]> };
      [its.faults, its.pictures, its.places] = [new Set(), 0, new Map()];
      /** The points of the outline, without how round it is there. */
      const pointsOf = (d: string): [number, number][] => [...d.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 0 1 )(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
      const clear = (one: Element): number => {
        let all = 1;
        for (let at: Element | null = one; at && !at.classList.contains('nk-fp__box'); at = at.parentElement) all *= Number(getComputedStyle(at).opacity);
        return getComputedStyle(one).visibility === 'hidden' ? 0 : all;
      };
      const look = (time: number): void => {
        its.pictures++;
        const fault = (what: string): unknown => its.faults.add(what);
        const d = document.querySelector('.nk-fp__edge')!.getAttribute('d')!;
        const [points, home] = [pointsOf(d), document.querySelector('.nk-fp__box')!.getBoundingClientRect()];
        if (points.length !== 11) fault(`${points.length} points`);
        const highAt = (x: number): number => {
          let most = 0;
          for (const [i, to] of points.entries()) {
            const from = points[(i || points.length) - 1]!;
            if (x < Math.min(from[0], to[0]) - 0.01 || x > Math.max(from[0], to[0]) + 0.01 || from[0] === to[0]) continue;
            most = Math.max(most, -(from[1] + ((to[1] - from[1]) * (x - from[0])) / (to[0] - from[0])));
          }
          return most;
        };
        // From the left to the right it only rises, and after that it only falls.
        const [left, right] = [Math.min(...points.map(([x]) => x)), Math.max(...points.map(([x]) => x))];
        for (let i = 1, before = 0, hasFallen = false; i < 60; i++) {
          const high = highAt(left + ((right - left) * i) / 60);
          if (high > before + 0.5 && hasFallen) fault('more than one mountain');
          if (high < before - 0.5) hasFallen = true;
          before = high;
        }
        const boxOf = (one: Element | Range) => {
          const { left, right, top, bottom } = one.getBoundingClientRect();
          return { left: left - home.left, right: right - home.left, top: home.top - top, bottom: home.top - bottom };
        };
        /** What one sees of it, without the room around its words and its sign. */
        const inkOf = (one: Element) => {
          const words = document.createRange();
          words.selectNodeContents(one);
          // A name that is too long ends in dots, and the browser still says how long all of it would be.
          const all = one.children.length > 1 ? [...one.children].map(boxOf) : [boxOf(words)];
          return { left: Math.min(...all.map(({ left }) => left)), right: Math.max(...all.map(({ right }) => right)), top: Math.max(...all.map(({ top }) => top)), bottom: Math.min(...all.map(({ bottom }) => bottom)) };
        };
        // What a low page has no room for is cut off at the edge of the rows, and so is a name that is pushed to the side.
        const isCut = (one: Element): boolean => {
          const [its, rows, names] = [one.getBoundingClientRect(), document.querySelector('.nk-fc[data-scrolls] > .nk-fc__rows')?.getBoundingClientRect(), one.closest('[data-own]')?.getBoundingClientRect()];
          return (!!rows && (its.top < rows.top || its.bottom > rows.bottom)) || (!!names && (its.left < names.left || its.right > names.right));
        };
        const things = [...document.querySelectorAll<HTMLElement>('.nk-fc [data-pick]')].filter((one) => !isCut(one)).map((one) => ({ one, pick: one.dataset['pick']!, at: inkOf(one), clear: clear(one) }));
        for (const { pick, at, clear: seen } of things) if (seen > 0.05 && Math.min(highAt(at.left), highAt(at.right)) < at.top - 1) fault(`${pick} is seen beside the mountain`);
        // Words of the first row, and signs below them.
        const names = things.filter(({ one, clear: seen }) => one.matches('.nk-fc__top *') && seen > 0.05);
        for (const { pick, at, clear: seen, one } of things) {
          if (one.matches('.nk-fc__top *') || !pick.startsWith('project') || seen < 0.3) continue;
          const sign = boxOf(one.querySelector('.nk-fg')!);
          if (names.some((name) => name.at.bottom + 8 < sign.top && name.at.left < at.right && name.at.right > at.left)) fault(`a name lies on the sign of ${pick}`);
        }
        // The words of two kinds beside each other.
        const words = [...document.querySelectorAll('.nk-fc__kind > small')].filter((one) => clear(one) > 0.1).map(boxOf).sort((one, other) => one.left - other.left);
        words.forEach((one, i) => words[i + 1] && one.right > words[i + 1]!.left && fault('two kinds lie on each other'));
        // An outline is never where the card is not.
        for (const ring of ['ring-kind', 'ring-of']) {
          const its = document.querySelector(`[data-part="${ring}"]`)!;
          const [box, seen] = [boxOf(its), clear(its)];
          if (seen > 0.05 && box.bottom < 52 && !isCut(its)) fault('an outline lies on the pill');
          if (seen > 0.05 && !isCut(its) && Math.max(highAt(box.left + 12), highAt(box.right - 12)) < box.top - 2) fault('an outline lies beside the mountain');
        }
        for (const one of document.querySelectorAll('.nk-fs > [data-stays]')) its.places.set(one, [...(its.places.get(one) ?? []), [time, boxOf(one).left]]);
        // The number, also an old one that goes, stays beside what comes next.
        const end = document.documentElement.dir === 'rtl' ? 'left' : 'right';
        for (const one of document.querySelectorAll('.nk-fs__count > span')) if (Math.abs(boxOf(one)[end] - boxOf(document.querySelector('.nk-fs__count')!)[end]) > 1) fault('a number has left its place');
      };
      const next = (time: number): void => {
        look(time);
        (globalThis as unknown as { frame: number }).frame = requestAnimationFrame(next);
      };
      next(performance.now());
    })
    .then(act)
    .then(() => page.waitForTimeout(long))
    .then(() =>
      page.evaluate(() => {
        const its = globalThis as unknown as { faults: Set<string>; pictures: number; places: Map<Element, [number, number][]>; frame: number };
        cancelAnimationFrame(its.frame);
        // What stands on the pill slides. In no picture does it go further than it can in that time.
        for (const places of its.places.values()) {
          const way = Math.max(...places.map(([, x]) => x)) - Math.min(...places.map(([, x]) => x));
          for (const [i, [time, x]] of places.entries()) if (i > 0 && Math.abs(x - places[i - 1]![1]) > way * Math.min(1, (time - places[i - 1]![0]) / 60) + 3) its.faults.add('something on the pill has jumped');
        }
        return its.pictures > 10 ? [...its.faults] : [`only ${its.pictures} pictures`];
      }),
    );

test('while it opens, closes and changes, nothing leaves the mountain and nothing lies on something else', async () => {
  for (const [width, height] of [[443, 860], [1280, 800], [320, 640]] as const) {
    await show({ value: { kind: 'code' } }, width, height);
    const click = (css: string) => () => page.locator(css).click();
    expect(await watch(click(PILL))).toEqual([]);
    expect(await watch(click(thing('group:garden')))).toEqual([]);
    expect(await watch(click(thing('project:greenhouse')))).toEqual([]);
    expect(await watch(click(thing('group:boat')))).toEqual([]);
    expect(await watch(click('.nk-fp__clear'))).toEqual([]);
    expect(await watch(click(PILL))).toEqual([]);
    // Quickly open and closed again.
    expect(await watch(async () => {
      for (let i = 0; i < 9; i++) {
        await page.locator(PILL).click();
        await page.waitForTimeout(40 + i * 15);
      }
    })).toEqual([]);
    expect(await isOpen()).toBe(true);
  }
});

test('neither its light nor a line of the card is ever seen beside the mountain', async () => {
  // A clock of its own, so that a busy computer looks at the same moments.
  const other = await open('filter-pill.tsx', [], { viewport: { width: 443, height: 860 } });
  await other.page.evaluate((one) => (globalThis as unknown as OnPage).show(one), { says: 'widgets' });
  await rests(other.page);
  await other.page.clock.install();
  await other.page.clock.pauseAt((await other.page.evaluate(() => Date.now())) + 5000);
  // What the browser moves by itself, like the ring of a project that works, has another clock.
  const picture = async (): Promise<PNG> => PNG.sync.read(await other.page.screenshot({ animations: 'disabled' }));
  const beside: string[] = [];
  for (const [turn, step] of [['opens', 32], ['closes', 16]] as const) {
    await other.page.evaluate((one) => document.querySelector<HTMLElement>(one)!.click(), PILL);
    for (let at = step; at <= 20 * step; at += step) {
      await other.page.clock.runFor(step);
      const all = await picture();
      const hides = await other.page.addStyleTag({ content: '.nk-fp__lit, .nk-fp__shaded, .nk-fc, .nk-fc * { visibility: hidden !important }' });
      const without = await picture();
      await hides.evaluate((one) => (one as HTMLElement).remove());
      // A browser rounds where one thing shines through another.
      const differs = Array.from({ length: all.width * all.height }, (_, i) => i).filter((i) => [0, 1, 2].some((color) => Math.abs(all.data[i * 4 + color]! - without.data[i * 4 + color]!) > 1));
      // At the edge itself, a browser mixes the colors of both sides.
      const far = await other.page.evaluate(
        ([pixels, wide]) => {
          const [shape, edge] = [document.querySelector<SVGPathElement>('.nk-fp__ground')!, document.querySelector<SVGPathElement>('.nk-fp__edge')!];
          const [to, on] = [shape.getScreenCTM()!.inverse(), edge.getScreenCTM()!.inverse()];
          // The mountain is what it is filled with, and the cyan edge drawn around it.
          const isIn = (x: number, y: number): boolean =>
            shape.isPointInFill(new DOMPoint(x + 0.5, y + 0.5).matrixTransform(to)) || edge.isPointInStroke(new DOMPoint(x + 0.5, y + 0.5).matrixTransform(on));
          return pixels.map((i) => [i % wide, Math.floor(i / wide)] as const).filter(([x, y]) => ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([right, down]) => isIn(x + right!, y + down!))).length;
        },
        [differs, all.width] as const,
      );
      if (far > 0) beside.push(`${turn} ${at}: ${far} of ${differs.length}`);
    }
  }
  await other.close();
  expect(beside).toEqual([]);
});

test('the number rolls in its place, also when it gets longer, shorter or nothing', async () => {
  await show({ value: { kind: 'code' } });
  const count = (to: number) => () => page.evaluate((its) => (globalThis as unknown as OnPage).count(its), to);
  await count(9)();
  await rests();
  for (const to of [10, 24, 3, 0, 1]) {
    expect(await watch(count(to), 400)).toEqual([]);
    expect(await page.evaluate(() => [...document.querySelectorAll('.nk-fs__count > span')].map((one) => one.textContent))).toEqual([`${to}`]);
  }
});

test('an outline lies exactly around what is chosen, and the ring of a project touches no name', async () => {
  for (const [width, height] of [[443, 860], [1280, 800]] as const) {
    await show({}, width, height);
    // While it opens, somebody takes a kind already.
    expect(await watch(async () => {
      await page.locator(PILL).click();
      await page.waitForTimeout(90);
      await page.locator(thing('kind:web')).click();
    })).toEqual([]);
    expect(await heard()).toEqual(['opened', 'chose {"kind":"web"}']);
    for (const [part, pick] of [['ring-kind', 'kind:web'], ['ring-of', 'group:boat'], ['ring-of', 'group:garden'], ['ring-of', 'project:greenhouse']] as const) {
      if (part === 'ring-of') await page.locator(thing(pick)).click();
      await rests();
      const [ring, its] = [await boxOf(`[data-part="${part}"]`), await boxOf(thing(pick))];
      // Rounded, two sides at half a pixel can be one apart.
      const apart = (['left', 'right', 'top', 'bottom'] as const).map((side) => Math.abs(ring[side] - its[side]));
      expect(Math.max(...apart), pick).toBeLessThanOrEqual(1);
    }
    const free = await page.evaluate(() =>
      [...document.querySelectorAll('.nk-fc__tile .nk-fg__ring')].map((one) => {
        const [ring, words] = [one.getBoundingClientRect(), document.createRange()];
        words.selectNodeContents(one.closest('.nk-fc__tile')!.querySelector('small')!);
        const its = words.getBoundingClientRect();
        // The browser turns the ring, so its box is larger than it is. Its middle is not.
        const [x, y, half] = [(ring.left + ring.right) / 2, (ring.top + ring.bottom) / 2, one.clientWidth / 2];
        return Math.max(its.top - y - half, its.left - x - half);
      }),
    );
    expect(free.length).toBeGreaterThan(0);
    expect(Math.min(...free)).toBeGreaterThanOrEqual(2);
  }
});

test('scrolling down lets it fall off the page, and scrolling up brings it back', async () => {
  await show();
  await scrollTo(9);
  await rests();
  expect(await fallen()).toBe(0);
  await scrollTo(20);
  await rests();
  expect(await fallen()).toBe(110);
  // Nothing of it is there to click on, and the page has not become longer.
  await page.mouse.click(221, 818);
  expect([await isOpen(), await heard()]).toEqual([false, []]);
  await scrollTo(16);
  await rests();
  expect(await fallen()).toBe(110);
  await scrollTo(12);
  await rests();
  expect(await fallen()).toBe(0);
  // At the top it is always there, whoever has moved the page.
  await scrollTo(300);
  await scrollTo(304);
  await rests();
  expect(await fallen()).toBe(110);
  await goesTo(0);
  await rests();
  expect(await fallen()).toBe(0);
  // On its way down, somebody scrolls back. It turns around where it is.
  const places = await page.evaluate(async () => {
    const [main, box] = [document.querySelector('main')!, document.querySelector('.nk-fp__box')!];
    const all: number[] = [];
    main.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    main.scrollTop = 60;
    for (let i = 0; i < 40; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      if (i > 3 && main.scrollTop === 60 && (all.at(-1) ?? 0) > 20) main.scrollTop = 40;
      all.push(new DOMMatrix(getComputedStyle(box).transform).f);
    }
    return all;
  });
  await rests();
  expect(Math.max(...places)).toBeLessThan(109);
  expect(await fallen()).toBe(0);
  // While it is open, it stays.
  await page.locator(PILL).click();
  await scrollTo(400);
  await rests();
  expect([await fallen(), await isOpen()]).toEqual([0, true]);
});

test('only somebody who scrolls himself lets it fall, and nothing that moves the page', async () => {
  const falls = async (act: () => Promise<unknown>): Promise<number> => {
    await act();
    await page.waitForTimeout(100);
    await rests();
    return fallen();
  };
  const smoothly = (top: number) => (): Promise<void> => page.evaluate((to) => document.querySelector('main')!.scrollTo({ top: to, behavior: 'smooth' }), top);
  const wheel = (by: number) => (): Promise<void> => page.mouse.wheel(0, by);
  const key = (name: string) => (): Promise<void> => page.keyboard.press(name);
  const hands = await page.context().newCDPSession(page);
  /** A finger that throws the page. */
  const finger = (by: number) => async (): Promise<void> => {
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number): Promise<unknown> => hands.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
    await touch('touchStart', 400);
    for (let i = 1; i <= 8; i++) await touch('touchMove', 400 - (by * i) / 8);
    await touch('touchEnd');
  };
  await show();
  await page.mouse.move(200, 300);
  expect(await falls(() => goesTo(300))).toBe(0);
  expect(await falls(smoothly(700))).toBe(0);
  // Somebody has just scrolled up, and presses something. What the page does after that is the answer of the app.
  expect(await falls(wheel(-300))).toBe(0);
  await page.mouse.wheel(0, -20);
  await page.mouse.move(200, 90);
  await page.mouse.down();
  await page.mouse.up();
  expect(await falls(smoothly(700))).toBe(0);
  await page.mouse.move(200, 300);
  expect(await falls(wheel(60))).toBe(110);
  // Once it is away, the app does not bring it back either, apart from the top.
  expect(await falls(smoothly(400))).toBe(110);
  expect(await falls(wheel(-60))).toBe(0);
  expect(await falls(key('PageDown'))).toBe(110);
  expect(await falls(key('ArrowUp'))).toBe(0);
  expect(await falls(finger(200))).toBe(110);
  expect(await falls(finger(-200))).toBe(0);
  // The space bar scrolls, too, but on a button it presses.
  expect(await falls(key('Space'))).toBe(110);
  expect(await falls(smoothly(0))).toBe(0);
  await page.getByRole('button', { name: 'Something else' }).focus();
  await page.keyboard.press('Space');
  expect(await falls(smoothly(500))).toBe(0);
  await hands.detach();
});

test('with the keyboard it comes back, and the page does not scroll for that', async () => {
  await show();
  await scrollTo(200);
  await rests();
  expect(await fallen()).toBe(110);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await rests();
  // The first button of the page stands far above, so the page has gone there. From there it is one more to the pill.
  const before = await scrolled();
  expect(await focused()).toBe('nk-fp__press');
  expect([await fallen(), await scrolled()]).toEqual([0, before]);
});

test('on its way through the pill, the keyboard moves the page nowhere, also when the app keeps that strip free', async () => {
  for (const kept of [0, 72]) {
    await show({ kept });
    await page.keyboard.press('Tab');
    const before = await scrolled();
    for (const key of ['Tab', 'Enter', 'ArrowRight', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Escape']) {
      await page.keyboard.press(key);
      await rests();
      expect([kept, key, await scrolled()]).toEqual([kept, key, before]);
    }
  }
});

test('where the card itself scrolls, whatever gets the focus comes into view', async () => {
  for (const kept of [0, 72]) {
    await show({ hasGroups: false, kept }, 860, 360);
    await page.keyboard.press('Tab');
    const before = await scrolled();
    for (const key of ['Tab', 'Enter', 'End', 'Home', 'End', 'Tab', 'Tab']) {
      await page.keyboard.press(key);
      await rests();
      const isInView = await page.evaluate(() => {
        const [one, rows] = [document.activeElement!, document.querySelector('.nk-fc__rows')!];
        const [its, all] = [one.getBoundingClientRect(), rows.getBoundingClientRect()];
        return !rows.contains(one) || (its.top >= all.top - 1 && its.bottom <= all.bottom + 1);
      });
      expect([kept, key, isInView, await scrolled()]).toEqual([kept, key, true, before]);
    }
  }
});

test('without motion it is there at once and gone at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show();
  const high = (): Promise<number> => page.evaluate(() => Math.round(-(document.querySelector('.nk-fp__edge') as SVGPathElement).getBBox().y));
  const [atRest, open] = await page.evaluate(async () => {
    const look = (): number => Math.round((document.querySelector('.nk-fp__edge') as SVGPathElement).getBBox().height);
    const before = look();
    document.querySelector<HTMLElement>('.nk-fp__press')!.click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return [before, look()];
  });
  expect([atRest, open]).toEqual([52, await high()]);
  expect(open).toBeGreaterThan(200);
  await page.locator(PILL).click();
  await scrollTo(60);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await fallen()).toBe(110);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('what somebody rests on is on the page a moment later, and letting go keeps it', async () => {
  await show({ tries: true });
  await page.locator(PILL).click();
  await rests();
  await heard();
  const [code, web] = [await middleOf(thing('kind:code')), await middleOf(thing('kind:web'))];
  await page.mouse.move(...code);
  await page.mouse.down();
  await page.waitForTimeout(60);
  expect(await heard()).toEqual([]);
  await page.waitForTimeout(200);
  expect(await heard()).toEqual(['tries {"kind":"code"}']);
  expect(await said()).toBe('Filter, 6 widgets, Code');
  // Sliding goes from one to the next, also through what lies between.
  await page.mouse.move(...web, { steps: 6 });
  await page.waitForTimeout(200);
  expect(await heard()).toEqual(['tries {"kind":"web"}']);
  await page.mouse.up();
  expect(await heard()).toEqual(['chose {"kind":"web"}', 'tries nothing']);
  // It stays open, because one often chooses two things.
  expect([await isOpen(), await said()]).toEqual([true, 'Filter, 5 widgets, Web']);
  // Letting go beside everything leaves all as it was.
  await page.mouse.move(...code);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.move(code[0], code[1] - 300, { steps: 5 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await page.waitForTimeout(60);
  expect(await heard()).toEqual(['tries {"kind":"code"}', 'tries nothing']);
  expect([await isOpen(), await said()]).toEqual([true, 'Filter, 5 widgets, Web']);
});

test('a group takes all of its projects, and holding a project adds it', async () => {
  await show();
  await page.locator(PILL).click();
  await rests();
  await heard();
  await page.locator(thing('group:boat')).click();
  await rests();
  expect([await heard(), await said()]).toEqual([['chose {"group":"boat"}'], 'Filter, 3 widgets, Boat']);
  expect(await page.locator('.nk-fc__tile').count()).toBe(8);
  await page.locator(thing('project:sails')).click();
  await page.locator(thing('project:crew')).click({ delay: 450 });
  expect(await heard()).toEqual(['chose {"projects":["sails"]}', 'chose {"projects":["sails","crew"]}']);
  // From two on, every tap adds one or takes one away, and each has an outline of its own.
  await page.locator(thing('project:engine')).click();
  await page.locator(thing('project:sails')).click();
  expect(await heard()).toEqual(['chose {"projects":["sails","crew","engine"]}', 'chose {"projects":["crew","engine"]}']);
  expect(await page.locator('.nk-fc__tile--own').count()).toBe(2);
  await page.locator(thing('project:crew')).click();
  await page.locator(thing('project:logbook')).click({ modifiers: ['Shift'] });
  await page.locator('.nk-fp__clear').click();
  expect(await heard()).toEqual(['chose {"projects":["engine"]}', 'chose {"projects":["engine","logbook"]}', 'chose {}']);
  // A tap on what is chosen takes it away again.
  await page.locator(thing('group:house')).click();
  await page.locator(thing('group:house')).click();
  expect(await heard()).toEqual(['chose {"group":"house"}', 'chose {}']);
});

test('a tap beside it, a pull down and a second tap close it, and nothing else happens', async () => {
  await show();
  for (const closes of [
    () => page.getByText('Something else').click(),
    () => page.locator(PILL).click(),
    async () => {
      const [x, y] = await middleOf('.nk-fc__top');
      await page.mouse.move(x + 40, y);
      await page.mouse.down();
      await page.mouse.move(x + 44, y + 90, { steps: 8 });
      await page.mouse.up();
    },
    () => page.keyboard.press('Escape'),
  ]) {
    await page.locator(PILL).click();
    await rests();
    expect([await isOpen(), await heard()]).toEqual([true, ['opened']]);
    await closes();
    await rests();
    expect([await isOpen(), await heard()]).toEqual([false, ['closed']]);
  }
  // Pulled a little and let go, it stays.
  await page.locator(PILL).click();
  await rests();
  const before = await boxOf('.nk-fp__card');
  const [x, y] = await middleOf(PILL);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 30, { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await rests();
  expect([await isOpen(), await boxOf('.nk-fp__card')]).toEqual([true, before]);
});

test('a press on an upper row while the mountain still opens stays in the card, and a press beside it closes it', async () => {
  await show();
  // Where an upper row stands once the card is open.
  await page.locator(PILL).click();
  await rests();
  const [x, y] = await middleOf(thing('group:boat'));
  const [pillX, pillY] = await middleOf(PILL);
  await page.locator(PILL).click();
  await rests();
  // What the page behind hears, and what the last press met.
  await page.evaluate(() => {
    const its = globalThis as unknown as { behind: number; met: string };
    [its.behind, its.met] = [0, ''];
    document.getElementById('picture')!.addEventListener('click', () => void (its.behind += 1), true);
    window.addEventListener(
      'pointerdown',
      (event) => {
        const card = document.querySelector('.nk-fp__card')!;
        its.met = `${getComputedStyle(card).clipPath === 'none' ? 'plain' : 'cut'} ${card.contains(event.target as Node) ? 'in' : 'beside'}`;
      },
      true,
    );
  });
  const met = (): Promise<[number, string]> =>
    page.evaluate(() => {
      const its = globalThis as unknown as { behind: number; met: string };
      return [its.behind, its.met];
    });
  /** A tap on the pill, and at once a real press where that row will stand, before the card is its own shape again. */
  const presses = async (atX: number, atY: number): Promise<void> => {
    await page.mouse.click(pillX, pillY);
    await page.evaluate(() => void ((globalThis as unknown as { behind: number }).behind = 0));
    await page.mouse.move(atX, atY);
    await page.mouse.down();
    await page.mouse.up();
  };
  await heard();
  await presses(x, y);
  await rests();
  expect(await met()).toEqual([0, 'cut beside']);
  expect([await isOpen(), await heard(), await said()]).toEqual([true, ['opened'], 'Filter, 24 widgets']);
  // The same moment, a press beside the card.
  await page.locator(PILL).click();
  await rests();
  await heard();
  await presses(20, 300);
  await rests();
  expect(await met()).toEqual([0, 'cut beside']);
  expect([await isOpen(), await heard()]).toEqual([false, ['opened', 'closed']]);
});

test('for something new the page goes to its top, and without a filter back to where it was', async () => {
  await show();
  await scrollTo(900);
  await rests();
  await scrollTo(880);
  await rests();
  await page.locator(PILL).click();
  await rests();
  await page.locator(thing('kind:web')).click();
  await rests();
  expect(await scrolled()).toBe(0);
  await page.locator(thing('kind:code')).click();
  await rests();
  expect(await scrolled()).toBe(0);
  await page.locator('.nk-fp__clear').click();
  await rests();
  expect(await scrolled()).toBe(880);
  expect(await fallen()).toBe(0);
});

test('the keyboard goes through each row with the arrows, and from row to row with Tab', async () => {
  await show({ value: { projects: ['greenhouse'] } });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await rests();
  const goes = async (...keys: string[]): Promise<(string | undefined)[]> => {
    const all: (string | undefined)[] = [];
    for (const key of keys) {
      await page.keyboard.press(key);
      all.push(await focused());
    }
    return all;
  };
  // Opening puts it on what is chosen.
  expect(await focused()).toBe('project:greenhouse');
  expect(await goes('ArrowRight', 'End', 'ArrowRight', 'Home')).toEqual(['project:garden-design', 'project:garden-design', 'project:garden-design', 'project:sails']);
  expect(await goes('Tab', 'ArrowRight', 'ArrowRight')).toEqual(['kind:', 'kind:machines', 'kind:code']);
  await heard();
  await page.keyboard.press('Enter');
  expect(await heard()).toEqual(['chose {"kind":"code","projects":["greenhouse"]}']);
  expect(await goes('Tab', 'Tab')).toEqual(['nk-fp__press', 'nk-fp__clear']);
  expect(await goes('Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab')).toEqual(['nk-fp__press', 'kind:code', 'project:sails', 'nk-fc__look']);
  await page.keyboard.press('Escape');
  await rests();
  expect([await isOpen(), await focused()]).toEqual([false, 'nk-fp__press']);
});

test('whoever types finds a project, and Enter takes the first one', async () => {
  for (const [width, height] of [[443, 860], [1280, 800]] as const) {
    await show({}, width, height);
    // Somewhere else on the page a letter means nothing.
    await page.keyboard.type('g');
    expect(await isOpen()).toBe(false);
    await page.locator(PILL).focus();
    await page.keyboard.type('gre');
    await rests();
    expect(await page.locator('[data-part="find"]').inputValue()).toBe('gre');
    await page.keyboard.press('Enter');
    expect([await isOpen(), await heard()]).toEqual([true, ['opened', 'chose {"projects":["greenhouse"]}']]);
    // Escape first ends the search, and then closes.
    await page.keyboard.type('xy');
    if (width < 620) expect(await page.locator('.nk-fc__nobody').innerText()).toBe('No project is called that');
    await page.keyboard.press('Escape');
    expect(await isOpen()).toBe(true);
    expect(await page.locator('.nk-fc__tile').count()).toBeGreaterThan(5);
    await page.keyboard.press('Escape');
    expect(await isOpen()).toBe(false);
  }
});

test('it has room for everything: small and large pages, no kinds, no groups, one project and many', async () => {
  const cases: [string, Partial<Shown>, number, number, string?][] = [
    ['320', { value: { projects: ['beekeepingassociation'], kind: 'security' } }, 320, 640],
    ['a phone on its side', { value: { kind: 'web' } }, 860, 360],
    ['no kinds', { hasKinds: false }, 443, 860],
    ['no groups', { hasGroups: false }, 443, 860],
    ['no groups on a wide page', { hasGroups: false }, 1280, 800],
    ['no projects', { projects: 0 }, 443, 860],
    ['one project', { projects: 1 }, 443, 860],
    ['from right to left', { value: { group: 'house' } }, 443, 860, 'rtl'],
    ['from right to left on a wide page', {}, 1280, 800, 'rtl'],
  ];
  for (const [name, what, width, height, dir] of cases) {
    await show(what, width, height, dir);
    expect([name, await watch(() => page.locator(PILL).click())]).toEqual([name, []]);
    await rests();
    const faults = await page.evaluate(() => {
      const all: string[] = [];
      const card = document.querySelector('.nk-fp__card')!;
      const [home, page] = [card.getBoundingClientRect(), document.querySelector('main')!.getBoundingClientRect()];
      if (home.top < page.top || home.left < page.left || home.right > page.right) all.push('the card leaves the page');
      if (document.querySelector('main')!.scrollWidth > document.querySelector('main')!.clientWidth) all.push('the page scrolls to the side');
      const rows = document.querySelector('.nk-fc__rows')!;
      if (rows.scrollWidth > rows.clientWidth + 8) all.push('the card scrolls to the side');
      const names = document.querySelector('.nk-fc__names')?.getBoundingClientRect();
      for (const one of document.querySelectorAll<HTMLElement>('.nk-fc [data-pick]')) {
        const its = one.getBoundingClientRect();
        const inNames = one.matches('.nk-fc__top *');
        if (!inNames && (its.left < home.left - 1 || its.right > home.right + 1)) all.push(`${one.dataset['pick']} leaves the card`);
        if (names && inNames && its.height > names.height) all.push('a name is higher than its row');
      }
      const [chosen, inView] = [document.querySelector('.nk-fc__kind--on')?.getBoundingClientRect(), rows.getBoundingClientRect()];
      if (chosen && (chosen.top < inView.top || chosen.bottom > inView.bottom)) all.push('what is chosen is out of view');
      const [pill, press] = [document.querySelector('.nk-fs')!.getBoundingClientRect(), document.querySelector('.nk-fp__press')!.getBoundingClientRect()];
      if (Math.abs(pill.left - press.left) > 1 || pill.width > page.width - 32 + 1) all.push(`the pill is ${pill.width} wide`);
      return all;
    });
    expect([name, faults]).toEqual([name, []]);
  }
});

test('turning the phone while it is open keeps it open and in its place', async () => {
  await show({ value: { group: 'garden' } });
  await page.locator(PILL).click();
  await rests();
  await page.setViewportSize({ width: 860, height: 443 });
  await rests();
  const its = await boxOf('.nk-fp__card');
  expect([await isOpen(), its.left, its.right, 443 - its.bottom, its.top >= 12]).toEqual([true, 20, 840, 20, true]);
});

test('it works the same when the window itself scrolls', async () => {
  await show({ isWindow: true });
  const at = (): Promise<number> => page.evaluate(() => Math.round(window.scrollY));
  const goTo = (top: number): Promise<void> =>
    page.evaluate((to) => {
      document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      window.scrollTo({ top: to, behavior: 'instant' });
    }, top);
  expect(await boxOf('.nk-fp__stage')).toEqual({ left: 0, right: 443, top: 0, bottom: 860 });
  await goTo(500);
  await rests();
  expect([await fallen(), (await boxOf('.nk-fp__stage')).bottom]).toEqual([110, 860]);
  await goTo(490);
  await rests();
  expect(await fallen()).toBe(0);
  await page.locator(PILL).click();
  await rests();
  await page.locator(thing('kind:web')).click();
  await page.waitForTimeout(700);
  expect(await at()).toBe(0);
  await page.locator('.nk-fp__clear').click();
  await page.waitForTimeout(700);
  expect(await at()).toBe(490);
  // The end of the page is its end.
  await goTo(99_999);
  expect(await page.evaluate(() => Math.round(document.documentElement.scrollHeight - window.scrollY - window.innerHeight))).toBe(0);
});

test('a keyboard on the screen lifts it, and it goes back down after that', async () => {
  await show();
  await page.locator(PILL).click();
  await rests();
  const keyboard = (high: number): Promise<void> =>
    page.evaluate((less) => {
      const seen = window.visualViewport!;
      Object.defineProperty(seen, 'height', { configurable: true, get: () => window.innerHeight - less });
      seen.dispatchEvent(new Event('resize'));
    }, high);
  await keyboard(420);
  await rests();
  const its = await boxOf('.nk-fp__card');
  expect([its.bottom, its.top >= 12]).toEqual([860 - 420 - 16, true]);
  await keyboard(0);
  await rests();
  expect((await boxOf('.nk-fp__card')).bottom).toBe(844);
  await page.evaluate(() => delete (window.visualViewport as unknown as Record<string, unknown>)['height']);
});
