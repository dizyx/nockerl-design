// What only a browser can tell about a question in the message box: that it opens by itself and disturbs nobody who writes, that the first click hits nothing,
// that the answers are always in view, and that nothing jumps when another one takes its place. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { boxOf, called, change, click, count, drawn, each, hold, job, of, page, PHONE, show, tags, TWO, useBox, type Tag } from './box';
import type { Given } from './running';

useBox();
const ONE: Given = { jobs: [], reply: 'runs', questions: [{ id: 'build' }] };
const THREE: Given = { ...ONE, questions: [{ id: 'build' }, { id: 'push', risk: '2 commits get lost' }, { id: 'tests', lines: 5 }] };
const answer = (word: string) => page.getByRole('button', { name: word, exact: true });
/** So long the answers do nothing. */
const NOT_YET = 700;

test('it opens by itself, and whoever writes goes on writing', async () => {
  await show({ ...TWO, reply: 'runs' });
  await page.locator('textarea').click();
  await page.keyboard.type('Look at the ');
  await change({ ...TWO, reply: 'runs', questions: [{ id: 'build' }] });
  await page.keyboard.type('tests');
  expect([await count('.nk-ci-ask'), await page.locator('textarea').inputValue(), await page.evaluate(() => document.activeElement!.tagName), await called()]).toEqual([1, 'Look at the tests', 'TEXTAREA', ['opens']]);
  // A click on an answer takes nothing from him either.
  await page.clock.runFor(NOT_YET);
  await answer('Deny').click();
  await page.keyboard.type(' now');
  expect([await page.locator('textarea').inputValue(), (await called()).slice(1), await count('.nk-ci-ask')]).toEqual(['Look at the tests now', ['deny build', 'closes'], 0]);
});

test('the answers do nothing in the first 0.7 seconds, with the mouse and with the keyboard', async () => {
  await show({ jobs: [] });
  await hold();
  await change(ONE);
  await page.clock.runFor(NOT_YET - 60);
  await answer('Allow').click();
  await answer('Always allow').focus();
  await page.keyboard.press('Enter');
  expect(await called()).toEqual(['opens']);
  await page.clock.runFor(60);
  await page.keyboard.press('Enter');
  expect(await called()).toEqual(['opens', 'always build', 'closes']);
});

test('whoever clicks twice allows only what he has seen', async () => {
  await show(THREE);
  await page.clock.runFor(NOT_YET);
  await answer('Allow').dblclick();
  expect((await called()).slice(1)).toEqual(['allow build']);
  // The next one is there, and waits again.
  await page.clock.runFor(NOT_YET);
  await answer('Allow').dblclick();
  expect((await called()).slice(1)).toEqual(['allow build', 'allow push']);
  // So does one that somebody opens himself. A second click on the tag lands somewhere else by then.
  await click('question');
  await page.clock.runFor(NOT_YET);
  await click('question');
  await answer('Allow').click();
  expect((await called()).at(-1)).toBe('opens');
});

test('with much to read, the content scrolls, and everything else is always in view', async () => {
  const place = async (selector: string): Promise<{ top: number; bottom: number }> => page.locator(selector).evaluate((one) => (({ top, bottom }) => ({ top, bottom }))(one.getBoundingClientRect()));
  for (const height of [900, 700, 480]) {
    await page.setViewportSize({ ...PHONE, height });
    await show({ ...ONE, questions: [{ id: 'long', lines: 60, risk: '2 commits get lost' }] });
    const [title, content, risk, answers, box] = await Promise.all(['.nk-ci-ask__title', '.nk-ci-ask__content', '.nk-ci-ask__risk', '.nk-ci-ask__answers', '.nk-ci-line'].map(place));
    const edge = await page.locator('.nk-ci-line__edge').evaluate((line: SVGGraphicsElement) => line.getBBox().y);
    // Two thirds of the window at most, down to the lower edge of the box.
    expect(box!.bottom - (box!.top + edge)).toBeLessThanOrEqual((height * 2) / 3 + 1);
    expect(box!.bottom - (box!.top + edge)).toBeGreaterThan((height * 2) / 3 - 22);
    expect([title!.top > box!.top + edge, content!.bottom <= risk!.top, risk!.bottom <= answers!.top, answers!.bottom < box!.top]).toEqual([true, true, true, true]);
    // The last line that has room is cut through its middle.
    const cut = await page.locator('.nk-ci-ask__content').evaluate((one) => {
      const lines = document.createRange();
      const { bottom } = one.getBoundingClientRect();
      lines.selectNodeContents(one.querySelector('.nk-code__lines')!);
      const all = [...lines.getClientRects()].filter((line) => line.height > 8 && line.height < 30 && line.top < bottom && line.bottom > bottom);
      return all.map((line) => (bottom - line.top) / line.height)[0];
    });
    expect(cut, `${height}`).toBeCloseTo(0.5, 1);
  }
  // With the keyboard, one gets there and further down.
  await page.locator('.nk-ci-ask__content').focus();
  await page.keyboard.press('End');
  await page.waitForFunction(() => document.querySelector('.nk-ci-ask__content')!.scrollTop > 100);
});

test('what fits has no place of its own for the keyboard, and what does not fit any more gets one', async () => {
  await show({ ...ONE, questions: [{ id: 'ten', lines: 10 }] });
  const content = page.locator('.nk-ci-ask__content');
  const look = (): Promise<(string | null | boolean)[]> => content.evaluate((one) => [one.getAttribute('tabindex'), one.scrollHeight > one.clientHeight]);
  expect(await look()).toEqual([null, false]);
  await page.setViewportSize({ ...PHONE, height: 420 });
  await drawn();
  expect(await look()).toEqual(['0', true]);
  await page.setViewportSize(PHONE);
  await drawn();
  expect(await look()).toEqual([null, false]);
});

/** Whether nothing lies on something else, and nothing jumps, in so many pictures. */
async function calm(howMany: number, before: Tag[]): Promise<Tag[]> {
  let last = before;
  for (const now of await each(howMany, tags)) {
    const seen = now.filter(({ isPiece }) => !isPiece);
    for (const [i, tag] of seen.entries()) if (i > 0) expect(tag.left - seen[i - 1]!.right, `${seen[i - 1]!.id} and ${tag.id}`).toBeGreaterThan(0);
    for (const tag of now) {
      expect(tag.onLine, tag.id).toBe(true);
      const was = of(tag.id)(last);
      if (was) expect(Math.max(Math.abs(tag.left - was.left), Math.abs(tag.right - was.right)), tag.id).toBeLessThan(26);
    }
    last = now;
  }
  return last;
}

test.each([370, 411, 850])('three tags have room beside each other, whatever comes and goes, in a window of %d', async (width) => {
  await page.setViewportSize({ width, height: 700 });
  await show({ ...TWO, reply: 'runs' });
  await hold();
  let last = await tags();
  const asks: Given = { ...TWO, reply: 'runs', questions: [{ id: 'build' }, { id: 'push' }] };
  await change(asks);
  last = await calm(45, last);
  // The list takes the place of the question, and the question that of the list.
  for (const tag of ['running', 'question', 'running']) {
    await click(tag);
    last = await calm(45, last);
  }
  await click('question');
  last = await calm(45, last);
  await page.clock.runFor(NOT_YET);
  for (const word of ['Deny', 'Allow']) {
    await answer(word).click();
    last = await calm(60, last);
    await page.clock.runFor(NOT_YET);
  }
  expect([last.map(({ id }) => id), await count('.nk-ci-line__content')]).toEqual([['running', 'stop'], 0]);
}, 30_000);

/** How high the box stands above the row, what one sees in it, and how far that hangs below the edge. */
const lift = (): Promise<{ high: number; seen: string[]; below: number[] }> =>
  page.evaluate(() => {
    const high = Math.ceil(-(document.querySelector<SVGGraphicsElement>('.nk-ci-line__edge')?.getBBox().y ?? 0));
    const seen = [...document.querySelectorAll<HTMLElement>('.nk-ci-line__content')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05);
    const { top } = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
    return { high, seen: seen.map((one) => one.dataset['content']!), below: seen.map((one) => Math.round(one.getBoundingClientRect().top - top + high)) };
  });

test('one content takes the place of the other: the box goes from one height to the next, and never shows both', async () => {
  await show({ ...TWO, questions: [{ id: 'build', lines: 8 }] });
  const { high: question } = await lift();
  await hold();
  await click('running');
  const over = await each(50, lift);
  const { high: list, seen } = over.at(-1)!;
  expect([question > 200, list, seen, await count('.nk-ci-line__content')]).toEqual([true, 98, ['running'], 1]);
  for (const [i, { high, seen: both, below }] of over.entries()) {
    // Whatever one sees hangs right below the edge, however high that is.
    expect(below.filter((far) => Math.abs(far) > 2), `picture ${i}`).toEqual([]);
    expect([both.length < 2, Math.abs(high - (over[i - 1]?.high ?? question)) < 25, high <= question + 1, high >= list - 3], `picture ${i}`).toEqual([true, true, true, true]);
  }
  // In the middle of it, he wants the question back.
  await click('question');
  await each(5, lift);
  await click('running');
  const back = await each(50, lift);
  for (const [i, { high }] of back.entries()) if (i > 0) expect(Math.abs(high - back[i - 1]!.high)).toBeLessThan(25);
  expect(back.at(-1)).toMatchObject({ high: list, seen: ['running'] });
});

test('a long one never opens higher than it may, and all of it is there from the first moment on', async () => {
  await show({ ...ONE, questions: [{ id: 'long', lines: 60 }], expanded: false });
  const { high: most } = await lift();
  await click('question');
  await hold();
  await click('question');
  const row = page.locator('.nk-ci-line__row');
  const opens = await each(45, async () => ({ ...(await lift()), row: await row.evaluate((one) => [one.getBoundingClientRect().height, Number(getComputedStyle(one).opacity)] as const) }));
  expect(most).toBeGreaterThan(400);
  // The box goes a little too far when it opens, as it always does.
  expect(opens.filter(({ high }) => high > most * 1.03)).toEqual([]);
  expect(opens.filter(({ row: [high, clear] }) => Math.abs(high - opens.at(-1)!.row[0]) > 1 || clear < 1)).toEqual([]);
});

test('whoever puts it away and brings it back in the middle of that has to wait again, too', async () => {
  await show(ONE);
  await hold();
  await page.clock.runFor(2000);
  await click('question');
  await page.clock.runFor(64);
  await click('question');
  await page.clock.runFor(400);
  await answer('Allow').click();
  expect((await called()).filter((one) => one.startsWith('allow'))).toEqual([]);
  await page.clock.runFor(400);
  await answer('Allow').click();
  expect((await called()).slice(-2)).toEqual(['allow build', 'closes']);
});

test('the cross of a notice comes together with its words', async () => {
  await show({ jobs: [] });
  await hold();
  await change({ jobs: [], notice: { line: 'The recording gave no text', isError: true, goes: true } });
  const comes = await each(30, () =>
    page.evaluate(() => {
      const [words, cross, tag] = ['.nk-ci-tag__words', '.nk-ci-tag__cross', '.nk-ci-tag'].map((one) => document.querySelector(one)!);
      return { words: Number(getComputedStyle(words!).opacity), cross: Number(getComputedStyle(cross!).opacity), end: Math.round(tag!.getBoundingClientRect().right - cross!.getBoundingClientRect().right) };
    }),
  );
  expect(comes.filter(({ words, cross }) => Math.abs(words - cross) > 0.01)).toEqual([]);
  expect([comes[2]!.cross, comes.at(-1)!.cross]).toEqual([0, 1]);
  // It hangs on the right end all the time.
  expect([...new Set(comes.map(({ end }) => end))]).toEqual([11]);
});

const UNSURE = { line: 'May not have sent', fullText: 'The gateway did not answer. Look in the chat whether the message is there, before it goes out again.', isError: true, goes: true };

test('a notice with more to say opens like the list: its cross turns into the arrow, the tag rides on the line, and the text stands in the box', async () => {
  await show({ jobs: [], notice: UNSURE });
  // Closed, it is as wide as one without more to say.
  const closed = await boxOf('[data-tag=notice]');
  await change({ jobs: [], notice: { ...UNSURE, fullText: '' } });
  expect((await boxOf('[data-tag=notice]')).width).toBe(closed.width);
  await change({ jobs: [], notice: UNSURE });
  await hold();
  await click('notice');
  const opens = await each(60, () =>
    page.evaluate(() => {
      const [words, cross, arrow, tag] = ['.nk-ci-tag__words', '.nk-ci-tag__cross', '.nk-ci-tag__arrow', '.nk-ci-tag'].map((one) => document.querySelector(one)!);
      const [line, ends] = [words!.getBoundingClientRect(), tag!.getBoundingClientRect()];
      const seen = (one: Element | undefined): number => (getComputedStyle(one!).display === 'none' ? 0 : Number(getComputedStyle(one!).opacity));
      const under = (one: Element | undefined): boolean => seen(one) > 0.1 && one!.getBoundingClientRect().left < line.right - 0.1;
      return { cross: seen(cross), arrow: seen(arrow), hidden: under(cross) || under(arrow), from: ends.left, wide: ends.width };
    }),
  );
  // Never both, never one of them on the words, and the tag stays where it begins.
  expect(opens.filter(({ cross, arrow, hidden }) => hidden || (cross > 0.3 && arrow > 0.3))).toEqual([]);
  expect([opens[0]!.cross > 0.9, opens.at(-1)!.cross, opens.at(-1)!.arrow, new Set(opens.map(({ from }) => Math.round(from))).size, Math.round(opens.at(-1)!.wide - closed.width)]).toEqual([true, 0, 1, 1, 4]);
  // The first line of the text stands beside the middle of its coin.
  const [coin, line] = await page.evaluate(() => {
    const words = document.createRange();
    words.selectNodeContents(document.querySelector('.nk-ci-note__text')!);
    return [document.querySelector('.nk-ci-note__coin')!.getBoundingClientRect(), words.getClientRects()[0]!].map(({ top, bottom }) => (top + bottom) / 2);
  });
  expect(Math.abs(coin! - line!)).toBeLessThan(1);
  expect(await called()).toEqual([]);
  // A click anywhere on the tag closes it again, also where the cross was.
  const tag = await boxOf('[data-tag=notice]');
  await page.mouse.click(tag.x + tag.width - 14, tag.y + 11);
  await page.clock.runFor(1000);
  expect([await count('.nk-ci-note'), await called()]).toEqual([0, []]);
});

test('of a very long notice one sees as much as of the list, and the rest scrolls', async () => {
  await show({ jobs: [], notice: { ...UNSURE, fullText: Array(40).fill(UNSURE.fullText).join('\n') } });
  await click('notice');
  await drawn();
  const [seen, all, scrolls] = await page.locator('.nk-ci-line__content').evaluate((box) => [box.clientHeight, box.scrollHeight, getComputedStyle(box).overflowY]);
  expect([seen, Number(all) > 1000, scrolls]).toEqual([252, true, 'auto']);
});

test('while the box closes behind an answer, one still sees what was asked', async () => {
  await show(ONE);
  await hold();
  await page.clock.runFor(1500);
  await answer('Allow').click();
  const goes = await each(4, () => page.evaluate(() => [document.querySelector('.nk-ci-ask__title')?.textContent, document.querySelector('.nk-ci-line__content')?.hasAttribute('inert')]));
  expect(goes).toEqual(Array(4).fill(['Run this command?', true]));
});

test('the box does not sink while one content takes the place of another one that is nearly as high', async () => {
  await show({ line: '4 running', jobs: ['a', 'b', 'c', 'd'].map((id) => job(id)), questions: [{ id: 'build', lines: 1, risk: '2 commits get lost' }] });
  const { high: question } = await lift();
  await hold();
  await click('running');
  const over = (await each(50, lift)).map(({ high }) => high);
  const [low, most] = [Math.min(question, over.at(-1)!), Math.max(question, over.at(-1)!)];
  expect(most - low).toBeLessThan(25);
  expect(over.filter((high) => high < low - 1 || high > most + 1)).toEqual([]);
});

test('a tag that has no room any more goes back into the line, and comes out again', async () => {
  await page.setViewportSize({ width: 330, height: 700 });
  await show({ ...TWO, reply: 'runs' });
  await hold();
  await change({ ...TWO, reply: 'runs', questions: [{ id: 'build' }] });
  const goes = (await each(60, tags)).map(of('running'));
  expect([goes[1]!.isPiece, goes[15]!.isPiece, goes.at(-1)!.right - goes.at(-1)!.left]).toEqual([false, true, 0]);
  await page.clock.runFor(NOT_YET);
  await answer('Allow').click();
  const comes = (await each(70, tags)).map(of('running'));
  expect(comes.at(-1)!.right - comes.at(-1)!.left).toBeGreaterThan(40);
}, 30_000);

test('when the question comes while the list still opens, the peak goes over to its tag, and does not jump', async () => {
  await show({ ...TWO, questions: [{ id: 'build' }] });
  await click('question');
  await hold();
  await click('running');
  let last = (await each(6, tags)).at(-1)!;
  await click('question');
  for (const [i, now] of (await each(40, tags)).entries()) {
    for (const tag of now) expect(Math.abs(tag.high - of(tag.id)(last).high), `${tag.id}, picture ${i}`).toBeLessThan(18);
    last = now;
  }
});

test('so does one that loses its room because another one says something longer', async () => {
  await page.setViewportSize({ width: 354, height: 700 });
  const given: Given = { ...TWO, questions: [{ id: 'build' }] };
  await show({ ...given, reply: 'runs' });
  await click('question');
  await hold();
  const wide = async (howMany: number): Promise<number[]> => (await each(howMany, tags)).map(of('running')).map(({ left, right }) => right - left);
  const [before] = await wide(1);
  await change({ ...given, reply: 'stopping' });
  const goes = await wide(60);
  await change({ ...given, reply: 'runs' });
  const comes = await wide(60);
  expect([Math.round(before!), goes.at(-1), Math.round(comes.at(-1)!)]).toEqual([Math.round(before!), 0, Math.round(before!)]);
  // At the very end, what is left of it is only a piece of the line.
  for (const [i, one] of [...goes, ...comes].entries()) if (one > 0) expect(Math.abs(one - ([before!, ...goes, ...comes][i] || 22)), `picture ${i}`).toBeLessThan(12);
}, 30_000);

test('a tag that has got its room back with a wider window stays there when something moves', async () => {
  await page.setViewportSize({ width: 320, height: 700 });
  await show({ ...TWO, reply: 'runs', questions: [{ id: 'build' }] });
  await hold();
  await click('question');
  await page.clock.runFor(1500);
  await page.setViewportSize({ width: 411, height: 700 });
  await drawn();
  const { left, right } = of('running')(await tags());
  await click('question');
  const [first] = await each(1, tags);
  expect(right - left).toBeGreaterThan(80);
  expect(of('running')(first!).right - of('running')(first!).left).toBeGreaterThan(80);
});

test('the next question is longer, and the box gets higher without a jump', async () => {
  await show({ ...ONE, questions: [{ id: 'build' }, { id: 'tests', lines: 9 }] });
  await hold();
  await page.clock.runFor(16);
  const before = (await lift()).high;
  // Right after the click, before the browser has drawn anything: the box begins where it was.
  const first = await page.evaluate(() => {
    document.querySelector<HTMLElement>('[aria-label="The next question"]')!.click();
    return new Promise<number>((done) => queueMicrotask(() => done(Math.ceil(-document.querySelector<SVGGraphicsElement>('.nk-ci-line__edge')!.getBBox().y))));
  });
  expect(Math.abs(first - before)).toBeLessThan(2);
  const grows = (await each(50, lift)).map(({ high }) => high);
  expect(grows.at(-1)! - before).toBeGreaterThan(100);
  for (const [i, high] of grows.entries()) expect(high - (grows[i - 1] ?? before)).toBeLessThan(25);
  expect(await page.locator('.nk-ci-ask__place').innerText()).toBe('2 of 2');
});

test('it is yellow, and the line that it lies on stays cyan', async () => {
  for (const theme of ['dark', 'light']) {
    await show(ONE);
    const colors = await page.evaluate((name) => {
      document.documentElement.dataset['theme'] = name;
      const color = (value: string): string => {
        const one = document.body.appendChild(document.createElement('i'));
        one.style.color = value;
        const { color: is } = getComputedStyle(one);
        one.remove();
        return is;
      };
      const [yellow, cyan] = [color('var(--color-status-warning)'), color('var(--color-accent-primary)')];
      const edge = (id: string): string => getComputedStyle(document.querySelector(`[data-tag=${id}]`)!, '::after').borderTopColor;
      const name2 = (value: string): string => (value === yellow ? 'yellow' : value === cyan ? 'cyan' : value);
      return [edge('question'), getComputedStyle(document.querySelector('[data-tag=question] .nk-ci-tag__sign')!).color, getComputedStyle(document.querySelector('.nk-ci-ask__hand')!).backgroundColor, edge('stop'), getComputedStyle(document.querySelector('.nk-ci-line__edge')!).stroke].map(name2);
    }, theme);
    expect(colors, theme).toEqual(['yellow', 'yellow', 'yellow', 'cyan', 'cyan']);
  }
  await page.evaluate(() => void delete document.documentElement.dataset['theme']);
});

test('Escape and a click on the tag put it away, and the tag brings it back', async () => {
  await show(ONE);
  await page.locator('textarea').click();
  for (const away of [() => page.keyboard.press('Escape'), () => click('question')]) {
    await away();
    expect([await count('.nk-ci-ask'), await count('[data-tag=question]')]).toEqual([0, 1]);
    await click('question');
    expect(await count('.nk-ci-ask')).toBe(1);
  }
  expect(await called()).toEqual(['opens', 'closes', 'opens', 'closes', 'opens']);
});

test('an Escape that is still held down when the question comes was meant for something else, and does not put it away', async () => {
  await show({ ...ONE, questions: [] });
  for (const target of ['textarea', 'body']) {
    await page.locator('textarea').click();
    if (target === 'body') await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.down('Escape');
    await show(ONE);
    for (let n = 0; n < 4; n++) await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    expect(await count('.nk-ci-ask'), target).toBe(1);
    await page.keyboard.press('Escape');
    expect(await count('.nk-ci-ask'), target).toBe(0);
    await show({ ...ONE, questions: [] });
  }
});

test('with little room the question and "Stop" keep their words, and what runs gives way in three steps', async () => {
  const text = (): Promise<string[]> => page.locator('.nk-ci-tag').evaluateAll((all) => all.filter((tag) => tag.getClientRects().length > 0).map((tag) => `${(tag as HTMLElement).innerText.replace(/\s+/g, ' ').trim()}${getComputedStyle(tag.querySelector('.nk-ci-tag__words')!, '::after').content.replace('none', '')}`));
  await show({ ...TWO, reply: 'runs', questions: [{ id: 'build' }] });
  await click('question');
  for (const [width, runs] of [[600, ['2 running 3:30 PM']], [411, ['2 running']], [360, ['"2"']], [320, []], [411, ['2 running']]] as const) {
    await page.setViewportSize({ width, height: 700 });
    await drawn();
    expect(await text(), `${width}`).toEqual(['1 question', ...runs, 'Stop']);
  }
});

test('a notice stands where the list was, ends with "…" when it has no room, and then shows only its sign', async () => {
  const given: Given = { ...TWO, reply: 'runs', notice: { line: 'The recording gave no text', isError: true, goes: true } };
  await show(given);
  expect(await page.locator('.nk-ci-tag').evaluateAll((all) => all.map((tag) => tag.getAttribute('data-tag')))).toEqual(['notice', 'stop']);
  const look = (): Promise<[boolean, number]> => page.locator('[data-tag=notice] .nk-ci-tag__text').evaluate((words) => [words.scrollWidth > words.clientWidth, words.clientWidth]);
  expect((await look())[0]).toBe(false);
  await page.setViewportSize({ width: 340, height: 700 });
  await drawn();
  const [isCut, wide] = await look();
  expect([isCut, wide > 60]).toEqual([true, true]);
  const inside = async (): Promise<boolean> => {
    const [notice, cross, stop] = [await boxOf('[data-tag=notice]'), await boxOf('.nk-ci-tag__cross'), await boxOf('[data-tag=stop]')];
    return cross.x + cross.width < notice.x + notice.width && notice.x + notice.width <= stop.x - 7.9;
  };
  expect(await inside()).toBe(true);
  await change({ ...given, questions: [{ id: 'build' }] });
  await click('question');
  await page.setViewportSize({ width: 366, height: 700 });
  await drawn();
  expect([(await look())[1], await inside()]).toEqual([0, true]);
  // The cross can be hit like something of 32 by 48.
  const cross = await boxOf('.nk-ci-tag__cross');
  for (const [x, y] of [[cross.width / 2, -16], [-6, 5], [cross.width + 8, 5], [cross.width / 2, cross.height + 12]] as const) await page.mouse.click(cross.x + x, cross.y + y);
  expect((await called()).filter((one) => one === 'dismiss')).toHaveLength(4);
});

test('the round button does what the app says, and then what it did before', async () => {
  await show({ jobs: [] });
  await change({ jobs: [], action: 'Finish the recording' });
  const signs = (): Promise<string[]> => page.locator('.nk-ci__glyph').evaluateAll((all) => all.map((one) => (one.classList.contains('nk-ci__glyph--on') ? 'on' : 'off')));
  expect(await signs()).toEqual(['off', 'off', 'on']);
  const button = page.locator('.nk-ci__action');
  await button.click();
  // A long press changes nothing here.
  await button.click({ delay: 700 });
  expect([await called(), await signs()]).toEqual([['Finish the recording', 'Finish the recording'], ['off', 'off', 'on']]);
  await change({ jobs: [] });
  await button.click();
  // Its sign is still there while it fades out.
  expect([(await called()).at(-1), await signs(), await button.getAttribute('aria-label')]).toEqual(['mic', ['off', 'on', 'off'], 'Voice input']);
});

test('whoever wants less motion gets the question at once, and nothing is left when it is answered', async () => {
  await show({ ...ONE, jobs: [job('a')], line: '1 running' });
  expect(await count('.nk-ci-ask')).toBe(1);
  await page.clock.runFor(NOT_YET);
  await answer('Allow').click();
  expect([await count('.nk-ci-ask'), await count('[data-tag=question]'), await count('.nk-ci-line__draw'), await page.locator('.nk-ci-line').evaluate((line) => [line.hasAttribute('data-moves'), line.getAttribute('style') ?? ''])]).toEqual([0, 0, 0, [false, '']]);
});
