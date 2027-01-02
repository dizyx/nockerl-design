// Checks every ground's triangle list against scripts/ground-numbers.json, the shared reference file read on web, Android, and macOS.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { GROUNDS, NOCKERL_GROUNDS, type NockerlGround } from '../packages/react/src/ground/grounds';
import type { View } from '../packages/react/src/ground/shapes';
import { FILE, numbersOf, VIEWS, type Numbers } from './ground-numbers';

interface SavedNumbers {
  views: View[];
  grounds: Record<string, Numbers[]>;
}

const saved = JSON.parse(readFileSync(FILE, 'utf8')) as SavedNumbers;

test('ground-numbers.json covers the same grounds and views as the code', () => {
  expect(saved.views).toEqual(VIEWS);
  expect(Object.keys(saved.grounds)).toEqual([...NOCKERL_GROUNDS]);
  expect(Object.keys(GROUNDS)).toEqual([...NOCKERL_GROUNDS]);
});

for (const name of NOCKERL_GROUNDS) {
  test(`${name} matches ground-numbers.json across all views`, () => {
    const expected = saved.grounds[name as NockerlGround];
    expect(expected).toBeDefined();
    expect(expected!.length).toBe(saved.views.length);
    saved.views.forEach((view, i) => {
      expect(numbersOf(name, view)).toEqual(expected![i]!);
    });
  });
}
