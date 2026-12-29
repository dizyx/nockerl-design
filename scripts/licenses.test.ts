// GitHub and npm only call a license MIT when its file has nothing else in it. And whoever gets a font or a sign from us
// that somebody else has made, gets its license with it.
import { expect, test } from 'bun:test';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse } from 'opentype.js';
import { LANGUAGE_PATHS } from '../packages/react/src/languagePaths';
import { OTHER_NAMES } from '../packages/react/src/languageSign';

const ROOT = join(import.meta.dir, '..');
const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');

test('every LICENSE has only the text of the MIT license', () => {
  const own = read('LICENSE');
  expect(own).toStartWith('MIT License\n\nCopyright (c) 2026 Dizyx\n\nPermission is hereby granted, free of charge');
  expect(own).toEndWith('OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n');
  expect(own.split('\n')).toHaveLength(22);
  // A package on npm cannot take a file from the folder above it, so each has a copy.
  for (const name of ['tokens', 'react']) expect(read(`packages/${name}/LICENSE`)).toBe(own);
});

test('every font brings its license into the package', () => {
  const fonts = execSync('git ls-files "*.ttf"', { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
  expect(fonts.length).toBeGreaterThan(8);
  for (const file of fonts) {
    const bytes = readFileSync(join(ROOT, file));
    const { copyright } = parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)).names.windows;
    // Swift copies the whole folder. Android packs `res` and `resources`, and nothing else beside them.
    const folder = file.includes('/src/main/res/') ? file.replace(/\/res\/.*/, '/resources/META-INF/nockerl-design') : dirname(file);
    const licenses = readdirSync(join(ROOT, folder)).filter((name) => name.startsWith('OFL-'));
    const own = licenses.filter((name) => read(join(folder, name)).startsWith(copyright.en));
    expect(own, `the license of ${file} in ${folder}`).toHaveLength(1);
    expect(read(join(folder, own[0]!))).toContain('SIL OPEN FONT LICENSE Version 1.1');
  }
});

/** The license texts of the signs, letter for letter as the three sets have them. */
const TEXTS = {
  Lucide: ['ISC-Lucide.txt', 'b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57'],
  Feather: ['MIT-Feather.txt', '308028e93fcf84972523cdf6e616f73168546b4953895f516d01287f16fe7bee'],
  'Material Icons': ['Apache-Material-Icons.txt', '58d1e17ffe5109a7ae296caafcadfdbe6a7d176f0bc4ab01e12a689b0499d8bd'],
} as const;
const PACKAGES = [
  { code: 'packages/react/src', licenses: 'packages/react/licenses', column: 3 },
  { code: 'packages/compose/nockerl-design-components/src/main', licenses: 'packages/compose/nockerl-design-components/src/main/resources/META-INF/nockerl-design', column: 4 },
];

test.each(PACKAGES)('$code names every sign from others, and brings its license', ({ code, licenses, column }) => {
  // The code says it beside the drawing, such as "Lucide: hand, ban."
  const used = new Map<string, Set<string>>();
  for (const file of execSync(`git ls-files ${code}`, { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter((name) => /\.(tsx?|kt)$/.test(name)))
    for (const [, set, names] of read(file).matchAll(/\b(Lucide|Feather|Material Icons): ((?:[\w-]+, )*[\w-]+)/g))
      used.set(set!, new Set([...(used.get(set!) ?? []), ...names!.split(', ')]));
  expect(used.size).toBeGreaterThan(1);

  for (const [set, [text, hash]] of Object.entries(TEXTS)) {
    const row = read('THIRD-PARTY.md').split('\n').find((line) => line.startsWith(`| [${set}]`))!.split('|');
    expect([...row[column]!.matchAll(/`([\w-]+)`/g)].map(([, name]) => name!), `${set} in THIRD-PARTY.md`).toEqual([...(used.get(set) ?? [])].sort());
    // Exactly the licenses of what is in it.
    expect(readdirSync(join(ROOT, licenses)).includes(text), `${text} in ${licenses}`).toBe(used.has(set));
    if (used.has(set)) expect(createHash('sha256').update(read(join(licenses, text))).digest('hex')).toBe(hash);
  }
});

test('every sign of a language has its name in THIRD-PARTY.md, and two of them bring their license', () => {
  const listed = read('THIRD-PARTY.md').match(/In `@dizyx\/nockerl-react` and in `design-components`: ([^.]+)\./)![1]!;
  expect([...listed.matchAll(/`(\w+)`/g)].map(([, name]) => name!)).toEqual(Object.keys(LANGUAGE_PATHS).sort());
  for (const [file, owner] of [['MIT-JavaScript-Logo.txt', 'Christopher Williams'], ['MIT-Bash-Logo.txt', "ol' dirty bashnerds"]] as const)
    for (const { licenses } of PACKAGES) {
      const text = read(join(licenses, file));
      expect(text).toContain(owner);
      expect(text).toContain('Permission is hereby granted, free of charge');
    }
});

test('Android draws the same signs of languages as the web, and knows them by the same names', () => {
  const kotlin = read(join(PACKAGES[1]!.code, 'kotlin/com/dizyx/nockerl/design/components/LanguagePaths.kt'));
  // A long path stands there in pieces: "M1 2" + "h3".
  const entries = (text: string) =>
    Object.fromEntries([...text.matchAll(/"(\w+)" to\s+((?:"[^"]*"\s*\+?\s*)+),/g)].map(([, name, pieces]) => [name!, [...pieces!.matchAll(/"([^"]*)"/g)].map(([, piece]) => piece).join('')]));
  const [paths, names] = kotlin.split('val OtherLanguageNames');
  expect(entries(paths!)).toEqual(LANGUAGE_PATHS);
  expect(entries(names!)).toEqual(OTHER_NAMES);
});

test('the package on npm takes the licenses along', () => {
  const { files } = JSON.parse(read('packages/react/package.json')) as { files: string[] };
  expect(files).toContain('licenses');
});
