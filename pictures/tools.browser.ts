// What only a browser can tell about the card of a tool and the one for Thinking: what has no room, and that it opens in full then.
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { NockerlThinkingProps, NockerlToolCardProps } from '../packages/react/src/index';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('tools.tsx')));
afterAll(() => close());

type Card = Omit<NockerlToolCardProps, 'icon'>;
/** A narrow phone, and a big window. */
const [NARROW, WIDE] = [411, 1680];
const resize = async (width: number): Promise<void> => {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => (globalThis as unknown as { drawn: () => Promise<void> }).drawn());
};
const show = async (width: number, ...cards: Card[]): Promise<void> => {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate((all) => (globalThis as unknown as { show: (cards: unknown) => Promise<void> }).show(all), cards);
};
const count = (selector: string): Promise<number> => page.locator(selector).count();
/** What stands inside, also in the first moment. The card has no height yet then, and WebKit's `innerText` is empty as long as that is so. */
const body = (): Promise<string | null> => page.locator('.nk-frame__body').textContent();

/** Too long for the phone, and there is room for it in the big window. */
const COMMAND = './gradlew :app:testDebugUnitTest --no-daemon --stacktrace';
const STATUSES = ['waiting', 'running', 'done', 'failed', 'stopped', 'needsAnswer', 'denied', 'unknown'] as const;

test.each(STATUSES)('a command that is cut off opens in full, and in a wide window there is nothing to open: %s', async (status) => {
  await show(NARROW, { name: 'Bash', line: COMMAND, status });
  await page.locator('.nk-head__all').click();
  // In the box, what is in the row stands in full. The name had room, so it does not come again.
  expect((await page.locator('.nk-tool .nk-code__lines').textContent())!.trim()).toBe(COMMAND);
  expect(await count('.nk-frame__body > *')).toBe(1);
  await resize(WIDE);
  expect([await count('.nk-head__all'), await count('.nk-head__arrow svg'), await count('.nk-frame__body')]).toEqual([0, 0, 0]);
  await resize(NARROW);
  expect(await count('.nk-head__arrow svg')).toBe(1);
});

test.each<[string, Card, string]>([
  ['a long name', { name: 'mcp__nockerl__nockerl_list_all_models_of_a_provider' }, 'mcp__nockerl__nockerl_list_all_models_of_a_provider'],
  ['a label', { name: 'Monitor', labels: ['until "Compiled successfully in" stands in the log'] }, 'until "Compiled successfully in" stands in the log'],
  ['words in the second line', { name: 'Wake-up', secondLine: 'to look whether the build is through, and to start the next one' }, 'to look whether the build is through, and to start the next one'],
  ['a command in the second line', { name: 'Monitor', secondLine: { text: COMMAND, mono: true } }, COMMAND],
  ['a link in the second line', { name: 'Fetch', secondLine: { text: 'nockerl.ai/docs/getting-started/installation#what-you-need', href: 'https://nockerl.ai/docs' } }, 'nockerl.ai/docs/getting-started/installation#what-you-need'],
])('%s that has no room opens in full, too', async (_what, card, text) => {
  await show(NARROW, { ...card, status: 'done' });
  expect(await count('.nk-frame__body')).toBe(0);
  await page.locator('.nk-head__all').click({ position: { x: 20, y: 20 } });
  expect(await body()).toContain(text);
  await resize(WIDE);
  expect(await count('.nk-head__all')).toBe(0);
});

test('nobody has to scroll sideways to read a whole command, and its box has a bar', async () => {
  await show(NARROW, { name: 'Bash', line: COMMAND, fullText: `cd site\n${COMMAND}`, status: 'needsAnswer' }, { name: 'Bash', line: COMMAND, status: 'waiting' }, { name: 'Monitor', secondLine: { text: COMMAND, mono: true }, status: 'running' });
  for (const row of await page.locator('.nk-head__all').all()) await row.click({ position: { x: 20, y: 20 } });
  const boxes = await page.locator('.nk-code').evaluateAll((all) =>
    all.map((box) => {
      const words = box.querySelector('.nk-code__scroll')!;
      return [box.querySelector('.nk-code__name')!.textContent, box.classList.contains('nk-code--slim'), words.scrollWidth - words.clientWidth];
    }),
  );
  expect(boxes).toEqual([['Command', false, 0], ['Bash', false, 0], ['Command', false, 0]]);
});

test('a name that has no room stands in full above the command', async () => {
  const name = 'mcp__nockerl__nockerl_list_all_models_of_a_provider';
  await show(NARROW, { name, line: 'openrouter', fullText: 'provider: openrouter\nlimit: 20', status: 'needsAnswer' });
  await page.locator('.nk-head__all').click();
  const inside = await page.locator('.nk-frame__body > *').allInnerTexts();
  expect(inside.length).toBe(2);
  expect([inside[0], inside[1]!.startsWith('Command')]).toEqual([name, true]);
  // With room for it, only the command is inside.
  await resize(WIDE);
  expect(await count('.nk-frame__body > *')).toBe(1);
});

test('the three dots take the place of the last letters, so a name that just has room is cut off as well', async () => {
  const name = 'mcp__nockerl__list_models';
  await show(WIDE, { name, line: 'openrouter', fullText: 'provider: openrouter', status: 'needsAnswer' });
  await page.locator('.nk-head__all').click();
  const row = page.locator('.nk-head__name');
  /** Leaves so much room behind the name, and says whether its dots are as bright as the name and whether all of it stands inside. */
  const at = async (free: number) => {
    const wide = await row.evaluate((box, more) => box.firstElementChild!.getBoundingClientRect().width + more, free);
    const style = await page.addStyleTag({ content: `.nk-head .nk-head__words > .nk-head__name { max-width: ${wide}px; }` });
    await resize(WIDE);
    const look = await row.evaluate((box) => [getComputedStyle(box).color === getComputedStyle(box.firstElementChild!).color, document.querySelector('.nk-tool__full--name') !== null]);
    await style.evaluate((one) => (one as Element).remove());
    return look;
  };
  expect([await at(-8), await at(5), await at(30)]).toEqual([[true, true], [true, true], [false, false]]);
});

test('a command stands in the row with every space', async () => {
  await show(WIDE, { name: 'Bash', line: 'echo "a   b"  >  c.txt', secondLine: { text: 'tail  -f  run.log', mono: true }, status: 'needsAnswer' });
  expect([await page.locator('.nk-head__line').innerText(), await page.locator('.nk-head__second').innerText()]).toEqual(['echo "a   b"  >  c.txt', 'tail  -f  run.log']);
});

test('letters that load late count, too', async () => {
  await show(NARROW, { name: 'Wake-up', secondLine: 'to look at the build again', status: 'done' });
  expect(await count('.nk-head__arrow svg')).toBe(0);
  const wide = await page.addStyleTag({ content: '.nk-head__second { letter-spacing: 8px; }' });
  await resize(NARROW);
  expect(await count('.nk-head__arrow svg')).toBe(1);
  await wide.evaluate((style) => (style as Element).remove());
  await resize(NARROW);
  expect(await count('.nk-head__arrow svg')).toBe(0);
});

test('three dots and an arrow always come together', async () => {
  await show(NARROW, { name: 'Bash', line: './gradlew :app:testDebugUnitTest --stacktrace', status: 'running', time: '6s' }, { name: 'Read', line: 'NockerlCodeBlock.kt', labels: ['lines 1 to 40', 'kotlin'], status: 'done' });
  /** How far the words of each card go beyond their room, and whether it has an arrow. */
  const at = async (width: number) => {
    await page.evaluate((to) => void (document.getElementById('picture')!.style.width = `${to}px`), width);
    await resize(WIDE);
    return page.evaluate(() =>
      [...document.querySelectorAll('.nk-tool')].map((card) => {
        const over = [...card.querySelector('.nk-head__words')!.children].map((one) => {
          const all = document.createRange();
          all.selectNodeContents(one);
          const { paddingRight, borderRightWidth } = getComputedStyle(one);
          return all.getBoundingClientRect().right - one.getBoundingClientRect().right + parseFloat(paddingRight) + parseFloat(borderRightWidth);
        });
        return { over: Math.max(...over), arrow: card.querySelector('.nk-head__arrow svg') !== null };
      }),
    );
  };
  const tight = (await at(400))[0]!.over;
  expect(tight).toBeGreaterThan(10);
  // From a narrow phone to a wide window, and then in small steps around the width where the first command just fits.
  const widths = [...Array.from({ length: 40 }, (_, i) => 330 + i * 9), ...Array.from({ length: 17 }, (_, i) => 400 + tight - 1 + i / 8)];
  const wrong: string[] = [];
  let cut = 0;
  for (const width of widths) {
    for (const { over, arrow } of await at(width)) {
      if (over > 0.01) cut++;
      if (over > 0.01 !== arrow) wrong.push(`${width}: ${over} over, arrow ${arrow}`);
    }
  }
  expect(cut).toBeGreaterThan(20);
  expect(wrong).toEqual([]);
  await page.evaluate(() => void (document.getElementById('picture')!.style.width = ''));
});

test('the whole row opens the card, and a link in it only itself', async () => {
  await show(NARROW, { name: 'Fetch', secondLine: { text: 'nockerl.ai/docs', href: 'https://nockerl.ai/docs' }, status: 'done', time: '1.2s', children: 'Output' });
  const hit = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2)!.className;
    });
  expect(await Promise.all(['.nk-head__tile', '.nk-head__name', '.nk-sign', '.nk-head__arrow', '.nk-head a'].map(hit))).toEqual([...Array<string>(4).fill('nk-head__all'), 'nk-head__link']);
});

test('the row stays as it is when the card opens, and the signs of all cards end in one column', async () => {
  await show(NARROW, { name: 'Bash', line: COMMAND, status: 'needsAnswer' }, { name: 'Read', line: 'a.ts', status: 'done', time: '0.4s' });
  const look = () => page.evaluate(() => [...document.querySelectorAll('.nk-head')].map((row) => [row.getBoundingClientRect().height, ...[...row.querySelectorAll('.nk-head__name, .nk-sign')].map((one) => one.getBoundingClientRect().right)]));
  const closed = await look();
  await page.locator('.nk-head__all').click();
  expect(await count('.nk-frame__body')).toBe(1);
  expect(await look()).toEqual(closed);
  expect(closed.map((row) => row.at(-1))).toEqual([closed[0]!.at(-1), closed[0]!.at(-1)]);
});

test('in an open card, all signs that copy stand in one column, and none makes a line higher', async () => {
  for (const width of [NARROW, WIDE]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => (globalThis as unknown as { copies: () => Promise<void> }).copies());
    const look = await page.evaluate(() => {
      const middle = (one: Element) => one.getBoundingClientRect().x + one.getBoundingClientRect().width / 2;
      const signs = [...document.querySelectorAll('.nk-frame__body .nk-copy')].map((one) => [one.getAttribute('aria-label'), Math.round(middle(one) - middle(document.querySelector('.nk-code__copy')!))]);
      const [row, words] = ['.nk-tool__second', '.nk-tool__second > p'].map((one) => document.querySelector(one)?.getBoundingClientRect().height);
      const line = parseFloat(getComputedStyle(document.querySelector('.nk-frame__body')!).lineHeight);
      const [sign, first] = ['.nk-tool__copy', '.nk-tool__second > p'].map((one) => document.querySelector(one)?.getBoundingClientRect());
      return { signs, row, words, line, below: sign && first ? sign.y + sign.height / 2 - first.y - line / 2 : 0 };
    });
    const address = width === NARROW ? [['Copy the address', 0]] : [];
    expect(look.signs).toEqual([['Copy code', 0], ...address, ['Copy Reason', 0], ['Copy code', 0]]);
    expect([look.row, look.below]).toEqual([look.words, 0]);
    if (width === NARROW) expect((look.words ?? 0) / look.line).toBe(3);
  }
});

test('the three dots of a link have its color, also under the mouse', async () => {
  await show(NARROW, { name: 'Fetch', secondLine: { text: 'nockerl.ai/docs/getting-started/installation#what-you-need', href: '#a' }, status: 'needsAnswer', time: '1.2s' });
  const colors = () => page.evaluate(() => ['.nk-head__second', '.nk-head__link', '.nk-head__first'].map((one) => getComputedStyle(document.querySelector(one)!).color));
  const [dots, link, name] = await colors();
  expect([dots, link]).toEqual([name, name]);
  await page.locator('.nk-head__link').hover();
  const [under, its] = await colors();
  expect(under).toBe(its);
  expect(under).not.toBe(name);
  await page.mouse.move(0, 0);
});

test('on a narrow card, "Running" and "Failed" leave their room to the command, and no other word does', async () => {
  const seen = () => page.evaluate(() => [...document.querySelectorAll('.nk-tool')].map((card) => [...card.querySelectorAll('.nk-sign > span')].filter((one) => one.getClientRects().length > 0).map((one) => one.textContent).filter(Boolean).join(' ')));
  // As wide as it has to be for the card. The window is large all the time, because only the card counts.
  const wide = (width: number) =>
    page.evaluate(async (to) => {
      const [bubble, card] = ['.nk-msg__bubble', '.nk-tool'].map((one) => document.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement];
      Object.assign(bubble.style, { maxWidth: 'none', width: `${to + bubble.offsetWidth - card.offsetWidth}px` });
      await (globalThis as unknown as { drawn: () => Promise<void> }).drawn();
      return card.offsetWidth;
    }, width);
  const line = 'bun test src/wait';
  await show(
    WIDE,
    { name: 'Bash', line, status: 'running', time: '12s' },
    { name: 'Bash', line, status: 'failed', time: '2m 03s' },
    // Without a time, only the sign would be left.
    { name: 'Bash', line, status: 'failed' },
    { name: 'Bash', line, status: 'failed', statusText: 'Exit code 1', time: '2s' },
    { name: 'Bash', line, status: 'stopped', time: '4s' },
    { name: 'Bash', line, status: 'done', time: '18s' },
  );
  const [all, others] = [['Running 12s', 'Failed 2m 03s'], ['Failed', 'Exit code 1 2s', 'Stopped 4s', '18s']];
  expect([await wide(480), await seen()]).toEqual([480, [...all, ...others]]);
  expect([await wide(479), await seen()]).toEqual([479, ['12s', '2m 03s', ...others]]);
  // Somebody who does not see it hears the word, in every width.
  expect(await page.locator('.nk-head__said').first().textContent()).toBe('Bash, bun test src/wait, Running, 12 seconds');
  expect([await wide(700), await seen()]).toEqual([700, [...all, ...others]]);
});

test('a command that has room without the word is not cut off, and there is nothing to open', async () => {
  const line = 'bun test src/wait';
  await show(NARROW, { name: 'Bash', line, status: 'running', time: '12s' }, { name: 'Bash', line, status: 'running', statusText: 'Running', time: '12s' });
  expect(await page.evaluate(() => [...document.querySelectorAll('.nk-head__arrow')].map((one) => one.childElementCount))).toEqual([0, 1]);
});

test('labels without room go below the name, and the name, the status and the arrow stay in the row', async () => {
  await show(NARROW, { name: 'Web research', labels: ['3 rounds', '12 pages', 'in German'], secondLine: 'Which Node does Astro 7 need?', status: 'needsAnswer', children: 'Output' });
  const top = async (selector: string) => Math.round((await page.locator(selector).first().boundingBox())!.y);
  const [name, label, second] = [await top('.nk-head__name'), await top('.nk-head .nk-label'), await top('.nk-head__second')];
  expect(label).toBeGreaterThanOrEqual(name + 16);
  expect(second).toBeGreaterThanOrEqual(label + 16);
  await resize(WIDE);
  expect(Math.abs((await top('.nk-head .nk-label')) - (await top('.nk-head__name')))).toBeLessThan(4);
});

test('a long title of a thought breaks, and nothing of it is cut off', async () => {
  const think = async (width: number, props: NockerlThinkingProps): Promise<void> => {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((to) => (globalThis as unknown as { think: (props: unknown) => Promise<void> }).think(to), props);
  };
  const head = page.locator('.nk-think .nk-head');
  await think(NARROW, { detail: '42 words', text: 'So' });
  const arrow = () => page.evaluate(() => [...document.querySelectorAll('.nk-head__arrow')].map((one) => one.getBoundingClientRect().right));
  // As high as the card of a tool, with its arrow in the same column.
  expect((await head.boundingBox())!.height).toBe((await page.locator('.nk-tool .nk-head').boundingBox())!.height);
  expect(new Set(await arrow()).size).toBe(1);
  await think(NARROW, { label: 'Thinking about the reconnect loop, its cap, and the test that is missing for it', detail: '1,204 words' });
  expect((await head.boundingBox())!.height).toBe(16 + 2 * 20);
  expect(await page.locator('.nk-think .nk-head__name').evaluate((title) => [title.scrollWidth - title.clientWidth, title.scrollHeight - title.clientHeight])).toEqual([0, 0]);
  // Without a text there is nothing to open.
  expect(await page.locator('.nk-think button').count()).toBe(0);
});
