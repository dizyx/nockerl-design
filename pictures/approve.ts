#!/usr/bin/env bun
/**
 * approve.ts: takes the pictures that GitHub made as the approved ones.
 *
 *   bun run pictures:approve <folder>
 *
 * The folder is the file `pictures` from the failed check, unpacked. Look at every picture in both themes
 * first, and write in the pull request what has changed.
 */
import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { APPROVED } from './run';

const folder = process.argv[2];
if (!folder) {
  console.error('Which folder? It is the file `pictures` from the failed check, unpacked.\n\n  bun run pictures:approve <folder>');
  process.exit(1);
}
const list = async (name: string): Promise<string[]> => (await readdir(join(folder, name)).catch(() => [])).filter((file) => file.endsWith('.png'));
const [before, after] = [await list('before'), await list('after')];
if (before.length + after.length === 0) {
  console.error(`There are no pictures in ${folder}`);
  process.exit(1);
}

await mkdir(APPROVED, { recursive: true });
for (const file of after) await copyFile(join(folder, 'after', file), join(APPROVED, file));
// A picture with a before and no after belongs to a scene that is gone.
const gone = before.filter((file) => !after.includes(file));
for (const file of gone) await rm(join(APPROVED, file), { force: true });
console.log(`approved ${after.length} pictures${gone.length > 0 ? `, and removed ${gone.length}` : ''}`);
