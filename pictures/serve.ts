/**
 * serve.ts: puts a page of this folder together and serves it to the browser.
 */
import { join } from 'node:path';

export async function serve(page: 'page.tsx' | 'streaming.tsx') {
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
