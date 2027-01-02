/**
 * as-text.ts: this website as plain text, for whoever reads it without a browser.
 *
 *   /llms.txt                 what there is: every page, with one sentence
 *   /components/button.txt    one page
 *   /llms-full.txt            all pages in one file
 *
 * It starts from each page as somebody wrote it, so there is no second version to look after. Text and code stay
 * as they are, a tab becomes a heading, a table of parameters becomes a list, and a callout becomes a quote. A
 * live example goes, because a text can't show it.
 *
 * What comes out must not have a tag in it. So a component that is new on a page stops the build here, until it
 * is clear what a text says in its place.
 */
import { NOCKERL_GROUND_LIST } from '../../packages/react/src/ground/names';
import components from './components-nav.json';
import { menu } from './menu';
import { nativeTagOf, oneOf, rowsOf, type PropRow } from './props';
import { wip } from './wip';

export interface Page {
  /** Where it is: `components/button`, or `index` for the start page. */
  id: string;
  title: string;
  description: string;
  /** The page without its head, as somebody wrote it. */
  body: string;
}

export interface Site {
  /** "https://design.nockerl.ai" */
  address: string;
  version: string;
  pages: Page[];
}

const TABS: Record<string, string> = { typescript: 'TypeScript', kotlin: 'Kotlin', swift: 'Swift' };
/** The title of a callout that has none of its own, as on the page. */
const CALLOUTS: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
  notice: 'Notice',
  quote: 'Quote',
};
const LETTERS: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&amp;': '&' };

const TAG = /<\/?[A-Za-z][^>]*>/;
const TAG_OR_EXPRESSION = /<\/?[A-Za-z][^>]*>|\{[^}]*\}/;

const letters = (html: string): string => html.replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (letter) => LETTERS[letter]!);
const attribute = (name: string, attributes: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(attributes)?.[1];
const quote = (words: string): string => words.trim().replace(/^/gm, '> ');

function find(id: string, site: Site): Page {
  const page = site.pages.find((p) => p.id === id);
  if (!page) throw new Error(`as-text: there is no page "${id}"`);
  return page;
}
const textAddress = (id: string, site: Site): string => `${site.address}/${find(id, site).id}.txt`;
const nameOf = ({ id, title }: Page): string => (wip.has(id) ? `${title} (WIP)` : title);
const listed = (id: string, site: Site): string => `- [${nameOf(find(id, site))}](${textAddress(id, site)}): ${find(id, site).description}`;

/** One page. */
export function pageAsText(page: Page, site: Site): string {
  // Code is taken out first and comes back last, so nothing below changes a letter of it.
  const kept: string[] = [];
  const keep = (piece: string): string => `\0${kept.push(piece) - 1}\0`;
  const code = (words: string): string => keep(words.includes('`') ? `\`\`${words}\`\`` : `\`${words}\``);
  const back = (text: string): string => (text.includes('\0') ? back(text.replace(/\0(\d+)\0/g, (_, i: string) => kept[Number(i)]!)) : text);

  /** What can stand in a sentence: code, weight and links. Nothing else may be left after it. */
  const sentences = (html: string, unknown: RegExp): string => {
    const text = html
      .replace(/<(code|kbd)>([\s\S]*?)<\/\1>/g, (_, __, words: string) => code(letters(words)))
      .replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, '**$2**')
      .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*')
      .replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, '[$2]($1)')
      .replace(/\]\(\/([^)#\s]*?)\/?(?:#[^)\s]*)?\)/g, (_, path: string) => `](${textAddress(path || 'index', site)})`);
    const left = unknown.exec(text)?.[0];
    if (left) throw new Error(`as-text: what does a text say in place of ${left} on the page "${page.id}"? site/src/as-text.ts has to know it.`);
    return letters(text);
  };

  const parameters = (attributes: string): string => {
    const component = attribute('component', attributes);
    // The rows are a list on a page of this website, and this only runs while the website is built.
    const rows = component ? rowsOf(component) : (new Function(`return ${/\brows=\{(\[[\s\S]*\])\}/.exec(attributes)![1]}`)() as PropRow[]);
    const name = component ?? attribute('of', attributes);
    const native = component && nativeTagOf(component);
    const list = rows.map((row) => {
      const start = `- ${code(row.name)}${row.required ? ' (required)' : ''}: ${code(row.type)}`;
      const standard = row.default ? `, default ${code(row.default)}` : '';
      const words = row.words ? ` One of ${oneOf(row.words, code)}.` : '';
      return `${start}${standard}. ${keep(sentences(row.description, TAG))}${words}`;
    });
    return [
      name && `**${code(name)}**\n\n`,
      list.join('\n'),
      native && `\n\nIt also takes the attributes of a native ${code(`<${native}>`)}, and a ${code('ref')}.`,
    ]
      .filter(Boolean)
      .join('');
  };

  let level = 1;
  const text = page.body
    .replace(/^([ \t]*)(`{3,})[^\n]*\n[\s\S]*?^\1\2[ \t]*$/gm, keep)
    .replace(/^import .*$/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<style>\{`[\s\S]*?`\}<\/style>/g, '')
    .replace(/<Example\b[^>]*>[\s\S]*?<\/Example>/g, '')
    .replace(/^[ \t]*<PropsTable\b([\s\S]*?)\/>[ \t]*$/gm, (_, attributes: string) => parameters(attributes))
    .replace(/(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?[^`]\1(?!`)/g, keep)
    // A tab is a heading, one step below the one that it stands under.
    .split('\n')
    .map((line) => {
      level = /^(#+) /.exec(line)?.[1]!.length ?? level;
      const tab = /^\s*<Fragment slot="(\w+)">$/.exec(line)?.[1];
      return tab ? `${'#'.repeat(level + 1)} ${TABS[tab]}` : line;
    })
    .join('\n')
    .replace(/<\/Fragment>|<\/?(?:DocTabs|Steps)\b[^>]*>/g, '')
    .replace(/<DocCallout((?:\s+\w+="[^"]*")*)\s*>([\s\S]*?)<\/DocCallout>/g, (_, attributes: string, words: string) =>
      quote(`**${attribute('title', attributes) ?? CALLOUTS[attribute('tone', attributes) ?? 'note']}**\n\n${words.trim()}`),
    )
    .replace(/<ComponentIndex group="([^"]*)" \/>/g, (_, group: string) =>
      components
        .find((entry) => entry.label === group)!
        .items.filter((item) => item.label !== 'Overview')
        .map((item) => listed(item.slug, site))
        .join('\n'),
    )
    .replace(/<img\b[^>]*?\balt="([^"]*)"[^>]*\/>/g, '(A picture: $1.)')
    // The colors on "Color", and the start page.
    .replace(/<div class="nk-swatches not-content">[\s\S]*?\n<\/div>/g, (swatches) =>
      [...swatches.matchAll(/nk-swatch__name">([^<]*)<[\s\S]*?nk-swatch__val">([^<]*)</g)].map((m) => `- ${m[1]}: ${m[2]}`).join('\n'),
    )
    .replace(/<div class="nk-products not-content">[\s\S]*?<\/div>/g, (products) =>
      [...products.matchAll(/product="(\w+)"/g)].map((m) => `- Nockerl ${m[1]}`).join('\n'),
    )
    .replace(/<(?:StartStage|StartParts)\b[^>]*\/>/g, '')
    .replace(
      /<GroundNames \/>/g,
      () =>
        NOCKERL_GROUND_LIST.map(
          (g, i) =>
            `${i > 0 ? (i === NOCKERL_GROUND_LIST.length - 1 ? ', and ' : ', ') : ''}**${g.name}**${i === 0 ? ' (the default)' : ''}`,
        ).join(''),
    )
    .replace(/\{pkg\.version\}/g, site.version);

  const words = sentences(text, TAG_OR_EXPRESSION)
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const address = page.id === 'index' ? `${site.address}/` : `${site.address}/${page.id}/`;
  return `# ${nameOf(page)}\n\n${page.description}\n\nOn the website: ${address}\n\n${back(words)}\n`;
}

/** For the old address of a page that is somewhere else now. */
export function newPlaceAsText(to: string, site: Site): string {
  const page = find(to.replace(/#.*/, '').slice(1, -1) || 'index', site);
  return `# This page is gone\n\nWhat it said is on another one now: [${page.title}](${textAddress(page.id, site)})\n`;
}

/** The pages in the order of the menu. The start page is not in it, and comes first. The parts that go are not in it either, and come last. */
function groups(site: Site): { label: string; ids: string[] }[] {
  const inMenu = menu.flatMap((entry) => {
    if (entry.label !== 'Components') return [{ label: entry.label, ids: (entry.items as { slug: string }[]).map((item) => item.slug) }];
    return components.map((group) => ({ label: `${entry.label}: ${group.label}`, ids: group.items.map((item) => item.slug) }));
  });
  const known = new Set(inMenu.flatMap((group) => group.ids));
  const others = site.pages.map((page) => page.id).filter((id) => !known.has(id));
  const isPart = (id: string): boolean => id.startsWith('components/');
  return [
    { label: 'Start', ids: others.filter((id) => !isPart(id)) },
    ...inMenu,
    { label: 'Outdated parts, which go with 3.0', ids: others.filter(isPart) },
  ].filter(({ ids }) => ids.length > 0);
}

/** All pages in one file. */
export const allPages = (site: Site): string =>
  groups(site)
    .flatMap((group) => group.ids)
    .map((id) => pageAsText(find(id, site), site))
    .join('\n\n');

/** What there is. */
export const listOfPages = (site: Site): string =>
  [
    '# Nockerl Design',
    `> The tokens, components and rules of every Nockerl app: React on the web, Jetpack Compose on Android, SwiftUI on macOS. This is version ${site.version}.`,
    `Each link leads to one page as plain text. All of them in one file, ${Math.round(allPages(site).length / 1000)} kB: ${site.address}/llms-full.txt`,
    'The page of a component has an example and the parameters for each platform. When a package does not have the component, the example for it says so in its first line. "WIP" behind a name means that the part is not finished: no package has it, or it is missing on a platform where an app of Nockerl needs it.',
    ...groups(site).map((group) => `## ${group.label}\n\n${group.ids.map((id) => listed(id, site)).join('\n')}`),
  ].join('\n\n') + '\n';
