// What only a browser can tell about `onOpenHeight` of the message box: that it says the height at the end of a movement, and says it at its beginning. `bun run pictures:browser`.
import { expect, test } from 'bun:test';
import { change, click, drawn, each, hold, job, page, PHONE, show, TWO, useBox } from './box';
import type { Given } from './running';

useBox();
const heights = (): Promise<number[]> => page.evaluate(() => (globalThis as unknown as { heights: number[] }).heights);
/** How much higher the box is right now. The drawing of its edge says so. */
const higher = (): Promise<number> =>
  page.evaluate(() => {
    const edge = document.querySelector('.nk-ci-line__edge');
    return edge ? Math.round(document.querySelector('.nk-ci-line')!.getBoundingClientRect().top - edge.getBoundingClientRect().top) : 0;
  });
const last = async (): Promise<number> => (await heights()).at(-1)!;
const ASKS: Given = { jobs: [], questions: [{ id: 'build' }] };

test('it is there from the first moment when a question is, and says nothing when nothing is open', async () => {
  await show(TWO);
  expect(await heights()).toEqual([]);
  await show(ASKS);
  expect(await heights()).toHaveLength(1);
  expect(Math.abs((await last()) - (await higher()))).toBeLessThanOrEqual(1);
});

test('it is called once at the beginning of a movement, with the height at its end, and with 0 as soon as the box closes', async () => {
  await show(TWO);
  await hold();
  await click();
  const [opens] = await heights();
  const way = await each(80, higher);
  // It really moves, and nobody hears of the pictures on the way.
  expect(way.filter((one) => one > 5 && one < opens! - 5).length).toBeGreaterThan(3);
  expect(await heights()).toEqual([opens!]);
  expect(Math.abs(opens! - way.at(-1)!)).toBeLessThanOrEqual(1);
  await click();
  expect(await heights()).toEqual([opens!, 0]);
  expect((await each(80, higher)).at(-1)).toBe(0);
  expect(await heights()).toEqual([opens!, 0]);
});

test('it is called again for another question, for one job more or less, and for a narrower window', async () => {
  await show({ jobs: [], questions: [{ id: 'build' }, { id: 'tests', lines: 6 }] });
  const [first] = await heights();
  await page.getByRole('button', { name: 'Allow', exact: true }).click({ delay: 0 });
  await page.clock.runFor(800);
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await drawn();
  const second = await last();
  expect(second).toBeGreaterThan(first!);
  expect(Math.abs(second - (await higher()))).toBeLessThanOrEqual(1);

  await show({ ...TWO, expanded: true });
  const two = await last();
  await hold();
  await change({ ...TWO, expanded: true, jobs: [...TWO.jobs, job('c')] });
  const three = await last();
  expect(three).toBeGreaterThan(two);
  await each(60, higher);
  // The row that goes is still seen for a while, and it no longer counts.
  await change({ ...TWO, expanded: true });
  expect(await last()).toBe(two);
  await each(60, higher);
  expect(await heights()).toEqual([two, three, two]);
});

test('in a narrower window a question gets higher, and a long one never higher than its room', async () => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await show({ jobs: [], questions: [{ id: 'build', risk: 'Two commits get lost, and nobody can bring them back after that, because nobody else has them' }] });
  const wide = await last();
  await page.setViewportSize(PHONE);
  await drawn();
  expect(await last()).toBeGreaterThan(wide);
  expect(Math.abs((await last()) - (await higher()))).toBeLessThanOrEqual(1);

  await show({ jobs: [], questions: [{ id: 'build', lines: 200 }] });
  expect(await last()).toBeLessThan((PHONE.height * 2) / 3);
  expect(Math.abs((await last()) - (await higher()))).toBeLessThanOrEqual(1);
});
