// Which parts have a "WIP" behind their name. The list is site/src/wip.ts.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import nav from '../site/src/components-nav.json';
import { menu } from '../site/src/menu';
import { wip } from '../site/src/wip';
import { nativeApi } from './native-api';

const web = new Set([...readFileSync(join(import.meta.dir, '../packages/react/src/index.ts'), 'utf8').matchAll(/\bNockerl[A-Z]\w*/g)].map(([name]) => name));
const native = { kotlin: nativeApi('kotlin'), swift: nativeApi('swift') };

test('a part that is there has no "WIP" any more', () => {
  const missing = [...wip].filter(([, { on }]) => on !== 'early');
  const there = missing.filter(([, { name, on }]) => (on !== 'kotlin' && web.has(name)) || (on !== 'web' && native.kotlin.has(name)) || (on === 'nowhere' && native.swift.has(name)));
  expect(there.map(([page, { name }]) => `${name} is there. Take ${page} out of site/src/wip.ts`)).toEqual([]);
});

test('an early version is in a package, and its page says at the top that it is one', () => {
  for (const [page, { name }] of [...wip].filter(([, { on }]) => on === 'early')) {
    expect([web, native.kotlin, native.swift].some((names) => names.has(name)), name).toBe(true);
    const [, , text] = readFileSync(join(import.meta.dir, `../site/src/content/docs/${page}.mdx`), 'utf8').split(/^---$/m);
    const [first] = text!.split('\n\n').filter((part) => part.trim() && !part.trim().startsWith('import '));
    expect(first, page).toContain('early version');
  }
});

test('every page of the list is in the menu, and says it there', () => {
  const pages = nav.flatMap((group) => group.items.map((item) => item.slug));
  expect([...wip.keys()].filter((page) => !pages.includes(page))).toEqual([]);
  const groups = menu.find((entry) => entry.label === 'Components')!.items as { items: { slug: string; badge?: { text: string } }[] }[];
  expect(groups.flatMap((group) => group.items.filter((item) => item.badge?.text === 'WIP').map((item) => item.slug)).sort()).toEqual([...wip.keys()].sort());
});
