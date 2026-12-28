/**
 * NockerlProse is the look of text that comes from a parser: a reply in a chat, a README, a page of docs.
 *
 * It is a frame around plain HTML, and it brings no parser. Three things need more than a look, so there
 * are parts to plug into yours: NockerlProseTable for `table`, NockerlCodeBlock for `pre`, NockerlLink for
 * `a`. Without them, a table and code look the same, but there is nothing to copy with, and the keyboard
 * cannot scroll them.
 *
 * The look ends where another part of ours begins. So a card inside a text keeps its own headings.
 */
import { forwardRef, useRef } from 'react';
import type { HTMLAttributes, TableHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { useScrollsSideways } from '../scrollsSideways.js';

/** How large the letters are, and how much space there is between them. */
export type NockerlProseDensity = 'compact' | 'comfortable';

export interface NockerlProseProps extends HTMLAttributes<HTMLDivElement> {
  /** `compact` for a message in a chat, `comfortable` for a page. */
  density?: NockerlProseDensity;
}

export interface NockerlProseTableProps extends TableHTMLAttributes<HTMLTableElement> {
  /** What a screen reader calls the table when the keyboard reaches it. */
  label?: string;
}

const HEADINGS = ':is(h1, h2, h3, h4, h5, h6)';
/** One of our parts, in a text. */
const PART = ':scope :is([class^="nk-"], [class*=" nk-"])';
/** What stands as a box of its own between two lines of text. */
const BOX = ':where(.nk-code, .nk-prose-table, pre, table, blockquote)';
const CHECK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")`;
const SUNKEN = `border: var(--space-px) solid var(--color-card-hairline); background: var(--color-canvas-alt);
    box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-shadow-tint) 35%, transparent);`;
const FRAME = 'border: var(--space-px) solid var(--color-divider); border-radius: var(--radius-panel); overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: thin;';

export const NOCKERL_PROSE_STYLES = `
/* gap: between two blocks. above: over a heading. item: between two points of a list. */
.nk-prose { --nk-prose-gap: var(--space-4); --nk-prose-above: var(--space-6); --nk-prose-item: var(--space-2); --nk-prose-cell: var(--space-2) var(--space-3);
  --nk-prose-line: var(--font-line-height-26); --nk-prose-text: var(--font-size-16)/var(--nk-prose-line); --nk-prose-small: var(--font-size-14)/var(--font-line-height-20);
  --nk-prose-h1: var(--font-size-24)/var(--font-line-height-32); --nk-prose-h2: var(--font-size-20)/var(--font-line-height-28);
  --nk-prose-h3: var(--font-size-18)/var(--font-line-height-26); --nk-prose-h4: var(--font-size-16)/var(--font-line-height-24); --nk-prose-h4-ink: inherit;
  /* The pure cyan cannot be read everywhere: in the light theme it has 4.3 on a message of the user, and 4.5 in a quote. */
  --nk-lnk-ink: color-mix(in srgb, var(--color-accent-primary) 85%, currentColor);
  min-width: 0; font: var(--font-weight-light) var(--nk-prose-text) var(--font-family-sans); overflow-wrap: break-word; }
.nk-prose--compact { --nk-prose-gap: var(--space-3); --nk-prose-above: var(--space-5); --nk-prose-item: var(--space-1); --nk-prose-cell: 6px var(--space-2);
  --nk-prose-line: var(--font-line-height-20); --nk-prose-text: var(--font-size-14)/var(--nk-prose-line); --nk-prose-small: var(--font-size-12)/var(--font-line-height-16);
  --nk-prose-h1: var(--font-size-16)/var(--font-line-height-24); --nk-prose-h2: var(--nk-prose-text); --nk-prose-h3: var(--nk-prose-text);
  --nk-prose-h4: var(--nk-prose-text); --nk-prose-h4-ink: var(--color-on-card-muted); }

/* The space stands above a block. So there is none above the first one, and none below the last one. It goes up to our own parts,
   but not into them. [class] makes these rules stronger than the ones that a page has for its own text, and :where() makes all of them
   equally strong. So the last one that fits wins. */
@scope (.nk-prose) to (${PART} > *) { :scope[class] {
  > *, :where(p, ul, ol, blockquote, pre, table, hr) { margin: 0; }
  > * + * { margin-top: var(--nk-prose-gap); }
  > :where(${HEADINGS}) + * { margin-top: var(--space-2); }
  > * + :where(${HEADINGS}) { margin-top: var(--nk-prose-above); }
  :where(li, blockquote) > * + * { margin-top: var(--space-2); }
  :where(li) + *, :where(li) > :where(ul, ol) { margin-top: var(--nk-prose-item); }
  /* A box needs more room, also right below the words of its point. They are no element there, so the box is the first one. */
  :where(li) > ${BOX}, :where(li) > ${BOX} + *, :where(li:has(> ${BOX}:last-child)) + * { margin-top: var(--space-2); }
} }

.nk-prose-table { ${FRAME} }
.nk-prose-table:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-prose-table > table { width: 100%; }

/* The rest ends where another part of ours begins. It stands inside of :scope for the same reason. */
@scope (.nk-prose) to (${PART}:not(.nk-prose-table)) { :scope {
  ${HEADINGS} { font: var(--font-weight-medium) var(--nk-prose-small) var(--font-family-sans); color: var(--color-on-card-muted); }
  h1, h2, h3 { color: inherit; }
  h1 { font: var(--font-weight-medium) var(--nk-prose-h1) var(--font-family-sans); }
  h2 { font: var(--font-weight-medium) var(--nk-prose-h2) var(--font-family-sans); }
  h3 { font: var(--font-weight-medium) var(--nk-prose-h3) var(--font-family-sans); }
  h4 { font: var(--font-weight-medium) var(--nk-prose-h4) var(--font-family-sans); color: var(--nk-prose-h4-ink); }

  strong, b { font-weight: var(--font-weight-medium); }
  em, i { font-style: italic; }
  del, s { color: var(--color-on-card-muted); }
  sup, sub { font-size: .75em; line-height: 0; }
  hr { height: var(--space-px); border: 0; background: var(--color-divider); }
  img { max-width: 100%; height: auto; border-radius: var(--radius-control); vertical-align: middle; }

  ul, ol { padding: 0 0 0 var(--space-6); }
  ul { list-style: "•  "; }
  li::marker { color: var(--color-on-card-muted); font-variant-numeric: tabular-nums; }

  a { color: var(--nk-lnk-ink); font-weight: var(--font-weight-medium); text-underline-offset: .18em;
    text-decoration: underline var(--space-px) color-mix(in srgb, currentColor 45%, transparent); }
  a:hover { color: var(--color-accent-primary-hi); text-decoration-color: currentColor; }
  a:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); border-radius: var(--radius-track); }

  /* A bit smaller than the text around it, and in one piece again on every row when it breaks. In gray text it has more ink than the
     words around it, because it stands on a wash. */
  code { padding: .12em .38em; border-radius: var(--radius-track); color: color-mix(in srgb, currentColor 75%, var(--color-on-card)); background: color-mix(in srgb, currentColor 10%, transparent); font-family: var(--font-family-mono);
    font-size: .86em; line-height: 1; overflow-wrap: anywhere; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  pre { ${FRAME} ${SUNKEN} padding: var(--space-2) var(--space-3); color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-20) var(--font-family-mono); }
  pre code { padding: 0; background: none; color: inherit; font: inherit; }

  blockquote { position: relative; padding: var(--space-3) var(--space-4) var(--space-3) var(--space-8); border-radius: var(--radius-control); ${SUNKEN} color: var(--color-on-card-muted); }
  blockquote::before { content: "“" / ""; position: absolute; top: var(--space-1); left: var(--space-3); color: var(--color-accent-primary); font-size: var(--font-size-24); line-height: 1; }

  table { border-collapse: collapse; font: var(--font-weight-light) var(--nk-prose-small) var(--font-family-sans); }
  th, td { padding: var(--nk-prose-cell); border: 0 solid var(--color-divider); border-width: 0 0 var(--space-px) var(--space-px); vertical-align: top; }
  :is(th, td):first-child { border-left-width: 0; }
  tbody > :last-child > * { border-bottom-width: 0; }
  th { background: var(--color-card-surface3); font-weight: var(--font-weight-medium); }
  th:not([align]) { text-align: left; }
  table:not(.nk-prose-table > table) { ${FRAME} display: block; width: fit-content; max-width: 100%; }

  /* A list of tasks. The box stands where the point of the list would be. It is only a sign, so it says more than a checkbox that is switched off. */
  li:has(> input[type="checkbox"], > p > input[type="checkbox"]) { list-style: none; position: relative; }
  li:has(> input:checked, > p > input:checked) { color: var(--color-on-card-muted); }
  :is(li, li > p) > input[type="checkbox"] { appearance: none; box-sizing: border-box; width: var(--space-4); height: var(--space-4); margin: 0; opacity: 1;
    position: absolute; left: calc(-1 * var(--space-6)); top: calc((var(--nk-prose-line) - var(--space-4)) / 2);
    border: var(--space-px) solid color-mix(in srgb, var(--color-on-card) 50%, transparent); border-radius: var(--radius-track); }
  :is(li, li > p) > input:checked { border: 0; background: linear-gradient(180deg, var(--color-accent-primary-hi), var(--color-accent-primary)); }
  :is(li, li > p) > input:checked::before { content: ""; display: block; height: 100%; background: var(--color-on-accent); mask: ${CHECK} center / var(--icon-xs) no-repeat; }
} }
`;

/**
 * Text from a parser.
 *
 * @example
 * <NockerlProse density="compact">
 *   <Markdown components={{ table: NockerlProseTable }}>{reply}</Markdown>
 * </NockerlProse>
 */
export const NockerlProse = forwardRef<HTMLDivElement, NockerlProseProps>(function NockerlProse({ density = 'comfortable', className, ...rest }, ref) {
  return (
    <>
      <div {...rest} ref={ref} className={['nk-prose', density === 'compact' ? 'nk-prose--compact' : '', className].filter(Boolean).join(' ')} />
      <ComponentStyles name="prose" css={NOCKERL_PROSE_STYLES} />
    </>
  );
});

/**
 * A table in a text. When it is wider than its place it scrolls sideways, with the keyboard, too.
 *
 * @example
 * <NockerlProseTable><tbody><tr><td>1</td></tr></tbody></NockerlProseTable>
 */
export const NockerlProseTable = forwardRef<HTMLTableElement, NockerlProseTableProps>(function NockerlProseTable({ label = 'Table', ...rest }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const scrolls = useScrollsSideways(box);
  return (
    <div ref={box} className="nk-prose-table" {...(scrolls && { role: 'group', 'aria-label': label, tabIndex: 0 })}>
      <table {...rest} ref={ref} />
      <ComponentStyles name="prose" css={NOCKERL_PROSE_STYLES} />
    </div>
  );
});

/** CONTAINER: a text takes any elements, and our parts between them. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlProse;
