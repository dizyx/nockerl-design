import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allPages, listOfPages, pageAsText, type Page, type Site } from '../site/src/as-text';
import { wip } from '../site/src/wip';

const DOCS = join(import.meta.dir, '../site/src/content/docs');
const FENCE = /^([ \t]*)(`{3,})[^\n]*\n[\s\S]*?^\1\2[ \t]*$/gm;

/** Our pages, as Astro reads them. */
const pages: Page[] = [...new Glob('**/*.{md,mdx}').scanSync(DOCS)].sort().map((file) => {
  const [, head = '', body = ''] = /^---\n([\s\S]*?\n)---\n([\s\S]*)$/.exec(readFileSync(join(DOCS, file), 'utf8')) ?? [];
  const field = (name: string): string => new RegExp(`^${name}: (.*)$`, 'm').exec(head)?.[1] ?? '';
  return { id: file.replace(/\.mdx?$/, ''), title: field('title'), description: field('description'), body };
});
const site: Site = { address: 'https://design.example', version: '1.2.3', pages };
const asText = (body: string): string =>
  pageAsText({ id: 'components/made-up', title: 'Made up', description: 'A page for a test.', body }, site)
    .replace('# Made up\n\nA page for a test.\n\nOn the website: https://design.example/components/made-up/\n\n', '')
    .trim();

describe('a page as text', () => {
  test('a live example goes, a tab becomes a heading, a table a list, and a callout a quote', () => {
    const body = `
import DocTabs from '../../../components/DocTabs.astro';

<Example caption="Live · web">
  <MadeUpDemo client:visible />
</Example>

{/* Nobody has to read this. */}

<DocCallout tone="tip" title="Say it">
Like a [button](/components/button/#code), but **not** \`<Button>\`.

- One &amp; two
</DocCallout>

## Code

<DocTabs surface={false}>
<Fragment slot="kotlin">

\`\`\`kotlin
MadeUp()
\`\`\`

</Fragment>
<Fragment slot="swift">

<PropsTable
  of="NockerlMadeUp"
  nameLabel="Parameter"
  rows={[
    { name: 'text', type: 'String', required: true, description: 'The <strong>words</strong>, like <code>&lt;b&gt;</code>. See <a href="/components/chip/">chip</a>.' },
    { name: 'mark', type: 'Mark', default: 'Mark { <br /> }', description: 'Takes {len}.' },
  ]}
/>

</Fragment>
</DocTabs>
`;
    expect(asText(body)).toBe(`> **Say it**
>
> Like a [button](https://design.example/components/button.txt), but **not** \`<Button>\`.
>
> - One & two

## Code

### Kotlin

\`\`\`kotlin
MadeUp()
\`\`\`

### Swift

**\`NockerlMadeUp\`**

- \`text\` (required): \`String\`. The **words**, like \`<b>\`. See [chip](https://design.example/components/chip.txt).
- \`mark\`: \`Mark\`, default \`Mark { <br /> }\`. Takes {len}.`);
  });

  test('the table of a web component comes from its code', () => {
    const text = asText('<PropsTable nameLabel="Prop" component="NockerlListItem" />');
    expect(text).toContain('**`NockerlListItem`**\n\n- `primary` (required): `string`.');
    expect(text).toMatch(/`status`: `NockerlListItemStatus`\..* One of `success`, .* or `idle`\./);
    expect(text).toMatch(/`danger`: `boolean`, default `false`\./);
    expect(text).toEndWith('It also takes the attributes of a native `<button>`, and a `ref`.');
  });

  test('nothing in code is changed', () => {
    const code = "```tsx\nimport { A } from 'a';\n\n\n{/* stays */}\n<Example>\n  <DocCallout>[a](/nowhere/)</DocCallout> &amp;  \n</Example>\n```";
    expect(asText(`Before.\n\n${code}\n\nAfter.`)).toBe(`Before.\n\n${code}\n\nAfter.`);
  });

  test('what it does not know stops the build', () => {
    expect(() => asText('<BrandNew size={2} />')).toThrow('in place of <BrandNew size={2} /> on the page "components/made-up"');
    expect(() => asText('It has {count} of them.')).toThrow('in place of {count}');
    expect(() => asText('See [there](/components/nowhere/).')).toThrow('there is no page "components/nowhere"');
    expect(() => asText('<PropsTable component="NockerlNowhere" />')).toThrow('no such component');
  });
});

describe('all of our pages', () => {
  test('every example is in the text, letter by letter', () => {
    const missing = pages.flatMap((page) => {
      const text = pageAsText(page, site);
      return [...page.body.matchAll(FENCE)].filter(([code]) => !text.includes(code)).map(([code]) => `${page.id}: ${code.slice(0, 60)}`);
    });
    expect(missing).toEqual([]);
  });

  test('every tab has its heading', () => {
    const wrong = pages.filter((page) => {
      const headings = pageAsText(page, site).match(/^#+ (?:TypeScript|Kotlin|Swift)$/gm)?.length ?? 0;
      return headings !== (page.body.match(/<Fragment slot="/g)?.length ?? 0);
    });
    expect(wrong.map((page) => page.id)).toEqual([]);
  });

  test('llms.txt has every page once, and llms-full.txt has all of them', () => {
    const list = listOfPages(site);
    const all = allPages(site);
    for (const { id, title } of pages) {
      expect(list.split(`](https://design.example/${id}.txt): `)).toHaveLength(2);
      expect([title, `${title} (WIP)`].filter((name) => all.includes(`# ${name}\n\n`))).toHaveLength(1);
    }
    expect(list).toContain('This is version 1.2.3.');
    // The parts that are not finished say so there, too.
    expect(list.match(/^- \[.* \(WIP\)\]/gm)).toHaveLength(wip.size);
    expect(all.match(/^# .* \(WIP\)$/gm)).toHaveLength(wip.size);
  });
});
