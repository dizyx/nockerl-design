// The lint rule that keeps elements of the page out of a comparison, with a small program of its own, so that it
// really asks the compiler.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ESLint, Linter, type Rule } from 'eslint';
import tseslint from 'typescript-eslint';

const NAME = 'nockerl/no-element-in-expect';
const { default: rule } = (await import(join(import.meta.dir, 'eslint/no-element-in-expect.mjs'))) as { default: Rule.RuleModule };

const BEFORE = `
declare function expect(value?: unknown): { toBe(x: unknown): void; toEqual(x: unknown): void; toBeNull(): void; not: { toBeNull(): void } };
declare const host: HTMLDivElement; declare const maybe: HTMLElement | null; declare const loose: any; declare const event: { type: string }; declare const state: { button: HTMLElement | null };
type Chain = { next: Chain | null }; type Endless<T> = { of: T; next: Endless<T[]> }; declare const chain: Chain; declare const endless: Endless<string>;
const body = (): HTMLElement | null => host.querySelector('p');
const names = (): string[] => [...host.querySelectorAll('p')].map((p) => p.textContent ?? '');
`;
const REFUSED = [
  'expect(host).toBe(1);',
  'expect(maybe).toBeNull();',
  'expect(body()).not.toBeNull();',
  'expect(document.activeElement).toBe(body());',
  "expect(host.querySelectorAll('p')).toEqual([]);",
  'expect(host.children).toEqual([]);',
  'expect([1, body()]).toEqual([1, null]);',
  'expect({ open: true, button: body() }).toEqual({ open: true, button: null });',
  'expect([[{ a: { b: maybe } }]]).toEqual([]);',
  'expect(state).toEqual({ button: null });',
  'expect(host.firstChild).toBeNull();',
  'expect(document).toBe(1);',
  "expect('a text').toEqual(host);",
];
const FINE = [
  'expect(body() !== null).toBe(true);',
  'expect(document.activeElement === body()).toBe(true);',
  "expect(host.querySelectorAll('p').length).toBe(2);",
  "expect(host.textContent).toBe('a');",
  "expect(names()).toEqual(['a']);",
  'expect({ open: body() !== null, names: names() }).toEqual({ open: true, names: [] });',
  "expect(event).toEqual({ type: 'click' });",
  'expect(chain).toEqual({ next: null });',
  'expect(endless).toEqual({});',
  "expect(body()?.getAttribute('title')).toBe('a');",
  "host.append(body() ?? '');",
  'expect(loose).toBe(1);', // It cannot see into this one.
];

const LINES = [...REFUSED, ...FINE];
const folder = mkdtempSync(join(tmpdir(), 'no-element-in-expect-'));
let found: Linter.LintMessage[] = [];
beforeAll(() => {
  const [code, file] = [BEFORE + LINES.join('\n'), join(folder, 'a.test.ts')];
  writeFileSync(file, code);
  writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: [], noEmit: true }, include: ['*.ts'] }));
  found = new Linter({ cwd: folder }).verify(
    code,
    [
      {
        files: ['**/*.ts'],
        languageOptions: { parser: tseslint.parser as Linter.Parser, parserOptions: { project: './tsconfig.json', tsconfigRootDir: folder } },
        plugins: { nockerl: { rules: { 'no-element-in-expect': rule } } },
        rules: { [NAME]: 'error' },
      },
    ],
    { filename: file },
  );
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

test('an element of the page in a comparison is refused, and everything else is not', () => {
  const said = found.map(({ ruleId, line, message }) => (ruleId === NAME ? LINES[line - BEFORE.split('\n').length] : message));
  expect(said).toEqual(REFUSED);
});

test('the rule holds for every test of a part', async () => {
  const react = join(import.meta.dir, '../packages/react');
  const { rules } = (await new ESLint({ cwd: react }).calculateConfigForFile(join(react, 'src/composites/Any.dom.test.tsx'))) as { rules: Record<string, unknown[]> };
  expect(rules[NAME]).toEqual([2]);
});
