// Android has the rules for code in color from the web, letter for letter.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { groupsOf } from '../packages/react/src/codeColors';
import { CODE_RULES } from '../packages/react/src/codeRules';
import { KOTLIN_FILE, kotlin } from './code-rules';

test('the file for Android is up to date', () => {
  if (readFileSync(KOTLIN_FILE, 'utf8') !== kotlin()) expect.unreachable('packages/react/src/codeRules.ts has changed. Run "bun run code:rules".');
});

test('what Kotlin reads in it are the rules of the web', () => {
  // A long text stands there in pieces: "a" + "b". Kotlin wants a \ in front of a \, a " and a $.
  const read = [...kotlin().matchAll(/CodeRule\(\s*"([^"]+)",\s*(\d+),\s*((?:"(?:\\.|[^"\\])*"[\s+]*)+)/g)].map(([, kind, group, text]) => ({
    kind,
    group: Number(group),
    find: [...text!.matchAll(/"((?:\\.|[^"\\])*)"/g)].map(([, piece]) => piece!.replace(/\\([\\"$])/g, '$1')).join(''),
  }));
  expect(read).toEqual(Object.keys(CODE_RULES).flatMap(groupsOf));
  expect(kotlin().match(/(?<!\\)(?:\\\\)*\$/g)).toBeNull();
});
