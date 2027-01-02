/**
 * NockerlProse is the look of text that comes from a parser: a reply in a chat, a README, a page of docs.
 *
 * It is a frame around plain HTML, and it brings no parser. Four things need more than a look, so there
 * are parts to plug into the parser: NockerlProseTable for `table`, NockerlProsePicture for `img`,
 * NockerlCodeBlock for `pre`, NockerlLink for `a`. Without them, a table, a picture and code look the same,
 * but there is nothing to copy or open with, and the keyboard cannot scroll them.
 *
 * The look ends where another part of Nockerl begins. So a card inside a text keeps its own headings.
 */
import { forwardRef, useMemo, useRef } from 'react';
import type { HTMLAttributes, TableHTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { IS_SOLID } from '../onTriangles.js';
import { createProsePicturesStore, ProsePicturesContext } from '../prosePictures.js';
import { useScrollsSideways } from '../scrollsSideways.js';

/** How large the letters are, and how much space there is between them. */
export type NockerlProseDensity = 'compact' | 'comfortable' | 'page';

export interface NockerlProseProps extends HTMLAttributes<HTMLDivElement> {
  /** `compact` for a message in a chat, `comfortable` for a text among other things, and `page` for a whole page that somebody sits down to read. */
  density?: NockerlProseDensity | undefined;
}

export interface NockerlProseTableProps extends TableHTMLAttributes<HTMLTableElement> {
  /** What a screen reader calls the table when the keyboard reaches it. */
  label?: string | undefined;
  /** Only thin lines and no box, in small letters: a few settings in a card. Its cells are in the letters for code, and gray from the third column on. */
  plain?: boolean | undefined;
}

const HEADINGS = ':is(h1, h2, h3, h4, h5, h6)';
/** A part of Nockerl, in a text. */
const PART = ':scope :is([class^="nk-"], [class*=" nk-"])';
/** What stands as a box of its own between two lines of text. */
const BOX = ':where(.nk-code, .nk-prose-table, pre, table, blockquote)';
const CHECK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")`;
const SUNKEN = `${IS_SOLID} border: var(--space-px) solid var(--color-card-hairline); background: var(--color-canvas-alt);
    box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-shadow-tint) 35%, transparent);`;
const FRAME = 'border: var(--space-px) solid var(--color-divider); border-radius: var(--radius-panel); overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: thin;';

export const NOCKERL_PROSE_STYLES = `
/* gap: between two blocks. chapter: over a h1 and a h2. above: over the other headings. below-1, below-2: right below a h1 and a h2. item: between two points of a
   list. in: how far a list is set in. beside: between a point and its words. box: how large the box of a task is, and box-gap: between it and its words. thick: the
   weight of the headings from h4 on. */
.nk-prose { --nk-prose-gap: var(--space-4); --nk-prose-chapter: var(--space-6); --nk-prose-above: var(--space-6); --nk-prose-below-1: var(--space-2); --nk-prose-below-2: var(--space-2); --nk-prose-item: var(--space-2);
  --nk-prose-in: var(--space-6); --nk-prose-beside: var(--space-1); --nk-prose-box: var(--space-4); --nk-prose-box-gap: var(--space-2); --nk-prose-point: "•  "; --nk-prose-point-ink: var(--color-on-card-muted); --nk-prose-code: .86em; --nk-prose-code-room: .12em .38em;
  --nk-prose-link: var(--font-weight-medium); --nk-prose-link-line: color-mix(in srgb, currentColor 45%, transparent); --nk-prose-link-below: .18em; --nk-prose-picture-max: 70svh;
  --nk-prose-line: var(--font-line-height-26); --nk-prose-text: var(--font-size-16)/var(--nk-prose-line); --nk-prose-small: var(--font-size-14)/var(--font-line-height-20); --nk-prose-table: var(--font-size-14)/var(--font-line-height-24);
  --nk-prose-h1: var(--font-weight-medium) var(--font-size-24)/var(--font-line-height-32); --nk-prose-h2: var(--font-weight-medium) var(--font-size-20)/var(--font-line-height-28);
  --nk-prose-h3: var(--font-weight-medium) var(--font-size-18)/var(--font-line-height-26); --nk-prose-h4: var(--font-size-16)/var(--font-line-height-24); --nk-prose-h4-ink: currentColor; --nk-prose-thick: var(--font-weight-medium); --nk-prose-tight: var(--font-tracking-snug); --nk-prose-small-tight: var(--font-tracking-snug);
  /* The pure cyan cannot be read everywhere: in the light theme it has 4.3 on a message of the user, and 4.5 in a quote. */
  --nk-lnk-ink: color-mix(in srgb, var(--color-accent-primary) 85%, currentColor);
  min-width: 0; font: var(--font-weight-light) var(--nk-prose-text) var(--font-family-sans); overflow-wrap: break-word; }
/* In a chat, the size says what is a chapter, and not the weight. So the larger a heading is, the thinner it is. Thin letters need all of their space. */
.nk-prose--compact { --nk-prose-gap: var(--space-3); --nk-prose-chapter: calc(var(--space-6) + var(--space-1)); --nk-prose-above: calc(var(--space-4) + var(--space-0-5)); --nk-prose-item: var(--space-1);
  --nk-prose-line: var(--font-line-height-20); --nk-prose-text: var(--font-size-14)/var(--nk-prose-line); --nk-prose-small: var(--font-size-12)/var(--font-line-height-16); --nk-prose-table: var(--font-size-12)/var(--font-line-height-20);
  --nk-prose-h1: var(--font-weight-extralight) var(--font-size-24)/var(--font-line-height-32); --nk-prose-h2: var(--font-weight-extralight) var(--font-size-20)/var(--font-line-height-28); --nk-prose-h3: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24);
  --nk-prose-h4: var(--nk-prose-text); --nk-prose-h4-ink: var(--color-on-card-muted); --nk-prose-tight: var(--font-tracking-normal); }
/* A page to read has the largest letters, and the same thin headings as a chat. Even its smallest headings and its links are only one step thicker than the text. */
.nk-prose--page { --nk-prose-gap: var(--space-5); --nk-prose-chapter: var(--space-10); --nk-prose-above: calc(var(--space-6) + var(--space-1)); --nk-prose-below-1: var(--space-4); --nk-prose-below-2: var(--space-3);
  --nk-prose-picture-max: none;
  --nk-prose-line: var(--font-line-height-28); --nk-prose-text: var(--font-size-18)/var(--nk-prose-line); --nk-prose-small: var(--font-size-16)/var(--font-line-height-24); --nk-prose-table: var(--font-size-16)/var(--font-line-height-28);
  --nk-prose-h1: var(--font-weight-extralight) var(--font-size-36)/var(--font-line-height-44); --nk-prose-h2: var(--font-weight-extralight) var(--font-size-28)/var(--font-line-height-36); --nk-prose-h3: var(--font-weight-light) var(--font-size-20)/var(--font-line-height-28);
  --nk-prose-h4: var(--nk-prose-text); --nk-prose-thick: var(--font-weight-regular); --nk-prose-link: var(--font-weight-regular); }
/* On a phone, a table needs the room more than its letters do. */
@media (width < 37.5rem) { .nk-prose--page { --nk-prose-table: var(--font-size-14)/var(--font-line-height-24); } }

/* The space stands above a block. So there is none above the first one, and none below the last one. It goes up to our own parts,
   but not into them. [class] makes these rules stronger than the ones that a page has for its own text, and :where() makes all of them
   equally strong. So the last one that fits wins. */
@scope (.nk-prose) to (${PART} > *) { :scope[class] {
  > *, :where(p, ul, ol, dl, dd, figure, blockquote, pre, table, hr, ${HEADINGS}) { margin: 0; }
  > * + * { margin-top: var(--nk-prose-gap); }
  > :where(${HEADINGS}) + * { margin-top: var(--space-2); }
  > :where(h1) + * { margin-top: var(--nk-prose-below-1); }
  > :where(h2) + * { margin-top: var(--nk-prose-below-2); }
  > * + :where(${HEADINGS}) { margin-top: var(--nk-prose-above); }
  > * + :where(h1, h2) { margin-top: var(--nk-prose-chapter); }
  :where(li, blockquote) > * + * { margin-top: var(--space-2); }
  :where(li) + *, :where(li) > :where(ul, ol) { margin-top: var(--nk-prose-item); }
  /* A box needs more room, also right below the words of its point. They are no element there, so the box is the first one. */
  :where(li) > ${BOX}, :where(li) > ${BOX} + *, :where(li:has(> ${BOX}:last-child)) + * { margin-top: var(--space-2); }
} }

.nk-prose-table { box-sizing: border-box; ${FRAME} }
.nk-prose-table:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-prose-table > table { width: 100%; }
/* It stands in a card and in no text, so it has all of its looks here. */
.nk-prose-table.nk-prose-table--plain { border: 0; border-radius: 0; }
.nk-prose-table.nk-prose-table--plain > table { border-collapse: collapse; color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-mono); }
.nk-prose-table.nk-prose-table--plain > table :is(th, td) { box-sizing: border-box; padding: calc(var(--space-1) + var(--space-px)) var(--space-2) calc(var(--space-1) + var(--space-px)) 0; border: 0; border-bottom: var(--space-px) solid var(--color-card-hairline); background: none; text-align: left; vertical-align: top; overflow-wrap: normal; }
.nk-prose-table.nk-prose-table--plain > table th { padding-block: var(--space-1); color: var(--color-on-card-muted); font-family: var(--font-family-sans); font-weight: var(--font-weight-label); }
.nk-prose-table.nk-prose-table--plain > table td:nth-child(n + 3) { color: var(--color-on-card-muted); }

/* The rest ends where another part of ours begins. It stands inside of :scope for the same reason. */
@scope (.nk-prose) to (${PART}:not(.nk-prose-table)) { :scope {
  ul, ol, li, code, pre, blockquote, table, th, td { box-sizing: border-box; }
  ${HEADINGS} { font: var(--nk-prose-thick) var(--nk-prose-small) var(--font-family-sans); color: var(--color-on-card-muted); }
  h1, h2, h3 { color: inherit; }
  h1 { font: var(--nk-prose-h1) var(--font-family-sans); }
  h2 { font: var(--nk-prose-h2) var(--font-family-sans); }
  h3 { font: var(--nk-prose-h3) var(--font-family-sans); }
  h4 { font: var(--nk-prose-thick) var(--nk-prose-h4) var(--font-family-sans); color: var(--nk-prose-h4-ink); }
  ${HEADINGS} { letter-spacing: var(--nk-prose-small-tight); }
  h1, h2, h3 { letter-spacing: var(--nk-prose-tight); }

  strong, b { font-weight: var(--font-weight-medium); }
  em, i { font-style: italic; }
  /* A heading has one weight. Many models put stars around all of it, and then it would be the thickest thing in the text. */
  :is(h1, h2, h3) :is(strong, b, a) { font-weight: inherit; }
  del, s { color: var(--color-on-card-muted); }
  sup, sub { position: relative; font-size: .75em; line-height: 0; vertical-align: baseline; }
  sup { top: -.5em; }
  sub { bottom: -.25em; }
  small { font-size: 80%; }
  kbd, samp { font-family: var(--font-family-mono); font-size: 1em; }
  hr { height: var(--space-px); border: 0; background: var(--color-divider); }
  /* Tailwind makes a block of every picture, and that tears the sentence apart in which it stands. */
  img { display: inline; max-width: 100%; height: auto; max-height: var(--nk-prose-picture-max); border-radius: var(--radius-control); vertical-align: middle; object-fit: contain; }

  ul, ol { padding: 0 0 0 var(--nk-prose-in); }
  ul { list-style: var(--nk-prose-point); }
  /* A browser has the numbers by itself, but Tailwind takes them away. A list with a type of its own, such as letters, keeps it. */
  ol:not([type]) { list-style: decimal; }
  li { padding-left: var(--nk-prose-beside); }
  li::marker { color: var(--nk-prose-point-ink); font-variant-numeric: tabular-nums; }
  ol > li::marker { font-weight: var(--font-weight-label); }

  a { color: var(--nk-lnk-ink); font-weight: var(--nk-prose-link); text-underline-offset: var(--nk-prose-link-below);
    text-decoration: underline var(--space-px) var(--nk-prose-link-line); }
  a:hover { color: var(--color-accent-primary-hi); text-decoration-color: currentColor; }
  a:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); border-radius: var(--radius-track); }

  /* A bit smaller than the text around it, and in one piece again on every row when it breaks. In gray text it has more ink than the
     words around it, because it stands on a wash. */
  code { padding: var(--nk-prose-code-room); border-radius: var(--radius-track); color: color-mix(in srgb, currentColor 75%, var(--color-on-card)); background: color-mix(in srgb, currentColor 10%, transparent); font-family: var(--font-family-mono);
    font-size: var(--nk-prose-code); line-height: 1; overflow-wrap: anywhere; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  pre { ${FRAME} ${SUNKEN} tab-size: 4; padding: var(--space-2) var(--space-3); color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-20) var(--font-family-mono); }
  pre code { padding: 0; background: none; color: inherit; font: inherit; }

  blockquote { position: relative; padding: var(--space-3) var(--space-4) var(--space-3) var(--space-8); border-radius: var(--radius-control); ${SUNKEN} color: var(--color-on-card-muted); }
  blockquote::before { content: "“" / ""; position: absolute; top: var(--space-1); left: var(--space-3); color: var(--color-accent-primary); font-size: var(--font-size-24); line-height: 1; opacity: .75; }
  blockquote :is(strong, b) { color: var(--color-on-card); }

  table { border-collapse: collapse; font: var(--font-weight-light) var(--nk-prose-table) var(--font-family-sans); }
  th, td { padding: var(--space-2) var(--space-3); border: 0 solid var(--color-divider); border-width: 0 0 var(--space-px) var(--space-px); vertical-align: top; }
  :is(th, td):first-child { border-left-width: 0; }
  tbody > :last-child > * { border-bottom-width: 0; }
  th { background: var(--color-card-surface3); font-weight: var(--font-weight-label); }
  th:not([align]) { text-align: left; }
  table:not(.nk-prose-table > table) { ${FRAME} display: block; width: fit-content; max-width: 100%; }

  /* A list of tasks. The box stands where another list has its number, so the words of both begin at the same place. It looks like a small NockerlCheckbox,
     with an edge as gray as those numbers. It is only a sign, so nobody can click on it. What is done is struck out, but never a list below it: that has boxes of its own. */
  li:has(> input[type="checkbox"], > p > input[type="checkbox"]) { list-style: none; position: relative; }
  li:has(> input:checked, > p > input:checked) { color: var(--color-on-card-muted); }
  li:has(> input:checked):not(:has(> :is(ul, ol))), li > p:has(> input:checked) { text-decoration: line-through; }
  :is(li, li > p) > input[type="checkbox"] { appearance: none; box-sizing: border-box; width: var(--nk-prose-box); height: var(--nk-prose-box); margin: 0; opacity: 1;
    position: absolute; left: calc(var(--nk-prose-beside) - var(--nk-prose-box) - var(--nk-prose-box-gap)); top: calc((var(--nk-prose-line) - var(--nk-prose-box)) / 2); border: var(--space-px) solid var(--nk-prose-point-ink); border-radius: var(--radius-track);
    background: var(--color-card-surface3); box-shadow: inset 0 var(--space-px) var(--space-0-5) color-mix(in srgb, var(--color-shadow-tint) 45%, transparent); }
  :is(li, li > p) > input:checked { border: 0; background: linear-gradient(180deg, var(--color-accent-primary-hi), var(--color-accent-primary));
    box-shadow: inset 0 var(--space-px) 0 var(--color-surface-highlight), inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-accent-primary) 68%, var(--color-shadow-tint)); }
  :is(li, li > p) > input:checked::before { content: ""; display: block; height: 100%; background: var(--color-on-accent); mask: ${CHECK} center / 75% no-repeat; }
} }
`;

/**
 * Text from a parser.
 *
 * @example
 * <NockerlProse density="compact">
 *   <Markdown components={{ table: NockerlProseTable, img: NockerlProsePicture }}>{reply}</Markdown>
 * </NockerlProse>
 */
export const NockerlProse = forwardRef<HTMLDivElement, NockerlProseProps>(function NockerlProse({ density = 'comfortable', className, ...rest }, ref) {
  const store = useMemo(createProsePicturesStore, []);
  return (
    <ProsePicturesContext.Provider value={store}>
      <div {...rest} ref={ref} className={['nk-prose', density === 'comfortable' ? '' : `nk-prose--${density}`, className].filter(Boolean).join(' ')} />
      <ComponentStyles name="prose" css={NOCKERL_PROSE_STYLES} />
    </ProsePicturesContext.Provider>
  );
});

/**
 * A table in a text. When it is wider than its place it scrolls sideways, with the keyboard, too.
 *
 * @example
 * <NockerlProseTable><tbody><tr><td>1</td></tr></tbody></NockerlProseTable>
 */
export const NockerlProseTable = forwardRef<HTMLTableElement, NockerlProseTableProps>(function NockerlProseTable({ label = 'Table', plain = false, ...rest }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const scrolls = useScrollsSideways(box);
  return (
    <div ref={box} className={plain ? 'nk-prose-table nk-prose-table--plain' : 'nk-prose-table'} {...(scrolls && { role: 'group', 'aria-label': label, tabIndex: 0 })}>
      <table {...rest} ref={ref} />
      <ComponentStyles name="prose" css={NOCKERL_PROSE_STYLES} />
    </div>
  );
});

/** CONTAINER: a text takes any elements, and other parts between them. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlProse;
