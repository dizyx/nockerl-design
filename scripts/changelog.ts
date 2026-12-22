#!/usr/bin/env bun
/**
 * changelog.ts: the one reader of CHANGELOG.md.
 *
 *   bun scripts/changelog.ts          # every version in the file, one per line, in file order
 *   bun scripts/changelog.ts 2.2.0    # the notes for that version; fails if they are not ready
 *
 * The version check (`bun run bump`), the release workflow before it publishes, and the job that
 * publishes the notes all need to know whether a version's notes are ready. They all ask here, so
 * they cannot disagree.
 *
 * The format is one `## X.Y.Z` heading per version. Its notes run to the next `##` heading, and
 * start with "Released YYYY-MM-DD" once the version is on its way out.
 * Keep each paragraph and bullet on one line, because a GitHub Release shows a wrapped line as a
 * line break.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = join(import.meta.dir, '..', 'CHANGELOG.md');
const VERSION_HEADING = /^## (\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\s*$/;
const RELEASED = /^Released \d{4}-\d{2}-\d{2}\b/;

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

/** Why a version's notes cannot be published yet, or undefined when they can. */
export function problemWith(version: string, changelog: Map<string, string>): string | undefined {
  const notes = changelog.get(version);
  if (!notes) {
    return (
      `✗ CHANGELOG.md has no notes for ${version}.\n` +
      `  Add a "## ${version}" section that says what changed for somebody upgrading, and what they have to do.`
    );
  }
  if (!RELEASED.test(notes)) {
    return (
      `✗ The notes for ${version} in CHANGELOG.md have no release date.\n` +
      `  Start them with "Released YYYY-MM-DD".`
    );
  }
  return undefined;
}

if (import.meta.main) {
  const changelog = readChangelog();
  const version = process.argv[2];
  if (!version) {
    console.log([...changelog.keys()].join('\n'));
  } else {
    const problem = problemWith(version, changelog);
    if (problem) {
      console.error(problem);
      process.exit(1);
    }
    console.log(changelog.get(version));
  }
}
