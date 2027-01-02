// A comment has to say its reason by itself. The repository is public and its packages stand on npm, so a
// reader who has never seen this project cannot look up a number in a document, and a word like "ratified"
// says only that somebody decided it. The reason stands in the sentence, or the reference is gone.
import { expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

/** The folders this test reads, and the files that stand at the top of the repository. */
const WATCHED = ['packages/react', 'packages/tokens', 'site', 'scripts', 'tokens', 'pictures', '.github'];

/** What is no text to read: pictures, fonts, third-party legal text and lockfiles. */
const SKIP_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.ttf', '.otf', '.woff', '.woff2', '.lock']);

/** This test writes those words down itself, to look for them. */
const ITSELF = 'scripts/followable.test.ts';

/** Their comments are being changed in another branch right now, so this test leaves them out. */
const IN_ANOTHER_BRANCH = [
  'packages/react/src/behaviors/FieldDropdown.tsx',
  'packages/react/src/composites/Select.tsx',
  'packages/react/src/composites/Select.dom.test.tsx',
  'pictures/fork.tsx',
  'pictures/scenes-fork.tsx',
  'site/src/components/demos/SessionPanelForkDemo.tsx',
  'site/src/content/docs/components/select.mdx',
  'site/src/content/docs/components/session-panel.mdx',
];

/** The references this repository really has, and why each one is right there. */
const STAYS = [
  { file: 'site/src/moved.ts', word: '/foundations/design-laws/', why: 'an old address of the site, sent on to the page that took its place' },
  { file: 'packages/react/src/file.test.ts', word: 'docs/start.MDX', why: 'a file name that a test makes up, to see what the look of a file is from it' },
];

/** What the words say, when they point at something only a few of us can open. */
const POINTING = [
  { says: 'a law with a number', re: /\blaws?\s*[-#]?\s*\d/gi },
  { says: '"design laws"', re: /design[- ]laws?/gi },
  { says: 'a section sign and a number', re: /§\s*\d/g },
  { says: '"ratified"', re: /\bratified\b/gi },
  { says: '"adjudicated"', re: /\badjudicat\w*/gi },
];

/** A document that the path would be in: it starts at `docs/`, and this repository has no such folder. */
const DOC_PATH = /(?<![\w/.-])docs\/[\w./-]*\.mdx?/gi;

/** One text read as a file: the words of every line that point at one of those. */
export function finds(file: string, text: string): string[] {
  const out: string[] = [];
  text.split('\n').forEach((line, i) => {
    const stayed = STAYS.filter((one) => one.file === file && line.includes(one.word));
    if (stayed.length) return;
    for (const { says, re } of POINTING) {
      re.lastIndex = 0;
      if (re.test(line)) out.push(`${file}:${i + 1}: ${says}: ${line.trim()}`);
    }
    DOC_PATH.lastIndex = 0;
    for (const m of line.matchAll(DOC_PATH)) {
      const path = m[0];
      if (!existsSync(join(ROOT, path))) out.push(`${file}:${i + 1}: a document this repository does not have: ${line.trim()}`);
    }
  });
  return out;
}

test('a line that points at a document is found, and one that says the reason is not', () => {
  const says = (line: string) => finds('some/file.ts', line);
  expect(says('// a neutral catch-light on the top edge, not a fill wash (law 6)')).toHaveLength(1);
  expect(says(' * the label is light, never heavier than 500 (design laws section 11)')).toHaveLength(1);
  expect(says('// see docs/audit-2-code.md')).toHaveLength(1);
  expect(says(' * The stance is ratified.')).toHaveLength(1);
  expect(says(' * chosen at the adjudication, 2026-07-05.')).toHaveLength(1);
  // A comment that says the reason, and a document this repository really has.
  expect(says('// a neutral catch-light on the top edge, not a fill wash')).toEqual([]);
  expect(says(' * The install page stands at site/src/content/docs/getting-started/installation.mdx.')).toEqual([]);
});

test('no comment points at a document that is not here', () => {
  const names = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .filter((name) => WATCHED.some((folder) => name.startsWith(`${folder}/`)) || !name.includes('/'))
    .filter((name) => !IN_ANOTHER_BRANCH.includes(name) && name !== ITSELF && name !== 'CHANGELOG.md' && name !== 'Package.swift')
    .filter((name) => !SKIP_EXT.has(extname(name).toLowerCase()))
    .filter((name) => !/(^|\/)(licenses?\/|LICEN[SC]E|OFL-)/.test(name))
    .sort();
  expect(names.length).toBeGreaterThan(900);
  const found = names.flatMap((name) => finds(name, readFileSync(join(ROOT, name), 'utf8')));
  expect(found).toEqual([]);
});
