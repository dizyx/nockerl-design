/**
 * docs-pages.ts: what both docs gates need to know about a component page.
 *
 * check-docs-imports.ts looks after the web tab and check-docs-native.ts after Kotlin and
 * Swift. They share the idea that a page is about a component, and that a page saying we do
 * not ship something has to be right about that.
 */

/** `date-picker` is about `NockerlDatePicker`. */
export const componentOf = (slug: string): string =>
  `Nockerl${slug
    .split('-')
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join('')}`;

/** The code blocks of one language on a page. */
export const blocksOf = (text: string, language: string): string[] =>
  [...text.matchAll(new RegExp(`\`\`\`${language}\\b[^\\n]*\\n([\\s\\S]*?)\`\`\``, 'g'))].map((m) => m[1]!);

const NOT_EXPORTED = [
  /\bnot\s+(?:yet\s+)?(?:exported|published|shipped)\b/i,
  /\b(?:does|do)\s+not\s+export\s+(?:it|them)\b/i,
  /\bno\s+(?:shipped|packaged|published)\s+[\w ]{0,30}\b/i,
  /\b(?:intended|proposed)\s+(?:@dizyx\/nockerl-react\s+)?API\b/i,
];

/**
 * What a page gets wrong about its own component on the web, given that the package exports it.
 *
 * A comment such as "not yet exported from @dizyx/nockerl-react" names nobody, so looking for
 * the component's name next to it finds nothing. It sits on the component's own page, though,
 * and that says who it is about.
 */
export function webClaims(page: string, name: string): string[] {
  const wrong: string[] = [];
  const tabs = blocksOf(page, 'tsx');
  const imported = tabs.some((code) =>
    [...code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]@dizyx\/nockerl-react['"]/g)].some((m) =>
      m[1]!.split(',').some((part) => part.trim() === name),
    ),
  );
  if (!imported) wrong.push(`the package exports ${name}, and the TypeScript tab does not use it`);
  // Kotlin and Swift may honestly lack it, and so may a sentence about one of them.
  const web = page.replace(/<Fragment slot="(?:kotlin|swift)">[\s\S]*?<\/Fragment>/g, '');
  const unwrapped = web.replace(/\n\s*\/\/ ?/g, ' ').replace(/([^\n])\n(?!\s*\n|\s*(?:[-#<|]|```))/g, '$1 ');
  for (const line of unwrapped.split('\n')) {
    if (/^\s*- \*\*[^*]*\b(?:Kotlin|Swift|Android)\b[^*]*\*\*/.test(line)) continue;
    for (const re of NOT_EXPORTED) {
      const m = re.exec(line);
      if (m && !/\b(?:kotlin|swift|swiftui|android|compose|ios|macos|native)\b/i.test(line.slice(Math.max(0, m.index - 60), m.index + 60)))
        wrong.push(`the package exports ${name}, and the page says "${m[0].trim()}"`);
    }
  }
  return [...new Set(wrong)];
}
