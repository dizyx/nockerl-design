// Every Android test that runs without a phone needs a whole Android to run in, about 150 MB. GitHub keeps the one that the tests use. Another one would be
// fetched again each time, and a server that is asked too often says no.
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

test('all Android tests run in the same Android', () => {
  const asked = new Map<string, string[]>();
  for (const file of new Glob('packages/compose/**/src/test/**/*.kt').scanSync(ROOT)) {
    for (const [, sdk] of readFileSync(join(ROOT, file), 'utf8').matchAll(/\bsdk = \[([^\]]*)\]/g)) asked.set(sdk!, [...(asked.get(sdk!) ?? []), file]);
  }
  const [most, ...others] = [...asked].sort(([, one], [, other]) => other.length - one.length);
  expect(most![1].length).toBeGreaterThan(100);
  expect(others).toEqual([]);
});
