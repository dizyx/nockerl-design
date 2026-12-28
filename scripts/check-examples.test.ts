// How an example from the docs becomes a file that a compiler takes, and an error finds its way back.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { availability, browserTypes, examplesIn, forIPhone, kotlinFile, problemsIn, readAll, readStandIns, swiftFile, unusedStandIns, webFile, type Line } from './check-examples.ts';

const PAGE = 'site/src/content/docs/components/banner.mdx';
const text = (lines: Line[]): string[] => lines.map((l) => l.text);
const kotlin = (code: string): string => `Some text.\n\n\`\`\`kotlin\n${code}\n\`\`\`\n`;
const swift = (code: string): string => `\`\`\`swift\n${code}\n\`\`\`\n`;
const web = (code: string): string => `\`\`\`tsx\nimport { NockerlBanner } from '@dizyx/nockerl-react';\n${code}\n\`\`\`\n`;
const USES = 'import com.dizyx.nockerl.design.components.NockerlBanner';

test('only an example that imports our package is compiled', () => {
  expect(examplesIn(kotlin(`${USES}\nNockerlBanner("x")`), PAGE, 'kotlin').map((e) => e.page)).toEqual(['banner']);
  expect(examplesIn(kotlin('Text("x")'), PAGE, 'kotlin')).toEqual([]);
  expect(examplesIn(kotlin(`${USES}\nNockerlBanner("x")`), PAGE, 'swift')).toEqual([]);
  expect(examplesIn(web('').replaceAll("'", '"'), PAGE, 'tsx')).toHaveLength(1);
});

test('every line remembers where it is on the page, also in an indented block', () => {
  const [example] = examplesIn(`1. A step\n\n   \`\`\`swift title="App.swift"\n   import NockerlDesign\n\n     NockerlBanner("x")\n   \`\`\`\n`, PAGE, 'swift');
  expect(example!.lines).toEqual([
    { text: 'import NockerlDesign', file: PAGE, line: 4 },
    { text: '', file: PAGE, line: 5 },
    { text: '  NockerlBanner("x")', file: PAGE, line: 6 },
  ]);
});

test('Kotlin: statements go into a function, and whole functions stand on their own', () => {
  const [statements] = examplesIn(kotlin(`// A comment\n${USES}\n\nval open = true\nNockerlBanner("x")`), PAGE, 'kotlin');
  const wrapped = text(kotlinFile(statements!, [{ text: 'fun retry() {}' }], 'date-picker-1'));
  expect(wrapped).toContain('package docs.date_picker_1');
  expect(wrapped.indexOf(USES)).toBeLessThan(wrapped.indexOf('fun retry() {}'));
  expect(wrapped.slice(wrapped.indexOf('fun retry() {}') + 1)).toEqual(['@Composable private fun Example() {', '// A comment', '', 'val open = true', 'NockerlBanner("x")', '}']);

  const [whole] = examplesIn(kotlin(`${USES}\n\n@Composable\nfun Screen() {\n    NockerlBanner("x")\n}`), PAGE, 'kotlin');
  expect(text(kotlinFile(whole!, [], 'banner-1')).join('\n')).not.toContain('Example()');
});

test('Swift: state goes into the view, and a stand-in stays in its own file', () => {
  const [example] = examplesIn(swift('import NockerlDesign\nimport Charts\n\n@State private var open = false\n\nNockerlBanner("x")'), PAGE, 'swift');
  expect(text(swiftFile(example!, [{ text: 'func retry() {}' }, { text: '@State var name = ""' }]))).toEqual([
    'import SwiftUI', 'import NockerlDesign', 'import Charts', 'private func retry() {}',
    'private struct Example: View {', '@State var name = ""', '@State private var open = false',
    '@ViewBuilder var body: some View {', '', '', 'NockerlBanner("x")', '}', '}',
  ]);
  const [view] = examplesIn(swift('import NockerlDesign\n\nstruct Settings: View {\n    var body: some View { Text("x") }\n}'), PAGE, 'swift');
  expect(text(swiftFile(view!, []))).toContain('private enum Example {');
});

test('Swift: an example only gets a newer system when it says that it needs one', () => {
  const said = (code: string): string[] => text(availability(examplesIn(swift(`import NockerlDesign\n${code}`), PAGE, 'swift')[0]!));
  expect(said('// It wraps, and needs macOS 13\n// or iOS 16.\nNockerlFlowLayout { }')).toEqual(['@available(macOS 13.0, iOS 16.0, *)']);
  expect(said('NockerlFlowLayout { }')).toEqual([]);
});

test('Swift: an example for a Mac says so, and everything else also has to work on an iPhone', () => {
  const kept = (code: string): number => forIPhone(examplesIn(swift(`import NockerlDesign\n${code}`), PAGE, 'swift')).length;
  expect(kept('// For a menu bar item, so only on\n// macOS.\nImage(nsImage: icon)')).toBe(0);
  expect(kept('// On macOS it opens a window.\nNockerlBanner("x")')).toBe(1);
});

test('web: elements that stand on their own go into a fragment, and a comment between them is no text', () => {
  const [example] = examplesIn(web('const text = "x";\n<NockerlBanner\n  message={text}\n/>\n// Or {this}:\n<NockerlBanner message="y" />\nexport function Whole() {\n  return <NockerlBanner message="z" />;\n}'), PAGE, 'tsx');
  expect(text(webFile(example!, [{ text: 'declare function retry(): void;' }, { text: "declare module 'lucide-react';" }]))).toEqual([
    'declare function retry(): void;', "import { NockerlBanner } from '@dizyx/nockerl-react';", 'const text = "x";',
    'void (<>', '<NockerlBanner', '  message={text}', '/>', '', '<NockerlBanner message="y" />', '</>);',
    'export function Whole() {', '  return <NockerlBanner message="z" />;', '}',
  ]);
  const [last] = examplesIn(web('<NockerlBanner message="x" />'), PAGE, 'tsx');
  expect(text(webFile(last!, [])).at(-1)).toBe('</>);');
});

test('web: a stand-in knows ReactNode, and an example has to import it', () => {
  const [example] = examplesIn(web('const words: ReactNode = <Icon />;'), PAGE, 'tsx');
  const lines = text(webFile(example!, [{ text: 'declare function Icon(): ReactNode;' }]));
  expect(lines[0]).toBe("declare function Icon(): import('react').ReactNode;");
  expect(lines.at(-1)).toBe('const words: ReactNode = <Icon />;');
});

test('web: a forgotten `stop` is not quietly the one that every browser has', () => {
  const types = readFileSync(join(import.meta.dir, '../node_modules/typescript/lib/lib.dom.d.ts'), 'utf8');
  for (const name of ['close', 'name', 'open', 'stop', 'top']) {
    const declared = new RegExp(`^declare \\w+ ${name}\\b`, 'm');
    expect(types).toMatch(declared);
    expect(browserTypes(types)).not.toMatch(declared);
  }
  expect(browserTypes(types)).toContain('declare var window:');
});

test('an error is reported on the page, with the line somebody wrote', () => {
  const [example] = examplesIn(kotlin(`${USES}\n\nNockerlBanner(\n    action = retry,\n)`), PAGE, 'kotlin');
  const lines = kotlinFile(example!, [{ text: 'fun other() {}', file: 'scripts/stand-ins.kt', line: 9 }], 'banner-1');
  const files = new Map([['banner-1.kt', lines]]);
  const at = (needle: string): number => text(lines).indexOf(needle) + 1;
  const output = [
    `e: file:///home/x/banner-1.kt:${at('    action = retry,')}:14 Unresolved reference 'retry'.`,
    `e: file:///home/x/banner-1.kt:${at('fun other() {}')}:1 Something is wrong here.`,
    'e: file:///home/x/NockerlBanner.kt:3:1 An error in the package itself.',
    'w: file:///home/x/banner-1.kt:4:1 A warning.',
  ].join('\n');
  expect(problemsIn(output, files, 'kotlin')).toEqual([
    { file: PAGE, line: 7, code: 'action = retry,', message: "Unresolved reference 'retry'.", hint: 'Is retry a name the example makes up? Then give it a stand-in in scripts/stand-ins.kt, under "// == banner".' },
    { file: 'scripts/stand-ins.kt', line: 9, code: 'fun other() {}', message: 'Something is wrong here.' },
  ]);
});

test('Swift errors too, and one about the system says what to write', () => {
  const [example] = examplesIn(swift('import NockerlDesign\n\nNockerlFlowLayout { }'), PAGE, 'swift');
  const lines = swiftFile(example!, []);
  const at = text(lines).indexOf('NockerlFlowLayout { }') + 1;
  const said = (name: string): string => `/tmp/x/banner-1.swift:${at}:1: error: '${name}' is only available in macOS 13.0 or newer`;
  const found = problemsIn(`${said('NockerlFlowLayout')}\n${said('spacing')}`, new Map([['banner-1.swift', lines]]), 'swift');
  expect(found.map((p) => [p.line, p.hint])).toEqual([[4, 'The package runs on older systems. Say what the example needs in a comment: "needs macOS 13 or iOS 16".']]);
});

test('web errors too, and a component of ours is imported, not made up', () => {
  const [example] = examplesIn(web('\n<NockerlBanner message={shown} />\n<NockerlButton text="x" />'), 'packages/react/README.md', 'tsx');
  const lines = webFile(example!, []);
  const at = (needle: string): number => text(lines).indexOf(needle) + 1;
  const output = [
    `site/.build/examples/banner-1.tsx(${at('<NockerlBanner message={shown} />')},25): error TS2304: Cannot find name 'shown'.`,
    `site/.build/examples/banner-1.tsx(${at('<NockerlButton text="x" />')},2): error TS2304: Cannot find name 'NockerlButton'.`,
    "site/.build/examples/banner-1.tsx(1,25): error TS2307: Cannot find module 'icons' or its corresponding type declarations.",
    "site/.build/examples/banner-1.tsx(1,25): error TS2307: Cannot find module '@dizyx/nockerl-raect' or its corresponding type declarations.",
  ].join('\n');
  expect(problemsIn(output, new Map([['banner-1.tsx', lines]]), 'tsx').map((p) => [p.line, p.hint])).toEqual([
    [4, 'Is shown a name the example makes up? Then give it a stand-in in scripts/stand-ins.tsx, under "// == README".'],
    [5, 'This is one of ours, so it needs no stand-in. Is it imported, and does the package have it?'],
    [2, 'Is icons a name the example makes up? Then give it a stand-in in scripts/stand-ins.tsx, under "// == README".'],
    [2, undefined],
  ]);
});

test('a stand-in nobody uses is reported, and one that only helps another is not', () => {
  const sections = readStandIns('// A header.\n\n// == banner\nenum class Kind { A }\nval kind = Kind.A\nfun gone() {}\n\n// == other\nfun x() {}\n', 'scripts/stand-ins.kt');
  const examples = examplesIn(kotlin(`${USES}\nNockerlBanner(kind.name)`), PAGE, 'kotlin');
  expect(unusedStandIns(sections, examples).map((p) => `${p.line}: ${p.message}`)).toEqual([
    '6: No example on the banner page uses gone. Remove the stand-in.',
    '9: No example on the other page uses x. Remove the stand-in.',
  ]);
  const used = "interface Kind { a: string }\ndeclare const kind: Kind;\ndeclare module 'icons';\n";
  const forWeb = readStandIns(`// == banner\n${used}declare module 'm';\ndeclare const c: string;\ndeclare function f(): void;\ninterface I { a: string }\ntype T = string;`, 'scripts/stand-ins.tsx');
  const pages = examplesIn(web("import { Plus } from 'icons';\n<NockerlBanner message={kind.a} />"), PAGE, 'tsx');
  expect(unusedStandIns(forWeb, pages).map((p) => / uses (.+)\. Remove/.exec(p.message)![1]!)).toEqual(['m', 'c', 'f', 'I', 'T']);
});

test('the real stand-ins are all in use, and the READMEs are read as well', () => {
  for (const [lang, readme] of [['kotlin', 'packages/compose/README.md'], ['swift', 'README.md'], ['tsx', 'packages/react/README.md']] as const) {
    const { examples, standIns } = readAll(lang);
    expect(examples.length).toBeGreaterThan(50);
    expect(examples.map((e) => e.lines[0]!.file)).toContain(readme);
    expect(unusedStandIns(standIns, examples)).toEqual([]);
  }
});
