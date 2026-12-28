/**
 * reset.browser.ts: every part looks the same in an app with Tailwind and in one without. `bun run pictures:browser`.
 *
 * Tailwind takes away what a browser does by itself: the space around a paragraph, the numbers of a list, the font of a button. And it measures
 * every element with its padding and its edge. So a part says itself what it needs, and leaves nothing of that to the app.
 */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { compile } from 'tailwindcss';
import { compare } from './compare';
import type { Scene } from './scene';
import { serve } from './serve';

const PARTS = join(import.meta.dir, '../packages/react/src');
const OUT = join(import.meta.dir, 'out/tailwind');

type Shown = Pick<Scene, 'name' | 'widths' | 'mouse'>;
type OnPage = {
  scenes: Shown[];
  show: (name: string, theme: string) => Promise<void>;
  measure: (sheets: Record<string, string>) => { rules: number; left: string[] };
  read: () => { lines: number; missing: string[] };
};

let server: Awaited<ReturnType<typeof serve>>;
let browser: Browser;
/** The same page twice: alone, and in an app with Tailwind. */
let alone: Page;
let inApp: Page;

/** What an app with Tailwind has on its page, together with the two fonts from our tokens. */
async function tailwind(): Promise<string> {
  const { build } = await compile('@import "tailwindcss"; @theme inline { --font-sans: var(--font-family-sans); --font-mono: var(--font-family-mono); }', {
    loadStylesheet: async (_id, base) => {
      const path = Bun.resolveSync('tailwindcss/index.css', import.meta.dir);
      return { path, base, content: await Bun.file(path).text() };
    },
  });
  return build([]);
}

async function openPage(css?: string): Promise<Page> {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(server.url.href, { waitUntil: 'load' });
  // An app has it before our sheets. Its layer makes it weaker than all of them, wherever it is.
  if (css) await page.evaluate((text) => document.head.prepend(Object.assign(document.createElement('style'), { textContent: text })), css);
  return page;
}

beforeAll(async () => {
  server = await serve('reset.tsx');
  browser = await chromium.launch();
  [alone, inApp] = await Promise.all([openPage(), openPage(await tailwind())]);
});
afterAll(async () => {
  await browser.close();
  await server.stop(true);
});

async function take(page: Page, { name, mouse }: Shown, width: number): Promise<Buffer> {
  await page.setViewportSize({ width, height: 800 });
  await page.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark'), name);
  if (mouse) await page.hover(mouse);
  const picture = await page.locator('#picture').screenshot({ animations: 'disabled' });
  if (mouse) await page.mouse.move(0, 0);
  return picture;
}

test('every part looks the same in an app with Tailwind', async () => {
  const scenes = await alone.evaluate(() => (globalThis as unknown as OnPage).scenes);
  const different: string[] = [];
  for (const scene of scenes) {
    for (const width of scene.widths) {
      const [one, two] = await Promise.all([take(alone, scene, width), take(inApp, scene, width)]);
      if (one.equals(two)) continue;
      const { changed, difference } = compare(PNG.sync.read(one), PNG.sync.read(two));
      if (changed === 0) continue;
      different.push(`${scene.name} ${width}: ${changed} pixels`);
      await mkdir(OUT, { recursive: true });
      for (const [what, picture] of [['alone', one], ['in-app', two], ['difference', PNG.sync.write(difference)]] as const) await writeFile(join(OUT, `${scene.name}.${width}.${what}.png`), picture);
    }
  }
  expect(different).toEqual([]);
}, 120_000);

test('what is closed cannot be reached with the keyboard', async () => {
  for (const page of [alone, inApp]) {
    await page.evaluate(() => (globalThis as unknown as OnPage).show('lists', 'dark'));
    const links: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      links.push(await page.evaluate(() => document.activeElement?.getAttribute('href') ?? ''));
    }
    expect(links.filter(Boolean)).toEqual(['#open']);
  }
});

// Our tokens have no 13. So the words in a table and in a tree are as large as the ones around them, and which size they should have is still open.
// Whoever decides it takes this away.
const OPEN = /var\(--font-size-13\)/;

test('every part brings each value that it reads', async () => {
  const missing = new Set<string>();
  let lines = 0;
  for (const { name } of await alone.evaluate(() => (globalThis as unknown as OnPage).scenes)) {
    const found = await alone.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark').then(() => (globalThis as unknown as OnPage).read()), name);
    lines += found.lines;
    for (const one of found.missing) if (!OPEN.test(one)) missing.add(one);
  }
  expect(lines).toBeGreaterThan(30_000);
  expect([...missing]).toEqual([]);
});

/** Every style sheet of the package by its name, also of parts that are in no picture. */
async function sheets(): Promise<Record<string, string>> {
  const all: Record<string, string> = {};
  for (const file of new Bun.Glob('**/*.tsx').scanSync(PARTS)) {
    if (file.includes('.test.')) continue;
    const uses = [...(await Bun.file(join(PARTS, file)).text()).matchAll(/<ComponentStyles name="([^"]*)" css=\{(\w+)\}/g)];
    if (uses.length === 0) continue;
    const module = (await import(join(PARTS, file))) as Record<string, string>;
    // Some are not exported. Those are in the page by now.
    for (const [, name, constant] of uses) all[name!] ??= module[constant!] ?? (await alone.evaluate((is) => document.querySelector(`style[data-href~="nockerl-${is}"]`)?.textContent ?? '', name!));
  }
  return all;
}

test('every element with a padding or an edge is measured with both', async () => {
  const all = await sheets();
  expect(Object.keys(all).filter((name) => !all[name])).toEqual([]);
  const { rules, left } = await alone.evaluate((texts) => (globalThis as unknown as OnPage).measure(texts), all);
  expect(rules).toBeGreaterThan(200);
  expect(left).toEqual([]);
});
