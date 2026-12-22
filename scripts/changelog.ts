#!/usr/bin/env bun
/**
 * changelog.ts: the one reader of CHANGELOG.md.
 *
 *   bun scripts/changelog.ts          # every version in the file, one per line, in file order
 *   bun scripts/changelog.ts 2.2.0    # the notes for that version; fails if there are none
 *
 * The version check (`bun run bump`), the release workflow before it publishes, and the job that
 * publishes the notes all need to know whether a version has notes. They all ask here, so they
 * cannot disagree.
 *
 * The format is one `## X.Y.Z` heading per version. Its notes run to the next `##` heading.
 * Keep each paragraph and bullet on one line, because a GitHub Release shows a wrapped line as a
 * line break.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = join(import.meta.dir, '..', 'CHANGELOG.md');
const VERSION_HEADING = /^## (\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\s*$/;

/** Version to notes, in file order. A heading with nothing under it gives an empty string. */
export function parseChangelog(source: string): Map<string, string> {
  const sections = new Map<string, string>();
  let version: string | undefined;
  for (const line of source.split('\n')) {
    if (line.startsWith('## ')) {
      version = line.match(VERSION_HEADING)?.[1];
      if (version) sections.set(version, '');
    } else if (version) {
      sections.set(version, `${sections.get(version)}${line}\n`);
    }
  }
  for (const [key, notes] of sections) sections.set(key, notes.trim());
  return sections;
}

export const readChangelog = () => parseChangelog(readFileSync(FILE, 'utf8'));

export const missingNotes = (version: string) =>
  `✗ CHANGELOG.md has no notes for ${version}.\n` +
  `  Add a "## ${version}" section that says what changed for somebody upgrading, and what they have to do.`;

if (import.meta.main) {
  const changelog = readChangelog();
  const version = process.argv[2];
  if (!version) {
    console.log([...changelog.keys()].join('\n'));
  } else {
    const notes = changelog.get(version);
    if (!notes) {
      console.error(missingNotes(version));
      process.exit(1);
    }
    console.log(notes);
  }
}
