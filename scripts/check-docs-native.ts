#!/usr/bin/env bun
/**
 * check-docs-native.ts: the Kotlin and Swift half of the docs honesty gate.
 *
 * A component page ends with a note saying whether its Kotlin and Swift tabs show the package
 * you can install. The note believes the tab: if the tab imports our package, it is the
 * package. This gate makes sure the tab deserves that, and that a page cannot go on describing
 * a time before we shipped the component. It checks six things against the source:
 *
 *   NAMES     The `Nockerl` prefix means that something exists. Every such name in a tab has to,
 *             with every `Name.member` and every argument label. It also has to be imported, or
 *             the snippet does not compile when somebody copies it. A proposal goes without the
 *             prefix: `Timeline`, not `NockerlTimeline`.
 *   COVERAGE  When we ship a page's component on a platform, that platform's tab shows it. And
 *             every component we ship is shown on some page.
 *   TABLES    A parameter table says which declaration it describes (`of="NockerlBanner"`), and
 *             lists exactly that declaration's parameters, with its types and defaults.
 *   DENIALS   "There is no NockerlFab on Swift" has to be true. It stops being true the day we
 *             ship one, and then the page has to change.
 *   NOTES     A line that starts with "**Swift:**" is about Swift. What it names has to exist
 *             there, and it cannot say "has none" on the page of something we do ship there.
 *   REFERENCE A tab that does not use our package says so in its first line, because the note at
 *             the end of the page is a long way down. It cannot import our private code either:
 *             nobody else has it.
 *
 * It compares names, not types, so it does not replace compiling a snippet. check-docs-imports.ts
 * does the same job for the web tab, whose tables are generated from the React types.
 *
 * Usage:  bun run scripts/check-docs-native.ts   (part of `check:docs`, so of `harness` and CI)
 */
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { blocksOf, componentOf, denials } from './docs-pages.ts';
import { closing, mask, nativeApi, splitArgs, type Entry, type Lang, type NativeApi, type Param } from './native-api.ts';

const ROOT = join(import.meta.dir, '..');
const DOCS = join(ROOT, 'site/src/content/docs');
const PAGES = join(DOCS, 'components');

/** What a page shows besides the component it is named after, or instead of it. */
const SHOWN_AS: Record<string, Partial<Record<Lang, string[]>>> = {
  'approval-content': { kotlin: ['NockerlApprovalActions'] },
  banner: { kotlin: ['NockerlStatusDisc'], swift: ['NockerlStatusDisc'] },
  'bottom-sheet': { kotlin: ['NockerlSheetHeader', 'NockerlSheetFooter'] },
  'brand-mark': { kotlin: ['NockerlLogo', 'NockerlLockup', 'NockerlProductMark'], swift: ['NockerlLogo', 'NockerlLockup', 'NockerlProductMark'] },
  'chat-input': { kotlin: ['NockerlAttachmentPopover'] },
  'cluster-grid': { kotlin: ['NockerlNodeCell'] },
  'cut-card': { kotlin: ['NockerlCutCard', 'NockerlCutPart'] },
  'date-picker': { kotlin: ['NockerlDateRangePicker', 'NockerlTimePicker'], swift: ['NockerlDateRangePicker'] },
  drawer: { kotlin: ['NockerlNavSurface'] },
  'empty-state': { kotlin: ['NockerlInsetIcon'], swift: ['NockerlInsetIcon'] },
  fab: { kotlin: ['NockerlExtendedFab', 'NockerlFabMenu'] },
  'faceted-background': { kotlin: ['NockerlGroundChoice'] },
  'form-layout': { kotlin: ['NockerlFormSection', 'NockerlSettingsRow'], swift: ['NockerlFormSection'] },
  'icon-button': { kotlin: ['NockerlCopyButton'] },
  'list-item': { kotlin: ['NockerlListItem', 'NockerlListItemRow', 'NockerlLeadingStatusMark'], swift: ['NockerlGroupHeader'] },
  'progress-bar': { swift: ['NockerlProgressRing'] },
  menu: { kotlin: ['NockerlMenu', 'NockerlMenuItem'] },
  prose: { kotlin: ['NockerlProseText', 'NockerlProsePoint', 'NockerlProseTask', 'NockerlProseQuote', 'NockerlProseTable', 'NockerlProsePicture'] },
  'radio-group': { swift: ['NockerlRadio'] },
  'segmented-control': { kotlin: ['NockerlSegmented'], swift: ['NockerlSegmented'] },
  sessions: { kotlin: ['NockerlSessionChipsBar', 'NockerlSession', 'NockerlHarness', 'NockerlRunsOn', 'NockerlTool', 'NockerlSessionChip'] },
  sidebar: { kotlin: ['NockerlNavSurface'], swift: ['NockerlNavRow'] },
  subagents: { kotlin: ['NockerlSubagentCard', 'NockerlSubagentGroup', 'NockerlSubagentStep', 'NockerlSubagentTool', 'NockerlSubagentCall'] },
  switch: { swift: ['NockerlToggle'] },
  'text-field': { swift: ['NockerlHint'] },
  tooltip: { kotlin: ['NockerlInfoTip'], swift: ['NockerlInfoTip'] },
  'transcript-panel': {
    kotlin: ['NockerlAgentTranscriptPanel'],
    swift: ['NockerlAgentTranscriptPanel', 'NockerlFailedTurn'],
  },
};

const IMPORT: Record<Lang, RegExp> = {
  kotlin: /^\s*import\s+com\.dizyx\.nockerl\.design\./m,
  swift: /^\s*import\s+NockerlDesign\b/m,
};
/** How a tab that is not our package has to start. */
const REFERENCE = /^\s*\/\/ (?:A proposal|There (?:is|are) no)\b/;
const LANGS: Lang[] = ['kotlin', 'swift'];
const NAME = /\b(?:Local)?Nockerl[A-Z]\w*|\bnockerl[A-Z]\w*/g;

export interface Row { name: string; type: string; default?: string; required?: boolean }
export interface Table { of: string | null; rows: Row[] }

/** Everything between the tags of each `<Fragment slot="…">` on a page. */
const fragments = (page: string, lang: Lang): string[] =>
  [...page.matchAll(new RegExp(`<Fragment slot="${lang}">([\\s\\S]*?)</Fragment>`, 'g'))].map((m) => m[1]!);

/** The code blocks in one language's tabs. */
export const codeOf = (page: string, lang: Lang): string[] => fragments(page, lang).flatMap((f) => blocksOf(f, lang));

/** The hand-written parameter tables in one language's tabs. */
export function tablesOf(page: string, lang: Lang): Table[] {
  return fragments(page, lang).flatMap((fragment) =>
    [...fragment.matchAll(/<PropsTable\b([\s\S]*?)\/>/g)].map((m) => {
      const of = /\bof="(\w+)"/.exec(m[1]!)?.[1] ?? null;
      const literal = /rows=\{(\[[\s\S]*\])\}/.exec(m[1]!)?.[1];
      if (!literal) return { of, rows: [] };
      const file = ts.createSourceFile('rows.ts', `(${literal})`, ts.ScriptTarget.Latest, true);
      const rows: Row[] = [];
      const visit = (node: ts.Node): void => {
        if (!ts.isObjectLiteralExpression(node)) return ts.forEachChild(node, visit);
        const row: Record<string, unknown> = {};
        for (const p of node.properties) {
          if (!ts.isPropertyAssignment(p)) continue;
          const value = p.initializer;
          row[p.name.getText(file)] = ts.isStringLiteralLike(value) ? value.text : value.kind === ts.SyntaxKind.TrueKeyword;
        }
        rows.push(row as unknown as Row);
      };
      visit(file);
      return { of, rows };
    }),
  );
}

/** NAMES: what a tab uses, and our source does not have or the tab does not import. */
export function checkNames(code: string, lang: Lang, api: NativeApi): string[] {
  const text = mask(code);
  const wrong: string[] = [];
  const imported = new Set<string>();
  if (lang === 'swift' && IMPORT.swift.test(text)) for (const name of api.keys()) imported.add(name);
  if (lang === 'kotlin') {
    for (const m of text.matchAll(/^\s*import\s+(com\.dizyx\.nockerl\.design(?:\.\w+)*)\.(\w+|\*)/gm)) {
      const [, pkg, name] = m as unknown as [string, string, string];
      if (name === '*') {
        for (const e of api.values()) if (e.pkgs.has(pkg)) imported.add(e.name);
        continue;
      }
      imported.add(name);
      const entry = api.get(name);
      if (!entry) wrong.push(`imports ${pkg}.${name}, which does not exist`);
      else if (!entry.pkgs.has(pkg)) wrong.push(`imports ${name} from ${pkg}, but it lives in ${[...entry.pkgs].join(' or ')}`);
    }
  }
  for (const m of text.matchAll(/^\s*import\s+(com\.nockerl\.[\w.]+)/gm)) wrong.push(`imports ${m[1]}, which is private code of ours`);
  const body = text.replace(/^\s*import\s.*$/gm, (line) => ' '.repeat(line.length));
  for (const [name] of body.matchAll(NAME)) {
    if (name === 'NockerlDesign') continue;
    if (!api.has(name)) wrong.push(`uses ${name}, which does not exist`);
    else if (!imported.has(name)) wrong.push(`uses ${name} without importing it from ${api.get(name)!.pkg}`);
  }
  for (const m of body.matchAll(/\b(Nockerl[A-Z]\w*)\.(\w+)/g)) {
    const entry = api.get(m[1]!);
    if (entry && !entry.members.has(m[2]!)) wrong.push(`uses ${m[1]}.${m[2]}, and ${m[1]} has no ${m[2]}`);
  }
  for (const m of body.matchAll(/\b([Nn]ockerl[A-Z]\w*)\s*\(/g)) {
    const entry = api.get(m[1]!);
    if (!entry?.signatures.length) continue;
    const open = m.index + m[0].length - 1;
    const known = new Set(entry.signatures.flat().map((p) => p.label));
    for (const [a, b] of splitArgs(body, open + 1, closing(body, open) - 1)) {
      const label = (lang === 'kotlin' ? /^\s*(\w+)\s*=(?!=)/ : /^\s*(\w+)\s*:/).exec(body.slice(a, b))?.[1];
      if (label && !known.has(label)) wrong.push(`passes \`${label}\` to ${m[1]}, which has no such parameter`);
    }
  }
  return [...new Set(wrong)];
}

/** One spelling per type: no whitespace, no `@escaping` and friends, no package in front of a name. */
const plain = (s: string): string =>
  s
    .replace(/@\w+(\([^)]*\))?\s+/g, (a) => (a.startsWith('@Composable') ? a : ''))
    .replace(/\b(?:[a-z]\w*\.)+(?=[A-Z])/g, '')
    .replace(/\s+/g, '');

/** A default may be written in short form: `INFO` or `.info` for `NockerlAlertIntent.INFO`. */
const sameDefault = (shown: string, param: Param): boolean => {
  const real = plain(param.default!);
  const short = real.startsWith(`${plain(param.type)}.`) ? real.slice(plain(param.type).length + 1) : real;
  return [real, short, `.${short}`].includes(plain(shown));
};

/** TABLES: how a table differs from the closest overload of the declaration it names. */
export function checkTable(table: Table, api: NativeApi): string[] {
  const entry = table.of ? api.get(table.of) : undefined;
  if (!table.of) return ['a parameter table does not say what it describes. Add of="Nockerl…"'];
  if (!entry?.signatures.length) return [`a parameter table is for ${table.of}, which has no parameters in our source`];
  const against = (params: Param[]): string[] => {
    const wrong: string[] = [];
    for (const row of table.rows) {
      const param = params.find((p) => p.name === row.name);
      if (!param) { wrong.push(`${table.of} has no parameter \`${row.name}\``); continue; }
      if (plain(row.type) !== plain(param.type)) wrong.push(`${table.of}.${row.name} is \`${param.type}\`, not \`${row.type}\``);
      if (param.default === undefined && !row.required) wrong.push(`${table.of}.${row.name} is required, and the table does not say so`);
      else if (param.default !== undefined && (row.required || row.default === undefined || !sameDefault(row.default, param)))
        wrong.push(`${table.of}.${row.name} defaults to \`${param.default}\`, not \`${row.required ? 'required' : (row.default ?? 'nothing')}\``);
    }
    for (const p of params) if (!table.rows.some((r) => r.name === p.name)) wrong.push(`${table.of} also takes \`${p.name}\`, which the table leaves out`);
    return wrong;
  };
  return entry.signatures.map(against).sort((a, b) => a.length - b.length)[0]!;
}

/** The components of ours a page is about, on one platform. */
export function shownOn(slug: string, lang: Lang, api: NativeApi): Entry[] {
  const names = new Set([componentOf(slug), ...(SHOWN_AS[slug]?.[lang] ?? [])]);
  return [...names].flatMap((n) => { const e = api.get(n); return e?.signatures.length ? [e] : []; });
}

/** DENIALS: "there is no NockerlFab", in the text or a comment of a tab, about something we ship. */
export function checkDenials(fragment: string, api: NativeApi): string[] {
  const text = fragment.replace(/\s*\n\s*(?:\/\/ ?)?/g, ' ');
  return [...text.matchAll(/\bno\s+`?(Nockerl[A-Z]\w*)`?/gi)].filter((m) => api.has(m[1]!)).map((m) => `says there is no ${m[1]}, and there is`);
}

/** DENIALS in the text around the tabs, where the sentence says which platform it means. */
export const checkText = (page: string, lang: Lang, api: NativeApi): string[] =>
  denials(page).filter((d) => d.on.includes(lang) && api.has(d.name)).map((d) => `says "${d.text.slice(0, 90)}", and we ship ${d.name}`);

/** NOTES: what a page says about one platform in the list under its tabs, and is not true there. */
export function checkNotes(slug: string, page: string, lang: Lang, api: NativeApi): string[] {
  const wrong: string[] = [];
  const shipped = shownOn(slug, lang, api).map((e) => e.name);
  for (const [, note] of page.matchAll(/<DocCallout\b[^>]*>([\s\S]*?)<\/DocCallout>/g)) {
    for (const [, label, rest] of note!.matchAll(/^- \*\*((?:Web|Kotlin|Swift)(?: and (?:Kotlin|Swift))?):\*\*((?:.*\n?)(?:^[ \t]+\S.*\n?)*)/gm)) {
      if (!new RegExp(`\\b${lang}\\b`, 'i').test(label!)) continue;
      const text = rest!.replace(/\s+/g, ' ').trim();
      for (const [, name] of text.matchAll(/`(Nockerl[A-Z]\w*)/g)) if (!api.has(name!)) wrong.push(`the note about ${label} names ${name}, which does not exist there`);
      if (/^ha(?:s|ve) none\b/.test(text) && shipped.length) wrong.push(`the note says ${label} has none, and we ship ${shipped.join(' and ')}`);
    }
  }
  return [...new Set(wrong)];
}

/** All of it for one page and one platform. */
export function checkPage(slug: string, page: string, lang: Lang, api: NativeApi): string[] {
  const code = codeOf(page, lang);
  const about = shownOn(slug, lang, api);
  const published = code.filter((c) => IMPORT[lang].test(c));
  const tables = tablesOf(page, lang);
  const wrong = code.flatMap((c) => checkNames(c, lang, api));
  wrong.push(...fragments(page, lang).flatMap((f) => checkDenials(f, api)), ...checkText(page, lang, api), ...checkNotes(slug, page, lang, api));
  if (code.length && !published.length && !about.length && !REFERENCE.test(code[0]!)) wrong.push('the tab does not use our package, and its first line does not say so. Start it with "// There is no …" or "// A proposal"');
  for (const e of about) {
    if (!code.length) wrong.push(`we ship ${e.name}, and the page has no ${lang} tab`);
    else if (!published.some((c) => new RegExp(`\\b${e.name}\\b`).test(mask(c)))) wrong.push(`we ship ${e.name}, and the ${lang} tab does not show it from the package`);
    else if (!tables.some((t) => t.of === e.name)) wrong.push(`no parameter table for ${e.name}`);
  }
  for (const t of tables) {
    // A page about something we do not ship may describe the platform's own API. All we can ask
    // of that table is that the prefix means what it means everywhere else.
    if (t.of || about.length) wrong.push(...checkTable(t, api));
    else for (const [name] of t.rows.map((r) => `${r.name} ${r.type}`).join(' ').matchAll(NAME)) if (!api.has(name)) wrong.push(`a parameter table names ${name}, which does not exist`);
  }
  return [...new Set(wrong)];
}

/**
 * Everything a caller can put on screen: `@Composable fun Nockerl…`, and `public struct Nockerl…: View`. Not what is
 * deprecated, because a page should not bring anybody to it.
 */
export function componentsIn(source: string, lang: Lang): string[] {
  const found =
    lang === 'kotlin'
      ? /((?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s+)+)fun\s+(?:<[^>]+>\s*)?(Nockerl\w+)\s*\(/g
      : /((?:@[\w.]+(?:\([^)]*\))?\s+)*)public struct (Nockerl\w+)(?:<[^>]*>)?\s*:\s*[^{]*\bView\b/g;
  return [...mask(source).matchAll(found)].filter(([, marks]) => (lang === 'swift' || /@Composable\b/.test(marks!)) && !/\bdeprecated\b/i.test(marks!)).map((m) => m[2]!);
}

if (import.meta.main) {
  const api = { kotlin: nativeApi('kotlin'), swift: nativeApi('swift') };
  const slugs = [...new Glob('*.mdx').scanSync(PAGES)].map((f) => f.replace('.mdx', '')).sort();
  const report: string[] = [];
  let tabs = 0;
  for (const slug of slugs) {
    const page = readFileSync(join(PAGES, `${slug}.mdx`), 'utf8');
    for (const lang of LANGS) {
      tabs += codeOf(page, lang).some((c) => IMPORT[lang].test(c)) ? 1 : 0;
      report.push(...checkPage(slug, page, lang, api[lang]).map((w) => `${slug}.mdx, ${lang}: ${w}`));
    }
  }
  // Other pages have no tabs, but their Kotlin and Swift is copied just as often.
  for (const file of [...new Glob('**/*.mdx').scanSync(DOCS)].filter((f) => !f.startsWith('components/')).sort()) {
    const page = readFileSync(join(DOCS, file), 'utf8');
    for (const lang of LANGS) report.push(...[...blocksOf(page, lang).flatMap((c) => checkNames(c, lang, api[lang])), ...checkText(page, lang, api[lang])].map((w) => `${file}, ${lang}: ${w}`));
  }
  const pages = slugs.map((slug) => readFileSync(join(PAGES, `${slug}.mdx`), 'utf8'));
  for (const lang of LANGS) {
    const shown = pages.flatMap((page) => fragments(page, lang)).join('\n');
    const files = [...new Set([...api[lang].values()].map((e) => e.file))];
    const components = new Set(files.flatMap((f) => componentsIn(readFileSync(join(ROOT, f), 'utf8'), lang)));
    for (const name of [...components].sort()) if (!new RegExp(`\\b${name}\\b`).test(shown)) report.push(`no page, ${lang}: we ship ${name}, and no ${lang} tab mentions it`);
  }
  console.log(`docs-native · ${slugs.length} component pages · ${tabs} tabs that import our package · ${api.kotlin.size} Kotlin and ${api.swift.size} Swift names`);
  if (report.length) {
    console.log(`\n✗ ${report.length} place(s) where the docs and the Kotlin or Swift source disagree:`);
    for (const line of report) console.log(`  ${line}`);
    console.log('\nThe source is right by definition. Change the page, or the source if the page describes what we meant.');
    process.exit(1);
  }
  console.log('✓ docs-native passed: every tab matches the source, and nothing we ship is shown as missing.');
}
