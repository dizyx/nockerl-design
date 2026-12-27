#!/usr/bin/env bun
/**
 * run.ts: takes a picture of every scene, in both themes, and compares it with the approved one.
 *
 *   bun run pictures               all of them
 *   bun run pictures button tabs   only these scenes
 *
 * GitHub runs it for every pull request, and only its pictures count (README.md says why). What is
 * different ends up in pictures/out: `before`, `after`, and `difference` with every changed pixel in red.
 */
import { appendFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { chromium, type Browser, type Page } from 'playwright-core';
import { compare } from './compare';
import { SCENES, type Scene } from './scenes';

export const APPROVED = join(import.meta.dir, 'approved');
const OUT = join(import.meta.dir, 'out');
const THEMES = ['dark', 'light'] as const;
/** How many windows take pictures at the same time. */
const WINDOWS = 4;

interface Shot {
  file: string;
  scene: Scene;
  width: number;
  theme: (typeof THEMES)[number];
}

function shotsOf(names: string[]): Shot[] {
  const unknown = names.filter((name) => !SCENES.some((scene) => scene.name === name));
  if (unknown.length > 0) throw new Error(`There is no scene called ${unknown.join(', ')}. There are: ${SCENES.map(({ name }) => name).join(', ')}`);
  return SCENES.filter(({ name }) => names.length === 0 || names.includes(name)).flatMap((scene) =>
    scene.widths.flatMap((width) =>
      THEMES.map((theme) => ({ file: [scene.name, ...(scene.widths.length > 1 ? [width] : []), theme, 'png'].join('.'), scene, width, theme })),
    ),
  );
}

/** Puts the page with the scenes together and serves it. */
async function servePage() {
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'page.tsx')], define: { 'process.env.NODE_ENV': '"production"' } });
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

async function openWindow(browser: Browser, address: string): Promise<Page> {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto(address, { waitUntil: 'load' });
  return page;
}

async function take(page: Page, { scene, width, theme }: Shot): Promise<Buffer> {
  await page.setViewportSize({ width, height: 800 });
  await page.evaluate(([name, tone]) => (globalThis as unknown as { show: (name: string, theme: string) => Promise<void> }).show(name, tone), [scene.name, theme] as const);
  // What moves for ever is stopped at its beginning, and what moves once is at its end.
  return page.locator('#picture').screenshot({ animations: 'disabled' });
}

/** What the pull request says about a picture. `null` when nothing is different. */
async function judge(file: string, picture: Buffer | null): Promise<string | null> {
  const approved = await readFile(join(APPROVED, file)).catch(() => null);
  const keep = async (folder: string, content: Buffer): Promise<void> => writeFile(join(OUT, folder, file), content);
  if (!approved && picture) return keep('after', picture).then(() => 'new');
  if (approved && !picture) return keep('before', approved).then(() => 'its scene is gone');
  if (!approved || !picture || approved.equals(picture)) return null;
  const { changed, difference } = compare(PNG.sync.read(approved), PNG.sync.read(picture));
  if (changed === 0) return null;
  await Promise.all([keep('before', approved), keep('after', picture), keep('difference', PNG.sync.write(difference))]);
  return `${changed} pixels are different`;
}

if (import.meta.main) {
  const names = process.argv.slice(2);
  const shots = shotsOf(names);
  const started = performance.now();
  await rm(OUT, { recursive: true, force: true });
  await Promise.all(['before', 'after', 'difference'].map((folder) => mkdir(join(OUT, folder), { recursive: true })));

  const server = await servePage();
  const browser = await chromium.launch();
  const found: { file: string; what: string }[] = [];
  const waiting = [...shots];
  await Promise.all(
    Array.from({ length: Math.min(WINDOWS, shots.length) }, async () => {
      const page = await openWindow(browser, server.url.href);
      for (let shot = waiting.shift(); shot; shot = waiting.shift()) {
        const what = await judge(shot.file, await take(page, shot));
        if (what) found.push({ file: shot.file, what });
      }
    }),
  );
  await browser.close();
  await server.stop(true);

  if (names.length === 0) {
    const known = new Set(shots.map(({ file }) => file));
    for (const file of await readdir(APPROVED).catch(() => [])) {
      const what = known.has(file) ? null : await judge(file, null);
      if (what) found.push({ file, what });
    }
  }

  found.sort((a, b) => a.file.localeCompare(b.file));
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${shots.length} pictures in ${seconds} s, ${found.length} not as approved`);
  for (const { file, what } of found) console.log(`  ${file}: ${what}`);
  if (process.env['GITHUB_STEP_SUMMARY'] && found.length > 0) {
    const rows = found.map(({ file, what }) => `| ${file} | ${what} |`).join('\n');
    await appendFile(process.env['GITHUB_STEP_SUMMARY'], `The file \`pictures\` below has each of them before, after, and the difference.\n\n| Picture | |\n|---|---|\n${rows}\n`);
  }
  if (found.length > 0) {
    console.log(`\nLook at them in pictures/out, in both themes. pictures/README.md says how to approve them.`);
    process.exit(1);
  }
}
