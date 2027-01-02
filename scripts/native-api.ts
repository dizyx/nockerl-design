/**
 * native-api.ts: reads the public API of the Kotlin and Swift packages out of their source.
 *
 * The web tables on a component page are derived from the React types, so they cannot drift.
 * The Kotlin and Swift tabs are written by hand, and they did drift: dozens of them described
 * a time before the packages existed. This gives the docs gate something real to compare with.
 *
 * It is a reader for OUR sources and not a general parser. It understands declarations,
 * parameter lists and enum entries, which is what a docs page can get wrong. It does not
 * resolve types, so it cannot replace compiling a snippet.
 */
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Lang = 'kotlin' | 'swift';

export interface Param {
  /** What a caller writes. Empty for a Swift parameter declared with `_`. */
  label: string;
  /** The name inside the function, which is what the docs tables show. */
  name: string;
  type: string;
  /** The default as written, or undefined when the caller has to pass it. */
  default?: string;
}

export interface Entry {
  name: string;
  /** Kotlin package or Swift module where the name was first seen. */
  pkg: string;
  /** Every package/module declaring an overload of this name. */
  pkgs: Set<string>;
  file: string;
  /** Enum entries, static members, properties and functions reachable as `Name.member`. */
  members: Set<string>;
  /** One list per constructor, initialiser or overload. */
  signatures: Param[][];
}

export type NativeApi = Map<string, Entry>;

/** Blank out comments and string contents, keeping every index where it was. */
export function mask(src: string): string {
  const out = src.split('');
  const blank = (from: number, to: number): void => {
    for (let i = from; i < to; i++) if (out[i] !== '\n') out[i] = ' ';
  };
  /** Skip a string that opens at `i`. An interpolation inside it can hold strings of its own. */
  const string = (i: number): number => {
    const quote = src.startsWith('"""', i) ? '"""' : '"';
    let k = i + quote.length;
    while (k < src.length && !src.startsWith(quote, k)) {
      if (src.startsWith('\\(', k) || src.startsWith('${', k)) {
        const [open, close] = src[k] === '$' ? ['{', '}'] : ['(', ')'];
        let depth = 0;
        for (k += 1; k < src.length; k++) {
          if (src[k] === '"') k = string(k) - 1;
          else if (src[k] === open) depth++;
          else if (src[k] === close && --depth === 0) break;
        }
        k++;
      } else if (src[k] === '\\') k += 2;
      else if (src[k] === '\n' && quote === '"') break;
      else k++;
    }
    return Math.min(src.length, k + quote.length);
  };
  for (let i = 0; i < src.length; ) {
    let end = i + 1;
    if (src.startsWith('//', i)) {
      end = src.indexOf('\n', i);
      if (end < 0) end = src.length;
      blank(i, end);
    } else if (src.startsWith('/*', i)) {
      let depth = 0;
      for (end = i; end < src.length; end++) {
        if (src.startsWith('/*', end)) { depth++; end++; }
        else if (src.startsWith('*/', end)) { end++; if (--depth === 0) { end++; break; } }
      }
      blank(i, end);
    } else if (src[i] === '"') {
      end = string(i);
      blank(i, end);
    } else if (/^'(\\.|[^'\\\n])'/.test(src.slice(i, i + 4))) {
      end = src.indexOf("'", i + (src[i + 1] === '\\' ? 3 : 1)) + 1;
      blank(i, end);
    }
    i = end;
  }
  return out.join('');
}

const PAIRS: Record<string, string> = { '(': ')', '{': '}', '[': ']', '<': '>' };

/** Index just past the bracket that closes the one at `open`. Expects masked text. */
export function closing(text: string, open: number): number {
  const close = PAIRS[text[open]!]!;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === text[open]) depth++;
    else if (text[i] === close && !(close === '>' && text[i - 1] === '-') && --depth === 0) return i + 1;
  }
  return text.length;
}

/** Split `[from, to)` on top-level commas, returning ranges. Expects masked text. */
export function splitArgs(text: string, from: number, to: number): [number, number][] {
  const parts: [number, number][] = [];
  let start = from;
  let depth = 0;
  for (let i = from; i < to; i++) {
    const c = text[i]!;
    if (c in PAIRS) depth++;
    else if (')}]'.includes(c) || (c === '>' && text[i - 1] !== '-')) depth--;
    else if (c === ',' && depth === 0) { parts.push([start, i]); start = i + 1; }
  }
  parts.push([start, to]);
  return parts.filter(([a, b]) => text.slice(a, b).trim() !== '');
}

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Read the parameter list whose `(` is at `open`. */
function readParams(src: string, text: string, open: number, lang: Lang): Param[] {
  return splitArgs(text, open + 1, closing(text, open) - 1).flatMap(([a, b]) => {
    const part = text.slice(a, b);
    const head =
      lang === 'kotlin'
        ? /^\s*(?:@\w+(?:\([^)]*\))?\s*)*(?:(?:private|internal|public|override|vararg|crossinline|noinline|val|var)\s+)*(\w+)\s*:/.exec(part)
        : /^\s*(?:@[\w.]+(?:\([^)]*\))?\s+)*(\w+)(?:\s+(\w+))?\s*:/.exec(part);
    if (!head) return [];
    const name = lang === 'swift' && head[2] ? head[2] : head[1]!;
    const label = head[1] === '_' ? '' : head[1]!;
    let eq = -1;
    let depth = 0;
    for (let i = head[0].length; i < part.length && eq < 0; i++) {
      const c = part[i]!;
      if (c in PAIRS) depth++;
      else if (')}]'.includes(c) || (c === '>' && part[i - 1] !== '-')) depth--;
      else if (c === '=' && depth === 0) eq = i;
    }
    const type = squash(src.slice(a + head[0].length, eq < 0 ? b : a + eq));
    return [{ label, name, type, ...(eq < 0 ? {} : { default: squash(src.slice(a + eq + 1, b)) }) }];
  });
}

/** Brace depth and paren depth at every index. */
function depths(text: string): { brace: Int32Array; paren: Int32Array } {
  const brace = new Int32Array(text.length + 1);
  const paren = new Int32Array(text.length + 1);
  let b = 0;
  let p = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '}') b--;
    if (text[i] === ')') p--;
    brace[i] = b;
    paren[i] = p;
    if (text[i] === '{') b++;
    if (text[i] === '(') p++;
  }
  return { brace, paren };
}

const entryIn = (api: NativeApi, name: string, pkg: string, file: string): Entry => {
  const known = api.get(name);
  if (known) {
    known.pkgs.add(pkg);
    return known;
  }
  const fresh: Entry = { name, pkg, pkgs: new Set([pkg]), file, members: new Set(), signatures: [] };
  api.set(name, fresh);
  return fresh;
};

const KOTLIN_DECL =
  /\b((?:(?:public|private|internal|protected|data|sealed|enum|value|open|abstract|inline|const|override|operator|infix|suspend|annotation|companion|lateinit)\s+)*)(fun|class|object|interface|val|var|typealias)\b/g;

/** Add one Kotlin file's public declarations to `api`. */
export function readKotlin(src: string, file: string, api: NativeApi): void {
  const text = mask(src);
  const { brace, paren } = depths(text);
  const pkg = /^\s*package\s+([\w.]+)/m.exec(text)?.[1] ?? '';
  const decls = [...text.matchAll(KOTLIN_DECL)].filter((m) => paren[m.index] === 0 && !/\b(private|internal)\b/.test(m[1]!));

  const members = (entry: Entry, from: number, to: number, isEnum: boolean): void => {
    const level = brace[from]! + 1;
    if (isEnum) {
      let end = to - 1;
      for (let i = from + 1; i < to - 1; i++) if (text[i] === ';' && brace[i] === level) { end = i; break; }
      for (const [a, b] of splitArgs(text, from + 1, end)) {
        const name = /^\s*(?:@\w+\s*)*(\w+)/.exec(text.slice(a, b))?.[1];
        if (name) entry.members.add(name);
      }
    }
    for (const m of decls) {
      if (m.index <= from || m.index >= to || brace[m.index] !== level) continue;
      const rest = text.slice(m.index + m[0].length);
      if (/\bcompanion\b/.test(m[1]!)) {
        const open = text.indexOf('{', m.index);
        if (open > 0 && open < to) members(entry, open, closing(text, open), false);
      }
      const name = /^\s*(?:<[^(]*?>\s*)?(?:[\w<>?.]+\.)?(\w+)/.exec(rest)?.[1];
      if (name) entry.members.add(name);
    }
  };

  for (const m of decls) {
    if (brace[m.index] !== 0) continue;
    const at = m.index + m[0].length;
    const rest = text.slice(at);
    if (m[2] === 'fun') {
      const head = /^\s*(?:<[^(]*?>\s*)?(?:[\w<>?., ]+\.)?(\w+)\s*(?=\()/.exec(rest);
      if (head) entryIn(api, head[1]!, pkg, file).signatures.push(readParams(src, text, at + head[0].length, 'kotlin'));
      continue;
    }
    const head = /^\s*(\w+)\s*/.exec(rest);
    if (!head) continue;
    const entry = entryIn(api, head[1]!, pkg, file);
    if (m[2] === 'val' || m[2] === 'var' || m[2] === 'typealias') continue;
    let i = at + head[0].length;
    if (text[i] === '<') i = closing(text, i);
    if (text[i] === '(') {
      const params = readParams(src, text, i, 'kotlin');
      entry.signatures.push(params);
      if (m[2] === 'class') for (const p of params) entry.members.add(p.name);
      i = closing(text, i);
    }
    const next = /^[^{}\n]*(?:\n\s*[:,][^{}\n]*)*\{/.exec(text.slice(i));
    if (next) {
      const open = i + next[0].length - 1;
      members(entry, open, closing(text, open), /\benum\b/.test(m[1]!));
    }
  }
}

const SWIFT_DECL =
  /((?:@[\w.]+(?:\([^)\n]*\))?\s+|\b(?:public|open|private|fileprivate|internal|static|final|indirect|mutating|convenience|override|required|nonisolated|class)\s+)*)\b(struct|enum|class|protocol|actor|extension|func|init|let|var|case|typealias)\b/g;

/** Add one Swift file's public declarations to `api`. */
export function readSwift(src: string, file: string, api: NativeApi, module = 'NockerlDesign'): void {
  // Compiler directives are not declarations, and their conditions would confuse the scan.
  const text = mask(src).replace(/^[ \t]*#(?:if|elseif|else|endif)\b.*$/gm, (line) => ' '.repeat(line.length));
  const { brace, paren } = depths(text);
  const decls = [...text.matchAll(SWIFT_DECL)].filter((m) => paren[m.index] === 0);

  const walk = (from: number, to: number, level: number, owner: Entry | null, openByDefault: boolean, inEnum: boolean): void => {
    for (const m of decls) {
      const at = m.index + m[0].length;
      const word = m.index + m[0].length - m[2]!.length;
      if (word < from || word >= to || brace[word] !== level) continue;
      const mods = m[1]!;
      const kind = m[2]!;
      const visible = /\b(public|open)\b/.test(mods) || (openByDefault && !/\b(private|fileprivate|internal)\b/.test(mods));
      const rest = text.slice(at);
      if (kind === 'case') {
        // Only a declaration: a `case` in a switch belongs to a function, one level deeper.
        if (inEnum && owner) {
          const line = /^[^\n]*/.exec(rest)![0];
          for (const [a, b] of splitArgs(line, 0, line.length)) {
            const name = /^\s*`?(\w+)`?/.exec(line.slice(a, b))?.[1];
            if (name) owner.members.add(name);
          }
        }
        continue;
      }
      if (kind === 'extension') {
        const name = /^\s*([\w.]+)/.exec(rest)?.[1];
        const open = text.indexOf('{', at);
        if (!name || open < 0) continue;
        const own = name.startsWith('Nockerl') ? entryIn(api, name, module, file) : null;
        walk(open, closing(text, open), level + 1, own, /\bpublic\b/.test(mods), false);
        continue;
      }
      if (!visible) continue;
      if (kind === 'init') {
        const open = text.indexOf('(', at);
        if (owner) owner.signatures.push(readParams(src, text, open, 'swift'));
        continue;
      }
      const name = /^\s*`?(\w+)`?/.exec(rest)?.[1];
      if (!name) continue;
      owner?.members.add(name);
      if (kind === 'func') {
        const open = text.indexOf('(', at);
        // A function added to somebody else's type is reached as a modifier: `.nockerlType(…)`.
        if (!owner) entryIn(api, name, module, file).signatures.push(readParams(src, text, open, 'swift'));
      } else if (kind === 'let' || kind === 'var' || kind === 'typealias') {
        if (!owner) entryIn(api, name, module, file);
      } else {
        const open = text.indexOf('{', at);
        const entry = level === 0 ? entryIn(api, name, module, file) : null;
        if (entry && open > 0) walk(open, closing(text, open), level + 1, entry, kind === 'protocol', kind === 'enum');
      }
    }
  };
  walk(0, text.length, 0, null, false, false);
}

const SOURCES: Record<Lang, string[]> = {
  kotlin: ['packages/compose/nockerl-design-tokens/src/main/**/*.kt', 'packages/compose/nockerl-design-components/src/main/**/*.kt'],
  swift: ['Sources/NockerlDesign/**/*.swift'],
};

/** The whole public surface of one package. */
export function nativeApi(lang: Lang, root = join(import.meta.dir, '..')): NativeApi {
  const api: NativeApi = new Map();
  for (const pattern of SOURCES[lang]) {
    for (const file of [...new Glob(pattern).scanSync(root)].sort()) {
      const src = readFileSync(join(root, file), 'utf8');
      if (lang === 'kotlin') readKotlin(src, file, api);
      else readSwift(src, file, api);
    }
  }
  return api;
}
