/**
 * serve.ts: puts a page of this folder together and serves it to the browser.
 */
import { join } from 'node:path';
import { chromium, firefox, webkit, type Browser, type BrowserContextOptions } from 'playwright-core';

export async function serve(page: string) {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, page)],
    define: { 'process.env.NODE_ENV': '"production"' },
    naming: { entry: 'page.[ext]' },
  });
  const files = new Map<string, Blob>(built.outputs.map((file) => [file.path.replace(/^\.?\//, '/'), file]));
  files.set('/tokens.css', Bun.file(join(import.meta.dir, '../build/web/tokens.css')));
  files.set('/', Bun.file(join(import.meta.dir, 'index.html')));
  return Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: (request) => {
      const file = files.get(new URL(request.url).pathname);
      return file ? new Response(file) : new Response('', { status: 404 });
    },
  });
}

/**
 * The browser that takes the pictures. When something moves, a browser copies what stays and draws only the rest anew. At the edge of that, the finest line of a sign
 * comes out a little differently, and where the edge is depends on how quick the machine was. So this one draws everything itself each time, and without a graphics chip
 * so `fill()` draws every ground the same on every machine.
 */
export const openCamera = (): Promise<Browser> => chromium.launch({ args: ['--disable-partial-raster', '--disable-3d-apis'] });

/** The browser of the tests. It is Chromium on GitHub, and `BROWSER=firefox` or `webkit` tries the same in another one. */
function launch(args: string[]) {
  const name = process.env['BROWSER'] ?? 'chromium';
  if (name === 'firefox') return firefox.launch();
  if (name === 'webkit') return webkit.launch();
  return chromium.launch({ args });
}

/** Opens a page of this folder, for a test that needs a real browser. `args` are for Chromium itself, and `device` says what somebody holds in the hand. */
export async function open(file: string, args: string[] = [], device: BrowserContextOptions = {}) {
  const server = await serve(file);
  const browser = await launch(args);
  const page = await browser.newPage(device);
  await page.goto(server.url.href);
  // React draws a page a moment after the browser has loaded it. On a busy computer, a test would come first.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  const close = async (): Promise<void> => {
    await browser.close();
    await server.stop(true);
  };
  return { page, close };
}
