// A style that names a value which doesn't exist is no error anywhere: the browser leaves the line out, and takes what the app around it has. So letters
// have another size in every app, and nobody sees why.
import { Glob } from 'bun';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const TOKENS = new Set([...readFileSync(join(ROOT, 'build/web/tokens.css'), 'utf8').matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name!));
/** What the docs get from the packages that they are built with. */
const FROM_OTHERS = /^--(sl|ec|astro)-/;

/** The code without its comments. An address has two slashes, too. */
const withoutComments = (code: string): string => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
const codeOf = (pattern: string): [file: string, text: string][] =>
  [...new Glob(pattern).scanSync(ROOT)].filter((file) => !file.includes('.test.')).map((file) => [file, withoutComments(readFileSync(join(ROOT, file), 'utf8'))]);
const PACKAGE = codeOf('packages/react/src/**/*.{ts,tsx}');

test.each([
  ['the package', PACKAGE, 100],
  ['the docs', codeOf('site/src/**/*.{ts,tsx,astro,css,mdx}'), 200],
])('every value that a style of %s asks for exists', (_, code, atLeast) => {
  expect(code.length).toBeGreaterThan(atLeast);
  // A part has values of its own, too, and an example can use them. It writes them into its style sheet, into a `style`, or later with a function.
  const all = [...PACKAGE, ...code].map(([, text]) => text).join('\n');
  const own = new Set([...all.matchAll(/(--[\w-]+)(?:['"`](?: as string)?\]?)?\s*:(?!:)|setProperty\(\s*['"`](--[\w-]+)['"`]/g)].map(([, one, other]) => one ?? other!));
  const beginnings = [...all.matchAll(/['"`](--[\w-]+-)\$\{/g)].map(([, start]) => start!);

  const missing = code.flatMap(([file, text]) =>
    // With a second value behind it, like `var(--a, 1px)`, it may be missing.
    [...text.matchAll(/var\(\s*(--[a-zA-Z][\w-]*)\s*\)/g)].map(([, name]) => name!).filter((name) => !TOKENS.has(name) && !own.has(name) && !FROM_OTHERS.test(name) && !beginnings.some((start) => name.startsWith(start))).map((name) => `${file} asks for ${name}`),
  );
  expect([...new Set(missing)]).toEqual([]);
});
