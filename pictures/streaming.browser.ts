// Nothing moves while a reply is being written: the bubble has its width from the first word on, and the words
// that are there stay where they are. Only a browser knows where things are, so this runs beside the pictures:
// `bun run pictures:browser`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

const REPLY = `Yes, and it is easy to repair
The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness.
The file is packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/NockerlMessage.kt
The tests run now`;

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
beforeAll(async () => void ({ page, close } = await open('streaming.tsx')));
afterAll(() => close());

/** Where the bubble is, and where the first letter of each block is. */
const look = (text: string) =>
  page.evaluate(async (words) => {
    await (globalThis as unknown as { write: (text: string) => Promise<void> }).write(words);
    const bubble = document.querySelector('.nk-msg__bubble')!.getBoundingClientRect();
    const starts = [...document.querySelectorAll('.nk-prose :is(h2, p, li)')].map((line) => {
      const range = document.createRange();
      range.setStart(line.firstChild ?? line, 0);
      const { x, y } = range.getBoundingClientRect();
      return [x, y];
    });
    return { left: bubble.left, top: bubble.top, width: bubble.width, starts };
  }, text);

test.each([411, 850, 1280, 1680])('in a window of %i pixels', async (width) => {
  await page.setViewportSize({ width, height: 900 });
  const end = await look(REPLY);
  // Piece by piece, as it comes from the agent. The pieces end in the middle of a word, too.
  for (let to = 3; to < REPLY.length; to += 7) {
    const now = await look(REPLY.slice(0, to));
    expect([now.left, now.top, now.width]).toEqual([end.left, end.top, end.width]);
    const written = now.starts.filter(([x, y]) => x || y);
    expect(written).toEqual(end.starts.slice(0, written.length));
  }
});
