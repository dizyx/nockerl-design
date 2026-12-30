/**
 * NockerlDiff shows what has changed in a text: new lines, old lines, and the words that are different in them. It
 * stands in the same dark box as all code, with the counts in its head.
 *
 * Give it two texts, and it compares them. Or give it the lines, when somebody else has done that already, like Git.
 * Unchanged lines far from a change fold up, and a click brings them back.
 *
 * A long file costs little here, too: only what is near the screen is drawn.
 */
import { Fragment, forwardRef, memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CODE_FRAME_STYLES, CodeFrame } from '../behaviors/CodeFrame.js';
import { AFTER_SLASHES, breakable } from '../breakable.js';
import type { ComposeContract } from '../compose-contract.js';
import { halves, linesOf, MOST_LINES, numbered, rowsOf, sections, wordsOf, type Band, type NockerlDiffLine, type Row } from '../diffRows.js';
import { stemAndEnding } from '../fileName.js';
import { glued } from '../glued.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlBadge } from '../primitives/Badge.js';
import { NockerlCopyButton } from '../primitives/CopyButton.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { softInk } from '../softInk.js';
import { useUnfolds } from '../unfolds.js';
import { unseen } from '../unseen.js';
import { useNear } from '../useNear.js';
import { wide } from '../wide.js';

export type { NockerlDiffKind, NockerlDiffLine } from '../diffRows.js';

export interface NockerlDiffProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The file. Its folder is gray, and its name is not. The sign behind it copies it. */
  path?: string | undefined;
  /** A small label in the head, in any spelling. */
  language?: string | undefined;
  /** The old text, which is compared with `after`. */
  before?: string | undefined;
  /** The new text. */
  after?: string | undefined;
  /** The lines, when they were compared already. Then `before` and `after` are not needed. */
  lines?: NockerlDiffLine[] | undefined;
  /** `split` has the old text at the left and the new one at the right. Below 640 pixels it is always `unified`. */
  view?: 'unified' | 'split' | undefined;
  /** So many unchanged lines stay beside a change. When more than that are behind them, they fold up. `Infinity` folds nothing. */
  collapseContext?: number | undefined;
  /** The old and the new number in front of each line, and `@@` where a place begins. By default only in the regular size. */
  showLineNumbers?: boolean | undefined;
  /** Breaks long lines. By default only in the slim size. Turn it on in a card, because nobody should have to scroll sideways there to see what has changed. */
  wrap?: boolean | undefined;
  /** Shows only so many lines, with "Show all 214 lines" below. */
  maxLines?: number | undefined;
  /** Whether all lines are shown, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Called when somebody clicks on "Show all" or "Show less". */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Says "new file" in the head. */
  isNew?: boolean | undefined;
  /** Something else to copy than the new text. */
  copyText?: string | undefined;
  /** `slim` has no bar at the top and less space. */
  size?: 'regular' | 'slim' | undefined;
}

/** Up to here everything is drawn at once. */
const SHORT = 200;
/** A longer one is drawn in parts of so many rows, each when it comes near. */
const PART = 50;
/** From here on there is room for two halves. */
const WIDE = 640;

const SUCCESS = 'var(--color-status-success)';
const ERROR = 'var(--color-status-error)';
/** The words of a new or an old line. In the pure color they cannot be read on the wash of the line. */
const lineInk = (color: string): string => `color-mix(in srgb, ${color} 75%, var(--color-on-card))`;

const DIFF_STYLES = `
.nk-code.nk-diff { --nk-code-gutter: calc(var(--nk-code-side) + var(--nk-diff-front) * var(--nk-code-letter)); --nk-code-start: calc(var(--nk-code-gutter) + var(--nk-code-letter)); }
/* On the bar, the plain gray would be hard to read in the dark theme. */
.nk-diff__folder { color: color-mix(in srgb, var(--color-on-card) 25%, var(--color-on-card-muted)); }
.nk-diff__file { color: var(--color-on-card); }
/* The sign that copies the path is held to its last letters, so it never stands alone in a line. It makes no line higher, and a finger hits more than the sign. */
.nk-diff__last { white-space: nowrap; }
.nk-diff__path { position: relative; display: inline-block; width: calc(var(--space-5) + var(--space-0-5)); height: .7em; }
.nk-ico.nk-diff__copy { position: absolute; inset: 0 auto 0 0; margin-block: auto; }
.nk-ico.nk-diff__copy:not(.is-copied) { color: color-mix(in srgb, var(--color-on-card) 25%, var(--color-on-card-muted)); }
.nk-diff__counts { display: flex; gap: var(--space-2); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-diff__new { color: ${lineInk(SUCCESS)}; }
.nk-diff__old { color: ${lineInk(ERROR)}; }
.nk-diff__said { ${ONLY_SAID} }

/* A row has its wash over the whole width. Its number and its sign stay where they are when the code scrolls below them.
   The label of a letter that nobody sees has the ground of the box. On two washes of green, amber could not be read. */
.nk-diff .nk-code__row { --nk-unseen-ground: var(--color-canvas-alt); position: relative; background: var(--nk-code-ground); text-decoration: none; }
.nk-diff .nk-code__row::before { content: attr(data-front) / ""; display: inline-block; box-sizing: border-box; width: var(--nk-code-gutter); position: sticky; left: 0;
  margin-left: calc(-1 * var(--nk-code-start)); margin-right: var(--nk-code-letter); padding-left: var(--nk-code-side); background: var(--nk-code-ground); color: var(--color-on-card-muted); white-space: pre; }
/* A thin line between the old number and the new one. */
.nk-diff--two .nk-code__row::before { background-image: linear-gradient(var(--color-card-hairline), var(--color-card-hairline)); background-repeat: no-repeat; background-size: var(--space-px) 100%;
  background-position-x: calc(var(--nk-code-side) + (var(--nk-diff-digits) + 1) * var(--nk-code-letter)); }
/* A line that breaks goes on below its own words and not below its sign. So nobody takes a hyphen in it for the sign of the next line. */
.nk-diff.nk-code--wrap .nk-code__row::before { position: absolute; inset-block: 0; margin: 0; }
.nk-code__row--added { --nk-code-ground: color-mix(in srgb, ${SUCCESS} 14%, var(--color-canvas-alt)); --nk-diff-tone: ${SUCCESS}; color: ${lineInk(SUCCESS)}; }
.nk-code__row--removed { --nk-code-ground: color-mix(in srgb, ${ERROR} 14%, var(--color-canvas-alt)); --nk-diff-tone: ${ERROR}; color: ${lineInk(ERROR)}; }
.nk-diff :is(.nk-code__row--added, .nk-code__row--removed)::before { color: inherit; }
/* What has changed in the line stands on a stronger wash, so it needs more ink. */
.nk-diff__word { background: color-mix(in srgb, var(--nk-diff-tone) 30%, transparent); border-radius: var(--radius-track); color: ${softInk('var(--nk-diff-tone)')}; }

.nk-diff .nk-code__part:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }

/* A band goes over the whole width, also over what is only seen after scrolling. Its words stay at the left. At the top and at the end it touches the edge,
   which is a line already. */
.nk-code.nk-diff .nk-code__scroll:has(.nk-code__lines > :is(.nk-diff__band, .nk-diff__heads):first-child) { padding-top: 0; }
.nk-code.nk-diff .nk-code__scroll:has(.nk-code__lines > .nk-diff__band:last-child) { padding-bottom: 0; }
.nk-diff__band { all: unset; box-sizing: border-box; display: block; width: 100%; padding: var(--space-1) 0; border-block: var(--space-px) solid var(--color-card-hairline); user-select: none; color: var(--color-on-card-muted); background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-diff__band:first-child, .nk-diff__heads + .nk-diff__band, .nk-diff__band + .nk-diff__band { border-top: 0; }
.nk-diff__band:last-child { border-bottom: 0; }
.nk-diff__place { box-sizing: border-box; padding: var(--space-0-5) 0; color: color-mix(in srgb, var(--color-accent-primary) 85%, var(--color-on-card)); background: color-mix(in srgb, var(--color-accent-primary) 8%, transparent); font: var(--font-weight-regular) var(--font-size-10)/var(--font-line-height-20) var(--font-family-mono); }
button.nk-diff__band { cursor: pointer; transition: background-color var(--motion-duration-fast); }
button.nk-diff__band:hover { background: color-mix(in srgb, var(--color-on-card) 10%, transparent); }
button.nk-diff__band:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-diff__words { box-sizing: border-box; position: sticky; left: 0; display: flex; width: max-content; align-items: center; gap: var(--nk-code-bar); padding: 0 var(--nk-code-side); font: inherit; }
.nk-diff__more { font-family: var(--font-family-sans); font-weight: var(--font-weight-light); color: var(--color-on-card); }
.nk-diff__words svg { flex: 0 0 auto; width: var(--icon-sm); height: var(--icon-sm); }

/* Two halves. Long lines break here, because two texts that scroll sideways by themselves cannot be compared. */
.nk-diff__pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.nk-diff__pair > * + * { box-sizing: border-box; border-left: var(--space-px) solid var(--color-card-hairline); }
.nk-diff__nothing { --nk-code-ground: color-mix(in srgb, var(--color-on-card) 3%, var(--color-canvas-alt)); background: var(--nk-code-ground); }
.nk-diff__heads { color: var(--color-on-card-muted); font-size: var(--font-size-10); text-transform: uppercase; user-select: none; }
.nk-diff__heads > * { box-sizing: border-box; padding: var(--space-1) var(--nk-code-side); border-bottom: var(--space-px) solid var(--color-card-hairline); background: color-mix(in srgb, var(--color-on-card) 4%, transparent); }

@media (prefers-reduced-motion: reduce) { button.nk-diff__band { transition: none; } }
`;
export const NOCKERL_DIFF_STYLES = CODE_FRAME_STYLES + DIFF_STYLES;

/** A row, or two of them side by side. */
type Pair = [Row | undefined, Row | undefined];
type Item = Row | Pair;
const has = (item: Item, before: number): boolean => (Array.isArray(item) ? item : [item]).some((row) => row?.before === before);

const SIGN = { same: ' ', added: '+', removed: '-' };
const NOTHING: Row = { kind: 'same', text: '' };
const TAG = { same: 'span', added: 'ins', removed: 'del' } as const;
/** What is between the old number and the new one, with a thin line in the middle. */
const BETWEEN = '  ';
/** The numbers of a line and its sign, as wide as in every other row. `numbers` says how many there are in front. */
function frontOf(row: Row, numbers: number, digits: number): string {
  const shown = numbers === 2 ? [row.before, row.after] : [row.after ?? row.before];
  return `${numbers ? `${shown.map((number) => `${number ?? ''}`.padStart(digits)).join(BETWEEN)} ` : ''}${SIGN[row.kind]}`;
}

interface LineProps {
  row: Row;
  numbers: number;
  digits: number;
  /** Its words break, and a hyphen stays with what follows. */
  wrap: boolean;
  /** For the second of two halves that say the same. */
  hidden?: boolean | undefined;
}

/** One line. A screen reader says that it is new or gone, because that is what `ins` and `del` mean. */
function Line({ row, numbers, digits, wrap, hidden }: LineProps) {
  const Tag = TAG[row.kind];
  const words = wordsOf(row) ?? [{ text: row.text, changed: false }];
  const show = (text: string): ReactNode => unseen(text, (seen) => wide(seen, wrap ? glued : undefined));
  return (
    <Tag className={row.kind === 'same' ? 'nk-code__row' : `nk-code__row nk-code__row--${row.kind}`} data-front={frontOf(row, numbers, digits)} aria-hidden={hidden}>
      {words.map(({ text, changed }, i) =>
        changed ? (
          <span key={i} className="nk-diff__word">
            {show(text)}
          </span>
        ) : (
          <Fragment key={i}>{show(text)}</Fragment>
        ),
      )}
      {'\n'}
    </Tag>
  );
}

/** An old line and the new one that stands for it. An unchanged line stands on both sides, each with its own number. */
function Halves({ pair: [left, right], numbers, digits }: { pair: Pair; numbers: number; digits: number }) {
  const same = left?.kind === 'same' ? left : undefined;
  const half = (row: Row | undefined, hidden?: boolean): ReactNode => (row ? <Line row={row} numbers={numbers} digits={digits} wrap hidden={hidden} /> : <span className="nk-diff__nothing" />);
  return (
    <span className="nk-diff__pair">
      {half(same ? { kind: 'same', text: same.text, before: same.before! } : left)}
      {half(same ? { kind: 'same', text: same.text, after: same.after! } : right, same !== undefined)}
    </span>
  );
}

interface PartProps {
  items: Item[];
  numbers: number;
  digits: number;
  wrap: boolean;
  /** It belongs to a long diff. */
  long: boolean;
}

/** Some rows that follow each other. */
const Part = memo(function Part({ items, numbers, digits, wrap, long }: PartProps) {
  const box = useRef<HTMLSpanElement>(null);
  const near = useNear(box, !long);
  return (
    <span ref={box} className={near ? 'nk-code__part' : 'nk-code__part nk-code__part--plain'} style={{ '--nk-code-part': items.length } as CSSProperties}>
      {near
        ? items.map((item, i) => (Array.isArray(item) ? <Halves key={i} pair={item} numbers={numbers} digits={digits} /> : <Line key={i} row={item} numbers={numbers} digits={digits} wrap={wrap} />))
        : items.map((item) => `${(Array.isArray(item) ? (item[1] ?? item[0]) : item)!.text}\n`).join('')}
    </span>
  );
});

/** The last letters of a name, which have to stay beside what comes behind them: its ending, or only one when that is long or missing. */
function lastOf(name: string): string {
  const [stem, ending] = stemAndEnding(name);
  return ending && ending.length <= 8 ? ending : [...(ending || stem)].at(-1)!;
}

// Lucide: chevrons-down-up.
const UNFOLD = <NockerlIcon path="m7 4 5 5 5-5M7 20l5-5 5 5" />;
const count = (number: number, word: string): string => `${number.toLocaleString('en')} ${word}${number === 1 ? '' : 's'}`;

/** Where in the file the next rows are. */
const Place = ({ where }: { where: string }) => (
  <span className="nk-diff__band nk-diff__place">
    <span className="nk-diff__words">{where}</span>
  </span>
);

/** What stands between two groups of rows. When something is folded up there, the whole band opens it. */
function Bar({ words, onOpen }: { words: string; onOpen?: (() => void) | undefined }) {
  const content = (
    <span className="nk-diff__words">
      {onOpen && UNFOLD}
      <span className="nk-diff__more">{words}</span>
    </span>
  );
  return onOpen ? (
    <button type="button" className="nk-diff__band" aria-expanded={false} onClick={onOpen}>
      {content}
    </button>
  ) : (
    <span className="nk-diff__band">{content}</span>
  );
}

type Group = { band: Band } | { items: Item[] };

/** The groups in parts of so many rows, and only up to `most` rows. */
function inParts(groups: Group[], most: number): Group[] {
  const parts: Group[] = [];
  let left = most;
  for (const group of groups) {
    if (left <= 0) break;
    if ('band' in group) {
      parts.push(group);
      continue;
    }
    const items = group.items.slice(0, left);
    for (let at = 0; at < items.length; at += PART) parts.push({ items: items.slice(at, at + PART) });
    left -= items.length;
  }
  return parts;
}

/** How high a diff is with only its first rows. The bands between them are not counted, and take their room all the same. */
function rowsHigh(box: HTMLElement, most: number): number {
  const lines = box.firstElementChild as HTMLElement;
  const around = box.offsetHeight - lines.offsetHeight;
  let left = most;
  for (const part of lines.children) {
    const rows = Number((part as HTMLElement).style.getPropertyValue('--nk-code-part'));
    if (rows <= left) {
      left -= rows;
      if (left > 0 || !part.nextElementSibling) continue;
    }
    const { top, height } = part.getBoundingClientRect();
    const end = rows > left && left > 0 ? (part.children[left - 1]?.getBoundingClientRect().bottom ?? top + (height * left) / rows) : top + height;
    return end - lines.getBoundingClientRect().top + around;
  }
  return box.offsetHeight;
}

/**
 * What has changed in a text.
 *
 * @example
 * <NockerlDiff path="src/net/backoff.ts" before={old} after={now} />
 * <NockerlDiff path={input.file_path} before={input.old_string} after={input.new_string} showLineNumbers={false} wrap />
 */
export const NockerlDiff = forwardRef<HTMLDivElement, NockerlDiffProps>(function NockerlDiff(
  { path, language, before = '', after = '', lines, view = 'unified', collapseContext = 3, size = 'regular', showLineNumbers = size === 'regular', wrap = size === 'slim', maxLines, expanded, onExpandedChange, isNew = false, copyText, className, style, ...rest },
  ref,
) {
  const compared = useMemo(() => (lines ? numbered(lines) : rowsOf(before, after)), [lines, before, after]);
  const rows = useMemo(() => compared ?? linesOf(after).map((text, i): Row => ({ kind: 'same', text, after: i + 1 })), [compared, after]);
  const counts = useMemo(() => ({ added: rows.filter((row) => row.kind === 'added').length, removed: rows.filter((row) => row.kind === 'removed').length }), [rows]);

  const [ownOpen, setOwnOpen] = useState(false);
  const open = expanded ?? ownOpen;
  const { there, box: scroller } = useUnfolds<HTMLPreElement>(open, { closed: (box) => rowsHigh(box, maxLines ?? Infinity), button: (box) => box.nextElementSibling });
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const frame = scroller.current!.parentElement!;
    const look = (): void => setWide(frame.getBoundingClientRect().width >= WIDE);
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(frame);
    return () => sizes.disconnect();
  }, [scroller]);
  const split = view === 'split' && wide;

  const [opened, setOpened] = useState<number[]>([]);
  const groups = useMemo(
    () => sections(rows, { context: collapseContext, opened: new Set(opened), where: showLineNumbers && compared !== null }).map((section): Group => ('band' in section ? section : { items: split ? halves(section.rows) : section.rows })),
    [rows, collapseContext, opened, showLineNumbers, compared, split],
  );
  const length = groups.reduce((sum, group) => sum + ('items' in group ? group.items.length : 0), 0);
  const more = maxLines !== undefined && length > maxLines;
  const parts = useMemo(() => inParts(groups, more && !there ? maxLines : Infinity), [groups, more, there, maxLines]);

  // Whoever opened some lines with the keyboard goes on from there. The button is gone by then.
  const last = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (last.current === null) return;
    const at = parts.filter((part) => 'items' in part).findIndex(({ items }) => items.some((item) => has(item, last.current!)));
    const part = scroller.current!.querySelectorAll<HTMLElement>('.nk-code__part')[at];
    last.current = null;
    if (!part) return;
    part.tabIndex = -1;
    part.focus({ preventScroll: true });
  }, [parts, scroller]);

  const long = length > SHORT;
  const digits = String(rows.reduce((most, row) => Math.max(most, row.before ?? 0, row.after ?? 0), 10)).length;
  // Each half has its own, and a text that is not compared has only the new ones.
  const numbers = !showLineNumbers ? 0 : split || compared === null ? 1 : 2;
  const columns = useMemo(() => (long ? rows.reduce((most, row) => Math.max(most, row.text.length), 0) : 0), [long, rows]);

  const [folder, file] = path === undefined ? [] : [path.slice(0, path.search(/[^/\\]*$/)), path.slice(path.search(/[^/\\]*$/))];
  const end = file ? lastOf(file) : '';
  const name = path !== undefined && (
    <>
      <span className="nk-diff__folder">{breakable(folder!, AFTER_SLASHES)}</span>
      <wbr />
      <span className="nk-diff__file">
        {unseen(file!.slice(0, file!.length - end.length))}
        <span className="nk-diff__last">
          {unseen(end)}
          {path && (
            <span className="nk-diff__path">
              <NockerlCopyButton className="nk-diff__copy" size={size === 'slim' ? 24 : 28} iconSize={size === 'slim' ? 14 : 16} label="Copy the path" onCopy={() => navigator.clipboard.writeText(path)} />
            </span>
          )}
        </span>
      </span>
    </>
  );
  const changes = compared && (
    <span className="nk-diff__counts">
      <span className="nk-diff__new" aria-hidden="true">
        +{counts.added}
      </span>
      <span className="nk-diff__old" aria-hidden="true">
        -{counts.removed}
      </span>
      <span className="nk-diff__said">{`${count(counts.added, 'new line')}, ${count(counts.removed, 'old line')}`}</span>
    </span>
  );
  const fresh = isNew && <NockerlBadge label="new file" tone="neutral" variant="soft" size="sm" mono />;

  const content = parts.map((part, at) => {
    if ('items' in part) return <Part key={at} items={part.items} numbers={numbers} digits={digits} wrap={wrap} long={long} />;
    const { folded, id } = part.band;
    // Side by side, "Before" and "After" stand at the top already.
    const where = split && at === 0 ? undefined : part.band.where;
    const onOpen = (): void => {
      last.current = id!;
      setOpened([...opened, id!]);
    };
    return (
      <Fragment key={at}>
        {where && <Place where={where} />}
        {folded !== undefined && <Bar words={`Expand ${count(folded, 'unchanged line')}`} onOpen={onOpen} />}
      </Fragment>
    );
  });

  return (
    <CodeFrame
      {...rest}
      ref={ref}
      className={['nk-diff', split ? 'nk-diff--split' : '', numbers === 2 ? 'nk-diff--two' : '', split || wrap ? 'nk-code--wrap' : '', className].filter(Boolean).join(' ')}
      style={{ '--nk-diff-front': frontOf(NOTHING, numbers, digits).length, '--nk-diff-digits': digits, ...style } as CSSProperties}
      said={file ? `Changes in ${file}` : 'Changes'}
      name={name || changes}
      language={language}
      file={file}
      facts={
        <>
          {fresh}
          {name && changes}
        </>
      }
      slim={size === 'slim'}
      long={long}
      columns={columns}
      copy={() => copyText ?? (lines ? rows.filter((row) => row.kind !== 'removed').map((row) => row.text).join('\n') : after)}
      scroller={scroller}
      more={more ? (open ? 'Show less' : `Show all ${count(length, 'line')}`) : undefined}
      open={open}
      there={there}
      onToggle={() => {
        setOwnOpen(!open);
        onExpandedChange?.(!open);
      }}
    >
      {split && (
        <span className="nk-diff__pair nk-diff__heads">
          <span>Before</span>
          <span>After</span>
        </span>
      )}
      {compared === null && <Bar words={`More than ${MOST_LINES.toLocaleString('en')} lines are not compared. This is the new text.`} />}
      {compared && counts.added + counts.removed === 0 && !lines && before !== after && <Bar words="Only the line breaks are different." />}
      {content}
      <ComponentStyles name="diff" css={DIFF_STYLES} />
    </CodeFrame>
  );
});

/** LEAF: two texts are data and no part. OWNS button: a band is a row of the box, as wide as it, and no NockerlButton. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlDiff;
