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

/** Words that say which platform a sentence is about. */
const ABOUT = {
  web: /\b(?:web|react|typescript)\b|@dizyx\/nockerl-react/i,
  kotlin: /\b(?:kotlin|android|compose|jetpack|material)\b/i,
  swift: /\b(?:swift|swiftui|macos|ios|iphone|mac|voice|apple)\b/i,
};
export type Platform = keyof typeof ABOUT;
const PLATFORMS = Object.keys(ABOUT) as Platform[];

const KIND = '(?:(?:shipped|packaged|published|formal|reusable|dedicated)\\s+)?';
const DENIAL = [
  new RegExp(`\\bno\\s+${KIND}\`?(Nockerl[A-Z]\\w*)`, 'gi'),
  new RegExp(`\\bno\\s+${KIND}\`?([A-Z]\\w+)\`?[^.\\n]{0,45}\\bships?\\b`, 'gi'),
  /\b([A-Z]\w+)`?\s[^.\n]{0,45}\bnot\s+(?:yet\s+)?(?:shipped|exported)\b/g,
];

/**
 * What the text of a page says does not exist: "there is no `NockerlStepper`", "No Stepper ships
 * yet", "Stepper is not yet exported". The Kotlin and Swift tabs are left out, because there the
 * platform is clear. Everywhere else it comes from the label of the list item, or from the
 * sentence. A sentence that names no platform, or says "on any platform", is about all three.
 */
export function denials(page: string): Array<{ name: string; on: Platform[]; text: string }> {
  const text = page
    .replace(/<Fragment slot="(?:kotlin|swift)">[\s\S]*?<\/Fragment>/g, '')
    .replace(/\n\s*\/\/ ?/g, ' ')
    .replace(/([^\n])\n(?!\s*\n|\s*(?:[-#<|]|```))/g, '$1 ')
    .replace(/\*\*/g, '');
  const found: Array<{ name: string; on: Platform[]; text: string }> = [];
  for (const line of text.split('\n')) {
    const label = /^\s*- ([^:]{1,40}):/.exec(line)?.[1] ?? '';
    for (const sentence of line.split(/(?<=[.!?:;])\s+(?=[A-Z`(])/)) {
      const about = (s: string): Platform[] => PLATFORMS.filter((p) => ABOUT[p].test(s));
      const everywhere = /\b(?:any|every|all) platforms?\b|\banywhere\b/i.test(sentence);
      const named = about(label).length ? about(label) : about(sentence);
      for (const re of DENIAL) {
        for (const [, word] of sentence.matchAll(re)) {
          const name = word!.startsWith('Nockerl') ? word! : `Nockerl${word![0]!.toUpperCase()}${word!.slice(1)}`;
          found.push({ name, on: everywhere || !named.length ? PLATFORMS : named, text: sentence.replace(/\s+/g, ' ').trim() });
        }
      }
    }
  }
  return found;
}

const NOT_EXPORTED = [
  /\bnot\s+(?:yet\s+)?(?:exported|published|shipped)\b/i,
  /\b(?:does|do)\s+not\s+export\s+(?:it|them)\b/i,
  /\bno\s+(?:shipped|packaged|published)\s+[\w ]{0,30}\b/i,
  /\b(?:intended|proposed)\s+(?:@dizyx\/nockerl-react\s+)?API\b/i,
  // How a page begins whose part is only drawn, and what its description says.
  /\bdoes\s+not\s+have\s+this\s+part\b/i,
  /\bnot\s+(?:on\s+the\s+web|in\s+our\s+packages)\s+yet\b/i,
  /^\s*- \*\*Web\b[^*]*\*\*\s+ha(?:s|ve)\s+none\b/,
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
    if (/^\s*- \*\*(?!Web\b)[^*]*\b(?:Kotlin|Swift|Android)\b[^*]*\*\*/.test(line)) continue;
    for (const re of NOT_EXPORTED) {
      const m = re.exec(line);
      if (!m) continue;
      // "- **Web and Swift:** have none" is about the web, too.
      const around = line.slice(Math.max(0, m.index - 60), m.index + 60).replace(/^\s*- \*\*Web\b[^*]*\*\*/, '');
      if (!/\b(?:kotlin|swift|swiftui|android|compose|ios|macos|native)\b/i.test(around)) wrong.push(`the package exports ${name}, and the page says "${m[0].trim()}"`);
    }
  }
  return [...new Set(wrong)];
}
