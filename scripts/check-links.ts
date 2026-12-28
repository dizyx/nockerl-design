#!/usr/bin/env bun
/**
 * check-links.ts: every link inside the docs site leads somewhere, and the icons of the browser tab
 * have a name that changes when they do.
 *
 * It reads the built site and not the sources, because a link can come from a page, the menu, a
 * demo or a table we generate. It has to end at a page we built, and a link with a `#part` at an
 * element with that id.
 *
 * Links to other sites are not checked. They can fail for reasons that have nothing to do with a
 * change here.
 *
 * Usage:  bun run check:links   (build the site first)
 */
import { Glob } from 'bun';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Only there so that a link can be resolved. Nothing is requested from it. */
const SITE = 'https://site.invalid';

export interface Dead { href: string; on: string; why: string }

/** The file behind an address: `/components/button/` is `components/button/index.html`. */
const fileOf = (path: string, files: Set<string>): string | undefined => {
  const plain = decodeURIComponent(path).slice(1);
  return [plain, join(plain, 'index.html')].find((f) => files.has(f));
};

/** `files` is every file of the built site, `read` gives the text of one. */
export function deadLinks(files: Set<string>, read: (file: string) => string): { checked: number; dead: Dead[] } {
  const pages = [...files].filter((f) => f.endsWith('.html')).sort();
  const text = new Map(pages.map((p) => [p, read(p)]));
  const ids = new Map([...text].map(([p, html]) => [p, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!))]));
  const dead: Dead[] = [];
  let checked = 0;
  for (const [page, html] of text) {
    const address = `/${page.replace(/index\.html$/, '')}`;
    for (const m of html.matchAll(/<a\s[^>]*?href="([^"]*)"/g)) {
      const href = m[1]!.replace(/&amp;/g, '&');
      const url = new URL(href, SITE + address);
      if (url.origin !== SITE) continue;
      checked++;
      const file = fileOf(url.pathname, files);
      const part = decodeURIComponent(url.hash.slice(1));
      if (!file) dead.push({ href, on: address, why: 'there is no such page' });
      else if (part && ids.has(file) && !ids.get(file)!.has(part)) dead.push({ href, on: address, why: `nothing on that page has the id "${part}"` });
    }
  }
  return { checked, dead };
}

/**
 * The links to an icon that is not there, or that has the same name for ever. Browsers keep an icon for 30
 * days, so a new one needs a new name. The build puts such files into `_astro`.
 */
export function staleIcons(files: Set<string>, read: (file: string) => string): string[] {
  const wrong = new Set<string>();
  for (const page of [...files].filter((f) => f.endsWith('.html'))) {
    for (const [tag] of read(page).matchAll(/<link\s[^>]*?rel="(?:shortcut icon|icon|apple-touch-icon)"[^>]*>/g)) {
      const href = /href="([^"]*)"/.exec(tag)?.[1] ?? '';
      if (!/^\/_astro\/[\w-]+\.[\w-]{8,}\.\w+$/.test(href) || !fileOf(href, files)) wrong.add(href);
    }
  }
  return [...wrong].sort();
}

if (import.meta.main) {
  const dist = join(import.meta.dir, '../site/dist');
  if (!existsSync(join(dist, 'index.html'))) {
    console.error('✗ check-links: site/dist is empty. Build the site first: cd site && bun run build');
    process.exit(2);
  }
  const files = new Set([...new Glob('**/*').scanSync(dist)].map((f) => f.split('\\').join('/')));
  const read = (f: string): string => readFileSync(join(dist, f), 'utf8');
  const { checked, dead } = deadLinks(files, read);
  if (dead.length) {
    console.log(`✗ ${dead.length} dead link(s) in the docs site:`);
    for (const d of dead) console.log(`\n  ${d.on}\n    links to ${d.href}\n    ${d.why}`);
    process.exit(1);
  }
  const stale = staleIcons(files, read);
  if (stale.length) {
    console.log('✗ the pages link to icons that are not there, or whose name never changes (site/src/icons.ts):');
    for (const href of stale) console.log(`  ${href}`);
    process.exit(1);
  }
  console.log(`✓ all ${checked} links inside the docs site lead somewhere`);
}
