import { expect, test } from 'bun:test';
import { parseChangelog, problemWith } from './changelog';

const changelog = parseChangelog(`# Changelog

An introduction that belongs to no version.

## 2.1.0

Released 2026-08-05. Two things changed.

### React

- One of them.

## 2.0.1

## Something else

Not a version, so it belongs to nothing.

## 2.0.0
The first one.
`);

test('lists the versions in file order', () => {
  expect([...changelog.keys()]).toEqual(['2.1.0', '2.0.1', '2.0.0']);
});

test('keeps the headings inside a section and stops at the next version', () => {
  expect(changelog.get('2.1.0')).toBe('Released 2026-08-05. Two things changed.\n\n### React\n\n- One of them.');
});

test('treats a heading with nothing under it as having no notes', () => {
  expect(changelog.get('2.0.1')).toBe('');
});

test('reads the last section to the end of the file', () => {
  expect(changelog.get('2.0.0')).toBe('The first one.');
});

test('notes are ready once they have text and a release date', () => {
  expect(problemWith('2.1.0', changelog)).toBeUndefined();
  expect(problemWith('2.0.0', changelog)).toContain('no release date');
  expect(problemWith('2.0.1', changelog)).toContain('no notes');
  expect(problemWith('9.9.9', changelog)).toContain('no notes');
});
