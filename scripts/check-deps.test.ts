import { describe, expect, test } from 'bun:test';
import { circles, follow, upwards, type Edge } from './check-deps';
import { packageTier } from './registry';

const SRC = 'packages/react/src';
const inPackage = (files: Record<string, string>): Map<string, string> => new Map(Object.entries(files).map(([name, text]) => [`${SRC}/${name}`, text]));
const nowhere = (): boolean => false;
const short = (edges: Edge[]): string[] => edges.map(([from, to]) => `${from.replace(`${SRC}/`, '')} > ${to.replace(`${SRC}/`, '')}`);

describe('which file imports which', () => {
  test('it follows every way to write an import', () => {
    const { edges, lost } = follow(
      inPackage({
        'composites/Card.tsx': `
          import { Button } from '../primitives/Button.js';
          import type { Tone } from "../tone.js";
          import {
            Icon,
          } from '../primitives/Icon';
          import '../styles.js';
          export { Row } from './Row.js';
          export * from '../marks';
          import React from 'react';
          import { all } from '..';
          export const text = "import { Gone } from './Gone.js'";
          export const Card = () => <p>Don't import {'x'} from './Gone.js'</p>;`,
        'composites/Row.tsx': '',
        'primitives/Button.tsx': '',
        'primitives/Icon.tsx': '',
        'index.ts': '',
        'marks.ts': '',
        'styles.ts': '',
        'tone.ts': '',
      }),
      nowhere,
    );
    expect(short(edges)).toEqual(
      ['primitives/Button.tsx', 'tone.ts', 'primitives/Icon.tsx', 'styles.ts', 'composites/Row.tsx', 'marks.ts', 'index.ts'].map((to) => `composites/Card.tsx > ${to}`),
    );
    expect(lost).toEqual([]);
  });

  test('in an Astro file, only the part between the lines is code', () => {
    const page = "---\nimport Tabs from './Tabs.astro';\n---\nimport { Gone } from './Gone.js';\n";
    const { edges, lost } = follow(new Map([['site/Page.astro', page], ['site/Tabs.astro', '']]), nowhere);
    expect(edges).toEqual([['site/Page.astro', 'site/Tabs.astro']]);
    expect(lost).toEqual([]);
  });

  test('an import that leads nowhere is a problem, and one that leads out of our components is not', () => {
    const files = inPackage({ 'primitives/Button.tsx': "import a from './Gone.js';\nimport b from '../data/props.json';\nimport c from './Later.mjs';" });
    expect(follow(files, (path) => path === `${SRC}/data/props.json`)).toEqual({
      edges: [],
      lost: [[`${SRC}/primitives/Button.tsx`, './Gone.js'], [`${SRC}/primitives/Button.tsx`, './Later.mjs']],
    });
  });
});

describe('what an import may do', () => {
  test('a small component never imports a larger one', () => {
    const { edges } = follow(
      inPackage({
        'index.ts': "export { Card } from './composites/Card.js';",
        'composites/Card.tsx': "import '../behaviors/Menu.js';\nimport '../primitives/Button.js';\nimport './Row.js';\nimport '../tone.js';",
        'composites/Row.tsx': "import '../index.js';",
        'behaviors/Menu.tsx': "import type { Row } from '../composites/Row.js';",
        'primitives/Button.tsx': "import '../behaviors/Menu.js';\nimport './Icon.js';",
        'primitives/Icon.tsx': '',
        'tone.ts': "import './primitives/Icon.js';",
      }),
      nowhere,
    );
    expect(edges).toHaveLength(10);
    expect(short(upwards(edges, packageTier))).toEqual([
      'composites/Row.tsx > index.ts',
      'behaviors/Menu.tsx > composites/Row.tsx',
      'primitives/Button.tsx > behaviors/Menu.tsx',
      'tone.ts > primitives/Icon.tsx',
    ]);
  });

  test('a file without a tier can import what it wants', () => {
    expect(upwards([['site/demo.tsx', `${SRC}/composites/Card.tsx`], [`${SRC}/tone.ts`, 'site/demo.tsx']], packageTier)).toEqual([]);
  });

  test('a new folder needs a tier', () => {
    expect(() => packageTier(`${SRC}/patterns/Shell.tsx`)).toThrow('which tier is the folder packages/react/src/patterns');
  });

  test('no file imports itself, also not by way of others', () => {
    const round: Edge[] = [['x', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'a'], ['me', 'me']];
    expect(circles(round)).toEqual([['a', 'b', 'c', 'a'], ['me', 'me']]);
    expect(circles([['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd']])).toEqual([]);
  });
});
