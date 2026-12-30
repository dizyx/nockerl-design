/**
 * NockerlCodeBlock shows code, or what a command has printed. It is always the same dark, sunken box, with
 * a copy button at the top right that never hides.
 *
 * Nothing in it is cut off without a way to see it. A long line scrolls sideways, or breaks with `wrap`.
 * `maxLines` puts "Show all 214 lines" below, and never a second scroll bar into the page.
 *
 * It colors the words by itself, in the languages that `codeRules.ts` knows. An app can also pass colored pieces of
 * its own, as `{ text, kind }`. The six kinds are the six colors for code.
 *
 * A long file costs little, because only what is near the screen is drawn and gets its colors. The rest is there as
 * plain text, so that the search of the browser and a selection still find it.
 */
import { Fragment, forwardRef, memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CODE_FRAME_STYLES, CodeFrame } from '../behaviors/CodeFrame.js';
import { AFTER_SLASHES, breakable } from '../breakable.js';
import { addPiece, rulesFor, type CodeColors, type NockerlCodePiece } from '../codeColors.js';
import type { ComposeContract } from '../compose-contract.js';
import { glued } from '../glued.js';
import { linesHigh, useUnfolds } from '../unfolds.js';
import { unseen } from '../unseen.js';
import { useCodeColors } from '../useCodeColors.js';
import { useNear } from '../useNear.js';
import { wide } from '../wide.js';

export type { NockerlCodePiece } from '../codeColors.js';
export type { NockerlCodeKind } from '../codeRules.js';

export interface NockerlCodeBlockProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The code as a text, or in pieces that have their colors already: a list of lines, each a list of `{ text, kind }`. */
  code: string | NockerlCodePiece[][];
  /** Stands in the head: the name of the file, or a word like "Output" or "Command". */
  filename?: string | undefined;
  /** The name of the language, in any spelling. It stands in the head like a `filename`, and beside one in a small label. Its sign stands in front, when there is one. `command` gives a command its colors, and the head does not say it. */
  language?: string | undefined;
  /** Whether the words of a text get their colors. The `language` says which rules count, or the ending of the `filename`. Without rules for it, the code stays gray. */
  colors?: boolean | undefined;
  /** Numbers in front of the lines. They stay where they are when the code scrolls sideways. */
  showLineNumbers?: boolean | undefined;
  /** The number of the first line, for a part of a file. */
  firstLine?: number | undefined;
  /** The lines to point out, by the numbers that stand in front of them. */
  highlightLines?: number[] | undefined;
  /** Breaks long lines. Without it they scroll sideways. */
  wrap?: boolean | undefined;
  /** Shows only so many lines, with "Show all 214 lines" below. */
  maxLines?: number | undefined;
  /** Whether all lines are shown, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when somebody clicks on "Show all" or "Show less". */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Something else to copy than the code. */
  copyText?: string | undefined;
  /**
   * `slim` has no bar at the top and less space, for where many of them stand below each other: the input and the result of every step of a subagent.
   * `page` is a whole file. It has no bar and no edge, larger letters, and is as high as the place it stands in. It begins at the first of its `highlightLines`.
   */
  size?: 'regular' | 'slim' | 'page' | undefined;
  /** `error` is for something that went wrong. The edge is a thin red, and the name in the head is red with a sign before it. */
  tone?: 'neutral' | 'error' | undefined;
}

type Line = string | NockerlCodePiece[];

/** Up to here everything is drawn at once. */
const SHORT = 200;
/** A longer file is drawn in parts of so many lines, each when it comes near. */
const PART = 50;

const CODE_LINES_STYLES = `
.nk-code--wrap.nk-code--cut .nk-code__lines { max-height: calc(var(--nk-code-max) * var(--nk-code-line)); overflow: clip; }

.nk-code.nk-code--numbered { --nk-code-gutter: calc(var(--nk-code-digits) * var(--nk-code-letter) + 2 * var(--space-3)); --nk-code-start: calc(var(--nk-code-gutter) + var(--space-2)); }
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
`;
export const NOCKERL_CODE_BLOCK_STYLES = CODE_FRAME_STYLES + CODE_LINES_STYLES;

const textOf = (line: Line): string => (typeof line === 'string' ? line : line.map((piece) => piece.text).join(''));
const lengthOf = (line: Line): number => (typeof line === 'string' ? line.length : line.reduce((sum, { text }) => sum + text.length, 0));

function linesOf(code: string | NockerlCodePiece[][]): Line[] {
  const lines: Line[] = typeof code === 'string' ? code.split(/\r?\n/) : code;
  // A file ends with a line break, and that is not one more line.
  return lines.length > 1 && textOf(lines.at(-1)!) === '' ? lines.slice(0, -1) : lines;
}

/** A line with its colors. What has none yet stands behind them as it is. */
function inColor(line: Line, pieces: NockerlCodePiece[] = []): Line {
  if (typeof line !== 'string' || pieces.every(({ kind }) => !kind)) return line;
  const rest = line.slice(lengthOf(pieces));
  return rest ? [...pieces, { text: rest }] : pieces;
}

/**
 * Scrolls a whole file to the line that it is about, so that it stands a third of the way down. Nobody sees that, because it happens before the first picture. The
 * answer counts how often it was so. The lines around that place are on the screen then, and have to look once more whether they are.
 */
function useBegins(scroller: RefObject<HTMLElement | null>, line: number | undefined, first: number): number {
  const [moved, setMoved] = useState(0);
  useLayoutEffect(() => {
    const box = scroller.current!;
    const at = (line ?? 0) - first;
    const part = at < 0 ? undefined : box.querySelectorAll('.nk-code__part')[Math.floor(at / PART)];
    if (!part) return;
    const begin = (): void => {
      // Far away from the beginning, a part is only text yet. Then the height of a line says where it is.
      const row = part.querySelectorAll('.nk-code__row')[at % PART];
      const above = row ? 0 : (at % PART) * parseFloat(getComputedStyle(part).lineHeight);
      box.scrollTop += (row ?? part).getBoundingClientRect().top + above - box.getBoundingClientRect().top - box.clientHeight / 3;
      setMoved((times) => times + 1);
    };
    if (box.clientHeight > 0) return begin();
    // It is in something that is not shown yet, like a dialog in its first moment.
    const sizes = new ResizeObserver(() => {
      if (box.clientHeight === 0) return;
      sizes.disconnect();
      begin();
    });
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [scroller, line, first]);
  return moved;
}

/** Some lines as one text. What is gray is in one piece, also over the end of a line. */
function inOne(lines: Line[]): NockerlCodePiece[] {
  const all: NockerlCodePiece[] = [];
  for (const line of lines) {
    if (typeof line === 'string') addPiece(all, line);
    else for (const { text, kind } of line) addPiece(all, text, kind);
    addPiece(all, '\n');
  }
  return all;
}

const sameLine = (a: Line, b: Line): boolean =>
  a === b || (typeof a !== 'string' && typeof b !== 'string' && a.length === b.length && a.every(({ text, kind }, i) => text === b[i]!.text && kind === b[i]!.kind));

interface RowsProps {
  lines: Line[];
  /** The number of its first line. */
  first: number;
  numbered: boolean;
  /** The numbers of its highlighted lines, with a space between them. */
  marked: string;
  /** Its long lines break. */
  wrap: boolean;
  near: boolean;
  box: RefObject<HTMLSpanElement | null>;
}

/** Some lines in a row. While code is being written, only the ones that change are drawn again. */
const Rows = memo(
  function Rows({ lines, first, numbered, marked, wrap, near, box }: RowsProps) {
    const style = { '--nk-code-part': lines.length } as CSSProperties;
    const show = ({ text, kind }: NockerlCodePiece, key: number): ReactNode => {
      const words = unseen(text, (seen) => wide(seen, wrap ? glued : undefined));
      return kind ? <span key={key} className={`nk-code__${kind}`}>{words}</span> : <Fragment key={key}>{words}</Fragment>;
    };
    // Only a number and a wash need a row for each line.
    if (!near || (!numbered && marked === '')) {
      return (
        <span ref={box} className="nk-code__part nk-code__part--plain" style={style}>
          {near ? inOne(lines).map(show) : lines.map((line) => `${textOf(line)}\n`).join('')}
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
              {inOne([line]).map(show)}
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
    a.wrap === b.wrap &&
    a.near === b.near &&
    a.lines.length === b.lines.length &&
    a.lines.every((line, i) => sameLine(line, b.lines[i]!)),
);

interface PartProps extends Omit<RowsProps, 'near' | 'box'> {
  /** How many lines stand before it. */
  before: number;
  colored: CodeColors | undefined;
  /** It belongs to a long file. */
  long: boolean;
  /** How often the file has scrolled by itself. */
  moved: number;
}

/** They get their colors when they are near the screen. */
function Part({ lines, before, colored, long, moved, ...rest }: PartProps) {
  const box = useRef<HTMLSpanElement>(null);
  const near = useNear(box, !long, moved);
  const pieces = near && colored?.(before + lines.length);
  return <Rows {...rest} lines={pieces ? lines.map((line, i) => inColor(line, pieces[before + i])) : lines} near={near} box={box} />;
}

/**
 * Code in a box.
 *
 * @example
 * <NockerlCodeBlock filename="Output" code={output} maxLines={12} />
 * <NockerlCodeBlock filename="backoff.ts" language="TypeScript" code={code} showLineNumbers highlightLines={[4]} />
 */
export const NockerlCodeBlock = forwardRef<HTMLDivElement, NockerlCodeBlockProps>(function NockerlCodeBlock({
  code,
  filename,
  language,
  colors = true,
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
  const rules = colors && typeof code === 'string' ? rulesFor(language, filename) : undefined;
  const text = useMemo(() => (rules ? lines.join('\n') : ''), [lines, rules]);
  const colored = useCodeColors(text, rules);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = expanded ?? ownOpen;

  const { there, box: scroller } = useUnfolds<HTMLPreElement>(open, { closed: (box) => linesHigh(box, maxLines ?? Infinity, box.firstElementChild!), button: (box) => box.nextElementSibling });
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
  }, [lines, wrap, maxLines, scroller]);

  const page = size === 'page';
  const moved = useBegins(scroller, page && highlightLines.length > 0 ? Math.min(...highlightLines) : undefined, firstLine);

  const more = maxLines !== undefined && lines.length > maxLines;
  const cut = (more || tall) && !there;
  const shown = more && !there ? lines.slice(0, maxLines) : lines;
  const long = shown.length > SHORT;
  const columns = useMemo(() => (long ? lines.reduce((most, line) => Math.max(most, lengthOf(line)), 0) : 0), [long, lines]);

  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };

  const look = { wrap, cut, numbered: showLineNumbers };
  const parts = Array.from({ length: Math.ceil(shown.length / PART) }, (_, i) => {
    const before = i * PART;
    const first = firstLine + before;
    return (
      <Part
        key={i}
        lines={shown.slice(before, before + PART)}
        before={before}
        first={first}
        colored={colored}
        numbered={showLineNumbers}
        marked={highlightLines.filter((line) => line >= first && line < first + PART).join(' ')}
        long={long}
        moved={moved}
        wrap={wrap}
      />
    );
  });
  return (
    <CodeFrame
      {...rest}
      ref={ref}
      className={[...Object.entries(look).map(([name, on]) => (on ? `nk-code--${name}` : '')), className].filter(Boolean).join(' ')}
      style={{ '--nk-code-digits': Math.max(2, String(firstLine + lines.length - 1).length), '--nk-code-max': maxLines, ...style } as CSSProperties}
      said={filename || 'Code'}
      name={filename && breakable(filename, AFTER_SLASHES)}
      file={filename}
      language={language}
      slim={size === 'slim'}
      page={page}
      error={tone === 'error'}
      long={long}
      columns={columns}
      copy={() => copyText ?? lines.map(textOf).join('\n')}
      scroller={scroller}
      more={more || tall ? (open ? 'Show less' : more ? `Show all ${lines.length.toLocaleString('en')} lines` : 'Show all') : undefined}
      open={open}
      there={there}
      onToggle={toggle}
    >
      {parts}
      <ComponentStyles name="code-lines" css={CODE_LINES_STYLES} />
    </CodeFrame>
  );
});

/** LEAF: code is data and no part. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlCodeBlock;
