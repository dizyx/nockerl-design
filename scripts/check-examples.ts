#!/usr/bin/env bun
/**
 * check-examples.ts: compiles every example in the docs that uses our package. The READMEs count
 * as docs: they are what GitHub and npm show first.
 *
 * check-docs-imports.ts and check-docs-native.ts compare names. They cannot see a call with its
 * arguments in the wrong order, or a value of the wrong type. So every example also goes through
 * the real compiler, against the public API, and an error comes back with the page and the line
 * it is on.
 *
 * An example is written for a reader. It calls `openSession()`, and nobody has to explain what
 * that is, except to a compiler. Such a made-up name has a stand-in, in stand-ins.kt,
 * stand-ins.swift or stand-ins.tsx next to this file, under the name of the page.
 *
 * Usage:  bun run check:examples tsx              needs `bun run build` in packages/react
 *         bun run check:examples kotlin           needs the Android SDK
 *         bun run check:examples swift            needs a Mac with Xcode, after `swift build`
 *         bun run check:examples swift <folder>   the same for an iPhone, with the folder that
 *                                                 xcodebuild put the iOS build of the package in
 *
 * All four run in CI on every pull request.
 */
import { Glob } from 'bun';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const DOCS = 'site/src/content/docs';

export type Lang = 'kotlin' | 'swift' | 'tsx';

/** One line of a file we generate, and the line somebody wrote that it comes from. */
export interface Line { text: string; file?: string; line?: number }

export interface Example { page: string; lines: Line[] }

export interface Problem { file: string; line: number; message: string; code: string; hint?: string }

/** `dir` is where the generated files go. The compiler has to find our package from there. */
const LANGS: Record<Lang, { label: string; ext: string; dir: string; standIns: string; uses: RegExp; error: RegExp; unknown: RegExp }> = {
  kotlin: {
    label: 'Kotlin',
    ext: 'kt',
    dir: 'packages/compose/nockerl-design-examples/build/generated/examples',
    standIns: 'scripts/stand-ins.kt',
    uses: /^import com\.dizyx\.nockerl\.design\b/,
    error: /^e: (?:file:\/\/)?(.+?\.kt):(\d+):\d+:? (.+)$/,
    unknown: /^Unresolved reference '(\w+)'/,
  },
  swift: {
    label: 'Swift',
    ext: 'swift',
    dir: '.build/examples',
    standIns: 'scripts/stand-ins.swift',
    uses: /^import NockerlDesign\b/,
    error: /^(.+?\.swift):(\d+):\d+: error: (.+)$/,
    unknown: /^cannot find (?:type )?'(\w+)' in scope/,
  },
  tsx: {
    label: 'web',
    ext: 'tsx',
    dir: 'site/.build/examples',
    standIns: 'scripts/stand-ins.tsx',
    uses: /from ['"]@dizyx\/nockerl-react['"]/,
    error: /^(.+?\.tsx)\((\d+),\d+\): error TS\d+: (.+)$/,
    unknown: /^(?:Cannot find (?:name|module)|No value exists in scope for the shorthand property) '((?!@dizyx\/)[^']+)'/,
  },
};

const plain = (text: string): Line => ({ text });
const isImport = (l: Line): boolean => /^import\s/.test(l.text);
const nameOf = (path: string): string => path.split('/').pop()!.replace(/\.\w+$/, '');
/** The Kotlin package of an example, which may not have a hyphen in it. */
const packageOf = (id: string): string => id.replace(/-/g, '_');

/** The examples on a page that import our package. Others show code that is not ours. */
export function examplesIn(source: string, file: string, lang: Lang): Example[] {
  const found: Example[] = [];
  let open: { indent: string; lines: Line[] } | null = null;
  source.split('\n').forEach((text, i) => {
    if (!open) {
      const fence = new RegExp(`^(\\s*)\`\`\`${lang}\\b`).exec(text);
      if (fence) open = { indent: fence[1]!, lines: [] };
    } else if (text.trim() === '```') {
      if (open.lines.some((l) => LANGS[lang].uses.test(l.text))) found.push({ page: nameOf(file), lines: open.lines });
      open = null;
    } else {
      const inside = text.startsWith(open.indent) ? text.slice(open.indent.length) : text.trimStart();
      open.lines.push({ text: inside, file, line: i + 1 });
    }
  });
  return found;
}

/** The sections of a stand-ins file: everything after `// == banner` belongs to the banner page. */
export function readStandIns(source: string, file: string): Map<string, Line[]> {
  const sections = new Map<string, Line[]>();
  let section: Line[] | null = null;
  source.split('\n').forEach((text, i) => {
    const page = /^\/\/ == ([\w-]+)$/.exec(text)?.[1];
    if (page) sections.set(page, (section = []));
    else if (section && text.trim()) section.push({ text, file, line: i + 1 });
  });
  return sections;
}

/** The docs leave out what Android Studio imports by itself, so the compiler gets all of it. */
const COMPOSE = [
  'android.net.Uri', 'androidx.activity.compose.*', 'androidx.activity.result.*',
  'androidx.activity.result.contract.*', 'androidx.compose.animation.*', 'androidx.compose.animation.core.*',
  'androidx.compose.foundation.*', 'androidx.compose.foundation.layout.*', 'androidx.compose.foundation.lazy.*',
  'androidx.compose.foundation.lazy.grid.*',
  'androidx.compose.foundation.selection.*', 'androidx.compose.foundation.shape.*', 'androidx.compose.foundation.text.*',
  'androidx.compose.foundation.text.input.*',
  'androidx.compose.material.icons.Icons', 'androidx.compose.material.icons.automirrored.filled.*',
  'androidx.compose.material.icons.filled.*', 'androidx.compose.material.icons.outlined.*',
  'androidx.compose.material3.*', 'androidx.compose.runtime.*', 'androidx.compose.runtime.saveable.*',
  'androidx.compose.ui.*', 'androidx.compose.ui.draw.*', 'androidx.compose.ui.focus.*', 'androidx.compose.ui.geometry.*',
  'androidx.compose.ui.graphics.*', 'androidx.compose.ui.graphics.painter.*', 'androidx.compose.ui.graphics.vector.*',
  'androidx.compose.ui.platform.*', 'androidx.compose.ui.res.*', 'androidx.compose.ui.semantics.*',
  'androidx.compose.ui.state.*', 'androidx.compose.ui.text.*', 'androidx.compose.ui.text.font.*',
  'androidx.compose.ui.text.input.*', 'androidx.compose.ui.text.style.*', 'androidx.compose.ui.unit.*',
  'kotlinx.coroutines.*',
];

/** Lines that start something new at the left edge: no comments, no closing brackets. */
const starts = (lines: Line[]): string[] => lines.map((l) => l.text).filter((t) => /^[^\s/)}\]]/.test(t));

/** An example of whole functions and classes stands on its own. Anything else goes into a function. */
const KOTLIN_DECLARATION = /^(?:@\w+|(?:(?:private|internal|abstract|open|sealed|data|enum|inline) )*(?:fun|class|object|interface|typealias)\b)/;

export function kotlinFile(example: Example, standIns: Line[], id: string): Line[] {
  const body = example.lines.filter((l) => !isImport(l));
  const alone = starts(body).every((t) => KOTLIN_DECLARATION.test(t));
  return [
    plain('@file:Suppress("ALL")'),
    plain('@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)'),
    plain(`package docs.${packageOf(id)}`),
    ...example.lines.filter(isImport),
    ...COMPOSE.map((name) => plain(`import ${name}`)),
    ...standIns,
    ...(alone ? body : [plain('@Composable private fun Example() {'), ...body, plain('}')]),
  ];
}

/** `@State` and its siblings only work inside a view. */
const isState = (l: Line): boolean => /^@(?:State|Binding|Environment|FocusState|StateObject|ObservedObject)\b/.test(l.text);

/** An example as one long line, so that a comment can be read across its line breaks. */
const said = (example: Example): string => example.lines.map((l) => l.text.replace(/^\s*\/\/ ?/, '')).join(' ');

/** An example that needs a newer system than the package has to say so: "needs macOS 13 or iOS 16". */
export function availability(example: Example): Line[] {
  const m = /\bneeds macOS (\d+) or iOS (\d+)/.exec(said(example));
  return m ? [plain(`@available(macOS ${m[1]}.0, iOS ${m[2]}.0, *)`)] : [];
}

/** Everybody copies the same example, also for an iPhone. One for a Mac has to say "only on macOS". */
export const forIPhone = (examples: Example[]): Example[] => examples.filter((e) => !/\bonly on macOS\b/.test(said(e)));

export function swiftFile(example: Example, standIns: Line[]): Line[] {
  const body = example.lines.filter((l) => !isImport(l) && !isState(l));
  const whole = starts(body).some((t) => /^(?:struct|class|enum|final class) /.test(t));
  // All examples are one module, so two pages may only share a name if it stays in its file.
  const own = standIns.filter((l) => !isState(l)).map((l) => (/^[a-z]/.test(l.text) ? { ...l, text: `private ${l.text}` } : l));
  const state = [...standIns, ...example.lines].filter(isState);
  return [
    plain('import SwiftUI'),
    ...example.lines.filter(isImport),
    ...own,
    ...availability(example),
    ...(whole
      ? [plain('private enum Example {'), ...state, ...body, plain('}')]
      : [plain('private struct Example: View {'), ...state, plain('@ViewBuilder var body: some View {'), ...body, plain('}'), plain('}')]),
  ];
}

/** Names that examples make up and every browser has. `onClick={stop}` would quietly stop the page. */
const BROWSER = [
  'blur', 'close', 'closed', 'confirm', 'event', 'external', 'focus', 'frames', 'history', 'length', 'location', 'name',
  'open', 'opener', 'origin', 'parent', 'print', 'prompt', 'screen', 'scroll', 'self', 'status', 'stop', 'toolbar', 'top',
];

/** TypeScript's browser types without those names, so that a forgotten one is an unknown name. */
export const browserTypes = (lib: string): string =>
  lib.replace(new RegExp(`^declare (?:var|const|function) (?:${BROWSER.join('|')})\\b.*$`, 'gm'), '');

const isModule = (l: Line): boolean => l.text.startsWith('declare module ');

/** `ReactNode` is known in a stand-in, and only there. An example that uses it has to import it, as in an app. */
const forStandIn = (l: Line): Line => ({ ...l, text: l.text.replace(/\bReactNode\b/g, "import('react').ReactNode") });

/** What starts a new statement after a stretch of JSX. */
const TSX_DECLARATION = /^(?:import|export|function|async|const|let|type|interface|class)\b/;

/** An example can show an element, or a few, without a component around them. They go into a fragment. */
export function webFile(example: Example, standIns: Line[]): Line[] {
  const lines = standIns.filter((l) => !isModule(l)).map(forStandIn);
  let inJsx = false;
  for (const l of example.lines) {
    const jsx: boolean = inJsx ? !TSX_DECLARATION.test(l.text) : l.text.startsWith('<');
    if (jsx !== inJsx) lines.push(plain(jsx ? 'void (<>' : '</>);'));
    inJsx = jsx;
    // Between two elements a comment would be text, with any brackets in it as code.
    lines.push(jsx && l.text.startsWith('//') ? plain('') : l);
  }
  return inJsx ? [...lines, plain('</>);')] : lines;
}

/** What the compiler said about the generated files, said about the files people edit. */
export function problemsIn(output: string, files: Map<string, Line[]>, lang: Lang): Problem[] {
  const found = new Map<string, Problem>();
  for (const row of output.split('\n')) {
    const m = LANGS[lang].error.exec(row.trim());
    const lines = m && files.get(m[1]!.split('/').pop()!);
    if (!m || !lines) continue;
    const at = Number(m[2]) - 1;
    // An error in a line we added belongs to the nearest line above it that somebody wrote.
    const from = [...lines.slice(0, at + 1)].reverse().find((l) => l.file) ?? lines.find((l) => l.file);
    if (!from) continue;
    const message = m[3]!;
    const problem: Problem = { file: from.file!, line: from.line!, message, code: from.text.trim() };
    const name = LANGS[lang].unknown.exec(message)?.[1];
    if (name && problem.file !== LANGS[lang].standIns) {
      problem.hint = name.startsWith('Nockerl')
        ? 'This is one of ours, so it needs no stand-in. Is it imported, and does the package have it?'
        : lang === 'tsx' && /^(?:use[A-Z]|React)/.test(name)
        ? 'This comes from React. The example has to import it, as in an app.'
        : `Is ${name} a name the example makes up? Then give it a stand-in in ${LANGS[lang].standIns}, under "// == ${nameOf(problem.file)}".`;
    }
    let key = `${problem.file}:${problem.line}:${message}`;
    if (/is only available in (?:macOS|iOS) /.test(message)) {
      problem.hint = 'The package runs on older systems. Say what the example needs in a comment: "needs macOS 13 or iOS 16".';
      key = `${problem.file}: system`; // one missing comment causes a long row of these
    }
    if (!found.has(key)) found.set(key, problem);
  }
  return [...found.values()];
}

/** Stand-ins nobody needs any more: their example is gone, or no longer uses the name. */
export function unusedStandIns(standIns: Map<string, Line[]>, examples: Example[]): Problem[] {
  const unused: Problem[] = [];
  for (const [page, lines] of standIns) {
    const uses = examples.filter((e) => e.page === page).flatMap((e) => e.lines);
    for (const l of lines) {
      const m = /(?:\b(?:func?|function|val|var|let|const|class|object|struct|enum|interface|type)\s+)+(\w+)|^declare module '(.+)'/.exec(l.text);
      const name = m?.[1] ?? m?.[2];
      if (!name || /^\s/.test(l.text)) continue;
      const mentioned = [...uses, ...lines.filter((other) => other !== l)].some((other) => new RegExp(`(?<!\\w)${name}\\b`).test(other.text));
      if (!mentioned) unused.push({ file: l.file!, line: l.line!, code: l.text, message: `No example on the ${page} page uses ${name}. Remove the stand-in.` });
    }
  }
  return unused;
}

/** All examples of one language, and the stand-ins for them. */
export function readAll(lang: Lang): { examples: Example[]; standIns: Map<string, Line[]> } {
  const pages = ['README.md', 'packages/*/README.md', `${DOCS}/**/*.mdx`].flatMap((glob) => [...new Glob(glob).scanSync(ROOT)].sort());
  const file = LANGS[lang].standIns;
  return {
    examples: pages.flatMap((p) => examplesIn(readFileSync(join(ROOT, p), 'utf8'), p, lang)),
    standIns: readStandIns(readFileSync(join(ROOT, file), 'utf8'), file),
  };
}

/** Run a command, and return everything it said. */
function run(command: string[], cwd = ROOT): { ok: boolean; output: string } {
  const p = Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
  return { ok: p.exitCode === 0, output: `${p.stdout}\n${p.stderr}` };
}

/** Compile the generated files. It only counts when every one of them really went through. */
function compile(lang: Lang, dir: string, files: string[], standIns: Line[], iosBuild?: string): { ok: boolean; output: string } {
  if (lang === 'tsx') {
    if (!existsSync(join(ROOT, 'packages/react/dist/index.d.ts'))) return { ok: false, output: 'Build the package first, with `bun run build` in packages/react.' };
    writeFileSync(join(dir, 'modules.d.ts'), standIns.filter(isModule).map((l) => l.text).join('\n'));
    writeFileSync(join(dir, 'browser.d.ts'), browserTypes(readFileSync(join(ROOT, 'node_modules/typescript/lib/lib.dom.d.ts'), 'utf8')));
    const compilerOptions = {
      strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true, noEmit: true, skipLibCheck: true,
      jsx: 'react-jsx', target: 'ES2022', lib: ['ES2022'], module: 'ESNext', moduleResolution: 'Bundler', types: [],
    };
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions, files: ['browser.d.ts', 'modules.d.ts', ...files] }));
    // The command, and not the compiler API, which TypeScript 7 no longer has.
    const { ok, output } = run(['bunx', 'tsc', '-p', dir, '--pretty', 'false']);
    // An error can go on in the lines below it, and those often say what is really wrong.
    return { ok, output: output.replace(/\n +/g, ' ') };
  }
  if (lang === 'kotlin') {
    const compose = join(ROOT, 'packages/compose');
    const { ok, output } = run(['./gradlew', '--console=plain', ':nockerl-design-examples:compileDebugKotlin'], compose);
    // Gradle is also happy with a module that has no sources. So look at what the compiler left
    // behind: each example has a package of its own, and that is a folder with classes in it.
    const classes = [...new Glob('build/**/docs/*/*.class').scanSync(join(compose, 'nockerl-design-examples'))];
    const compiled = new Set(classes.map((path) => path.split('/').at(-2)));
    const missing = files.filter((f) => !compiled.has(packageOf(nameOf(f))));
    if (!ok || !missing.length) return { ok, output };
    return { ok: false, output: `${output}\nThe build passed without these: ${missing.join(', ')}` };
  }
  const modules = iosBuild ?? join(run(['swift', 'build', '--show-bin-path']).output.trim(), 'Modules');
  if (!existsSync(join(modules, 'NockerlDesign.swiftmodule'))) return { ok: false, output: `Build the package first. It is not in ${modules}` };
  const sdk = run(['xcrun', '--sdk', iosBuild ? 'iphoneos' : 'macosx', '--show-sdk-path']).output.trim();
  // The oldest systems we support, so that an example cannot need more without saying so.
  const oldest = (system: string): string => new RegExp(`\\.${system}\\(\\.v(\\d+)\\)`).exec(readFileSync(join(ROOT, 'Package.swift'), 'utf8'))![1]!;
  const target = iosBuild ? `arm64-apple-ios${oldest('iOS')}.0` : `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macosx${oldest('macOS')}.0`;
  // -wmo checks all files as one. Without it the compiler stops at the first group with an error,
  // and a broken example can hide behind another.
  const options = ['-typecheck', '-wmo', '-suppress-warnings', '-module-name', 'DocsExamples', '-sdk', sdk, '-target', target, '-I', modules];
  return run(['swiftc', ...options, ...files.map((f) => join(dir, f))]);
}

if (import.meta.main) {
  const [lang, iosBuild] = process.argv.slice(2) as [Lang, string | undefined];
  if (!(lang in LANGS)) {
    console.error('Which language? bun run check:examples tsx, kotlin or swift');
    process.exit(2);
  }
  const { examples: all, standIns } = readAll(lang);
  const examples = iosBuild ? forIPhone(all) : all;
  const dir = join(ROOT, LANGS[lang].dir);
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });

  const files = new Map<string, Line[]>();
  for (const example of examples) {
    let n = 1;
    while (files.has(`${example.page}-${n}.${LANGS[lang].ext}`)) n++;
    const id = `${example.page}-${n}`;
    const own = standIns.get(example.page) ?? [];
    const lines = lang === 'kotlin' ? kotlinFile(example, own, id) : lang === 'swift' ? swiftFile(example, own) : webFile(example, own);
    files.set(`${id}.${LANGS[lang].ext}`, lines);
    writeFileSync(join(dir, `${id}.${LANGS[lang].ext}`), `${lines.map((l) => l.text).join('\n')}\n`);
  }

  const { ok, output } = compile(lang, dir, [...files.keys()], [...standIns.values()].flat(), iosBuild);
  const problems = [...unusedStandIns(standIns, all), ...problemsIn(output, files, lang)];
  if (ok && !problems.length) {
    const left = all.length - examples.length;
    console.log(`✓ all ${examples.length} ${LANGS[lang].label} examples in the docs compile${iosBuild ? ` for an iPhone, and ${left} more only on macOS` : ''}`);
    process.exit(0);
  }
  // Nothing we can place, so the build itself failed. Show all of it.
  if (!problems.length) console.log(`${output}\n✗ The ${LANGS[lang].label} examples were not compiled. The reason is above.`);
  else console.log(`✗ ${problems.length} problem(s) in the ${LANGS[lang].label} examples of the docs:`);
  for (const p of problems) {
    console.log(`\n  ${p.file}:${p.line}\n    ${p.code}\n    ${p.message}${p.hint ? `\n    ${p.hint}` : ''}`);
    if (process.env['GITHUB_ACTIONS']) console.log(`::error file=${p.file},line=${p.line},title=This example does not compile::${p.message} ${p.hint ?? ''}`);
  }
  process.exit(1);
}
