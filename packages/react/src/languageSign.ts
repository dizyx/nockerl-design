/**
 * The sign of a language, for the head of a code box: a path in a box of 24. The language is the one that somebody writes behind
 * three backticks, in any spelling. Without one, the ending of the file says it. A language that has no sign here gets none.
 */
import { LANGUAGE_PATHS } from './languagePaths.js';
import { nockerlLanguageLabel } from './languageLabel.js';

type Language = keyof typeof LANGUAGE_PATHS;

/** What else a language is called, and how its files end. Android has the same list. */
export const OTHER_NAMES: Partial<Record<Language, string>> = {
  typescript: 'ts mts cts',
  javascript: 'js mjs cjs node',
  react: 'tsx jsx typescriptreact javascriptreact',
  python: 'py pyi python3',
  rust: 'rs',
  go: 'golang',
  kotlin: 'kt kts',
  c: 'h',
  cpp: 'c++ cc cxx hpp hh',
  dotnet: 'c# cs csharp vb',
  fsharp: 'f# fs fsx',
  haskell: 'hs',
  elixir: 'ex exs',
  erlang: 'erl hrl',
  julia: 'jl',
  bash: 'sh shell zsh shellscript console shell-session gradlew pre-commit pre-push commit-msg',
  html: 'htm xhtml',
  json: 'jsonc json5 jsonl ndjson lock resolved webmanifest xcstrings xctestplan',
  yaml: 'yml',
  xml: 'svg xsd plist entitlements storyboard xib xcscheme',
  markdown: 'md',
  graphql: 'gql',
  docker: 'dockerfile containerfile',
  clojure: 'clj cljs cljc edn',
};

const BY_NAME = new Map<string, Language>(
  (Object.keys(LANGUAGE_PATHS) as Language[]).flatMap((language) => [language, ...(OTHER_NAMES[language]?.split(' ') ?? [])].map((name) => [name, language] as const)),
);

/** What stands behind the last dot of a file. "Dockerfile" has none, and says it by itself. */
const endOf = (file: string): string => file.split(/[\\/]/).at(-1)!.split('.').at(-1)!;

/** What a language is called: as somebody has written it, and as it is called here. */
export function languageNames(language: string | null | undefined, file = ''): [written: string, known: Language | undefined] {
  const name = nockerlLanguageLabel(language) ?? endOf(file).toLowerCase();
  return [name, BY_NAME.get(name)];
}

export function languageSign(language: string | null | undefined, file?: string): string | undefined {
  const [, name] = languageNames(language, file);
  return name && LANGUAGE_PATHS[name];
}
