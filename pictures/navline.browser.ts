// The frame of an app, with its projects on a line: where it stands, what a mouse, a finger and the keyboard do, and what a narrow window changes. The
// tests of the Android package say the same about the one there. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Room, Shown } from './navline';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('navline.tsx', [], { hasTouch: true })));
afterAll(() => close());

type OnPage = { show: (what: object, isNew: boolean) => Promise<void>; heard: () => string[]; rooms: () => Room[] };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
/** Draws it from the beginning, and waits until nothing moves any more. */
async function show(what: Shown = {}, width = 1280, height = 800, dir = 'ltr'): Promise<void> {
  await page.mouse.move(width - 1, height - 1);
  await page.setViewportSize({ width, height });
  await page.evaluate((way) => void (document.documentElement.dir = way), dir);
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), what);
  await rests();
  await heard();
}
/** Something on the same line is different now. */
const change = (what: Shown): Promise<void> => page.evaluate((one) => (globalThis as unknown as OnPage).show(one, false), what);
/** The line, its signs, the names, and the page beside it stand still. */
const rests = (): Promise<unknown> =>
  page.evaluate(async () => {
    const look = (): string =>
      [...document.querySelectorAll<HTMLElement>('.nk-nl__edge, .nk-nl__signs *, .nk-nn, .nk-nl__all, .nk-np')].map((one) => `${one.getAttribute('d')}${one.style.cssText}`).join('') +
      document.querySelectorAll('.nk-np__page').length;
    for (let still = 0, before = ''; still < 6; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = look();
      still = now === before ? still + 1 : 0;
      before = now;
    }
  });

/** The pieces of the line, each from point to point. */
const pieces = (): Promise<[number, number][][]> =>
  page.evaluate(() =>
    document
      .querySelector('.nk-nl__edge')!
      .getAttribute('d')!
      .split('M')
      .slice(1)
      .map((one) => one.split('L').map((point) => point.split(' ').map(Number) as [number, number])),
  );
/** Where the tip of the peak is, and its two feet. It is the only point that is not on the line. */
const peak = async () => {
  const all = await pieces();
  const along = all[0]![0]![0] === all[0]![1]![0] ? 0 : 1;
  const its = all.find((one) => one.some((point) => point[along] !== one[0]![along]))!;
  const at = its.findIndex((point) => point[along] !== its[0]![along]);
  return { tip: its[at], feet: [its[at - 1], its[at + 1]] };
};
const tip = async () => (await peak()).tip;
/** How far the page begins from the left. */
const pageAt = (): Promise<number> => page.evaluate(() => document.querySelector('.nk-np')!.getBoundingClientRect().left);
const sign = (name: string) => page.locator('.nk-nl__signs').getByRole('button', { name: new RegExp(`^${name}`) });
const middleOf = async (name: string) => {
  const { x, y } = (await sign(name).boundingBox())!;
  return { x: x + 24, y: y + 24 };
};
/** All that stands on the line, in its order. */
const names = (): Promise<string[]> => page.locator('.nk-nl__signs > li:not([inert]) .nk-nl-stop').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!.split(',')[0]!));
const areOut = (): Promise<boolean> => page.locator('.nk-nl--out').count().then((many) => many > 0);
/** The list with all projects is there, and what stands in it: the name, and the organization when it is not clear by itself. */
const areAll = (): Promise<boolean> => page.locator('.nk-nl__all:not([inert])').count().then((many) => many > 0);
const rows = (): Promise<string[]> => page.locator('.nk-na__row').evaluateAll((all) => all.map((one) => [...one.querySelectorAll('.nk-na__name, small')].map((words) => words.textContent).join(' ')));
const row = (name: string) => page.locator('.nk-na').getByRole('button', { name: new RegExp(`^${name}`) });
/** Every x that one sees. */
const crosses = (): Promise<string[]> => page.locator('.nk-nx').evaluateAll((all) => all.filter((one) => getComputedStyle(one).opacity === '1').map((one) => one.getAttribute('aria-label')!));
const focused = (): Promise<string | undefined> => page.evaluate(() => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').split(',')[0]);
const press = async (...keys: string[]): Promise<void> => {
  for (const key of keys) await page.keyboard.press(key);
};

test('the line goes in a peak at the open project, and has a gap for every other sign', async () => {
  await show();
  expect(await peak()).toEqual({ tip: [71.5, 84], feet: [[44.5, 60], [44.5, 108]] });
  expect(await names()).toEqual(['Nockerl', 'Greenhouse', 'Watering', 'Voice', 'Weather', 'Pond', 'Kitchen', 'Sails', 'Seeds', 'Inbox', 'Tasks', 'Files', 'Cluster', 'Settings']);
  const drawn = (await pieces()).flatMap((one) => one.slice(1).map((to, i) => [one[i]!, to] as const));
  const isThere = (y: number): boolean => drawn.some(([from, to]) => from[0] === 44.5 && to[0] === 44.5 && from[1] <= y && to[1] >= y);
  for (const name of (await names()).filter((one) => one !== 'Greenhouse')) expect([name, isThere((await middleOf(name)).y)]).toEqual([name, false]);
  expect([0, 156, 500, 799].map(isThere)).toEqual([true, true, true, true]);
  expect(await pageAt()).toBe(76);
});

test('a click opens a page. The peak is on its way at once, and the old page goes before the new one comes', async () => {
  await show();
  const seen = await page.evaluate(async () => {
    const pages = (): string[] => [...document.querySelectorAll<HTMLElement>('.nk-np__page')].map((one) => `${one.textContent} ${Number(getComputedStyle(one).opacity) > 0}`);
    const line = (): string => document.querySelector('.nk-nl__edge')!.getAttribute('d')!;
    const before = line();
    document.querySelector<HTMLElement>('.nk-nl-stop[aria-label^="Watering"]')!.click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return { hasMoved: line() !== before, pages: pages() };
  });
  expect(seen).toEqual({ hasMoved: true, pages: ['Page of greenhouse true', 'Page of watering false'] });
  await rests();
  expect([await tip(), await heard(), await page.locator('.nk-np__page').allTextContents()]).toEqual([[71.5, 132], ['opens watering'], ['Page of watering']]);
});

test('when the app does not open it, the peak goes back', async () => {
  await show({ deaf: true });
  await sign('Seeds').click();
  await rests();
  expect([await heard(), await tip()]).toEqual([['opens seeds'], [71.5, 84]]);
});

test('the names come beside the page with a click on the line, and go with one on its peak, or on the line itself', async () => {
  await show();
  await page.mouse.click(44, 500);
  await rests();
  expect([await heard(), await areOut(), await pageAt(), await tip()]).toEqual([['out'], true, 400, [395.5, 84]]);
  // The whole row leads there, and the names stay for the next one.
  await page.mouse.click(300, 132);
  await rests();
  expect([await heard(), await areOut(), await tip()]).toEqual([['opens watering'], true, [395.5, 132]]);
  await page.mouse.click(385, 132);
  await rests();
  expect([await heard(), await areOut(), await pageAt()]).toEqual([['in'], false, 76]);
  // A second click at the same place takes the first one back.
  for (const [x, says] of [[44, 'out'], [44, 'in'], [44, 'out'], [366, 'in']] as const) {
    await page.mouse.click(x, 500);
    await rests();
    expect(await heard()).toEqual([says]);
  }
});

test('in a window that is wide enough for both, they stand there from the beginning, unless the app remembers something else', async () => {
  const both = async (what: Shown, width: number): Promise<unknown[]> => {
    await show(what, width);
    return [await areOut(), await pageAt()];
  };
  expect(await both({}, 1439)).toEqual([false, 76]);
  expect(await both({}, 1440)).toEqual([true, 400]);
  expect(await both({ defaultOut: false }, 1680)).toEqual([false, 76]);
  expect(await both({ defaultOut: true }, 1000)).toEqual([true, 400]);
  // There is no room beside them, so nobody gets them without asking.
  expect(await both({ defaultOut: true }, 999)).toEqual([false, 76]);
});

test('in a narrower window they lie above the page, and go as soon as somebody does something else', async () => {
  const opens = async (): Promise<void> => {
    await page.mouse.click(44, 500);
    await rests();
    expect([await areOut(), await pageAt()]).toEqual([true, 76]);
  };
  await show({}, 850);
  await opens();
  await page.mouse.click(700, 500);
  await rests();
  expect([await areOut(), await heard()]).toEqual([false, []]);
  await opens();
  await press('Escape');
  await rests();
  expect(await areOut()).toBe(false);
  await opens();
  await page.mouse.click(200, 132);
  await rests();
  expect([await areOut(), await heard()]).toEqual([false, ['opens watering']]);
  await opens();
  await page.setViewportSize({ width: 840, height: 800 });
  await rests();
  expect(await areOut()).toBe(false);
});

test('a window that gets narrower takes the names away, and a wide one brings them back', async () => {
  await show({ defaultOut: true });
  await page.setViewportSize({ width: 850, height: 800 });
  await rests();
  expect([await areOut(), await pageAt()]).toEqual([false, 76]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await rests();
  expect([await areOut(), await pageAt(), await heard()]).toEqual([true, 400, []]);
});

test('everything beside the line belongs to the page', async () => {
  await show();
  for (const [x, y] of [[80, 400], [77, 84]] as const) await page.mouse.click(x, y);
  expect(await heard()).toEqual(['clicks on greenhouse', 'clicks on greenhouse']);
});

test('Tab comes to the open one, the arrows go along the line, and the next Tab leads to the page', async () => {
  await show();
  await press('Tab');
  expect(await focused()).toBe('Greenhouse');
  const way: (string | undefined)[] = [];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'ArrowDown', 'Home', 'ArrowUp']) {
    await press(key);
    way.push(await focused());
  }
  expect(way).toEqual(['Watering', 'Voice', 'Watering', 'Settings', 'Settings', 'Nockerl', 'Nockerl']);
  await press('ArrowRight');
  await rests();
  expect([await areOut(), await focused()]).toEqual([true, 'Nockerl']);
  await press('ArrowLeft');
  await rests();
  expect(await areOut()).toBe(false);
  await press('ArrowDown', 'ArrowDown', 'Enter');
  await rests();
  expect([await heard(), await focused()]).toEqual([['out', 'in', 'opens watering'], 'Watering']);
  await press('Tab');
  expect(await focused()).toBe('Page of watering');
  await press('Shift+Tab');
  expect(await focused()).toBe('Watering');
});

test('from right to left the line stands at the right, and its arrows lead there', async () => {
  await show({}, 1280, 800, 'rtl');
  expect([await tip(), await pageAt(), (await middleOf('Watering')).x]).toEqual([[1208.5, 84], 0, 1236]);
  await press('Tab', 'ArrowLeft');
  await rests();
  expect([await areOut(), await tip()]).toEqual([true, [884.5, 84]]);
  await press('ArrowRight');
  await rests();
  expect(await areOut()).toBe(false);
});

test('with too little room some stand behind the dots, and those say what waits there', async () => {
  await show({}, 1280, 500);
  // Whoever sleeps goes first, and the open one stays.
  expect(await names()).toEqual(['Greenhouse', 'Watering', 'Voice', 'Pond', 'More projects', 'Inbox', 'Tasks', 'Files', 'Cluster', 'Settings']);
  // They stand above the projects of the open organization.
  await sign('More projects').click();
  await rests();
  expect([await rows(), (await tip())![1]]).toEqual([['Weather Garden', 'Kitchen House', 'Sails Boat', 'Seeds Garden', 'Compost', 'Bees', 'Tools', 'Shop', 'Greenhouse', 'Watering', 'Pond'], (await middleOf('More projects')).y]);
  await row('Seeds').click();
  await rests();
  expect([await heard(), await areAll(), await names()]).toEqual([['opens seeds'], false, ['Greenhouse', 'Voice', 'Pond', 'Seeds', 'More projects', 'Inbox', 'Tasks', 'Files', 'Cluster', 'Settings']]);
});

test('the plus leads to all projects, and a search finds one in every organization', async () => {
  await show({ adds: true });
  expect((await names()).slice(8, 10)).toEqual(['Seeds', 'Add a project']);
  await sign('Add a project').click();
  await rests();
  // The peak is at the plus now, and the page stays where it is.
  expect([await tip(), await pageAt(), await areAll()]).toEqual([[469.5, 468], 76, true]);
  expect(await rows()).toEqual(['Compost', 'Bees', 'Tools', 'Shop', 'Greenhouse', 'Watering', 'Weather', 'Pond', 'Seeds']);
  await page.getByRole('button', { name: 'House', exact: true }).click();
  expect(await rows()).toEqual(['Roof', 'Heating', 'Windows', 'Voice', 'Kitchen']);
  await page.getByRole('searchbox').fill('in');
  // Whoever begins with it comes first, also among those that are on the line.
  expect(await rows()).toEqual(['Heating House', 'Windows House', 'Engine Boat', 'Inbox', 'Watering Garden', 'Settings']);
  expect(await page.locator('[aria-pressed="true"]').count()).toBe(0);
  await page.getByRole('searchbox').fill('eng');
  await press('Enter');
  await rests();
  expect([await heard(), await areAll(), await focused(), (await names())[9]]).toEqual([['adds engine'], false, 'Engine', 'Engine']);
  expect(await page.locator('.nk-np__page').allTextContents()).toEqual(['Page of engine']);
});

test('whoever has a mouse can write there at once. A finger would get a keyboard that hides half of the list', async () => {
  await show({ adds: true });
  await sign('Add a project').click();
  await rests();
  expect(await focused()).toBe('Add a project');
  const desk = await open('navline.tsx');
  try {
    await desk.page.evaluate((one) => (globalThis as unknown as OnPage).show(one, true), { adds: true });
    await desk.page.getByRole('button', { name: 'Add a project' }).click();
    await desk.page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Find a project', undefined, { timeout: 2000 });
  } finally {
    await desk.close();
  }
});

test('in that list the arrows go through the rows, and Escape goes one step back', async () => {
  await show({ adds: true, defaultOut: true });
  await sign('Add a project').focus();
  await press('Enter');
  await rests();
  // The names have gone, but not the room that the page has left for them.
  expect([await areAll(), await areOut(), await pageAt(), await focused()]).toEqual([true, false, 400, 'Find a project']);
  await press('ArrowDown', 'ArrowDown');
  expect(await focused()).toBe('Bees');
  await press('ArrowUp', 'ArrowUp');
  expect(await focused()).toBe('Find a project');
  // Held down a little too long, it is still one step.
  for (let n = 0; n < 4; n++) await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
  await rests();
  expect([await areAll(), await areOut(), await focused(), await tip()]).toEqual([false, true, 'Add a project', [395.5, 84]]);
  await press('Escape');
  await rests();
  expect([await areOut(), await focused(), await heard()]).toEqual([false, 'Add a project', ['in']]);
  // A click beside it closes only the list, too.
  await sign('Add a project').click();
  await rests();
  await page.mouse.click(900, 400);
  await rests();
  expect([await areAll(), await heard()]).toEqual([false, []]);
});

/** The key of the app for that list. */
const asks = async (): Promise<void> => {
  await press('Alt+t');
  await rests();
};

test('an app can open that list with a key of its own. Then the keyboard is in the search, and with Escape it is where it was', async () => {
  await show({ adds: true, asks: true });
  await page.getByLabel('Message').focus();
  await asks();
  // All as after a click on the plus, and the app hears nothing new.
  expect([await areAll(), await focused(), await tip(), await pageAt(), await heard()]).toEqual([true, 'Find a project', [469.5, 468], 76, []]);
  await press('Escape');
  await rests();
  expect([await areAll(), await focused(), await heard()]).toEqual([false, 'Message', ['not adding']]);
  // The same key closes it, too, and so does a click beside it.
  await asks();
  await asks();
  expect([await areAll(), await focused(), await heard()]).toEqual([false, 'Message', []]);
  await asks();
  await page.mouse.click(900, 300);
  await rests();
  expect([await areAll(), await focused(), await heard()]).toEqual([false, 'Message', ['not adding']]);
});

test('whoever chooses a project there is at that one, and the app hears when the list goes', async () => {
  await show({ adds: true, asks: true });
  await page.getByLabel('Message').focus();
  await asks();
  await page.getByRole('searchbox').fill('eng');
  await press('Enter');
  await rests();
  expect([await areAll(), await focused(), await heard()]).toEqual([false, 'Engine', ['adds engine', 'not adding']]);
  // The plus still does the same, and the keyboard comes back to it.
  await sign('Add a project').focus();
  await press('Enter');
  await rests();
  expect([await areAll(), await focused(), await heard()]).toEqual([true, 'Find a project', ['adding']]);
  await press('Escape');
  await rests();
  expect([await areAll(), await focused(), await heard()]).toEqual([false, 'Add a project', ['not adding']]);
  // In a window that gets narrower it goes, and the app knows that.
  await asks();
  await page.setViewportSize({ width: 1100, height: 800 });
  await rests();
  expect([await areAll(), await heard()]).toEqual([false, ['not adding']]);
});

test('it can be there from the beginning, and without a plus there is no such list', async () => {
  await show({ adds: true, asks: 'at once' });
  expect([await areAll(), await heard()]).toEqual([true, []]);
  await show({ asks: 'at once' });
  expect(await areAll()).toBe(false);
  await press('Alt+t', 'Alt+t');
  await rests();
  expect([await areAll(), await heard()]).toEqual([false, []]);
});

test('with the names, the open one has an x, and so has the one at the mouse', async () => {
  await show({ closes: true });
  expect(await crosses()).toEqual([]);
  await page.mouse.click(44, 500);
  await page.mouse.move(1000, 700);
  await rests();
  expect(await crosses()).toEqual(['Close Greenhouse']);
  await page.mouse.move(200, 228);
  await page.waitForTimeout(300);
  expect(await crosses()).toEqual(['Close Greenhouse', 'Close Weather']);
  const { x, y, width, height } = (await page.getByRole('button', { name: 'Close Weather' }).boundingBox())!;
  expect([x, y, width, height]).toEqual([318, 206, 44, 44]);
  await page.mouse.click(x + 22, y + 22);
  await rests();
  expect([await heard(), (await names()).slice(1, 6)]).toEqual([['out', 'closes weather'], ['Greenhouse', 'Watering', 'Voice', 'Pond', 'Kitchen']]);
  // A finger there means the row, because it sees no x.
  await page.touchscreen.tap(x + 22, 324);
  await rests();
  expect(await heard()).toEqual(['opens sails']);
  await sign('Greenhouse').click();
  // The app opens another one in place of the open one, and the keyboard is there.
  await sign('Greenhouse').focus();
  await press('Tab');
  expect(await focused()).toBe('Close Greenhouse');
  await press('Enter');
  await rests();
  expect([await heard(), await focused(), await tip()]).toEqual([['opens greenhouse', 'closes greenhouse'], 'Watering', [395.5, 84]]);
});

test('the Delete key takes a project off the line, but never the last one, and no place', async () => {
  await show({ closes: true, only: ['greenhouse', 'watering', 'pond'] });
  await sign('Watering').focus();
  await press('Delete');
  await rests();
  expect([await heard(), await focused()]).toEqual([['closes watering'], 'Greenhouse']);
  await sign('Inbox').focus();
  await press('Delete');
  await sign('Greenhouse').focus();
  await press('Backspace');
  await rests();
  expect([await heard(), await focused()]).toEqual([['closes greenhouse'], 'Pond']);
  await press('Delete');
  await page.mouse.click(44, 500);
  await rests();
  expect([await heard(), await page.locator('.nk-nx').count()]).toEqual([['out'], 0]);
});

test('on a phone the line lies across the top, and the dots lead to all names', async () => {
  const name = (one: string) => page.locator('.nk-nn--list').getByRole('button', { name: new RegExp(`^${one}`) });
  await show({}, 411);
  expect(await names()).toEqual(['Greenhouse', 'Watering', 'Voice', 'Weather', 'Pond', 'Kitchen', 'Seeds', 'All names']);
  const [at, box] = [await tip(), (await page.locator('.nk-np').boundingBox())!];
  expect([at, box.x, box.y, box.width]).toEqual([[30, 81.5], 0, 54, 411]);
  expect(await name('Sails').count()).toBe(0);
  await sign('All names').tap();
  await rests();
  expect(await page.locator('.nk-nn__list .nk-nn__who > b').allTextContents()).toEqual(['Greenhouse', 'Watering', 'Voice', 'Weather', 'Pond', 'Kitchen', 'Sails', 'Seeds']);
  await name('Sails').tap();
  await rests();
  expect([await heard(), await areOut(), await names()]).toEqual([['opens sails'], false, ['Greenhouse', 'Watering', 'Voice', 'Pond', 'Kitchen', 'Sails', 'Seeds', 'All names']]);
  await sign('All names').tap();
  await rests();
  await page.touchscreen.tap(200, 700);
  await rests();
  expect([await heard(), await areOut()]).toEqual([[], false]);
});

test('there, the plus is the last of the names, and all projects take nearly the whole window', async () => {
  const list = page.locator('.nk-nn--list');
  await show({ adds: true, closes: true }, 411);
  await sign('All names').tap();
  await rests();
  expect(await crosses()).toEqual(['Close Greenhouse']);
  await list.getByRole('button', { name: 'Add a project' }).tap();
  await rests();
  expect([await areAll(), await areOut(), (await pieces())[0]![0]]).toEqual([true, false, [0, 752.5]]);
  expect(await rows()).toEqual(['Compost', 'Bees', 'Tools', 'Shop', 'Greenhouse', 'Watering', 'Weather', 'Pond', 'Seeds']);
  await page.touchscreen.tap(200, 780);
  await rests();
  expect([await areAll(), await areOut()]).toEqual([false, true]);
  await list.getByRole('button', { name: 'Add a project' }).tap();
  await rests();
  await row('Bees').tap();
  await rests();
  expect([await heard(), await areAll(), await areOut(), (await names()).includes('Bees')]).toEqual([['adds bees'], false, false, true]);
  await sign('All names').tap();
  await rests();
  await page.getByRole('button', { name: 'Close Bees' }).tap();
  await rests();
  expect([await heard(), await areOut()]).toEqual([['closes bees'], true]);
});

test('there, an app opens all projects right from the page, or from the names, and Escape leads back to that', async () => {
  await show({ adds: true, asks: true }, 411);
  await page.getByLabel('Message').focus();
  await asks();
  expect([await areAll(), await focused(), (await pieces())[0]![0]]).toEqual([true, 'Find a project', [0, 752.5]]);
  await press('Escape');
  await rests();
  expect([await areAll(), await areOut(), await focused(), (await pieces())[0]![0]]).toEqual([false, false, 'Message', [0, 54.5]]);
  await sign('All names').tap();
  await rests();
  await asks();
  await press('Escape');
  await rests();
  expect([await areAll(), await areOut(), await heard()]).toEqual([false, true, ['not adding', 'not adding']]);
});

test('there, the keyboard goes along with the names, and comes back', async () => {
  await show({}, 411);
  await press('Tab', 'ArrowRight');
  expect(await focused()).toBe('Watering');
  await press('ArrowDown');
  await rests();
  expect([await areOut(), await focused()]).toEqual([true, 'Greenhouse']);
  await press('ArrowDown', 'ArrowDown');
  expect(await focused()).toBe('Voice');
  await press('Home', 'ArrowUp');
  await rests();
  expect([await areOut(), await focused()]).toEqual([false, 'Greenhouse']);
});

test('one that comes grows where it belongs, and one that goes is still there for a moment', async () => {
  await show({ only: ['greenhouse', 'watering', 'pond'] });
  await change({ only: ['greenhouse', 'watering', 'weather', 'pond'] });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await page.locator('[data-sign="weather"]').evaluate((one) => Number(one.style.opacity) < 0.9)).toBe(true);
  await rests();
  expect([(await middleOf('Weather')).y, (await middleOf('Pond')).y]).toEqual([180, 228]);
  await change({ only: ['greenhouse', 'watering', 'pond'] });
  expect(await page.locator('[data-sign="weather"][inert]').count()).toBe(1);
  await rests();
  expect([await page.locator('[data-sign="weather"]').count(), (await middleOf('Pond')).y]).toEqual([0, 180]);
});

test('a sign has a name below the mouse, and none when that stands beside it', async () => {
  await show();
  await sign('Weather').hover();
  const words = page.getByRole('tooltip');
  await words.waitFor();
  const [at, its] = [await middleOf('Weather'), (await words.boundingBox())!];
  expect([await words.textContent(), its.x > at.x + 20, Math.round(its.y + its.height / 2)]).toEqual(['Weather', true, 228]);
  await page.mouse.click(44, 500);
  await rests();
  await sign('Weather').hover();
  await page.waitForTimeout(500);
  expect(await words.count()).toBe(0);
});

test('what is at the mouse is larger, and its neighbors a little', async () => {
  await show();
  await sign('Weather').hover();
  await rests();
  const large = (name: string): Promise<string> => sign(name).locator('.nk-ns').evaluate((one) => one.style.transform);
  expect([await large('Weather'), await large('Voice'), await large('Pond'), await large('Kitchen')]).toEqual(['scale(1.3)', 'scale(1.075)', 'scale(1.075)', '']);
  await page.mouse.move(800, 400);
  await rests();
  expect(await large('Weather')).toBe('');
});

test('a sign with an address is a link, and a click for a new tab belongs to the browser', async () => {
  await show({ links: true });
  const click = (init: { ctrlKey?: boolean; metaKey?: boolean }): Promise<boolean> =>
    page.evaluate((keys) => {
      const link = document.querySelector<HTMLAnchorElement>('.nk-nl-stop[href="#weather"]')!;
      let wasTaken = false;
      document.addEventListener('click', (event) => {
        wasTaken = event.defaultPrevented;
        event.preventDefault();
      }, { once: true });
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...keys }));
      return wasTaken;
    }, init);
  expect([await click({ ctrlKey: true }), await click({ metaKey: true }), await heard()]).toEqual([false, false, []]);
  expect([await click({}), await heard()]).toEqual([true, ['opens weather']]);
});

test('the open organization has a pencil behind its name, and the words keep their line while it comes and goes', async () => {
  const tops = (): Promise<Record<string, number>> =>
    page.locator('.nk-na__group').evaluateAll((all) => Object.fromEntries(all.map((one) => [one.textContent!, one.getBoundingClientRect().top])));
  await show({ adds: true, edits: true }, 1280, 800);
  await sign('Add a project').click();
  await rests();
  expect(await areAll()).toBe(true);
  const edit = page.getByRole('button', { name: /^Edit / });
  expect(await edit.getAttribute('aria-label')).toBe('Edit Garden');
  const withPencil = await tops();
  // Without the pencil, the words stand exactly where they stood with it.
  await show({ adds: true, edits: false }, 1280, 800);
  await sign('Add a project').click();
  await rests();
  expect(await tops()).toEqual(withPencil);
  expect(await page.getByRole('button', { name: /^Edit / }).count()).toBe(0);
  // The pencil goes with the open organization, and a search puts it away, because none of them is the open one then.
  await show({ adds: true, edits: true }, 1280, 800);
  await sign('Add a project').click();
  await rests();
  await page.getByRole('button', { name: 'House', exact: true }).click();
  await rests();
  expect(await edit.getAttribute('aria-label')).toBe('Edit House');
  await edit.click();
  await rests();
  expect(await heard()).toEqual(['edits House']);
  await page.getByLabel('Find a project').fill('green');
  await rests();
  expect([await page.getByRole('button', { name: /^Edit / }).count(), await page.locator('.nk-na__group[aria-pressed="true"]').count()]).toEqual([0, 0]);
});

test('a screen reader hears in one sentence what goes on, and which page is open', async () => {
  await show();
  const said = await page.locator('.nk-nl__signs .nk-nl-stop').evaluateAll((all) => all.slice(0, 6).map((one) => `${one.getAttribute('aria-label')} ${one.getAttribute('aria-current')}`));
  expect(said).toEqual([
    'Nockerl, all names null',
    'Greenhouse, Garden, works, 2 subagents page',
    'Watering, Garden, works, 3 to read, 1 subagent null',
    'Voice, House, 1 to read, waits for an answer null',
    'Weather, Garden null',
    'Pond, Garden, failed null',
  ]);
  expect(await page.locator('.nk-nl__signs [aria-description]').count()).toBe(0);
});

test('nobody can go to a disabled one', async () => {
  await show({ others: { watering: { disabled: true } } });
  await press('Tab', 'ArrowDown');
  expect(await focused()).toBe('Voice');
  await page.mouse.click(44, 132);
  expect(await heard()).toEqual([]);
});

test('for somebody who wants less motion, everything is there at once', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show();
  const at = await page.evaluate(() => {
    document.querySelector<HTMLElement>('.nk-nl-stop[aria-label^="Watering"]')!.click();
    return new Promise<string>((done) => queueMicrotask(() => done(document.querySelector('.nk-nl__edge')!.getAttribute('d')!)));
  });
  expect(at).toContain('L71.50 132.00');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
});

// The dots stand 30 in front of the edge, and a number begins 19 behind the middle of its sign. So "23" has no room there, and "99+" even less.
test('the number at the last sign of a small window is never cut off', async () => {
  for (const [count, said, dir] of [[3, '3', 'ltr'], [23, '23', 'ltr'], [123, '99+', 'ltr'], [23, '23', 'rtl'], [123, '99+', 'rtl']] as const) {
    await show({ only: ['greenhouse'], others: { inbox: { count } } }, 443, 800, dir);
    const number = page.locator('[data-sign="nockerl:dots"] .nk-ns__count');
    const [left, right] = await number.evaluate((one) => [one.getBoundingClientRect().left, one.getBoundingClientRect().right] as const);
    const [toEdge, toMiddle] = dir === 'ltr' ? [443 - right, left - 413] : [left, 30 - right];
    expect([await number.textContent(), toEdge >= 3.9 && toEdge < 6]).toEqual([said, true]);
    // One with a single digit begins where it does at every other sign.
    expect(count > 9 ? toMiddle < 19 : Math.abs(toMiddle - 19) < 0.1).toBe(true);
  }
});

// The first thing that a chart does is to look how wide it may be. The line looks after everything that is in its page.
test('a page has its room from the first moment on, before the line is there', async () => {
  const windows: [width: number, more?: Shown, dir?: string][] = [[320], [599], [600], [1439], [1440], [999, { defaultOut: true }], [1000, { defaultOut: true }], [1680, { defaultOut: false }], [443, {}, 'rtl'], [1440, {}, 'rtl']];
  for (const [width, more, dir] of windows) {
    await page.evaluate(() => (globalThis as unknown as OnPage).rooms());
    await show(more, width, 800, dir);
    const [first, now] = await page.evaluate(() => {
      const { left, top, width: wide, height } = document.querySelector('.looks')!.getBoundingClientRect();
      return [(globalThis as unknown as OnPage).rooms()[0]!, ['greenhouse', left, top, wide, height] as Room];
    });
    expect([width, more, first]).toEqual([width, more, now]);
  }
}, 15_000);

test('whoever hides it for a moment gets the same line back', async () => {
  /** An app does that while something else has the whole window. What was drawn before is still the same element, and it is there at once. */
  const hide = () =>
    page.evaluate(async () => {
      const whole = document.querySelector<HTMLElement>('.nk-nl')!;
      const look = () => ({
        classes: whole.className,
        edge: document.querySelector('.nk-nl__edge')!.outerHTML,
        thick: getComputedStyle(document.querySelector('.nk-nl__edge')!).strokeWidth,
        signs: [...document.querySelectorAll<HTMLElement>('.nk-nl__signs > li')].map((one) => `${one.dataset['sign']} ${one.style.transform}`),
        page: JSON.stringify(document.querySelector('.nk-np')!.getBoundingClientRect()),
      });
      const [before, signs] = [look(), [...document.querySelectorAll('.nk-nl__signs > li')]];
      whole.parentElement!.style.display = 'none';
      for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
      whole.parentElement!.style.display = '';
      return { before, after: look(), areSame: signs.every((one) => one.isConnected) };
    });
  for (const [what, width] of [[{ open: 'watering' }, 1280], [{ open: 'watering' }, 1680], [{ open: 'watering' }, 443]] as const) {
    await show(what, width);
    const { before, after, areSame } = await hide();
    expect([after, areSame]).toEqual([before, true]);
  }
  // And whatever was open above the page is still open.
  await sign('All names').click();
  await rests();
  expect(await areOut()).toBe(true);
  const { before, after } = await hide();
  expect(after).toEqual(before);
});

test('the three dots turn cyan when the open page stands behind them, across the top and at the side', async () => {
  const colors = (): Promise<{ dots: string; accent: string; count: string | null }> =>
    page.evaluate(() => {
      const dots = document.querySelector<HTMLElement>('[data-sign="nockerl:dots"] .nk-ns')!;
      const edge = document.querySelector<SVGElement>('.nk-nl__edge')!;
      return {
        dots: getComputedStyle(dots).color,
        accent: getComputedStyle(edge).stroke,
        count: dots.querySelector('.nk-ns__count')?.textContent ?? null,
      };
    });
  // Across the top (443 wide): open page is a place behind the dots.
  await show({ open: 'cluster' }, 443, 970);
  const topHidden = await colors();
  expect([topHidden.dots === topHidden.accent, topHidden.count]).toEqual([true, '3']);
  // Open page is on the line: dots are not cyan.
  await show({ open: 'greenhouse' }, 443, 970);
  const topShown = await colors();
  expect(topShown.dots === topShown.accent).toBe(false);
  // At the side on a low screen where places stand behind the dots.
  await show({ open: 'cluster' }, 850, 260);
  const sideHidden = await colors();
  expect(sideHidden.dots === sideHidden.accent).toBe(true);
  await show({ open: 'greenhouse' }, 850, 260);
  const sideShown = await colors();
  expect(sideShown.dots === sideShown.accent).toBe(false);
});

test('at rest nothing is drawn', async () => {
  await show();
  await sign('Watering').click();
  await rests();
  const frames = await page.evaluate(async () => {
    const real = window.requestAnimationFrame;
    let many = 0;
    window.requestAnimationFrame = (run) => {
      many += 1;
      return real.call(window, run);
    };
    await new Promise((done) => setTimeout(done, 300));
    window.requestAnimationFrame = real;
    return many;
  });
  expect(frames).toBe(0);
});
