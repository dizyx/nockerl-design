/**
 * props.ts: what a table of parameters says, for the table on a page and for the page as plain text.
 *
 * The rows of a web component come from its code: `bun run props:extract` writes them into data/props.json.
 * Those for Kotlin and Swift stand on the page itself.
 */
import data from './data/props.json';

export interface PropRow {
  name: string;
  type: string;
  required?: boolean;
  default?: string;
  description: string;
  words?: string[];
}

interface Extracted {
  extendsClause: string | null;
  props: { name: string; type: string; optional: boolean; default: string | null; description: string; words?: string[] }[];
}

const catalog: Record<string, Extracted> = { ...data.types, ...data.components };

/**
 * A component of the web package, or the type of an item like `NockerlKeyValueItem`. A name that the
 * extractor did not produce stops the build: an empty table must never stand on a page.
 */
function find(component: string): Extracted {
  const found = catalog[component];
  if (!found)
    throw new Error(
      `<PropsTable component="${component}" />: no such component in site/src/data/props.json. ` +
        `Run \`bun run props:extract\`. Known: ${Object.keys(catalog).join(', ')}`,
    );
  return found;
}

export const rowsOf = (component: string): PropRow[] =>
  find(component).props.map((p) => ({
    name: p.name,
    type: p.type,
    required: !p.optional,
    ...(p.default != null ? { default: p.default } : {}),
    description: p.description,
    ...(p.words && { words: p.words }),
  }));

/** The element whose own attributes a component takes as well, like `button`, or null. */
export function nativeTagOf(component: string): string | null {
  const clause = find(component).extendsClause;
  const m = clause?.match(/(Anchor|Button|Input|Textarea|SVG|Option|AllHTML|HTML)Attributes<\s*(HTML|SVG)([A-Za-z]+)Element\s*>/);
  if (!m) return null;
  const el = m[3]!.replace(/Element$/, '');
  return (
    { Button: 'button', Anchor: 'a', Input: 'input', TextArea: 'textarea', OList: 'ol', DList: 'dl', Div: 'div', Span: 'span', HR: 'hr', SVGSVG: 'svg' }[
      el
    ] ?? el.toLowerCase()
  );
}

/** "`sm`, `md` or `lg`", with `mark` around each word. */
export const oneOf = (words: string[], mark: (word: string) => string): string =>
  words.map(mark).join(', ').replace(/, (?=[^,]*$)/, ' or ');
