// Verifies that the CodeMirror demo on the Code page re-measures when a font finishes loading
// after mount, so line numbers stay aligned with their lines without waiting for the first key press.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { open } from './serve';

let page: Awaited<ReturnType<typeof open>>['page'];
let close: () => Promise<void>;
let fontServer: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const fontPath = Bun.resolveSync('@fontsource/space-mono/files/space-mono-latin-400-normal.woff2', import.meta.dir);
  const fontFile = Bun.file(fontPath);
  fontServer = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch() {
      return new Response(fontFile, {
        headers: {
          'Content-Type': 'font/woff2',
          'Access-Control-Allow-Origin': '*',
        },
      });
    },
  });
  ({ page, close } = await open('code-panel.tsx', [], { viewport: { width: 1200, height: 600 } }));
});

afterAll(async () => {
  await close();
  await fontServer.stop(true);
});

test('CodePanelDemo re-measures when Space Mono finishes loading after mount', async () => {
  const beforeLoad = await page.evaluate(() =>
    (globalThis as unknown as { mountEditor: () => Promise<number> }).mountEditor(),
  );
  const res = await page.evaluate(
    (url) =>
      (
        globalThis as unknown as {
          loadLateFont: (u: string) => Promise<{ afterLoad: number; gutterCount: number; maxDelta: number }>;
        }
      ).loadLateFont(url),
    fontServer.url.href,
  );
  expect(res.afterLoad).toBeGreaterThan(beforeLoad);
  expect(res.gutterCount).toBeGreaterThan(0);
  expect(res.maxDelta).toBeLessThanOrEqual(1);
});
