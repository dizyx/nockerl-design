// What only a browser can tell about what is in the window for a file: how much room it has, where a file begins, and where the keyboard is.
// `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { around, boxOf, drawn, each, focused, give, goes, hold, isOpen, name, near, page, PHONE, press, show, wait, WINDOW, withFiles, type OnPage } from './file-window';

withFiles();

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
  // Somebody unfolds the phone while a file is open.
  await name('notes/pump.md').click();
  await page.setViewportSize({ width: 852, height: 883 });
  await page.waitForFunction(() => document.querySelector('.nk-fv__window')!.getBoundingClientRect().x === 24);
  expect([(await drawn()).box, (await boxOf('.nk-fv__head')).height]).toEqual([{ x: 24, y: 24, width: 804, height: 835 }, 73]);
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
  // Nobody is at any of them after a click on its head.
  await name('notes/pump.md').click();
  await page.mouse.click(500, 40);
  await press('Shift+Tab');
  expect(await focused()).toBe('Where it came from, with its ring');
  await press('Escape');
  // With the mouse there is no ring, here and there.
  await name('src/pump.ts').click();
  expect(await focused()).toBe('pump.ts');
  await press('Escape');
  expect(await focused()).toBe('src/pump.ts:60, open the file');
});

test('an app can give the focus to something else when it closes', async () => {
  await show([], '#list button');
  await name('notes/pump.md').click();
  await press('Escape');
  expect(await page.evaluate(() => document.activeElement === document.querySelector('#list button'))).toBe(true);
});

test('from 600 on, a line comes below the head as soon as somebody scrolls. Everything else always has one', async () => {
  const hasLine = (): Promise<boolean> => page.locator('.nk-fv__head').evaluate((one) => one.matches('[data-line]'));
  await show();
  await name('notes/pump.md').click();
  const before = await hasLine();
  await page.locator('.nk-fv__scroll').evaluate((one) => one.scrollTo(0, 20));
  await page.waitForFunction(() => document.querySelector('.nk-fv__head[data-line]'));
  // The next page stands at its beginning.
  await page.locator('.nk-fv .nk-fl').click();
  expect([before, await hasLine()]).toEqual([false, false]);
  await press('Escape');
  await name('src/pump.ts').click();
  expect(await hasLine()).toBe(true);
  await press('Escape');
  await page.setViewportSize(PHONE);
  await name('notes/pump.md').click();
  expect(await hasLine()).toBe(true);
});

test('what is in a page can ask for its size at once', async () => {
  await show();
  await name('notes/pump.md').click();
  expect(await page.evaluate(() => (globalThis as unknown as OnPage).called)).toEqual(['720 wide']);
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
  // So long that nothing of the page would be left.
  await page.waitForTimeout(400);
  await page.getByRole('radio', { name: 'Preview' }).click();
  expect(await scrolled('.nk-fv__scroll')).toBe(700);
  await press('Escape');
  await name('src/pump.ts').click();
  await page.locator('.nk-code__scroll').evaluate((one) => one.scrollTo(0, 400));
  await give('src/pump.ts', { kind: 'text', text: await page.evaluate(() => `${(globalThis as unknown as OnPage).code(130)}// The end\n`) });
  expect([await scrolled('.nk-code__scroll'), await page.locator('.nk-code__scroll').innerText()]).toEqual([400, expect.stringContaining('// The end')]);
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

test('a picture that needs a while has something that turns, until it is there', async () => {
  let come = (): void => {};
  await page.route('**/slow.png', async (route) => {
    await new Promise<void>((done) => (come = done));
    await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>' });
  });
  await show();
  await name('pictures/slow.png').click();
  const turns = (): Promise<number> => page.locator('.nk-fv__picture .nk-spin').count();
  expect(await turns()).toBe(1);
  come();
  await page.locator('.nk-fv__picture img[data-loaded]').waitFor();
  expect([await turns(), await page.locator('.nk-fv__folder').innerText()]).toEqual([0, '40 × 30']);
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
