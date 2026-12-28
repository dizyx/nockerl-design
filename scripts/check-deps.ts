#!/usr/bin/env bun
/**
 * check-deps.ts: which of our files imports which.
 *
 *   UPWARDS   A small component never imports a large one. In the web package, its folder says how large it is, and what
 *             lies directly in `src` is for all of them, so it imports none. See registry.ts.
 *   CIRCLES   No file imports itself, also not by way of others.
 *   LOST      Every import of a file of ours leads to one. What this check can't follow, it can't judge either: once it
 *             did not know a name that ends with ".js", saw 15 of 500 imports, and still said that all was well.
 *
 * It looks at the web package and at the components of the website, without the tests.
 *
 * Usage:  bun run check:deps   (part of `harness`, so of CI)
 */
import { Glob } from 'bun';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';
import { nameOf, packageTier, SCAN_DIRS, TIER } from './registry';

export type Edge = readonly [from: string, to: string];

/** The addresses in the imports of a file that begin with a dot, also those that only take a type. */
function importsOf(file: string, text: string): string[] {
  const code = file.endsWith('.astro') ? (/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '') : text;
  return ts.createSourceFile('file.tsx', code, ts.ScriptTarget.Latest).statements.flatMap((statement) => {
    const from = ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement) ? statement.moduleSpecifier : undefined;
    return from && ts.isStringLiteral(from) && from.text.startsWith('.') ? [from.text] : [];
  });
}

/** `files` has the text of each file by its path. An import may lead out of them, but then `isThere` has to know it. */
export function follow(files: ReadonlyMap<string, string>, isThere: (path: string) => boolean): { edges: Edge[]; lost: Edge[] } {
  const edges: Edge[] = [];
  const lost: Edge[] = [];
  for (const [file, text] of files) {
    for (const address of importsOf(file, text)) {
      const path = join(dirname(file), address);
      const plain = path.replace(/\.js$/, '');
      const names = [path, `${plain}.tsx`, `${plain}.ts`, `${path}/index.ts`];
      const to = names.find((name) => files.has(name));
      if (to) edges.push([file, to]);
      else if (!names.some(isThere)) lost.push([file, address]);
    }
  }
  return { edges, lost };
}

/** The imports that go from a small component to a larger one. A file without a tier can import what it wants. */
export const upwards = (edges: Edge[], tierOf: (file: string) => number | undefined): Edge[] =>
  edges.filter(([from, to]) => (tierOf(from) ?? Infinity) < (tierOf(to) ?? 0));

/** Every circle once, with its first file at the end again. */
export function circles(edges: Edge[]): string[][] {
  const next = new Map<string, string[]>();
  for (const [from, to] of edges) next.set(from, [...(next.get(from) ?? []), to]);
  const found: string[][] = [];
  const done = new Set<string>();
  const walk = (file: string, way: string[]): void => {
    const seen = way.indexOf(file);
    if (seen >= 0) found.push([...way.slice(seen), file]);
    if (seen >= 0 || done.has(file)) return;
    for (const to of next.get(file) ?? []) walk(to, [...way, file]);
    done.add(file);
  };
  for (const file of next.keys()) walk(file, []);
  return found;
}

if (import.meta.main) {
  const root = join(import.meta.dir, '..');
  const files = new Map<string, string>();
  for (const dir of SCAN_DIRS)
    for (const name of [...new Glob('**/*.{ts,tsx,astro}').scanSync(dir)].sort())
      if (!/\.test\.tsx?$/.test(name)) files.set(relative(root, join(dir, name)), readFileSync(join(dir, name), 'utf8'));

  const { edges, lost } = follow(files, (path) => existsSync(join(root, path)));
  const problems = [
    ...lost.map(([from, address]) => `${from} imports "${address}", and there is no such file`),
    ...upwards(edges, (file) => packageTier(file) ?? TIER[nameOf(file)]).map(([from, to]) => `${from} imports ${to}, which is larger`),
    ...circles(edges).map((way) => `a circle: ${way.join(' → ')}`),
  ];
  if (problems.length) {
    console.log(`✗ check-deps: ${problems.length} of our imports are wrong. scripts/check-deps.ts says what is allowed.\n\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`✓ ${edges.length} imports in ${files.size} files: none goes from a small component to a larger one, and none in a circle`);
}
