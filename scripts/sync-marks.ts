#!/usr/bin/env bun
/**
 * sync-marks.ts: write every file that is made from the official logos in `logos/app-icons`.
 *
 * Runs on every `bun run build`, like the sources that are made from the tokens, so a change to a
 * drawing flows into every platform the same way a change to a token does. What each file contains
 * is in `marks.ts`, and `check-marks.ts` fails when a file and the drawings disagree.
 *
 * The icons in pixels need a renderer and are made by two scripts of their own. `bun run marks` runs
 * all three.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { CATALOG, REPO, markFiles } from './marks';
import { LOCKUPS } from './marks-svg';

export async function syncMarks(): Promise<string[]> {
  const files = await markFiles();
  // From scratch each time, so that a product whose drawing is gone leaves these folders as well.
  for (const folder of [CATALOG, LOCKUPS]) await rm(join(REPO, folder), { recursive: true, force: true });
  for (const [path, content] of files) {
    await mkdir(dirname(join(REPO, path)), { recursive: true });
    await writeFile(join(REPO, path), content, 'utf8');
  }
  return [...files.keys()];
}

if (import.meta.main) {
  const written = await syncMarks();
  console.log(`marks: wrote ${written.length} files from logos/app-icons`);
}
