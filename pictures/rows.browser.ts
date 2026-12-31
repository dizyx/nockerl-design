// What only a browser can tell about the rows of a list: where a click lands, how large a button at the end is for a finger, and what is cut off. `bun run pictures:browser`.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { open } from './serve';

interface OnPage {
  heard: string[];
  show: (dir: 'ltr' | 'rtl') => void;
}
let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('rows.tsx', [], { viewport: { width: 500, height: 900 }, reducedMotion: 'reduce' })));
afterAll(() => close());
beforeEach(() => page.evaluate(() => void ((globalThis as unknown as OnPage).heard.length = 0)));

const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard);
const row = (name: string) => page.locator(`.nk-li.${name}`);
const line = (name: string) => page.locator(`.nk-li.${name} > .nk-li__main`);
/** The button at the end of a row. */
const end = (name: string) => page.locator(`.nk-li.${name} .nk-ico`);

test.each(['ltr', 'rtl'] as const)('every kind of a row is as high as the usual one, and what stands in it begins and ends at the same place: %s', async (dir) => {
  await page.evaluate((to) => (globalThis as unknown as OnPage).show(to), dir);
  const places = await page.evaluate(() =>
    ['opens', 'shows', 'button', 'link', 'menu', 'switch'].map((name) => {
      const at = document.querySelector(`.nk-li.${name}`)!;
      const place = (one: Element | null) => one?.getBoundingClientRect();
      const [all, words, sign] = [place(at)!, place(at.querySelector('.nk-li__text'))!, place(at.querySelector('.nk-li__chev svg, .nk-ico svg'))];
      const isTurned = getComputedStyle(at).direction === 'rtl';
      return { high: all.height, begins: isTurned ? all.right - words.right : words.left - all.left, ends: sign && (isTurned ? sign.left - all.left : all.right - sign.right), wide: sign?.width };
    }),
  );
  expect(new Set(places.map(({ high }) => high)).size).toBe(1);
  expect(new Set(places.map(({ begins }) => begins)).size).toBe(1);
  // What opens out of a row begins with its button. So that one is as large as the row, except for what stands beside it.
  const wide = (name: string): Promise<number> => line(name).evaluate((one) => one.getBoundingClientRect().width / one.parentElement!.getBoundingClientRect().width);
  expect([await wide('shows'), await wide('link'), (await wide('button')) < 1]).toEqual([1, 1, true]);
  // The arrow and the x stand below each other.
  expect(places.filter(({ ends }) => ends !== undefined).map(({ ends, wide }) => [ends, wide])).toEqual(Array(4).fill([16, 18]));
  await page.evaluate(() => (globalThis as unknown as OnPage).show('ltr'));
});

test('all of a row is one target, and a button at its end has 48 for a finger', async () => {
  const hits = await page.evaluate(() =>
    ['opens', 'button', 'link', 'menu'].map((name) => {
      const at = document.querySelector(`.nk-li.${name}`)!;
      const { left, right, top, bottom } = at.getBoundingClientRect();
      const its: [number, number][] = [];
      let others = 0;
      for (let x = Math.round(left); x < right; x++)
        for (let y = Math.round(top); y < bottom; y++) {
          const hit = document.elementFromPoint(x, y);
          if (hit?.closest('.nk-ico') && at.contains(hit)) its.push([x, y]);
          else if (hit?.closest('.nk-li__main') !== at.querySelector('.nk-li__main')) others++;
        }
      const size = (one: 0 | 1): number => (its.length ? Math.max(...its.map((point) => point[one])) - Math.min(...its.map((point) => point[one])) + 1 : 0);
      return { name, others, button: [size(0), size(1)] };
    }),
  );
  expect(hits).toEqual([
    { name: 'opens', others: 0, button: [0, 0] },
    { name: 'button', others: 0, button: [48, 48] },
    { name: 'link', others: 0, button: [0, 0] },
    { name: 'menu', others: 0, button: [48, 48] },
  ]);
});

test('a click on a badge is one on its row, and one on the button is none', async () => {
  await page.locator('.nk-li.opens .nk-badge').click({ force: true });
  await end('button').click();
  await line('button').click();
  await page.locator('.nk-li.switch [role=switch]').click();
  expect(await heard()).toEqual(['opens', 'away', 'button', 'switch']);
});

test('a menu at the end opens, and nothing in it is a click on the row', async () => {
  await end('menu').click();
  const list = page.locator('[role=menu]');
  await list.waitFor();
  // Between its edge and its first entry there is nothing to press.
  const { x, y, width } = (await list.boundingBox())!;
  await page.mouse.click(x + width / 2, y + 2);
  await page.locator('[role=menuitem]').nth(1).click();
  await list.waitFor({ state: 'detached' });
  expect(await heard()).toEqual(['move']);
});

test('a whole row can open a menu', async () => {
  await line('chooses').click();
  expect(await line('chooses').getAttribute('aria-expanded')).toBe('true');
  await page.locator('[role=menuitem]').first().click();
  expect(await heard()).toEqual(['rename']);
});

test('a row that leads to a page opens it in a new tab as well, and a router only hears a plain click', async () => {
  for (const name of ['link', 'router']) {
    const [tab] = await Promise.all([page.context().waitForEvent('page'), line(name).click({ modifiers: ['ControlOrMeta'] })]);
    expect(new URL(tab.url() === 'about:blank' ? await tab.evaluate(() => location.href) : tab.url()).hash).toBe(name === 'link' ? '#pond' : '#shed');
    await tab.close();
  }
  expect(await heard()).toEqual([]);
  await line('router').click();
  expect([await heard(), new URL(page.url()).hash]).toEqual([['router'], '']);
  await line('link').click();
  expect(new URL(page.url()).hash).toBe('#pond');
});

test('what is cut off can be read in full under the mouse, and nothing else', async () => {
  const LONG = 'A name that is much too long for the one row that it has on this card';
  const under = async (name: string): Promise<string | null> => {
    await line(name).hover();
    return line(name).getAttribute('title');
  };
  expect([await under('long'), await under('both'), await under('titled'), await under('opens')]).toEqual([`${LONG}\n${LONG}`, `${LONG}\nSince Monday`, 'Since Monday', null]);
});

test('only a row that does something lights up, and Tab goes past the others', async () => {
  const lightsUp = async (name: string): Promise<boolean> => {
    await page.mouse.move(490, 890);
    const before = await row(name).screenshot({ animations: 'disabled' });
    await line(name).hover();
    return !before.equals(await row(name).screenshot({ animations: 'disabled' }));
  };
  expect([await lightsUp('opens'), await lightsUp('link'), await lightsUp('shows'), await lightsUp('switch')]).toEqual([true, true, false, false]);

  await page.mouse.click(490, 890); // from here, Tab begins at the first one
  const reached: (string | null)[] = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    reached.push(await page.evaluate(() => `${document.activeElement!.closest('.nk-li')?.className.split(' ').at(-1)} ${document.activeElement!.tagName}${document.activeElement!.closest('.nk-li__end') ? ' at the end' : ''}`));
  }
  expect(reached).toEqual(['opens BUTTON', 'button BUTTON', 'button BUTTON at the end', 'link A', 'router A', 'menu BUTTON', 'menu BUTTON at the end', 'switch BUTTON at the end']);
});
