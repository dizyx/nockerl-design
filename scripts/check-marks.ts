#!/usr/bin/env bun
/**
 * check-marks.ts: every logo on every platform is the official one.
 *
 * `logos/app-icons` is the only place where a logo is drawn, and everything else is made from it. The
 * failure to catch is a file that stays behind: it still builds and still shows a logo, only an old
 * one, and nobody notices before two screens stand next to each other. That has happened. So this
 * makes each file again and compares, letter by letter. It also asks whether the colors in the
 * drawings are still the ones of the tokens, because a new cyan has to reach the logos as well.
 *
 * The icons in pixels are compared by `check-mark-images.py`, which `check:marks` runs afterwards.
 */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { CATALOG, CUTS, PRODUCTS, REPO, fileOf, markFiles, readArt } from './marks';
import { LOCKUPS } from './marks-svg';

const problems: string[] = [];
const files = await markFiles();

for (const [path, content] of files) {
  const file = join(REPO, path);
  if (!existsSync(file)) problems.push(`${path} is missing`);
  else if ((await readFile(file, 'utf8')) !== content) problems.push(`${path} does not show the drawings in logos/app-icons`);
}

// A drawing that the scripts do not know would reach no platform.
for (const name of await readdir(join(REPO, 'logos/app-icons'))) {
  const product = name.replace(/(-on-dark)?\.svg$/, '');
  if (name.endsWith('.svg') && !PRODUCTS.some((known) => known === product)) {
    problems.push(`logos/app-icons/${name} belongs to no product: add "${product}" to PRODUCTS in scripts/marks.ts`);
  }
}

// An image without a drawing would ship a logo that no longer exists.
for (const folder of [CATALOG, LOCKUPS].filter((one) => existsSync(join(REPO, one)))) {
  for (const entry of await readdir(join(REPO, folder), { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name).slice(REPO.length + 1);
    if (entry.isFile() && !files.has(path)) problems.push(`${path} has no drawing in logos/app-icons`);
  }
}

const tokens = JSON.parse(await readFile(join(REPO, 'packages/tokens/dist/tokens.json'), 'utf8')) as Record<string, { light: string; dark: string }>;
const { logo, signs } = await readArt();
const INKS = { 'on-light': ['logo-ink', 'logo-ink-hi', 'logo-ink-lo'], 'on-dark': ['logo-inverse', 'logo-inverse-hi', 'logo-inverse-lo'] };
for (const cut of CUTS) {
  const theme = cut === 'on-dark' ? 'dark' : 'light';
  const cyan = tokens['color-accent-primary']![theme];
  const inks = INKS[cut].map((name) => tokens[`color-core-${name}`]![theme]);
  const compare = (file: string, what: string, drawn: string, token: string): void => {
    if (drawn.toLowerCase() !== token.toLowerCase()) problems.push(`${file}: ${what} is ${drawn}, and the token says ${token}`);
  };
  compare(fileOf('nockerl', cut), 'the line', logo.cyan[cut], cyan);
  logo.ink[cut].forEach((ink, i) => compare(fileOf('nockerl', cut), `the ${['left', 'center', 'right'][i]} peak`, ink, inks[i]!));
  for (const sign of signs) {
    compare(fileOf(sign.product, cut), 'the line around the sign', sign.cyan[cut], cyan);
    compare(fileOf(sign.product, cut), 'the sign', sign.ink[cut], inks[1]!);
  }
}

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} logo file(s) are not the official ones:\n`);
  for (const problem of problems) console.error(`    ${problem}`);
  console.error(`
The logos are drawn in logos/app-icons and nowhere else. Change them there, then run

    bun run marks

and commit what it writes. Never change a file that is made from them by hand.
`);
  process.exit(1);
}
console.log(`marks: ${files.size} files show the ${PRODUCTS.length} logos in logos/app-icons, in the colors of the tokens`);
