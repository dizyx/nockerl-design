// What only a browser can tell about the head of a page: where its words stand beside the line and below it, that the open one is always in view, and how a
// search takes their place.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Shown } from './page-head';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('page-head.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

type OnPage = { show: (what: Shown) => Promise<void>; opens: (id: string) => void; heard: () => string[]; film: <What>(look: () => What) => Promise<What[]>; holdFonts: () => void; letFonts: () => void };
const heard = (): Promise<string[]> => page.evaluate(() => (globalThis as unknown as OnPage).heard());
async function show(what: Shown, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  await page.evaluate((one) => (globalThis as unknown as OnPage).show(one), what);
  await heard();
}
/** Where the letters of each word are, and the line on which all of them stand. */
const words = (): Promise<{ says: string; left: number; right: number; line: number }[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.nk-pnh__word')].map((word) => {
      const range = document.createRange();
      range.selectNodeContents(word.firstChild!);
      const { left, right } = range.getBoundingClientRect();
      // Something without a height stands on the line of its letters.
      const foot = word.appendChild(document.createElement('span'));
      foot.style.cssText = 'display: inline-block; width: 0; height: 0';
      const line = foot.getBoundingClientRect().bottom;
      foot.remove();
      return { says: word.firstChild!.textContent!, left: Math.round(left), right: Math.round(right), line: Math.round(line) };
    }),
  );
const box = (what: string): Promise<{ left: number; right: number; top: number; bottom: number }> =>
  page.evaluate((one) => {
    const { left, right, top, bottom } = document.querySelector(one)!.getBoundingClientRect();
    return { left, right, top, bottom };
  }, what);
const size = (which: 'on' | 'off'): Promise<string> =>
  page.evaluate((one) => {
    const { fontSize, fontWeight, color } = getComputedStyle(document.querySelector(one === 'on' ? '.nk-pnh__word--on' : '.nk-pnh__word:not(.nk-pnh__word--on)')!);
    return `${fontSize} ${fontWeight} ${color}`;
  }, which);

test('beside the line, the words begin 68 from it, so the peak has its room, and stand 27 above the end of the head', async () => {
  await show({ open: 'pumps' });
  const head = await box('.nk-pgh');
  const all = await words();
  const line = await page.evaluate(() => Number(document.querySelector('.nk-nl__edge')!.getAttribute('d')!.match(/[\d.]+/)![0]));
  expect([head.bottom - head.top, Math.round(all[0]!.left - line), new Set(all.map(({ line: foot }) => foot)).size, head.bottom - all[0]!.line]).toEqual([92, 68, 1, 27]);
  expect(all.slice(2).map(({ left }, i) => left - all[i + 1]!.right).at(-1)).toBeGreaterThan(20);
  expect([await size('on'), await size('off')].map((one) => one.split(' ').slice(0, 2).join(' '))).toEqual(['36px 200', '20px 300']);
});

test('below the line of a phone, they begin at the edge and stand 72 below it', async () => {
  await show({ open: 'pumps' }, 443);
  const head = await box('.nk-pgh');
  const all = await words();
  expect([head.bottom - head.top, all[0]!.left - head.left, all[0]!.line - head.top]).toEqual([84, 20, 72]);
  expect([await size('on'), await size('off')].map((one) => one.split(' ').slice(0, 2).join(' '))).toEqual(['32px 200', '18px 300']);
});

test('without a line, the width of the head itself says which of the two it is', async () => {
  for (const [alone, high] of [[599, 84], [600, 92]] as const) {
    await show({ open: 'pumps', alone });
    const { top, bottom } = await box('.nk-pgh');
    expect([alone, bottom - top]).toEqual([alone, high]);
  }
});

test('the open word is always in view, and the first one is only cut off as long as it is not open', async () => {
  for (const mirrored of [false, true]) {
    await show({ open: 'weather', many: true, mirrored }, 411);
    const row = await box('.nk-pnh__words');
    const seen = async (): Promise<string[]> => (await words()).filter(({ left, right }) => left >= row.left && right <= row.right).map(({ says }) => says);
    expect([mirrored, (await seen()).includes('Weather'), (await seen()).includes('Heating')]).toEqual([mirrored, true, false]);
    for (const [id, says] of [['heating', 'Heating'], ['windows', 'Windows'], ['weather', 'Weather'], ['pumps', 'Pumps']] as const) {
      await page.evaluate((one) => (globalThis as unknown as OnPage).opens(one), id);
      expect([mirrored, says, (await seen()).includes(says)]).toEqual([mirrored, says, true]);
    }
    // A window that gets narrower hides it no less, and the page itself never moves.
    await page.evaluate(() => (globalThis as unknown as OnPage).opens('light'));
    await page.setViewportSize({ width: 340, height: 800 });
    await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn))));
    const narrow = await box('.nk-pnh__words');
    const light = (await words()).find(({ says }) => says === 'Light')!;
    expect([light.left >= narrow.left && light.right <= narrow.right, await page.evaluate(() => scrollX + scrollY)]).toEqual([true, 0]);
  }
});

test('the keys go from word to word, and the open one is where Tab gets', async () => {
  await show({ open: 'heating', many: true }, 411);
  await page.locator('[role=tab][aria-selected=true]').focus();
  for (const key of ['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) await page.keyboard.press(key);
  expect(await heard()).toEqual(['pumps', 'weather', 'heating', 'weather', 'heating']);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement!.id)).toBe('plus');
});

test('a finger has 48 at each word, and nothing between two of them is lost', async () => {
  for (const width of [443, 1440]) {
    await show({ open: 'pumps' }, width);
    const misses = await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('[role=tab]')];
      const boxes = all.map((one) => one.getBoundingClientRect());
      const at = (x: number, y: number): string => document.elementFromPoint(x, y)?.closest('[role=tab]')?.id ?? 'nothing';
      const wrong: string[] = [];
      for (const [i, one] of boxes.entries()) {
        const middle = one.left + one.width / 2;
        let high = 0;
        for (let y = Math.floor(one.top) - 30; y < one.bottom + 30; y++) if (at(middle, y) === all[i]!.id) high++;
        if (high < 48) wrong.push(`${all[i]!.id} ${high}`);
        const next = boxes[i + 1];
        for (let x = one.right; next && x < next.left; x++) if (at(x, one.top + one.height / 2) === 'nothing') wrong.push(`${all[i]!.id} at ${x}`);
      }
      return wrong;
    });
    expect([width, misses]).toEqual([width, []]);
  }
});

test('a title is white, large, and no button, and the way back stands where the first word stood', async () => {
  await show({ open: 'pumps' });
  const first = (await words())[0]!.left;
  const [cyan, white] = [(await size('on')).split(' ').slice(2).join(' '), await page.evaluate(() => getComputedStyle(document.querySelector('.nk-pgh')!).color)];
  await show({ open: 'pumps', title: true });
  expect([(await words()).map(({ says, left }) => [says, Math.abs(left - first) <= 2]), await page.locator('.nk-pgh [role=tab]').count()]).toEqual([[['Pumps', true]], 0]);
  const title = (await size('on')).split(' ').slice(2).join(' ');
  expect([title === cyan, title]).toEqual([false, white]);
  await show({ open: 'pumps', back: 'Pumps' });
  const back = await box('.nk-pnh__back');
  expect(Math.abs(back.left + 4 - first)).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Back to Pumps' }).click();
  expect(await heard()).toEqual(['back']);
});

/** Where everything of a search is, from the beginning of the head. The signs without what a finger has around them. */
const its = () =>
  page.evaluate(() => {
    const head = document.querySelector('.nk-pgh')!.getBoundingClientRect();
    const isMirrored = getComputedStyle(document.querySelector('.nk-pgh')!).direction === 'rtl';
    const at = (what: string): { from: number; to: number; middle: number } => {
      const { left, right, top, bottom } = document.querySelector(what)?.getBoundingClientRect() ?? new DOMRect(-9999);
      const [from, to] = isMirrored ? [head.right - right, head.right - left] : [left - head.left, right - head.left];
      return { from: Math.round(from), to: Math.round(to), middle: (top + bottom) / 2 - head.top };
    };
    const seen = (what: string): string => [...document.querySelectorAll<HTMLElement>(what)].map((one) => `${getComputedStyle(one).opacity}${one.inert ? ' asleep' : ''}`).join();
    return {
      head: { wide: head.width, high: head.height },
      words: { ...at('.nk-pnh__word--on, .nk-pnh__back'), seen: seen('.nk-pnh__words, .nk-pnh__back') },
      plus: { ...at('#plus'), seen: seen('.nk-pnh__end') },
      sign: at('.nk-hs__find svg'),
      button: { ...at('.nk-hs__find'), color: getComputedStyle(document.querySelector('.nk-hs__find') ?? document.body).color },
      field: at('.nk-hs__field'),
      x: at('.nk-hs__sign:not(.nk-hs__find)'),
    };
  });
/** As a browser writes it once it has mixed it. */
const cyan = (): Promise<string> => page.evaluate(() => getComputedStyle(document.body.appendChild(Object.assign(document.createElement('i'), { style: 'color: color-mix(in srgb, var(--color-accent-primary) 100%, red)' }))).color);

test('the magnifier stands right before the buttons, at the height of the large word, and nothing else moves for it', async () => {
  for (const [width, end] of [[1440, 32], [443, 12]] as const) {
    for (const what of [{}, { title: true }, { back: 'Pumps' }, { many: true }, { bare: true }, { mirrored: true }]) {
      await show({ open: 'pumps', ...what }, width);
      const before = await its();
      await show({ open: 'pumps', finds: true, ...what }, width);
      const { head, words: word, plus, sign, button } = await its();
      const says = `${width} ${JSON.stringify(what)}`;
      expect([says, head, word.from, button.to]).toEqual([says, before.head, before.words.from, 'bare' in what ? head.wide - end : plus.from]);
      expect([says, sign.to - sign.from, button.to - button.from, sign.middle]).toEqual([says, 21, 44, word.middle]);
    }
  }
});

test('the field takes the place of everything, from where the words began to the end of the buttons', async () => {
  const accent = await cyan();
  for (const [width, start, end] of [[1440, 36, 32], [443, 20, 12]] as const) {
    for (const what of [{}, { back: 'Pumps' }, { mirrored: true }]) {
      await show({ open: 'pumps', finds: true, ...what }, width);
      const before = await its();
      await page.click('.nk-hs__find');
      const { head, words: word, plus, sign, button, field, x } = await its();
      const says = `${width} ${JSON.stringify(what)}`;
      expect([says, head, sign.from, field.from - sign.to, field.to, x.to]).toEqual([says, before.head, start, 12, x.from, head.wide - end]);
      expect([says, sign.middle, field.middle, x.middle]).toEqual([says, word.middle, word.middle, word.middle]);
      expect([says, word.seen, plus.seen, button.color]).toEqual([says, '0 asleep', '0 asleep', accent]);
    }
  }
});

test('the keyboard is in the field, reaches only the x from there, and is at the magnifier again afterwards', async () => {
  await show({ open: 'pumps', finds: true }, 443);
  const where = (): Promise<string | null> => page.evaluate(() => `${document.activeElement!.tagName} ${document.activeElement!.getAttribute('aria-label')}`);
  await page.locator('[role=tab][aria-selected=true]').focus();
  for (const key of ['Tab', 'Enter']) await page.keyboard.press(key);
  expect([await where(), await heard()]).toEqual(['INPUT Search in all machines', ['search ']]);
  await page.keyboard.type('no');
  await page.keyboard.press('Tab');
  expect([await where(), await heard()]).toEqual(['BUTTON Close the search', ['search n', 'search no']]);
  await page.keyboard.press('Enter');
  expect([await where(), await heard()]).toEqual(['BUTTON Search in all machines', ['search undefined']]);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  expect([await where(), await heard()]).toEqual(['BUTTON Search in all machines', ['search ', 'search undefined']]);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement!.id)).toBe('plus');
});

test('it goes to the beginning in one movement, can turn around on its way, and a word counts as soon as it comes back', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await show({ open: 'pumps', finds: true });
  const film = (selector: string): Promise<{ from: number; seen: number }[]> =>
    page.evaluate((what) => {
      const [head, find] = ['.nk-pgh', '.nk-hs__find'].map((one) => document.querySelector<HTMLElement>(one)!);
      const all = (globalThis as unknown as OnPage).film(() => ({ from: Math.round(find!.getBoundingClientRect().left - head!.getBoundingClientRect().left), seen: Number(getComputedStyle(document.querySelector('.nk-pnh__words')!).opacity) }));
      document.querySelector<HTMLElement>(what)!.click();
      return all;
    }, selector);
  const rest = (await its()).button.from;
  const there = await film('.nk-hs__find');
  const ways = there.map(({ from }) => from);
  expect([rest - ways[0]! < 20, ways.at(-1), ways.length > 8, there.at(-1)!.seen]).toEqual([true, 36 - 12, true, 0]);
  // It may go a little too far, and nobody sees it jump.
  expect(ways.every((now, i) => i === 0 || (now <= ways[i - 1]! + 1 && now > ways[i - 1]! - rest / 6))).toBe(true);
  // On its way back, he goes to another word, and after that he searches again.
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Light' }).click();
  await page.click('.nk-hs__find');
  expect(await heard()).toEqual(['search ', 'search undefined', 'light', 'search ']);
  const still = await film('.nk-pgh');
  expect([still.at(-1)!.from, await page.evaluate(() => document.activeElement!.tagName)]).toEqual([36 - 12, 'INPUT']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** How far the row has moved, and how far it can. */
const moved = (): Promise<[at: number, most: number]> =>
  page.evaluate(() => {
    const { scrollLeft, scrollWidth, clientWidth } = document.querySelector('.nk-pnh__words')!;
    return [Math.round(scrollLeft), scrollWidth - clientWidth];
  });
const settles = (): Promise<void> => page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn))));

test('a word that is in view already moves nothing when somebody goes to it', async () => {
  await show({ open: 'weather', many: true }, 411);
  await page.getByRole('tab', { name: 'Water' }).click();
  await settles();
  const [at, most] = await moved();
  expect([await heard(), most > 0, at]).toEqual([['water'], true, most]);
});

/** The head with wider letters, as long as its font is not there. Then somebody does something, and the font comes. */
async function late(what: Shown, before: () => void = () => undefined): Promise<void> {
  await page.evaluate(() => {
    (globalThis as unknown as OnPage).holdFonts();
    document.documentElement.style.letterSpacing = '3px';
  });
  await show(what, 411);
  await page.evaluate(before);
  await page.evaluate(() => {
    document.documentElement.style.letterSpacing = '';
    (globalThis as unknown as OnPage).letFonts();
  });
  await settles();
}

test('when the font comes after the head, the words stand where they would stand without all that', async () => {
  const gone: string[] = [];
  for (const mirrored of [false, true]) {
    for (const open of ['heating', 'light', 'windows', 'water', 'weather']) {
      const what = { open, many: true, mirrored };
      await show(what, 411);
      const [there, far] = [await words(), await moved()];
      await late(what);
      expect([open, mirrored, await words(), await moved()]).toEqual([open, mirrored, there, far]);
      if (far[0] !== 0 && Math.abs(far[0]) < far[1]) gone.push(open);
    }
  }
  // Some of them stand in the middle of the way, so it is not only the two ends that are right.
  expect(new Set(gone).size).toBeGreaterThan(1);
});

test('a row that somebody has moved stays where it is when the font comes', async () => {
  await late({ open: 'windows', many: true }, () => void (document.querySelector('.nk-pnh__words')!.scrollLeft = 7));
  expect((await moved())[0]).toBe(7);
});
