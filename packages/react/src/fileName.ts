/**
 * nockerlFileName: whether a word in a reply can be the name of a file of the project, and which line it is about. It only says what is worth asking
 * for. Which files there are, the app knows. And it keeps no secret: a server has to refuse one by itself, also when somebody types its address.
 *
 * Android has the same rules, and both have the same table as their test, `file-names.txt`.
 */

/** A file of the project, and what it is about. */
export interface NockerlFileName {
  /** From the folder of the project on, like `packages/react/src/line.ts`. */
  path: string;
  /** The line it is about, or the first of several. */
  line?: number | undefined;
  /** The last of them. */
  lastLine?: number | undefined;
}

/** An ending can have two parts: `.test.tsx`. */
const WITH_ENDING = /^(.+?)((?:\.[a-z]{1,10})?\.[A-Za-z\d]{1,12})$/;
/** The name of a file, and how it ends: `backoff` and `.test.ts`. Without an ending, the second one is empty. */
export function stemAndEnding(name: string): [stem: string, ending: string] {
  const [, stem = name, ending = ''] = WITH_ENDING.exec(name) ?? [];
  return [stem, ending];
}

const words = (all: string): ReadonlySet<string> => new Set(all.trim().split(/\s+/));

/** How files end that have code in them. */
const CODE = `ts tsx mts cts js jsx mjs cjs html htm css scss sass less vue svelte astro py pyi rb php lua r rs go c h cc cpp cxx hpp hh m mm swift kt kts java gradle scala
  cs vb fs fsx hs ex exs erl hrl dart jl lisp lsp cl asd el clj cljs cljc sql graphql gql prisma proto sh bash zsh fish bat ps1`;
/** How all the others end that one meets in a project. */
const OTHERS = `md mdx markdown txt rst adoc tex json jsonc json5 jsonl ndjson yaml yml toml xml ini cfg conf properties edn lock csv tsv log diff patch ipynb plist strings xcstrings
  entitlements xcconfig svg png jpg jpeg gif webp avif heic ico icns pdf mp4 mov webm mp3 wav m4a zip tar gz tgz ttf otf woff woff2 wasm db sqlite apk aab jar dmg docx xlsx pptx`;
const ENDINGS = words(`${CODE} ${OTHERS}`);
const WITH_CODE = words(CODE);
/** They have no ending. */
const WHOLE = words('Dockerfile Containerfile Makefile Justfile Procfile Brewfile Gemfile Podfile Rakefile Jenkinsfile Vagrantfile LICENSE README CHANGELOG CODEOWNERS gradlew');

/** A key ends like that, and so do a safe and the settings of a server. */
const LOCKED = words('key pem p8 p12 pfx jks keystore kdbx ppk env');
/** What else has a password in it is called like it, as in `api-token.txt`. */
const SECRET = words('key keys password passwords passwd secret secrets credential credentials token');

/** What it is about stands behind the name: `:31`, `:31-40`, `:31:5` from a compiler, or `#L31-L40` as on GitHub. */
const ABOUT = /^(.+?)(?::(\d{1,7})(?:-(\d{1,7})|:\d+)?|#L(\d{1,7})(?:-L(\d{1,7}))?)?$/;
/** Letters of every language, numbers, and the signs that stand in names of files. No space, or every command would be one. */
const PATH = /^[\p{L}\p{M}\p{N}_@+$=,&!~%^.()[\]/-]+$/u;

/** No path on Linux is longer. So a longer word is no file, and nobody has to look at each of its letters. */
const LONGEST = 4096;
/** What stands behind the last dot, with at least one letter in it. No two parts of it can take the same letters, or a long word would take a very long time. */
const ENDING = /\.(\d*[A-Za-z][A-Za-z\d]*)$/;

/** Called like a key or a password. The whole word counts, so `keyboard.ts` is none. Code is only about it, as in `reset-password.tsx`. */
function isSecret(name: string, ending: string): boolean {
  if (LOCKED.has(ending) || /^id_(?:rsa|dsa|ecdsa|ed25519)/.test(name)) return true;
  return !WITH_CODE.has(ending) && name.split('.').some((part) => SECRET.has(part.split(/[_-]/).at(-1)!));
}

/** A word of a reply as the name of a file, or nothing when it can be none. */
export function nockerlFileName(text: string): NockerlFileName | undefined {
  if (text.length > LONGEST) return undefined;
  const [, written = '', ...lines] = ABOUT.exec(text) ?? [];
  const path = written.replace(/^\.\//, '');
  const parts = path.split('/');
  // Outside of the project, or hidden in it.
  if (!PATH.test(path) || path.startsWith('~') || parts.some((part) => part === '' || part.startsWith('.'))) return undefined;
  const name = parts.at(-1)!;
  const ending = ENDING.exec(name)?.[1]!.toLowerCase();
  if (!WHOLE.has(name) && (!ending || (parts.length === 1 && !ENDINGS.has(ending)))) return undefined;
  if (isSecret(name.toLowerCase(), ending ?? '')) return undefined;
  const [first = 0, last = 0] = lines.filter(Boolean).map(Number);
  return { path, ...(first > 0 && { line: first }), ...(first > 0 && last > first && { lastLine: last }) };
}
