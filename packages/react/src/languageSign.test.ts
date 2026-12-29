// Which sign a code box gets, from the name of its language or the ending of its file.
import { expect, test } from 'bun:test';
import { LANGUAGE_PATHS } from './languagePaths';
import { languageSign } from './languageSign';

test.each([
  ['TypeScript', '', 'typescript'],
  [' ts ', '', 'typescript'],
  ['tsx', '', 'react'],
  ['sh', '', 'bash'],
  ['C#', '', 'dotnet'],
  ['c++', '', 'cpp'],
  [undefined, 'src/lib/backoff.ts', 'typescript'],
  [undefined, 'C:\\app\\Main.KT', 'kotlin'],
  [undefined, 'docker/Dockerfile', 'docker'],
  [undefined, '.github/workflows/ci.yml', 'yaml'],
  ['  ', 'README.md', 'markdown'],
  // What somebody says counts more than the ending.
  ['kotlin', 'build.gradle.kts', 'kotlin'],
] as const)('%p in %p', (language, file, name) => {
  expect(languageSign(language, file)).toBe(LANGUAGE_PATHS[name]);
});

test.each([['php', ''], ['text', 'notes.md'], [undefined, ''], [undefined, 'Makefile'], [undefined, 'a.unknown'], ['constructor', ''], [undefined, 'folder.ts/notes']])('no sign for %p in %p', (language, file) => {
  expect(languageSign(language, file)).toBeUndefined();
});

test('every sign is one path that begins somewhere', () => {
  for (const [name, path] of Object.entries(LANGUAGE_PATHS)) expect(path, name).toMatch(/^[Mm][\d.,\s-]/);
});
