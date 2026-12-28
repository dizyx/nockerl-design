/**
 * NockerlCodeBlock shows code, or what a command has printed. It is always the same dark, sunken box, with
 * a copy button at the top right that never hides.
 *
 * Nothing in it is cut off without a way to see it. A long line scrolls sideways, or breaks with `wrap`.
 * `maxLines` puts "Show all 214 lines" below, and never a second scroll bar into the page.
 *
 * It brings no highlighter. The colored pieces come from one, as `{ text, kind }`, and the six kinds are
 * the six colors for code.
 *
 * A long file costs little, because only what is near the screen is drawn. The rest is there as plain text,
 * so that the search of the browser and a selection still find it.
 */
import { Fragment, forwardRef, memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { nockerlLanguageLabel } from '../languageLabel.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlLanguageBadge } from '../primitives/LanguageBadge.js';
import { useScrollsSideways } from '../scrollsSideways.js';

/** What a piece of code is. Each has a color of its own, `--color-code-keyword` and so on. */
export type NockerlCodeKind = 'keyword' | 'function' | 'string' | 'number' | 'type' | 'comment';

/** A piece of a line. Without a `kind` it has the color of the text. */
export interface NockerlCodePiece {
  text: string;
  kind?: NockerlCodeKind;
}

export interface NockerlCodeBlockProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The code as text, or in color: a list of lines, each a list of `{ text, kind }`. */
  code: string | NockerlCodePiece[][];
  /** Stands in the head: the name of the file, or a word like "Output" or "Command". */
  filename?: string;
  /** A small label in the head, in any spelling. */
  language?: string;
  /** Numbers in front of the lines. They stay where they are when the code scrolls sideways. */
  showLineNumbers?: boolean;
  /** The number of the first line, for a part of a file. */
  firstLine?: number;
  /** The lines to point out, by the numbers that stand in front of them. */
  highlightLines?: number[];
  /** Breaks long lines. Without it they scroll sideways. */
  wrap?: boolean;
  /** Shows only so many lines, with "Show all 214 lines" below. */
  maxLines?: number;
  /** Whether all lines are shown, when the caller keeps track of it. */
  expanded?: boolean;
  /** Called when somebody clicks on "Show all" or "Show less". */
  onExpandedChange?: (expanded: boolean) => void;
  /** Something else to copy than the code. */
  copyText?: string;
  /** `slim` has no bar at the top and less space, for the input and the result inside a card. */
  size?: 'regular' | 'slim';
  /** `error` draws the edge in a thin red. */
  tone?: 'neutral' | 'error';
}

type Line = string | NockerlCodePiece[];

/** Up to here everything is drawn at once. */
const SHORT = 200;
/** A longer file is drawn in parts of so many lines, each when it comes near. */
const PART = 50;

export const NOCKERL_CODE_BLOCK_STYLES = `
/* bar: the small space in the bars at the top and at the bottom. hit: how far the copy button reaches beyond its sign. */
.nk-code { --nk-code-side: var(--space-3); --nk-code-line: var(--font-line-height-20); --nk-code-ground: var(--color-canvas-alt);
  --nk-code-gutter: var(--space-0); --nk-code-start: var(--nk-code-side); --nk-code-bar: 6px; --nk-code-hit: 6px;
  position: relative; box-sizing: border-box; width: 100%; min-width: 0; overflow: clip; scroll-margin: var(--space-4);
  border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-panel);
  background: var(--nk-code-ground); color: var(--color-on-card); box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-shadow-tint) 35%, transparent);
  font: var(--font-weight-regular) var(--font-size-12)/var(--nk-code-line) var(--font-family-mono); }
.nk-code--error { border-color: color-mix(in srgb, var(--color-status-error) 45%, var(--color-card-hairline)); }

.nk-code__head { display: flex; align-items: flex-start; gap: var(--space-2); padding: var(--nk-code-bar) var(--nk-code-side); line-height: var(--font-line-height-20);
  background: var(--color-card-surface3); border-bottom: var(--space-px) solid var(--color-card-hairline); }
.nk-code__name { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.nk-code__tools { flex: 0 0 auto; display: flex; align-items: center; gap: var(--space-2); height: var(--font-line-height-20); }
/* The sign takes only its own room, and what a mouse or a finger hits is larger. */
.nk-ico.nk-code__copy { flex: 0 0 auto; margin: 0 calc(-1 * var(--nk-code-hit)); }
.nk-ico.nk-code__copy:focus-visible { outline-offset: calc(-1 * var(--space-0-5)); }
/* Without a head it stands on the code, beside the first line, and hides what runs below it. */
.nk-code__corner { position: absolute; z-index: 1; top: var(--space-1); right: calc(var(--nk-code-side) - var(--nk-code-hit)); display: flex; border-radius: var(--space-2); background: var(--nk-code-ground); }
.nk-code__corner .nk-ico.nk-code__copy { margin: 0; }

/* Two classes, and everything set back: a page often has a look of its own for pre and code. */
.nk-code .nk-code__scroll { margin: 0; padding: var(--space-2) 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; tab-size: 4;
  overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: thin; }
.nk-code__scroll:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-code .nk-code__lines { display: block; min-width: max-content; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; }
.nk-code__part { display: block; min-width: max-content; }
.nk-code__row, .nk-code__part--plain { display: block; box-sizing: border-box; padding: 0 var(--nk-code-side) 0 var(--nk-code-start); white-space: pre; }
/* Room for the button in the corner, so that the end of a line is not below it. */
.nk-code--bare :is(.nk-code__row, .nk-code__part--plain) { padding-right: var(--space-10); }
/* A part that is not on the screen is skipped. Its height is known, and so is the width: all letters are as wide as each other. */
.nk-code--long .nk-code__part { content-visibility: auto; contain-intrinsic-height: auto calc(var(--nk-code-part) * var(--nk-code-line)); }
.nk-code.nk-code--long .nk-code__lines { min-width: calc(var(--nk-code-columns) * 1ch + var(--nk-code-start) + var(--space-10)); }

.nk-code.nk-code--wrap :is(.nk-code__lines, .nk-code__part) { min-width: 0; }
.nk-code--wrap :is(.nk-code__row, .nk-code__part--plain) { white-space: pre-wrap; overflow-wrap: anywhere; }
.nk-code__glue { white-space: nowrap; }
.nk-code--wrap.nk-code--cut .nk-code__lines { max-height: calc(var(--nk-code-max) * var(--nk-code-line)); overflow: clip; }

.nk-code--numbered { --nk-code-gutter: calc(var(--nk-code-digits) * 1ch + 2 * var(--space-3)); --nk-code-start: calc(var(--nk-code-gutter) + var(--space-2)); }
/* The code runs below the numbers when it scrolls, so they have a ground of their own. */
.nk-code--numbered .nk-code__row::before { content: attr(data-line) / ""; display: inline-block; box-sizing: border-box; width: var(--nk-code-gutter);
  position: sticky; left: 0; margin: 0 var(--space-2) 0 calc(-1 * var(--nk-code-start)); padding-right: var(--space-3);
  background: var(--nk-code-ground); color: var(--color-on-card-muted); text-align: right; white-space: pre; }
.nk-code--wrap.nk-code--numbered .nk-code__row { position: relative; }
.nk-code--wrap.nk-code--numbered .nk-code__row::before { position: absolute; margin: 0; }
.nk-code__row--marked { --nk-code-ground: color-mix(in srgb, var(--color-accent-primary) 12%, var(--color-canvas-alt));
  background: linear-gradient(var(--color-accent-primary), var(--color-accent-primary)) var(--nk-code-gutter) 0 / var(--space-0-5) 100% no-repeat, var(--nk-code-ground); }

.nk-code__keyword { color: var(--color-code-keyword); }
.nk-code__function { color: var(--color-code-function); }
.nk-code__string { color: var(--color-code-string); }
.nk-code__number { color: var(--color-code-number); }
.nk-code__type { color: var(--color-code-type); }
.nk-code__comment { color: var(--color-code-comment); font-style: italic; }

.nk-code__more { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: var(--nk-code-bar); width: 100%; padding: var(--nk-code-bar) var(--nk-code-side);
  border-top: var(--space-px) solid var(--color-card-hairline); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-20) var(--font-family-sans);
  transition: background-color var(--motion-duration-fast); }
.nk-code__more:hover { background: color-mix(in srgb, var(--color-on-card) 7%, transparent); }
.nk-code__more:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); border-radius: 0 0 var(--radius-control) var(--radius-control); }
.nk-code__more svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--icon-sm); color: var(--color-on-card-muted); transition: transform var(--motion-duration-fast); }
.nk-code__more[aria-expanded="true"] svg { transform: rotate(180deg); }

.nk-code--slim { --nk-code-side: calc(var(--space-2) + var(--space-0-5)); --nk-code-line: var(--font-line-height-16); --nk-code-hit: 5px; border-radius: var(--space-2); }
.nk-code--slim .nk-code__head { padding: var(--space-1) var(--nk-code-side) 0; border-bottom: 0; background: none; color: var(--color-on-card-muted); }
.nk-code--slim .nk-code__name { font-family: var(--font-family-sans); font-weight: var(--font-weight-light); }
.nk-code.nk-code--slim .nk-code__head + .nk-code__scroll { padding-top: var(--space-0-5); }
.nk-code--slim .nk-code__corner { color: var(--color-on-card-muted); }
.nk-code--slim .nk-code__more { padding-block: var(--space-1); }

@media (prefers-reduced-motion: reduce) { .nk-code__more, .nk-code__more svg { transition: none; } }
`;

const textOf = (line: Line): string => (typeof line === 'string' ? line : line.map((piece) => piece.text).join(''));
const longest = (lines: Line[]): number =>
  lines.reduce((most, line) => Math.max(most, typeof line === 'string' ? line.length : line.reduce((sum, { text }) => sum + text.length, 0)), 0);

function linesOf(code: string | NockerlCodePiece[][]): Line[] {
  const lines: Line[] = typeof code === 'string' ? code.split(/\r?\n/) : code;
  // A file ends with a line break, and that is not one more line.
  return lines.length > 1 && textOf(lines.at(-1)!) === '' ? lines.slice(0, -1) : lines;
}

/** A browser breaks after a hyphen, so `--tests` could end one row as `--` and begin the next as `tests`. This keeps each hyphen with what follows. */
const glued = (text: string): ReactNode =>
  text.split(/(-{1,3}[^\s-])/u).map((part, i) =>
    i % 2 ? (
      <span key={i} className="nk-code__glue">
        {part}
      </span>
    ) : (
      part
    ),
  );

const sameLine = (a: Line, b: Line): boolean =>
  a === b || (typeof a !== 'string' && typeof b !== 'string' && a.length === b.length && a.every(({ text, kind }, i) => text === b[i]!.text && kind === b[i]!.kind));

interface PartProps {
  lines: Line[];
  /** The number of its first line. */
  first: number;
  numbered: boolean;
  /** The numbers of its highlighted lines, with a space between them. */
  marked: string;
  /** It belongs to a long file. */
  long: boolean;
  /** Its long lines break. */
  wrap: boolean;
}

/** Some lines in a row. While code is being written, only the part that grows is drawn again. */
const Part = memo(
  function Part({ lines, first, numbered, marked, long, wrap }: PartProps) {
    const box = useRef<HTMLSpanElement>(null);
    const [near, setNear] = useState(!long);
    useLayoutEffect(() => {
      const part = box.current!;
      if (near) return;
      // What is on the screen already is drawn before anybody sees the page. Of everything else, the browser says when it
      // starts to draw it.
      const { top, bottom } = part.getBoundingClientRect();
      if ((bottom > 0 && top < innerHeight) || !('oncontentvisibilityautostatechange' in part)) return setNear(true);
      const onChange = (event: Event): void => setNear(!(event as ContentVisibilityAutoStateChangeEvent).skipped);
      part.addEventListener('contentvisibilityautostatechange', onChange);
      return () => part.removeEventListener('contentvisibilityautostatechange', onChange);
    }, [near]);

    const style = { '--nk-code-part': lines.length } as CSSProperties;
    const show = wrap && near ? glued : (text: string) => text;
    // Text without colors, numbers and washes needs no rows, however near it is.
    if (!near || (!numbered && marked === '' && lines.every((line) => typeof line === 'string'))) {
      return (
        <span ref={box} className="nk-code__part nk-code__part--plain" style={style}>
          {show(lines.map((line) => `${textOf(line)}\n`).join(''))}
        </span>
      );
    }
    const marks = marked.split(' ');
    return (
      <span ref={box} className="nk-code__part" style={style}>
        {lines.map((line, i) => {
          const number = String(first + i);
          return (
            <span key={i} className={marks.includes(number) ? 'nk-code__row nk-code__row--marked' : 'nk-code__row'} data-line={numbered ? number : undefined}>
              {typeof line === 'string'
                ? show(line)
                : line.map(({ text, kind }, k) => (
                    <Fragment key={k}>{kind ? <span className={`nk-code__${kind}`}>{show(text)}</span> : show(text)}</Fragment>
                  ))}
              {'\n'}
            </span>
          );
        })}
      </span>
    );
  },
  (a, b) =>
    a.first === b.first &&
    a.numbered === b.numbered &&
    a.marked === b.marked &&
    a.long === b.long &&
    a.wrap === b.wrap &&
    a.lines.length === b.lines.length &&
    a.lines.every((line, i) => sameLine(line, b.lines[i]!)),
);

/**
 * Code in a box.
 *
 * @example
 * <NockerlCodeBlock filename="Output" code={output} maxLines={12} />
 * <NockerlCodeBlock filename="backoff.ts" language="TypeScript" code={highlighted} showLineNumbers highlightLines={[4]} />
 */
export const NockerlCodeBlock = forwardRef<HTMLDivElement, NockerlCodeBlockProps>(function NockerlCodeBlock({
  code,
  filename,
  language,
  showLineNumbers = false,
  firstLine = 1,
  highlightLines = [],
  wrap = false,
  maxLines,
  expanded,
  onExpandedChange,
  copyText,
  size = 'regular',
  tone = 'neutral',
  className,
  style,
  ...rest
}, ref) {
  const lines = useMemo(() => linesOf(code), [code]);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = expanded ?? ownOpen;

  const scroller = useRef<HTMLPreElement>(null);
  const scrolls = useScrollsSideways(scroller);
  // Only the browser knows how many rows a line takes when it breaks.
  const [tall, setTall] = useState(false);
  useLayoutEffect(() => {
    if (!wrap || maxLines === undefined) return setTall(false);
    const content = scroller.current!.firstElementChild!;
    const look = (): void => setTall(content.scrollHeight > maxLines * parseFloat(getComputedStyle(content).lineHeight));
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(content);
    return () => sizes.disconnect();
  }, [lines, wrap, maxLines]);

  const more = maxLines !== undefined && lines.length > maxLines;
  const cut = (more || tall) && !open;
  const shown = more && !open ? lines.slice(0, maxLines) : lines;
  const long = shown.length > SHORT;
  const columns = useMemo(() => (long ? longest(lines) : 0), [long, lines]);

  // Closed again, the box is much shorter, and somebody at its end would be somewhere far below it.
  const closedByHand = useRef(false);
  useLayoutEffect(() => {
    if (closedByHand.current && !open) scroller.current!.parentElement!.scrollIntoView({ block: 'nearest' });
    closedByHand.current = false;
  }, [open]);
  const toggle = (): void => {
    closedByHand.current = open;
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };

  const label = nockerlLanguageLabel(language);
  const head = Boolean(filename) || label !== null;
  const slim = size === 'slim';
  const copy = (
    <NockerlCopyButton
      className="nk-code__copy"
      size={slim ? 24 : 28}
      iconSize={slim ? 14 : 16}
      label="Copy code"
      onCopy={() => navigator.clipboard.writeText(copyText ?? lines.map(textOf).join('\n'))}
    />
  );

  const look = { slim, wrap, cut, long, error: tone === 'error', bare: !head, numbered: showLineNumbers };
  const parts = Array.from({ length: Math.ceil(shown.length / PART) }, (_, i) => {
    const first = firstLine + i * PART;
    return (
      <Part
        key={i}
        lines={shown.slice(i * PART, (i + 1) * PART)}
        first={first}
        numbered={showLineNumbers}
        marked={highlightLines.filter((line) => line >= first && line < first + PART).join(' ')}
        long={long}
        wrap={wrap}
      />
    );
  });
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-code', ...Object.entries(look).map(([name, on]) => (on ? `nk-code--${name}` : '')), className].filter(Boolean).join(' ')}
      style={{ '--nk-code-digits': Math.max(2, String(firstLine + lines.length - 1).length), '--nk-code-max': maxLines, ...style } as CSSProperties}
    >
      {head ? (
        <div className="nk-code__head">
          <span className="nk-code__name">
            {/* A long path breaks after a slash, where there is one. */}
            {filename?.split(/(?<=[/\\])/).map((part, i) => (
              <Fragment key={i}>
                <wbr />
                {part}
              </Fragment>
            ))}
          </span>
          <span className="nk-code__tools">
            <NockerlLanguageBadge language={label} />
            {copy}
          </span>
        </div>
      ) : (
        <span className="nk-code__corner">{copy}</span>
      )}
      <pre
        ref={scroller}
        className="nk-code__scroll"
        role="group"
        aria-label={`${filename || 'Code'}${tone === 'error' ? ', error' : ''}`}
        tabIndex={scrolls ? 0 : undefined}
      >
        <code className="nk-code__lines" style={{ '--nk-code-columns': columns } as CSSProperties}>
          {parts}
        </code>
      </pre>
      {(more || tall) && (
        <button type="button" className="nk-code__more" aria-expanded={open} onClick={toggle}>
          {open ? 'Show less' : more ? `Show all ${lines.length.toLocaleString('en')} lines` : 'Show all'}
          <NockerlIcon name="chevronDown" />
        </button>
      )}
      <ComponentStyles name="code-block" css={NOCKERL_CODE_BLOCK_STYLES} />
    </div>
  );
});

/** LEAF: code is data and no part. OWNS button: "Show all" is a row of the box, as wide as it, and no
 *  NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlCodeBlock;
