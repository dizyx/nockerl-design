#!/usr/bin/env bun
/**
 * check-docs-imports.ts: the DOCS HONESTY gate.
 *
 * Every name a docs ```tsx snippet imports from '@dizyx/nockerl-react' MUST be a real
 * export of the package barrel (packages/react/src/index.ts). If a doc page writes
 * `import { Dialog } from '@dizyx/nockerl-react'` while the package does not export
 * `Dialog`, this FAILS the build, so a component page can never again claim the
 * published package exposes something it doesn't (the systemic honesty failure the
 * DX-QA audit found: 51/82 pages importing names that don't exist).
 *
 * A page documenting an aspirational / site-demo-only component must present it as a
 * spec + live demo WITHOUT a compiling '@dizyx/nockerl-react' import of the unshipped
 * name (drop the import, or import only the shipped primitives it composes).
 *
 * Usage:  bun run scripts/check-docs-imports.ts   (wired into `harness` + ci.yml)
 */
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { componentOf, denials, webClaims } from './docs-pages.ts';

const ROOT = join(import.meta.dir, '..');
const BARREL = join(ROOT, 'packages/react/src/index.ts');
const DOCS = join(ROOT, 'site/src/content/docs');

/** Parse the `{ A, B, type C, D as E }` list of a re-export / import into bare names. */
const namesOf = (braced: string): string[] =>
  braced
    .split(',')
    .map((raw) => raw.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]!.trim())
    .filter(Boolean);

// The authoritative shipped surface: every name the barrel re-exports.
const barrelSrc = readFileSync(BARREL, 'utf8');
const exported = new Set<string>();
for (const m of barrelSrc.matchAll(/export\s*(?:type\s+)?\{([^}]*)\}\s*from/g)) {
  for (const name of namesOf(m[1]!)) exported.add(name);
}

const files = [...new Glob('**/*.mdx').scanSync(DOCS)].sort();
const violations: Array<{ file: string; name: string }> = [];
for (const rel of files) {
  const src = readFileSync(join(DOCS, rel), 'utf8');
  for (const block of src.matchAll(/```tsx\b([\s\S]*?)```/g)) {
    const code = block[1]!;
    for (const imp of code.matchAll(
      /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]@dizyx\/nockerl-react['"]/g,
    )) {
      for (const name of namesOf(imp[1]!)) {
        if (!exported.has(name)) violations.push({ file: rel, name });
      }
    }
  }
}

// ── REVERSE gate: a doc must not DENY a component the package really EXPORTS. ──
// The DX-QA audit found reverse-liars: pages claiming "No Stepper ships yet" / "not
// exported" for names the barrel DOES export (Switch/Checkbox/Stepper/Menu shipped). The
// sentence has to be about the web: one that names only Kotlin or Swift is honest here, and
// check-docs-native.ts looks after those.
const reverse: Array<{ file: string; name: string; snippet: string }> = [];
for (const rel of files) {
  for (const d of denials(readFileSync(join(DOCS, rel), 'utf8'))) {
    if (d.on.includes('web') && exported.has(d.name)) reverse.push({ file: rel, name: d.name, snippet: d.text.slice(0, 120) });
  }
}

// ── OWN gate: a page about something we export has to show it, and not deny it. ──
// The patterns above need the component's name next to the denial. A comment such as "not yet
// exported from @dizyx/nockerl-react" has none, and the Menu page said exactly that above an
// import of NockerlMenu. On a component's own page, a denial without a name is about it.
const own: string[] = [];
for (const rel of files) {
  const slug = /^components\/([\w-]+)\.mdx$/.exec(rel)?.[1];
  const name = slug && componentOf(slug);
  if (name && exported.has(name)) own.push(...webClaims(readFileSync(join(DOCS, rel), 'utf8'), name).map((claim) => `${rel}: ${claim}`));
}

console.log(`docs-imports · ${files.length} doc pages · barrel exports ${exported.size} names`);
let failed = false;
if (violations.length) {
  failed = true;
  console.log(`\n✗ ${violations.length} doc @dizyx/nockerl-react import(s) of names the package does NOT export:`);
  for (const v of violations) console.log(`  ${v.file}: ${v.name}`);
  console.log(
    '\nA ```tsx snippet may only import from @dizyx/nockerl-react what the barrel (packages/react/src/index.ts)\n' +
      'exports. Either export the name, or present the page as a spec/demo without a compiling package import.',
  );
}
if (reverse.length) {
  failed = true;
  console.log(`\n✗ ${reverse.length} doc claim(s) that a component the package DOES export is not shipped/exported:`);
  for (const v of reverse) console.log(`  ${v.file}: ${v.name}: "${v.snippet}"`);
  console.log(
    '\nThese names ARE exported by @dizyx/nockerl-react, so the web/package claim is false. Reword to be\n' +
      'honest (the web component ships; scope any "not shipped" to the NATIVE platform that lacks it), or\n' +
      'if the claim is genuinely native-only put it inside the ```kotlin / ```swift tab.',
  );
}
if (own.length) {
  failed = true;
  console.log(`\n✗ ${own.length} page(s) that are wrong about their own component on the web:`);
  for (const claim of own) console.log(`  ${claim}`);
}
if (failed) process.exit(1);
console.log('✓ docs-imports passed: every documented import is real, and no exported component is denied.');
