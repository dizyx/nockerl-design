// The docs speak like a theory: what something is, and what happens then. So nobody in them says "we" or "our", and they talk to nobody.
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readChanges } from './changes';

const ROOT = join(import.meta.dir, '..');
const PERSONAL = /\b(?:we|our|ours|ourselves|us|I|me|my|mine|you|your|yours|yourself)\b(?:'(?:m|re|ve|ll|d)\b)?/gi;
/** What a part says on the screen, in a table without quotes. */
const ON_SCREEN = /Needs your answer|Waits for you|Stopped by you/g;
/** Of code, only the comments speak. */
const COMMENT = /(?<![:\w])\/\/.*|\/\*.*|^\s*\*.*|(?:^|\s)#\s.*/;

/** What a line says by itself, without the names in it, and without what somebody else says in quotes. */
const said = (line: string): string => line.replace(/<code>.*?<\/code>|`[^`]*`/g, '').replace(/(?<!=)"[^"]*"/g, '').replace(ON_SCREEN, '');

/** Where a text speaks of somebody: "12: We never do that." */
function speaksOf(text: string): string[] {
  const found: string[] = [];
  let inCode = false;
  text.split('\n').forEach((line, i) => {
    if (/^\s*```/.test(line)) return void (inCode = !inCode);
    const words = said(inCode ? (COMMENT.exec(line)?.[0] ?? '') : line).match(PERSONAL) ?? [];
    // "i" is a name in code, and "US" a country.
    if (words.some((word) => word !== 'i' && word !== 'US')) found.push(`${i + 1}: ${line.trim()}`);
  });
  return found;
}

test('a text that speaks of somebody is found, and what stands on a screen is not', () => {
  const page = ['We never do that.', '<DocCallout title="You bring the parser">', 'It says "Your key" and `your_key`.', '```tsx', "const name = 'you'; // yours", 'send(we)', '```', '| `waits` | Needs your answer |'].join('\n');
  expect(speaksOf(page)).toEqual(['1: We never do that.', '2: <DocCallout title="You bring the parser">', "5: const name = 'you'; // yours"]);
});

test.each([['the pages', 90, ['site/src/content/docs/**/*.mdx']], ['the readmes', 6, ['*.md', 'packages/*/*.md', 'logos/*.md', 'pictures/*.md']]] as const)('nobody speaks in %s', (_, least, files) => {
  const all = files.flatMap((some) => [...new Glob(some).scanSync(ROOT)]).filter((file) => file !== 'CHANGELOG.md').sort();
  expect(all.length).toBeGreaterThan(least);
  expect(all.flatMap((file) => speaksOf(readFileSync(join(ROOT, file), 'utf8')).map((place) => `${file}:${place}`))).toEqual([]);
});

test('and nobody in the notes, from 2.7.0 on', () => {
  const [notes = ''] = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').split('\n## 2.6.1\n');
  expect(notes).toContain('\n## 2.7.0\n');
  expect(speaksOf(notes)).toEqual([]);
  expect([...readChanges()].flatMap(([name, source]) => speaksOf(source).map((place) => `changes/${name}:${place}`))).toEqual([]);
});

test('and nobody in the tables of the parts', () => {
  const texts = [...readFileSync(join(ROOT, 'site/src/data/props.json'), 'utf8').matchAll(/"description": "(.*)"/g)].map(([, text]) => JSON.parse(`"${text}"`) as string);
  expect(texts.length).toBeGreaterThan(500);
  expect(texts.flatMap(speaksOf)).toEqual([]);
});
