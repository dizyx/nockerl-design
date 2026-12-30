#!/usr/bin/env bun
/**
 * check-file-size.ts: no source file has more than 500 lines. One that gets longer is a sign that something in it wants
 * a file of its own. Tests are left out, and there is no list of exceptions.
 *
 * Usage:  bun run check:size
 */
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const BUDGET = 500;
const ROOT = join(import.meta.dir, '..');
/** The web package, the website with its demos, and these scripts. */
const SOURCES = ['packages/react/src/**/*.{ts,tsx}', 'site/src/**/*.{ts,tsx,astro}', 'scripts/**/*.ts'];

const files = SOURCES.flatMap((pattern) => [...new Glob(pattern).scanSync(ROOT)]).filter((file) => !/\.test\.tsx?$/.test(file));
const long = files.map((file) => ({ file, lines: readFileSync(join(ROOT, file), 'utf8').split('\n').length - 1 })).filter(({ lines }) => lines > BUDGET);

if (files.length === 0) throw new Error('check-file-size: found no files at all');
for (const { file, lines } of long) console.error(`✗ ${file} has ${lines} lines, and ${BUDGET} are the most`);
if (long.length > 0) process.exit(1);
console.log(`✓ check-file-size passed: ${files.length} files, none with more than ${BUDGET} lines`);
