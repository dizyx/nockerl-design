// Pages that are gone lead to what they said, and to a heading that is really there. The list is site/src/moved.ts.
import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newPlaceAsText } from '../site/src/as-text';
import { moved } from '../site/src/moved';

const fileOf = (address: string): string => join(import.meta.dir, `../site/src/content/docs/${address.slice(1, -1) || 'index'}.mdx`);
/** "What still runs" is "#what-still-runs" on its page. */
const anchorOf = (heading: string): string => heading.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s/g, '-');

test('each of them leads to a page that is there, at its heading, and none is still a page itself', () => {
  for (const [from, to] of Object.entries(moved)) {
    const [page, anchor] = to.split('#') as [string, string | undefined];
    expect(existsSync(fileOf(from)), from).toBe(false);
    expect(existsSync(fileOf(page)), `${from} leads to ${page}`).toBe(true);
    const headings = [...readFileSync(fileOf(page), 'utf8').matchAll(/^#+ (.*)$/gm)].map(([, heading]) => anchorOf(heading!));
    if (anchor) expect(headings, `${from} leads to ${to}`).toContain(anchor);
  }
});

test('as plain text, the old address says where the new one is', () => {
  const site = { address: 'https://design.example', version: '1', pages: [{ id: 'components/card', title: 'Card', description: '', body: '' }] };
  expect(newPlaceAsText('/components/card/#with-a-head-and-a-foot', site)).toBe(
    '# This page is gone\n\nWhat it said is on another one now: [Card](https://design.example/components/card.txt)\n',
  );
});
