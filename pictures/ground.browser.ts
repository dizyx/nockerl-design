// What only a browser can tell about the ground of triangles: how high its box is, and that nothing on it gets lost. `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('ground.tsx', [], { reducedMotion: 'reduce' })));
afterAll(() => close());

const measure = (name: string): Promise<{ high: number; on: [number, number][] }> =>
  page.evaluate((one) => (globalThis as unknown as { measure: (name: string) => { high: number; on: [number, number][] } }).measure(one), name);

test('on a narrow phone the box grows with what stands on it, and nothing is cut off', async () => {
  // Two blocks of 150, 8 between them, 16 above and below, and an edge of 1.
  expect(await measure('much')).toEqual({ high: 342, on: [[17, 167], [175, 325]] });
});

test('with little on it, the box is as high as ever, and it stands at the bottom', async () => {
  expect(await measure('little')).toEqual({ high: 180, on: [[123, 163]] });
});

test('with nothing on it, too, and never lower than 64', async () => {
  expect(await measure('nothing')).toEqual({ high: 180, on: [] });
  expect(await measure('tiny')).toEqual({ high: 64, on: [] });
});

test('a box with a height of its own keeps it, and a list on it scrolls', async () => {
  expect(await measure('list')).toEqual({ high: 200, on: [[17, 183]] });
});

test('without its edge it fills the box around it, however high that is', async () => {
  expect((await measure('bare')).high).toBe(40);
});

test('a message right on it stands where it would stand in a chat, and breaks no earlier', async () => {
  const { onIt, inABox } = await page.evaluate(() => (globalThis as unknown as { messages: () => { onIt: number[][]; inABox: number[][] } }).messages());
  expect(inABox).toHaveLength(5);
  expect(onIt).toEqual(inABox);
});
