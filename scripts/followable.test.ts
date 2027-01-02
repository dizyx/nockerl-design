// A comment has to say its reason by itself. The repository is public and its packages stand on npm, so a
// reader who has never seen this project cannot look up a number in a document, cannot open a file of
// somebody's private app, and cannot tell what "ratified" or "the drift note" means. So the reason stands
// in the sentence, or the reference is gone.
import { expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

/** The folders this test reads, and the files that stand at the top of the repository. */
const WATCHED = ['packages/react', 'packages/tokens', 'packages/compose', 'Sources', 'Tests', 'site', 'scripts', 'tokens', 'pictures', '.github'];

/** What is no text to read: pictures, fonts, third-party legal text and lockfiles. */
const SKIP_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.ttf', '.otf', '.woff', '.woff2', '.lock']);

/** This test writes those words down itself, to look for them. */
const ITSELF = 'scripts/followable.test.ts';

/** Every file of this repository, by its name, for a comment that names one. */
const ALL = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

/** All that this test reads. */
const FILES = ALL.filter((name) => WATCHED.some((folder) => name.startsWith(`${folder}/`)) || !name.includes('/'))
  .filter((name) => name !== ITSELF && name !== 'CHANGELOG.md')
  .filter((name) => !SKIP_EXT.has(extname(name).toLowerCase()))
  .filter((name) => !/(^|\/)(licenses?\/|LICEN[SC]E|OFL-)/.test(name))
  .sort();

/** The references this repository really has, and why each one is right there. */
const STAYS = [
  { file: 'site/src/moved.ts', words: ['/foundations/design-laws/'], why: 'an old address of the site, sent on to the page that took its place' },
  { file: 'packages/react/src/file.test.ts', words: ['docs/start.MDX'], why: 'a name that a test makes up, to see what the look of a file is from it' },
  { file: 'packages/react/src/changes.ts', words: ['packages/react/src/line.ts'], why: 'a path that an example shows the shape of' },
  { file: 'packages/react/src/fileName.ts', words: ['packages/react/src/line.ts', 'reset-password.tsx'], why: 'a path and a file name that an example shows the shape of' },
  { file: 'packages/react/src/composites/Changes.tsx', words: ['src/line.ts'], why: 'a path that an example makes up' },
  { file: 'packages/react/src/composites/CodeBlock.tsx', words: ['backoff.ts'], why: 'a file name that an example makes up' },
  { file: 'packages/react/src/composites/Diff.tsx', words: ['src/net/backoff.ts'], why: 'a path that an example makes up' },
  { file: 'packages/react/src/codeColors.test.ts', words: ['src/lib/wait.ts', 'wait.ts'], why: 'names that a test makes up, to see which color a file name gets' },
  { file: 'scripts/pack-tokens.ts', words: ['index.d.ts'], why: 'a file that the package it builds holds' },
  { file: 'packages/compose/gradlew', words: ['applicable law'], why: 'the license header that the Gradle wrapper script ships with' },
  { file: 'packages/compose/gradlew.bat', words: ['applicable law'], why: 'the license header that the Gradle wrapper script ships with' },
  { file: 'packages/compose/nockerl-design-components/src/main/resources/META-INF/nockerl-design/Apache-Material-Icons.txt', words: ['applicable law'], why: 'the license text of the Material icons the package ships' },
  { file: 'packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/ChangedFiles.kt', words: ['packages/compose/src/Line.kt'], why: 'a path that an example shows the shape of' },
  { file: 'packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/NockerlFileName.kt', words: ['src/main/kotlin/Peak.kt', 'Peak.kt:31-40', 'keyboard.ts', 'reset-password.tsx'], why: 'a path and file names that an example shows the shape of' },
  { file: 'packages/compose/nockerl-design-components/src/test/kotlin/com/dizyx/nockerl/design/components/FileTest.kt', words: ['docs/start.MDX'], why: 'a name that a test makes up, to see what the look of a file is from it' },
  { file: 'packages/compose/nockerl-design-gallery/src/test/kotlin/com/dizyx/nockerl/design/gallery/ChangesMotionTest.kt', words: ['a.ts', 'b.ts', 'c.ts'], why: 'names that a test makes up, for the files its example changes' },
  { file: 'packages/compose/nockerl-design-gallery/src/test/kotlin/com/dizyx/nockerl/design/gallery/ChangesTest.kt', words: ['b.ts'], why: 'names that a test makes up, for the files its example changes' },
];

/** What the words say, when they point at something only a few people can open. */
const POINTING = [
  { says: 'a law', re: /\blaws?\b/gi },
  { says: 'a section sign and a number', re: /§\s*\d/g },
  { says: '"ratified"', re: /\bratified\b/gi },
  { says: '"adjudicated"', re: /\badjudicat\w*/gi },
  { says: 'a drift note', re: /\bdrift\s+(?:note|Aside)\b/gi },
  { says: '"flagged as drift"', re: /\b(?:flagged|flagging)\b[^.\n]{0,40}\bdrift\b|\bdrift\s+is\s+flagged\b/gi },
];

/** A document that the path would be in: it starts at `docs/`, and this repository has no such folder. */
const DOC_PATH = /(?<![\w/.-])docs\/[\w./-]*\.mdx?/gi;

/** A name that a comment gives a file: one this repository holds, or one of an app nobody outside can open. */
const FILE_NAME = /(?<![\w./-])[\w][\w./-]*\.(?:kt|swift|css|ts|tsx)\b/gi;

/** Does this line name a file that this repository does not have? */
const staysHere = (file: string, line: string) => STAYS.some((one) => one.file === file && one.words.some((word) => line.includes(word)));

/** One text read as a file: every line that points at a document, or names a file that is not here. */
export function finds(file: string, text: string): string[] {
  const out: string[] = [];
  text.split('\n').forEach((line, i) => {
    if (staysHere(file, line)) return;
    for (const { says, re } of POINTING) {
      re.lastIndex = 0;
      if (re.test(line)) out.push(`${file}:${i + 1}: ${says}: ${line.trim()}`);
    }
    DOC_PATH.lastIndex = 0;
    for (const m of line.matchAll(DOC_PATH)) {
      if (!existsSync(join(ROOT, m[0]))) out.push(`${file}:${i + 1}: a document this repository does not have: ${line.trim()}`);
    }
  });
  return out;
}

/** The same, of the comments alone: a comment that names a file of somebody's app nobody can open. */
export function names(file: string, text: string): string[] {
  const out: string[] = [];
  let inside = false;
  text.split('\n').forEach((line, i) => {
    const said = line.trim();
    const comment = inside || said.startsWith('*') || said.startsWith('//') || said.startsWith('/*');
    if (said.startsWith('/*') && !said.includes('*/')) inside = true;
    if (said.includes('*/')) inside = false;
    if (!comment || staysHere(file, line)) return;
    FILE_NAME.lastIndex = 0;
    for (const m of line.matchAll(FILE_NAME)) {
      if (!ALL.some((name) => basename(name) === basename(m[0]))) out.push(`${file}:${i + 1}: a file this repository does not have: ${line.trim()}`);
    }
  });
  return out;
}

test('a line that points at a document is found, and one that says the reason is not', () => {
  const says = (line: string) => finds('some/file.ts', line);
  expect(says('// a neutral catch-light on the top edge, not a fill wash (law 6)')).toHaveLength(1);
  expect(says(' * the label is light, never heavier than 500 (design laws section 11)')).toHaveLength(1);
  expect(says('// the depth law, and a divider is a hairline')).toHaveLength(1);
  expect(says('// see docs/audit-2-code.md')).toHaveLength(1);
  expect(says(' * The stance is ratified.')).toHaveLength(1);
  expect(says(' * chosen at the adjudication, 2026-07-05.')).toHaveLength(1);
  expect(says(' * no-room: nobody ships it yet; see the drift note.')).toHaveLength(1);
  // A comment that says the reason, and a document this repository really has.
  expect(says('// a neutral catch-light on the top edge, not a fill wash')).toEqual([]);
  expect(says(' * a difference the system has is a variant, not drift.')).toEqual([]);
  expect(says(' * The install page stands at site/src/content/docs/getting-started/installation.mdx.')).toEqual([]);
});

test('a comment that names a file of somebody else is found, and one that names a file of this repository is not', () => {
  // The name of a file this repository holds, and a name an example makes up, in code and in a comment.
  expect(names('some/file.tsx', '// Mirrors the Compose `NockerlListItemRow` of packages/compose/src/CardFrame.kt.')).toEqual([]);
  expect(names('some/file.tsx', ' * Brought up from the Android app (chat/ui/ChatInputBar.kt).')).toHaveLength(1);
  expect(names('some/file.tsx', ' * Voice draws it in `UI/RecordingHUD.swift`.')).toHaveLength(1);
  expect(names('some/file.tsx', "const file = { path: 'src/line.ts' };")).toEqual([]);
  expect(names('some/file.tsx', "// Types like `Backoff.kt` get their own entry.")).toHaveLength(1);
});

test('no comment points at a document or a file that is not here', () => {
  expect(FILES.length).toBeGreaterThan(900);
  const found = FILES.flatMap((name) => {
    const text = readFileSync(join(ROOT, name), 'utf8');
    return [...finds(name, text), ...names(name, text)];
  });
  expect(found).toEqual([]);
});
