// What only a browser can tell about "Stop" on the line of the message box: that it rides on the line, that no tag ever lies on another one, that nothing
// jumps when it says something else, and that what stands above the box goes up with the line. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { boxOf, called, change, click, count, drawn, hold, job, page, show, TWO, useBox } from './box';
import type { Given } from './running';

useBox();
const RUNS: Given = { ...TWO, reply: 'runs' };
const STOPPING: Given = { ...TWO, reply: 'stopping' };

/** All tags in this moment, from the left end of the box: where they begin and end, how high their middle stands above its upper edge, and whether the line goes through it. One that comes begins as a piece of the line. */
type Tag = { id: string; left: number; right: number; high: number; onLine: boolean; isPiece: boolean };
const tags = (): Promise<Tag[]> =>
  page.evaluate(() => {
    const box = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
    const edge = document.querySelector<SVGPathElement>('.nk-ci-line__edge');
    return [...document.querySelectorAll('.nk-ci-tag')].map((tag) => {
      const at = tag.getBoundingClientRect();
      const [left, right, high] = [at.left - box.left, at.right - box.left, box.top - (at.top + at.bottom) / 2];
      // The middle of the line lies three quarters of a pixel below its upper edge.
      return { id: tag.getAttribute('data-tag')!, left, right, high, onLine: edge ? edge.isPointInStroke(new DOMPoint((left + right) / 2, 0.75 - high)) : Math.abs(high) < 1, isPiece: at.height < 3 };
    });
  });
/** What `look` finds in so many pictures of the screen, one after the other. */
async function each<T>(howMany: number, look: () => Promise<T>): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < howMany; i++) {
    await page.clock.runFor(16);
    all.push(await look());
  }
  return all;
}
const of = (id: string) => (all: Tag[]) => all.find((tag) => tag.id === id)!;

test('it stands on the line, left of the round button, with or without another tag', async () => {
  for (const given of [{ jobs: [], reply: 'runs' }, RUNS] satisfies Given[]) {
    await show(given);
    const { x, y, width } = await boxOf('.nk-ci-line');
    const stop = await boxOf('.nk-ci-tag[data-tag=stop]');
    expect(x + width - stop.x - stop.width).toBeCloseTo(62, 1);
    // Its middle lies in the middle of the line, which is one and a half wide.
    expect(Math.abs(stop.y + stop.height / 2 - y - 0.75)).toBeLessThan(0.8);
    // The round button is not below it.
    expect(stop.x + stop.width).toBeLessThan((await boxOf('.nk-ci__action')).x);
  }
});

test('it rides on the line while the box opens and closes', async () => {
  await show(RUNS);
  await hold();
  await click();
  const opens = (await each(40, tags)).map(of('stop'));
  await click();
  const closes = (await each(30, tags)).map(of('stop'));
  expect([...opens, ...closes].findIndex(({ onLine }) => !onLine)).toBe(-1);
  // On its way it is lower than the tag that pulls the line up, and at the end both are on the upper edge.
  expect(opens[4]!.high).toBeLessThan(40);
  expect(Math.round(opens.at(-1)!.high)).toBe(98);
  expect(Math.round(closes.at(-1)!.high)).toBe(0);
  // It only goes up and down.
  expect(new Set([...opens, ...closes].map(({ right }) => right.toFixed(1))).size).toBe(1);
});

test('the tag that opens gets as wide as its arrow needs on its way, and not at the end', async () => {
  await show(RUNS);
  await hold();
  const wide = async (howMany: number): Promise<number[]> => (await each(howMany, tags)).map(of('running')).map(({ left, right }) => right - left);
  const closed = (await wide(1))[0]!;
  await click();
  const opens = await wide(60);
  await click();
  const closes = await wide(60);
  // An arrow takes the place of the time.
  expect(closed - opens.at(-1)!).toBeGreaterThan(25);
  expect(Math.abs(closes.at(-1)! - closed)).toBeLessThan(0.3);
  for (const [i, one] of [...opens, ...closes].entries()) expect(Math.abs(one - ([closed, ...opens, ...closes][i] ?? one)), `picture ${i}`).toBeLessThan(12);
});

test('when it has room for its words, and none for the arrow beside them, it says less while it is open', async () => {
  await page.setViewportSize({ width: 291, height: 600 });
  const given: Given = { ...RUNS, time: undefined };
  await show(given);
  const text = (): Promise<string> => page.locator('.nk-ci-tag').first().innerText();
  expect(await text()).toBe('2 running');
  await click();
  const [running, stop] = await tags();
  expect([await text(), stop!.left - running!.right >= 7.99]).toEqual(['', true]);
  await click();
  expect(await text()).toBe('2 running');
});

test('the time comes back when there is room for it, and never lies on the words', async () => {
  await page.setViewportSize({ width: 270, height: 600 });
  await show(RUNS);
  await hold();
  await change(TWO);
  const seen = await each(45, () =>
    page.evaluate(() => {
      const [words, time] = ['.nk-ci-tag__text', '.nk-ci-tag__time'].map((one) => document.querySelector(one)!);
      return { clear: Number(getComputedStyle(time!).opacity), room: time!.getBoundingClientRect().left - words!.getBoundingClientRect().right };
    }),
  );
  expect(seen.filter(({ clear, room }) => clear > 0.02 && room < 0)).toEqual([]);
  expect([seen[4]!.clear, seen.at(-1)!.clear, Math.round(seen.at(-1)!.room)]).toEqual([0, 1, 9]);
});

test.each([270, 320, 411, 850])('no tag ever lies on another one, and nothing jumps, in a window of %d', async (width) => {
  await page.setViewportSize({ width, height: 600 });
  await show(TWO);
  await hold();
  const row = await boxOf('.nk-ci');
  let before = await tags();
  for (const next of [RUNS, STOPPING, TWO, RUNS, { ...RUNS, line: '12 running' }]) {
    await change(next);
    for (const now of await each(40, tags)) {
      const [running, stop] = [of('running')(now), of('stop')(now)];
      if (stop && !stop.isPiece) expect(stop.left - running.right).toBeGreaterThan(0);
      // In one picture, no end of a tag goes further than a part of its way.
      for (const tag of now) {
        const was = of(tag.id)(before);
        if (was) expect(Math.max(Math.abs(tag.left - was.left), Math.abs(tag.right - was.right)), tag.id).toBeLessThan(18);
      }
      before = now;
    }
    const [running, stop] = [of('running')(before), of('stop')(before)];
    if (stop) expect(stop.left - running.right).toBeGreaterThanOrEqual(7.99);
  }
  expect(await boxOf('.nk-ci')).toEqual(row);
}, 30_000);

test('with little room the time goes first, and then the words. Whoever only hears it hears all of it', async () => {
  const says = (): Promise<string[]> =>
    page.locator('.nk-ci-tag').evaluateAll((all) =>
      all.map((tag) => {
        const number = getComputedStyle(tag.querySelector('.nk-ci-tag__words')!, '::after').content;
        return `${(tag as HTMLElement).innerText.replace(/\s+/g, ' ').trim()}${number === 'none' ? '' : ` only ${number}`}`;
      }),
    );
  const sizes: [number, string][] = [[411, '2 running 3:30 PM'], [320, '2 running'], [270, 'only "2"'], [411, '2 running 3:30 PM']];
  await show(RUNS);
  for (const [width, words] of sizes) {
    await page.setViewportSize({ width, height: 600 });
    await drawn();
    expect((await says()).map((one) => one.trim())).toEqual([words, 'Stop']);
    expect(await page.locator('.nk-ci-tag').first().getAttribute('aria-label')).toBe('2 running, next at 3:30 PM');
  }
  // When the reply is done, there is room again.
  await page.setViewportSize({ width: 270, height: 600 });
  await change(TWO);
  expect(await says()).toEqual(['2 running 3:30 PM']);
});

test('words without a number end with "…" when they have no room, and "Stop" keeps its own', async () => {
  await page.setViewportSize({ width: 340, height: 600 });
  await show({ ...RUNS, line: 'All tests of the app and of the website' });
  const look = (): Promise<[string, boolean][]> => page.locator('.nk-ci-tag__text').evaluateAll((all) => all.map((one) => [one.textContent!, one.scrollWidth > one.clientWidth]));
  expect(await look()).toEqual([['All tests of the app and of the website', true], ['Stop', false]]);
  const [running, stop] = await tags();
  expect([stop!.left - running!.right >= 7.99, running!.right - running!.left > 100]).toEqual([true, true]);
  await page.setViewportSize({ width: 850, height: 600 });
  await drawn();
  expect((await look()).map(([, isCut]) => isCut)).toEqual([false, false]);
});

test('"Stop" becomes "Stopping", and grows to the left', async () => {
  await show(RUNS);
  await hold();
  const before = of('stop')(await tags());
  await change(STOPPING);
  const grows = (await each(45, tags)).map(of('stop'));
  const wide = grows.map(({ left, right }) => right - left);
  expect(Math.abs(wide[0]! - (before.right - before.left))).toBeLessThan(6);
  expect(wide.at(-1)! - (before.right - before.left)).toBeGreaterThan(20);
  expect(new Set([before, ...grows].map(({ right }) => right.toFixed(1))).size).toBe(1);
  // At rest it is as wide as its words want to be.
  expect(await page.locator('.nk-ci-tag[data-tag=stop]').evaluate((tag) => [(tag as HTMLElement).style.width, [...tag.querySelectorAll('.nk-ci-tag__text')].every((words) => words.scrollWidth <= words.clientWidth)])).toEqual(['', true]);
});

test('a tag whose font comes later is as wide as before when something begins to move', async () => {
  await show(TWO);
  const other = await page.addStyleTag({ content: '.nk-ci-tag { letter-spacing: 1px; }' });
  await drawn();
  await hold();
  const { right } = of('running')(await tags());
  await change(RUNS);
  for (const now of await each(20, tags)) expect(Math.abs(of('running')(now).right - right)).toBeLessThan(0.3);
  await other.evaluate((sheet) => (sheet as Element).remove());
});

test('one can hit it like something of 48, and what lies beside and below it stays what it is', async () => {
  await show(RUNS);
  const stop = '.nk-ci-tag[data-tag=stop]';
  /** Clicks beside or on something: `x` from its left to its right end, and `y` pixels below its lower edge, or above its upper one. Inside of the round button, it is from its lower edge. */
  const at = async (selector: string, x: number, y: number): Promise<string> => {
    const { x: left, y: top, width, height } = await boxOf(selector);
    const before = (await called()).length;
    const isInside = selector !== stop;
    await page.mouse.click(left + width * x, y < 0 && !isInside ? top + y : top + height + y);
    return (await called()).slice(before).join() || (await page.evaluate(() => document.activeElement!.tagName));
  };
  expect([await at(stop, 0.5, -11), await at(stop, 0.5, -14), await at(stop, 0.1, 9)]).toEqual(Array(3).fill('stop the reply'));
  expect([await at('.nk-ci__action', 0.5, -20), await at('.nk-ci__action', 0.1, -20), await at(stop, 0.2, 14)]).toEqual(['mic', 'mic', 'TEXTAREA']);
  await click();
  expect([await at(stop, 0.5, -11), await at(stop, 0.5, -24)]).toEqual(Array(2).fill('stop the reply'));
  // The "Stop" of a job stands right below it.
  expect(await at('.nk-job .nk-small', 0.2, -20)).toBe('stop a');
  expect(await count('.nk-ci-line__list')).toBe(1);
});

/** How far something is above the box and its tags, up to 30. */
const away = (selector: string): Promise<number> =>
  page.locator(selector).evaluate((other) => {
    const { left, right, bottom } = other.getBoundingClientRect();
    const box = document.querySelector('.nk-ci-line')!.getBoundingClientRect();
    const ground = document.querySelector<SVGPathElement>('.nk-ci-line__ground');
    const tags = [...document.querySelectorAll('.nk-ci-tag')].map((tag) => tag.getBoundingClientRect());
    const places = Array.from({ length: 21 }, (_, i) => left + ((right - left) * i) / 20);
    for (let far = 0; far < 30; far += 0.5) {
      const y = bottom + far;
      if (tags.some((tag) => tag.left < right && tag.right > left && y >= tag.top)) return far;
      if (places.some((x) => (ground ? ground.isPointInFill(new DOMPoint(x - box.left, y - box.top)) : y >= box.top))) return far;
    }
    return 30;
  });

// A picture has some room of its own around it, for the button that takes it away.
test.each([['chip', '.nk-ci-host__ctx', 8], ['picture', '.nk-ap__tile', 16]] as const)('a %s above the box rides up on the line, and never lies on it or on a tag', async (what, selector, far) => {
  const given: Given = { ...RUNS, [what]: true };
  await show(given);
  expect(await away(selector)).toBe(far);
  await hold();
  await click();
  for (const one of await each(40, () => away(selector))) expect(one).toBeGreaterThan(far - 2);
  expect(await away(selector)).toBe(far);
  await click();
  for (const one of await each(40, () => away(selector))) expect(one).toBeGreaterThan(far - 2);
  expect(await away(selector)).toBe(far);
  expect(await page.locator('.nk-ci-host > :first-child').evaluate((other) => (other as HTMLElement).style.transform)).toBe('');
}, 30_000);

test('a picture that comes while the box is open stands above it, too, and goes up when the list gets longer', async () => {
  await show({ ...RUNS, expanded: true });
  const row = await boxOf('.nk-ci');
  await change({ ...RUNS, expanded: true, picture: true });
  const { y } = await boxOf('.nk-ap__tile');
  expect(await away('.nk-ap__tile')).toBe(16);
  await change({ ...RUNS, expanded: true, picture: true, jobs: [...TWO.jobs, job('c')] });
  expect([await away('.nk-ap__tile'), y - (await boxOf('.nk-ap__tile')).y]).toEqual([16, 44]);
  await change({ ...RUNS, expanded: true });
  expect([await count('.nk-ap'), await boxOf('.nk-ci')]).toEqual([0, row]);
});

test.each(['prepend', 'append'] as const)('a class of the app counts for the pill, its line and what stands above them, whoever comes first: %s', async (where) => {
  const sheet = await page.evaluateHandle((place) => {
    const style = Object.assign(document.createElement('style'), { textContent: '.mine { max-width: 500px; margin-bottom: 12px; }' });
    document.head[place](style);
    return style;
  }, where);
  await page.setViewportSize({ width: 900, height: 700 });
  await show({ ...RUNS, picture: true, className: 'mine' });
  const [frame, pill, stop, picture] = await Promise.all(['.mine', '.nk-ci', '.nk-ci-tag[data-tag=stop]', '.nk-ap__tile'].map(boxOf));
  // In the middle of the chat, as without a class, and everything in it goes along.
  expect([frame!.width, pill!.width, pill!.x, frame!.x + 250, await count('.mine')]).toEqual([500, 500, frame!.x, 450, 1]);
  expect(pill!.x + pill!.width - stop!.x - stop!.width).toBeCloseTo(62, 1);
  expect(picture!.x - pill!.x).toBeLessThan(20);
  await sheet.evaluate((style) => style.remove());
});

test('nothing of it is left on the page when the last tag has gone', async () => {
  await show({ jobs: [], chip: true, reply: 'runs' });
  await hold();
  await change({ jobs: [], chip: true });
  await page.clock.runFor(1500);
  expect(await page.evaluate(() => [...document.querySelectorAll('.nk-ci-line, .nk-ci-host__ctx')].map((one) => one.getAttribute('style')).filter(Boolean))).toEqual([]);
  expect(await page.evaluate(() => [document.querySelector('.nk-ci-line')!.hasAttribute('data-moves'), document.querySelectorAll('.nk-ci-tag').length])).toEqual([false, 0]);
});
