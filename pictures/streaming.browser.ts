// Nothing moves while a reply is being written: the bubble has its width from the first word on, and the words
// that are there stay where they are. Only a browser knows where things are, so this runs beside the pictures:
// `bun run pictures:streaming`.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { chromium, type Browser, type Page } from 'playwright-core';
import { serve } from './serve';

const REPLY = `Yes.
The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness.
The file is packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/NockerlMessage.kt`;

let browser: Browser;
let page: Page;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  server = await serve('streaming.tsx');
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(server.url.href);
});
afterAll(async () => {
  await browser.close();
  await server.stop(true);
});

/** Where the bubble is, and where the first letter of each paragraph is. */
const look = (text: string) =>
  page.evaluate(async (words) => {
    await (globalThis as unknown as { write: (text: string) => Promise<void> }).write(words);
    const bubble = document.querySelector('.nk-msg__bubble')!.getBoundingClientRect();
    const starts = [...document.querySelectorAll('.nk-msg__bubble p')].map((line) => {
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
