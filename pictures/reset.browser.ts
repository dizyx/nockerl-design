/**
 * reset.browser.ts: every part looks the same in every app. `bun run pictures:browser`.
 *
 * Tailwind takes away what a browser does by itself: the space around a paragraph, the numbers of a list, the font of a button. And it measures
 * every element with its padding and its edge. So a part says itself what it needs, and leaves nothing of that to the app.
 *
 * And every app puts our sheets into another order. Where two of them say something about the same element, the stronger rule has to win, and
 * not the one that comes last.
 */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { compile } from 'tailwindcss';
import { compare } from './compare';
import type { Scene } from './scene';
import { openCamera, serve } from './serve';
import { seeAll, WINDOW } from './whole';

const PARTS = join(import.meta.dir, '../packages/react/src');
const OUT = join(import.meta.dir, 'out/apps');

type Shown = Pick<Scene, 'name' | 'widths' | 'high' | 'waitFor' | 'mouse' | 'focus'>;
type OnPage = {
  scenes: Shown[];
  show: (name: string, theme: string) => Promise<void>;
  rest: () => Promise<void>;
  measure: (sheets: Record<string, string>) => { rules: number; left: string[] };
  read: () => { lines: number; missing: string[] };
};

let server: Awaited<ReturnType<typeof serve>>;
let browser: Browser;
/** The same page three times: alone, in an app with Tailwind, and with our sheets in the opposite order. */
let alone: Page;
let inApp: Page;
let backwards: Page;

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
  browser = await openCamera();
  [alone, inApp, backwards] = await Promise.all([openPage(), openPage(await tailwind()), openPage()]);
});
afterAll(async () => {
  await browser.close();
  await server.stop(true);
});

/** Puts the first of our sheets last, and the last one first. */
const turn = (page: Page): Promise<void> => page.evaluate(() => document.querySelectorAll('style[data-href]').forEach((sheet) => document.head.prepend(sheet)));

async function take(page: Page, { name, high, waitFor, mouse, focus }: Shown, width: number): Promise<Buffer> {
  await page.setViewportSize({ width, height: high ?? WINDOW });
  await page.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark'), name);
  if (page === backwards) {
    await turn(page);
    // For the browser these are new sheets, so everything that moves begins once more.
    await page.evaluate(() => (globalThis as unknown as OnPage).rest());
  }
  if (waitFor) await page.waitForSelector(waitFor);
  if (!high) await seeAll(page, width);
  if (mouse) await page.hover(mouse);
  if (focus) {
    await page.keyboard.press('Tab');
    await page.locator(focus).focus();
  }
  const picture = await page.locator('#picture').screenshot({ animations: 'disabled' });
  if (focus) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  if (mouse) await page.mouse.move(0, 0);
  // The next scene brings more of them, and those have to come after these.
  if (page === backwards) await turn(page);
  return picture;
}

test('every part looks the same in every app', async () => {
  const scenes = await alone.evaluate(() => (globalThis as unknown as OnPage).scenes);
  const different: string[] = [];
  for (const scene of scenes) {
    for (const width of scene.widths) {
      const [one, ...others] = await Promise.all([alone, inApp, backwards].map((page) => take(page, scene, width)));
      for (const [at, app] of (['with-tailwind', 'sheets-turned-around'] as const).entries()) {
        const two = others[at]!;
        if (one!.equals(two)) continue;
        const { changed, difference } = compare(PNG.sync.read(one!), PNG.sync.read(two));
        if (changed === 0) continue;
        different.push(`${scene.name} ${width} ${app}: ${changed} pixels`);
        await mkdir(OUT, { recursive: true });
        for (const [what, picture] of [['alone', one!], [app, two], [`${app}.difference`, PNG.sync.write(difference)]] as const) await writeFile(join(OUT, `${scene.name}.${width}.${what}.png`), picture);
      }
    }
  }
  expect(different).toEqual([]);
  // Every scene three times: a minute and a half on GitHub, and more than two minutes on one of its slow days.
}, 300_000);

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

test('every part brings each value that it reads', async () => {
  const missing = new Set<string>();
  let lines = 0;
  for (const { name } of await alone.evaluate(() => (globalThis as unknown as OnPage).scenes)) {
    const found = await alone.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark').then(() => (globalThis as unknown as OnPage).read()), name);
    lines += found.lines;
    for (const one of found.missing) missing.add(one);
  }
  expect(lines).toBeGreaterThan(30_000);
  expect([...missing]).toEqual([]);
}, 60_000);

// An app with letters of 16 had them in a table and in a tree, too, where they had no room. What an app itself puts into a card is up to the app.
test('no part takes the size of its letters from the page', async () => {
  const taken = new Set<string>();
  let texts = 0;
  for (const { name } of await alone.evaluate(() => (globalThis as unknown as OnPage).scenes)) {
    await alone.evaluate((scene) => (globalThis as unknown as OnPage).show(scene, 'dark'), name);
    const found = await alone.evaluate(() => {
      const page = [document.documentElement, document.body, document.getElementById('picture')!];
      const written = [...document.body.querySelectorAll<HTMLElement>('[class*="nk-"], [class*="nk-"] *')].filter(
        (element) => element.tagName !== 'STYLE' && [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()),
      );
      const sizes = (): string[] => written.map((element) => getComputedStyle(element).fontSize);
      const before = sizes();
      for (const element of page) element.style.fontSize = '23px';
      const after = sizes();
      for (const element of page) element.style.fontSize = '';
      const changed = written.filter((element, at) => before[at] !== after[at] && getComputedStyle(element).clipPath === 'none');
      return { texts: written.length, taken: changed.map((element) => element.closest('[class*="nk-"]')!.className).filter((part) => !/^nk-(surface|nc__foot)\b/.test(part)) };
    });
    texts += found.texts;
    for (const part of found.taken) taken.add(part);
  }
  expect(texts).toBeGreaterThan(1_000);
  expect([...taken]).toEqual([]);
}, 60_000);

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
