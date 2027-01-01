#!/usr/bin/env bun
/**
 * changes.ts: the notes of the next version, as long as it is not out. Every pull request has a file of its own for them in changes/, so two of them never
 * write into the same place.
 *
 *   bun scripts/changes.ts     # the notes of the next version, as they are by now
 *
 * A file has the headings and the points of a version in CHANGELOG.md, and nothing else. `bun run bump 2.19.0` moves all of them there, and deletes the files.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CHANGES = join(import.meta.dir, '..', 'changes');
/** The headings, in the order in which they stand in CHANGELOG.md. Older versions have a few others, and those come last. */
const PARTS = ['Every platform', 'React', 'Android', 'Swift'];
const placeOf = (part: string): number => (PARTS.includes(part) ? PARTS.indexOf(part) : PARTS.length);

/** The points below each heading. */
type Points = Map<string, string[]>;

/** What one file says. A file of another form is an error, which says where. */
export function parseChange(name: string, source: string): Points {
  const parts: Points = new Map();
  let points: string[] | undefined;
  for (const [i, line] of source.split('\n').entries()) {
    const wrong = (why: string) => new Error(`changes/${name}:${i + 1}: ${why}`);
    const part = /^### (.+?)\s*$/.exec(line)?.[1];
    if (part !== undefined) {
      if (!PARTS.includes(part)) throw wrong(`"${part}" is none of the headings ${PARTS.join(', ')}.`);
      if (parts.has(part)) throw wrong(`"${part}" is there twice.`);
      parts.set(part, (points = []));
    } else if (/^- \S/.test(line)) {
      if (!points) throw wrong('a point stands below a heading, like "### React".');
      points.push(line.trimEnd());
    } else if (/^ +- \S/.test(line) && points?.length) points.push(`${points.pop()}\n${line.trimEnd()}`);
    else if (line.trim() !== '') throw wrong('only headings and points stand here, and a point is one line. A GitHub Release would break it.');
  }
  if ([...parts.values()].every((some) => some.length === 0)) throw new Error(`changes/${name}: there is no point in it.`);
  return parts;
}

/** Every file with notes, by its name. */
export const readChanges = (): Map<string, string> =>
  new Map(
    readdirSync(CHANGES)
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort()
      .map((name) => [name, readFileSync(join(CHANGES, name), 'utf8')]),
  );

/**
 * CHANGELOG.md with the notes of a version that goes out on this day. They stand above all older ones. When that version has a few notes there already, they come
 * first. Without any notes, it stays as it is.
 */
export function withChanges(changelog: string, version: string, day: string, files: Map<string, string>): string {
  const [head, first = '', ...older] = changelog.split(/^(?=## )/m);
  const isBegun = first.startsWith(`## ${version}\n`);
  const [top = '', ...parts] = (isBegun ? first : '').split(/^### /m);
  const words = top.split('\n').slice(1).join('\n').trim();
  const isReady = words.startsWith('Released ');
  if (files.size === 0 && (isReady || !isBegun)) return changelog;
  if (isReady) throw new Error(`${version} has a release date already. What is in changes/ belongs to the one after it.`);
  const begun: Points = new Map(parts.map((one) => [one.slice(0, one.indexOf('\n')).trim(), one.slice(one.indexOf('\n')).trim().split(/\n(?=- )/)]));
  const all = [begun, ...[...files].map(([name, source]) => parseChange(name, source))];
  const names = [...new Set(all.flatMap((one) => [...one.keys()]))].sort((a, b) => placeOf(a) - placeOf(b));
  const notes = names.map((name) => `### ${name}\n\n${all.flatMap((one) => one.get(name) ?? []).join('\n')}`);
  return [head, `${[`## ${version}`, `Released ${day}.${words && ` ${words}`}`, ...notes].join('\n\n')}\n\n`, ...(isBegun ? [] : [first]), ...older].join('');
}

if (import.meta.main) {
  const files = readChanges();
  if (files.size === 0) console.log('Nothing in changes/ yet.');
  else console.log(withChanges('', 'next', new Date().toISOString().slice(0, 10), files).trim());
}
