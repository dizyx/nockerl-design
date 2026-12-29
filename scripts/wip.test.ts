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
  const there = [...wip].filter(([, { name, on }]) => (on !== 'kotlin' && web.has(name)) || (on !== 'web' && native.kotlin.has(name)) || (on === 'nowhere' && native.swift.has(name)));
  expect(there.map(([page, { name }]) => `${name} is there. Take ${page} out of site/src/wip.ts`)).toEqual([]);
});

test('every page of the list is in the menu, and says it there', () => {
  const pages = nav.flatMap((group) => group.items.map((item) => item.slug));
  expect([...wip.keys()].filter((page) => !pages.includes(page))).toEqual([]);
  const groups = menu.find((entry) => entry.label === 'Components')!.items as { items: { slug: string; badge?: { text: string } }[] }[];
  expect(groups.flatMap((group) => group.items.filter((item) => item.badge?.text === 'WIP').map((item) => item.slug)).sort()).toEqual([...wip.keys()].sort());
});
