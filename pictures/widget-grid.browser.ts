// What only a browser can tell about the grid of a page with widgets: that each card stands where the calculation says, and that nothing jumps when a filter takes some away.
// `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { change, expected, farthest, film, focus, focused, leap, order, page, places, rests, show, useGrid } from './grid';

useGrid();

const PAGES = ['', 'a', 'A', 'ab', 'abC', 'aBcdEfgHijkLm', 'ABCDEFG', 'abcdefghijKLMNOPqrstuvwxyzQRSTUVWXYZ'];
test.each(PAGES)('each card stands where the calculation says: %s', async (widgets) => {
  for (const wide of [180, 251, 252, 387, 419, 559, 560, 631, 632, 768, 1064, 1376, 2600]) {
    await show({ wide, widgets });
    expect([wide, farthest(await places(), expected(widgets, wide)), await order()]).toEqual([wide, 0, `${widgets}+`]);
  }
});
test.each(['1', '6', 'a1b', 'ab1c6dEf2gH7ij', '1234567', 'A1B2C3d'])('a wide and a large one, too, and in the page all of them stand as one sees them: %s', async (widgets) => {
  for (const wide of [180, 251, 252, 419, 560, 632, 852, 1064, 1376]) {
    await show({ wide, widgets });
    const should = expected(widgets, wide);
    const seen = Object.entries(should).sort(([, [x, y]], [, [otherX, otherY]]) => y - otherY || x - otherX).map(([id]) => id).join('');
    expect([wide, farthest(await places(), should), await order()]).toEqual([wide, 0, seen]);
  }
});
test('a tall one has gone up in front of a wide one, and the browser still puts both where the list says, and not where they would stand in the order of the page', async () => {
  await show({ wide: 632, widgets: 'aBc1D', can: 'or' });
  expect([farthest(await places(), expected('aBc1D', 632, { hasPlus: false })), await order()]).toEqual([0, 'aBcD1']);
});
test('from right to left, all of it is mirrored', async () => {
  for (const wide of [419, 852]) {
    await show({ wide, widgets: 'aBc1dE6fg', isMirrored: true });
    expect(farthest(await places(), expected('aBc1dE6fg', wide, { isMirrored: true }))).toBe(0);
  }
});
test('with letters twice as large, each row is as high as they need, and a tall card is still as high as two of them', async () => {
  for (const [wide, high] of [[419, 280], [852, 280], [560, 280]] as const) {
    await show({ wide, widgets: 'aBcd6Efg', letters: 200 });
    expect(farthest(await places(), expected('aBcd6Efg', wide, { high }))).toBe(0);
  }
});
test('also in the smallest squares, a table shows a short name and three numbers in full', async () => {
  for (const wide of [387, 419, 560, 632, 652, 680, 768, 848, 1152]) {
    await show({ wide, widgets: 'Abc', hasTables: true });
    const cut = await page.evaluate(() => [...document.querySelectorAll('.nk-wt__name, .nk-wt__text')].filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth).map(({ textContent }) => textContent));
    expect([wide, cut]).toEqual([wide, []]);
  }
});
test('at rest nothing is written on any card but its number in the list, and that only when a small one has gone up', async () => {
  const written = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-wg__list, .nk-wg__cell')].map((one) => (one.getAttribute('style') ?? '').replace(/[\s;]/g, '')).filter(Boolean));
  for (const [widgets, numbers] of [['aBcdEfg', []], ['abc1d', ['order:0', 'order:1', 'order:2', 'order:4', 'order:3', 'order:5']]] as const) {
    await show({ wide: 852, widgets });
    await change({ shown: 'abc' });
    await rests();
    await change({ shown: undefined });
    await rests();
    expect(await written()).toEqual([...numbers]);
  }
});

test('a filter takes some away: they fade where they are, the others glide, and nothing jumps', async () => {
  await show({ wide: 852, high: 1200, widgets: 'aBcdEfg' });
  const pictures = await film(() => change({ shown: 'adg' }));
  const [before, first] = [pictures[0]!, pictures[1]!];
  // In the first picture, everybody is still where he was.
  for (const id of 'aBcdEfg+') expect([id, Math.abs(first.cards[id]!.x - before.cards[id]!.x) < 0.2, Math.abs(first.cards[id]!.y - before.cards[id]!.y) < 0.2, first.cards[id]!.seen > 0.9]).toEqual([id, true, true, true]);
  expect(leap(pictures)).toBeLessThan(0.15);
  const half = pictures.find(({ at }) => at > 60)!.cards['B']!;
  expect([half.seen > 0.1 && half.seen < 0.9, half.size < 1 && half.size > 0.94]).toEqual([true, true]);
  // Whoever goes stays where he was, and is gone when nobody sees him any more.
  expect(Math.abs(half.x - before.cards['B']!.x)).toBeLessThan(0.2);
  const lastOne = pictures.filter(({ cards }) => 'B' in cards).at(-1)!;
  expect([lastOne.at > 90 && lastOne.at < 130, lastOne.cards['B']!.seen < 0.15]).toEqual([true, true]);
  await rests();
  expect(farthest(await places(), expected('adg', 852))).toBe(0);
  // And back: whoever comes grows into his place.
  const back = await film(() => change({ shown: undefined }));
  expect([back[1]!.cards['B']!.seen, Math.round(back[1]!.cards['B']!.size * 100)]).toEqual([0, 94]);
  expect(leap(back)).toBeLessThan(0.15);
  await rests();
  expect(farthest(await places(), expected('aBcdEfg', 852))).toBe(0);
});
test('the old ones go first and the new ones come after that, so nobody reads two at once', async () => {
  await show({ wide: 852, widgets: 'aBcdEfg', shown: 'ac' });
  const pictures = await film(() => change({ shown: 'ad' }));
  const both = pictures.map(({ cards }) => Math.min(cards['c']?.seen ?? 0, cards['d']?.seen ?? 0));
  expect([Math.max(...both) < 0.1, pictures.find(({ cards }) => cards['d']?.seen === 1)!.at < 300]).toEqual([true, true]);
  // Whoever is wanted again while he goes comes back at once, from where he is.
  await rests();
  await change({ shown: 'ac' });
  await rests();
  const again = await film(async () => {
    await change({ shown: 'a' });
    await page.clock.runFor(48);
    await change({ shown: 'ac' });
  });
  const seen = again.slice(1).map(({ cards }) => cards['c']!.seen);
  expect([seen[0]! > 0.4 && seen[0]! < 0.8, seen[2]! > seen[0]!, seen.every((one, i) => i === 0 || one >= seen[i - 1]!), seen.at(-1)]).toEqual([true, true, true, 1]);
});

test('one that goes again before anybody has seen it does not stay in the page', async () => {
  await show({ wide: 852, widgets: 'abcdk', shown: 'abc' });
  const left = await page.evaluate(async () => {
    const all = globalThis as unknown as { put: (next: object) => void; given: () => object };
    for (const shown of ['abcdk', 'abck']) {
      all.put({ ...all.given(), shown });
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    }
    await new Promise((done) => setTimeout(done, 600));
    return [...document.querySelectorAll('.nk-wg__cell')].map((cell) => (cell.hasAttribute('inert') ? 'gone' : (cell.querySelector('.nk-wdg__title')?.textContent ?? '+')));
  });
  expect(left).toEqual(['a', 'b', 'c', 'k', '+']);
});

test('the filter back and forth as quickly as it goes: at the end nobody is at the wrong place, and nobody is there twice', async () => {
  await show({ wide: 852, high: 1200, widgets: 'aBcdEfgHijk' });
  for (const [shown, wait] of [['adg', 40], [undefined, 10], ['BcE', 90], ['k', 60], [undefined, 170], ['aBc', 0], ['Hijk', 30], ['aBcdEfgHijk', 50], ['', 20], ['ck', 100], ['cdk', 0]] as const) {
    await change({ shown });
    await page.waitForTimeout(wait);
  }
  await rests();
  expect(farthest(await places(), expected('cdk', 852))).toBe(0);
  expect(await page.evaluate(() => [...document.querySelectorAll('.nk-wg__cell')].map((cell) => [getComputedStyle(cell).opacity, getComputedStyle(cell).scale]).flat())).toEqual(['1', 'none', '1', 'none', '1', 'none', '1', 'none']);
});

test.each([
  ['b', 'large', 'abcdefg+'],
  // It has no room any more where it was, so it goes to the next row, and a small one goes up into its place.
  ['d', 'large', 'abcedfg+'],
  ['d', 'wide', 'abcedfg+'],
  ['c', 'tall', 'abcdefg+'],
] as const)('%s becomes %s and a square again: it keeps its corner when it can, the others glide, nothing jumps, and the focus stays', async (id, shape, seen) => {
  await show({ wide: 852, high: 1200, widgets: 'abcdefg' });
  await focus(id);
  const [before, shapes] = [await places(), { [id]: shape }];
  for (const [next, should] of [[shapes, expected('abcdefg', 852, { shapes })], [undefined, before]] as const) {
    const pictures = await film(() => change({ shapes: next }));
    expect([leap(pictures) < 0.15, await focused()]).toEqual([true, `${id} ${id}`]);
    await rests();
    expect([farthest(await places(), should), await order()]).toEqual([0, next ? seen : 'abcdefg+']);
  }
});
test('one that has just become large lies above those that make room for it', async () => {
  await show({ wide: 852, widgets: 'abcdefg' });
  const above = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nk-wg__cell')].filter((one) => getComputedStyle(one).zIndex === '1').map((one) => one.querySelector('.nk-wdg__title')!.textContent).join(''));
  await change({ shapes: { a: 'large' } });
  expect(await above()).toBe('a');
  await rests();
  expect(await above()).toBe('');
});
test('shapes and filters in quick turns: at the end everybody is at his place, and nobody is there twice', async () => {
  await show({ wide: 852, high: 1200, widgets: 'a1cD6fg' });
  for (const [next, wait] of [[{ shapes: { a: 'large' } }, 60], [{ shown: 'ac6' }, 40], [{ shapes: { 6: 'square' } }, 10], [{ shown: undefined }, 90], [{ shapes: { a: 'wide', D: 'large' } }, 30], [{ shown: 'cDfg', shapes: undefined }, 100], [{ shown: undefined, shapes: { c: 'large' } }, 0]] as const) {
    await change(next);
    await page.waitForTimeout(wait);
  }
  await rests();
  expect([farthest(await places(), expected('a1cD6fg', 852, { shapes: { c: 'large' } })), (await order()).length]).toEqual([0, 8]);
});

test.each([[false], [true]])('far down on the page, a filter that leaves two scrolls it back without a jump. Nothing is below the grid: %p', async (isLast) => {
  await show({ wide: 419, high: 700, widgets: 'aBcdEfgHijk', isLast });
  await page.evaluate(() => (document.getElementById('page')!.scrollTop = 99_999));
  const from = await page.evaluate(() => document.getElementById('page')!.scrollTop);
  expect(from).toBeGreaterThan(700);
  const pictures = await film(() => change({ shown: 'aj' }));
  expect([pictures[1]!.scrolled, pictures.at(-1)!.scrolled]).toEqual([from, 0]);
  expect(Math.max(...pictures.slice(1).map(({ scrolled }, i) => Math.abs(scrolled - pictures[i]!.scrolled)))).toBeLessThan(from / 5);
});

test('when the page gets narrower, the squares follow at once, and they glide when there is one less beside each other', async () => {
  await show({ wide: 900, widgets: 'aBcdEfg' });
  await change({ wide: 880 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect([farthest(await places(), expected('aBcdEfg', 880)), await page.locator('[data-moves]').count()]).toEqual([0, 0]);
  expect(leap(await film(() => change({ wide: 840 })))).toBeLessThan(0.15);
  await rests();
  expect(farthest(await places(), expected('aBcdEfg', 840))).toBe(0);
});

test('without motion, everything is simply there', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show({ wide: 852, widgets: 'aBcdEfg' });
  await change({ shown: 'adg' });
  expect(farthest(await places(), expected('adg', 852))).toBe(0);
  await change({ shown: undefined, shapes: { c: 'large' } });
  expect(farthest(await places(), expected('aBcdEfg', 852, { shapes: { c: 'large' } }))).toBe(0);
  await page.emulateMedia({ reducedMotion: null });
});

test('the last place goes and comes like a card', async () => {
  await show({ wide: 852, widgets: 'ab' });
  await change({ can: 'or' });
  expect(Object.keys(await places())).toEqual(['a', 'b', '+ gone']);
  await rests();
  expect(Object.keys(await places())).toEqual(['a', 'b']);
  await change({ can: 'ora' });
  await rests();
  expect(farthest(await places(), expected('ab', 852))).toBe(0);
});

test('one that falls over says so in its place, and all others stay', async () => {
  await show({ wide: 852, widgets: 'aBcd', fails: 'B' });
  const wrong = page.locator('.nk-wg__cell', { hasText: 'Could not load.' });
  expect([await wrong.count(), await order(), farthest(await places(), expected('aBcd', 852))]).toEqual([1, 'aBcd+', 0]);
  await wrong.getByRole('button', { name: 'Try again' }).click();
  expect(await wrong.count()).toBe(1);
  await change({ fails: undefined });
  await wrong.getByRole('button', { name: 'Try again' }).click();
  expect([await wrong.count(), await order()]).toEqual([0, 'aBcd+']);
});

test('a list with the same widget twice shows it once', async () => {
  await show({ wide: 852, widgets: 'abaca' });
  expect(farthest(await places(), expected('abc', 852))).toBe(0);
});
