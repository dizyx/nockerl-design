/**
 * NockerlWidgetRows is a short list in a card: a sign, a name, and what stands at its end. For who works, for what waits, for services, keys and pull requests.
 *
 * The rows share the height of their card. Are there more than have room, the last line says how many, so none is ever cut off. In a tall card with fewer than five,
 * they begin at the top. In a card that somebody has made larger, all of them are there, with a thin line between them, and the card scrolls.
 *
 * In a large card, a row with `details` or an `action` ends in a small gray arrow and opens in place with a tap, one at a time, while a graph above the list makes room.
 *
 * A state has one color and one sign, and where it stands depends on the row: a row without a sign of its own begins with it, one with a sign ends with it, and one
 * that has both takes its color.
 */
import { forwardRef, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { MORE_STYLES, moreSaid } from '../moreRows.js';
import { ONLY_SAID } from '../onlySaid.js';
import { leadsOutside, OUTSIDE_SIGN, OUTSIDE_WORDS, usePageAddress } from '../primitives/goesOut.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { Mountains } from '../primitives/Mountains.js';
import { NOCKERL_PEAK_CHART_STYLES } from '../primitives/PeakChart.js';
import { StateSign, stateWords } from '../primitives/StateSign.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { useUnfolds } from '../unfolds.js';
import { inLarge, sharesHeight, useCardRoom } from '../useCardRoom.js';
import type { NockerlWidgetState } from '../widget.js';
import { RowOpens, WidgetShape } from '../widgetSize.js';
import { Opens } from './Opens.js';
import {
  scrollOpenRowIntoView,
  useRowRuns,
  WIDGET_ROW_PANEL_STYLES,
  WidgetRowPanel,
  type NockerlWidgetRowAction,
  type NockerlWidgetRowActionState,
  type NockerlWidgetRowDetail,
} from './WidgetRowPanel.js';

export type { NockerlWidgetRowAction, NockerlWidgetRowActionState, NockerlWidgetRowDetail };

/** One row of a `NockerlWidgetRows`. */
export interface NockerlWidgetRow {
  /** What it is, different from all others. */
  id: string;
  /** What stands in front of it: a `NockerlProductMark` that is 22 large, two or three letters, or an icon. Without it, the row begins with the sign of its `state`. */
  sign?: ReactNode;
  /** What it is called. A long name ends with three dots. */
  name: string;
  /** A second line below the name, small and gray: where it belongs, or when it was. */
  says?: string | undefined;
  /** What stands at its end, small and gray, such as "4 min". */
  end?: string | undefined;
  /** How it is doing: `done` has a gray check, `runs` a cyan ring, `waits` a yellow hand, and `failed` a red x. */
  state?: NockerlWidgetState | undefined;
  /**
   * Small mountains, one for each number, from left to right. Behind a sign they take the place of the words, and only a screen reader hears the name. Without a sign
   * they stand below the name.
   */
  values?: readonly number[] | undefined;
  /** Makes the row a link. With `onOpen`, a plain click calls that, and any other one is for the browser. With `null` it leads nowhere, also when all others are buttons. */
  href?: string | null | undefined;
  /**
   * It leads to another website: the name gets a small sign behind it, and a click opens a tab of its own. Left out, a full
   * `http:`, `https:` or `//` address of another origin does this by itself. Without an `href` it draws nothing.
   */
  external?: boolean | undefined;
  /** Pairs of a value and its name shown when the row opens in a large card. Ignored in smaller cards. */
  details?: readonly NockerlWidgetRowDetail[] | undefined;
  /** One button shown below the pairs when the row opens in a large card. Ignored in smaller cards. */
  action?: NockerlWidgetRowAction | undefined;
}

export interface NockerlWidgetRowsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The rows, from the top to the bottom: `{ id, sign, name, says, end, state, values, href, external, details, action }`. */
  rows: readonly NockerlWidgetRow[];
  /** With 2, a name may take two lines. */
  lines?: 1 | 2 | undefined;
  /** How many there are besides these. The last line counts them with the ones that have no room. */
  more?: number | undefined;
  /** Makes every row a button, and is called with the `id` of the one that somebody has clicked on. Rows that open in place do not call this. */
  onOpen?: ((id: string) => void) | undefined;
  /** Controlled `id` of the row that is open in a large card, or `null` when all are closed. */
  open?: string | null | undefined;
  /** The `id` of the row that starts open when uncontrolled. */
  defaultOpen?: string | null | undefined;
  /** Called with the `id` of the row that opened, or `null` when it closed. */
  onOpenChange?: ((id: string | null) => void) | undefined;
  /** What a screen reader calls the list, such as "Who works right now". */
  ariaLabel?: string | undefined;
}

export const NOCKERL_WIDGET_ROWS_STYLES = `
.nk-wr { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; padding-top: calc(var(--space-1) + var(--space-0-5)); color: var(--color-on-card);
  font: var(--type-body-medium-font-weight) var(--type-body-medium-font-size)/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
${sharesHeight('.nk-wr__rows', '.nk-wr__row')}
.nk-wr__row { all: unset; box-sizing: border-box; position: relative; isolation: isolate; display: grid; grid-auto-flow: column; grid-template-columns: minmax(0, 1fr); grid-auto-columns: fit-content(50%); column-gap: calc(var(--space-2) + var(--space-0-5));
  align-content: center; align-items: center; min-width: 0; }
.nk-wr__row--signed { grid-template-columns: var(--space-6) minmax(0, 1fr); }
/* With a second line below a name, or with mountains, everything is a little further apart. */
.nk-wr--wide .nk-wr__row { column-gap: var(--space-3); }
/* Four letters are cut off at their end, and never lie on the name. */
.nk-wr__sign { display: grid; align-items: center; justify-content: safe center; overflow: hidden; min-width: 0; min-height: calc(var(--space-5) + var(--space-0-5)); color: var(--color-on-card-muted); white-space: nowrap; }
.nk-wr__sign > svg:not(.nk-mark, .nk-ts) { display: block; width: var(--icon-lg); height: var(--icon-lg); stroke-width: 1.5; }
.nk-wr__words { display: grid; min-width: 0; }
.nk-wr__name, .nk-wr__says { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A name that leads out has the small sign behind it. The name gives way first, and the sign is never cut off. */
.nk-wr__line { display: flex; align-items: center; min-width: 0; }
.nk-wr__out { flex: none; display: inline-flex; margin-inline-start: calc(var(--space-2) - var(--space-px)); color: var(--color-on-card-muted); }
.nk-wr__out svg { display: block; width: var(--icon-sm); height: var(--icon-sm); stroke-width: 1.6; }
.nk-wr__says { color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); }
.nk-wr__end { display: flex; align-items: center; gap: var(--space-1); min-width: 0; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); white-space: nowrap; }
.nk-wr__end > :last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-wr--two .nk-wr__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: calc(var(--font-line-height-16) + var(--space-0-5)); white-space: normal; overflow-wrap: anywhere; }
.nk-wr__name--failed { color: var(--color-on-card-error); }
${stateWords('.nk-wr__tint.nk-wr__tint')}
/* The icon beside such words has the color of the signs. */
.nk-wr__sign.nk-wr__tint--waits { color: var(--color-status-warning); }
.nk-wr__sign.nk-wr__tint--failed { color: var(--color-status-error); }
.nk-wr__said { ${ONLY_SAID} }
/* Mountains share the height, too, and it is theirs. So there is a fixed room between them, and none above the first one. */
.nk-wr--values { padding-top: var(--space-2); }
.nk-wr--values > .nk-wr__rows { margin-block: calc(-1 * var(--space-1) - var(--space-0-5)); }
.nk-wr--values > .nk-wr__rows::before, .nk-wr--values > .nk-wr__rows::after { display: none; }
.nk-wr--values > .nk-wr__rows > li { flex: 1 0 auto; max-height: calc(var(--space-16) + var(--space-3)); }
.nk-wr--values > .nk-wr__rows > .nk-wr__below { max-height: calc(var(--space-16) + var(--space-8)); }
.nk-wr--values > .nk-wr__rows > .nk-others { box-sizing: border-box; flex: none; padding-bottom: calc(var(--space-1) + var(--space-0-5)); }
.nk-wr--values > .nk-wr__rows > li > .nk-wr__row { grid-template-rows: minmax(var(--space-6), 1fr); align-content: stretch; align-items: end; padding-block: calc(var(--space-1) + var(--space-0-5)); }
.nk-wr--values > .nk-wr__rows > .nk-wr__below > .nk-wr__row { grid-auto-flow: row; grid-template: auto minmax(var(--space-5), 1fr) / minmax(0, 1fr) fit-content(50%); align-items: baseline; column-gap: var(--space-2); }
.nk-wr--expandable.nk-wr--values > .nk-wr__rows > .nk-wr__below > .nk-wr__row { grid-template-columns: minmax(0, 1fr) fit-content(50%) auto; }
.nk-wr__values { position: relative; align-self: stretch; min-width: 0; }
.nk-wr__values > .nk-pkc { position: absolute; inset: 0; }
.nk-wr__below .nk-wr__values, .nk-wr__below .nk-wr__words:nth-last-child(2) { grid-column: 1 / -1; }
.nk-wr__below .nk-state { --nk-state: var(--icon-sm); }
/* In a large card there is more room, also for what stands at the end. */
${inLarge('.nk-wr--large', '.nk-wr__rows', '.nk-wr__row')}
.nk-wr--large > .nk-wr__rows > li + li { box-sizing: border-box; border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-wr--large .nk-wr__end { font-size: inherit; line-height: inherit; font-weight: inherit; }
.nk-wr--large.nk-wr--values > .nk-wr__rows > li { min-height: calc(var(--space-12) + var(--space-0-5)); }
.nk-wr--large.nk-wr--values { --nk-wr-most: calc(var(--space-16) + var(--space-3) + var(--space-px)); max-height: calc(var(--nk-rows) * var(--nk-wr-most) - var(--space-3)); }
.nk-wr--large.nk-wr--values:has(> .nk-wr__rows > .nk-wr__below) { --nk-wr-most: calc(var(--space-16) + var(--space-8) + var(--space-px)); }
${WIDGET_ROW_PANEL_STYLES}
/* As a button, a row has all of the room up to the next one. Its ground is a little wider than its words. */
:is(a, button).nk-wr__row { cursor: pointer; }
:is(a, button).nk-wr__row::before { content: ""; position: absolute; z-index: -1; inset: 0 calc(-1 * var(--space-2)); border-radius: var(--radius-small); transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { :is(a, button).nk-wr__row:hover::before { background: ${UNDER_THE_MOUSE}; } }
:is(a, button).nk-wr__row:active::before { background: ${PRESSED}; }
:is(a, button).nk-wr__row:focus-visible::before { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
${MORE_STYLES}
@media (prefers-reduced-motion: reduce) { :is(a, button).nk-wr__row::before, .nk-wr__chev svg { transition: none; } }
`;

const hasMore = (row: NockerlWidgetRow): boolean => (row.details?.length ?? 0) > 0 || row.action !== undefined;

/** What only a screen reader says, behind a short pause. */
const Said = ({ children }: { children?: ReactNode }) => <span className="nk-wr__said">, {children}</span>;

/** What the mountains show, in words. All of the numbers would be too much to listen to. */
const inWords = (values: readonly number[]): string => {
  const [least, most, last] = [Math.min(...values), Math.max(...values), values.at(-1)!].map((value) => value.toLocaleString('en'));
  return least === most ? `always ${last}` : `between ${least} and ${most}, ${last} at the end`;
};

/** One mountain alone has no distance to the next one, and none at all has no line. */
const enough = (values: readonly number[]): readonly number[] => (values.length > 1 ? values : [0, 0, ...values].slice(-2));

interface RowProps {
  row: NockerlWidgetRow;
  page: string;
  onOpen?: ((id: string) => void) | undefined;
  canExpand: boolean;
  reserveChevron: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onProgress: (id: string, at: number) => void;
  runState?: NockerlWidgetRowActionState | undefined;
  runResult?: string | undefined;
  onRun?: (() => void) | undefined;
  itemClass?: string | undefined;
  away: boolean;
}

function RowItem({ row, page, onOpen, canExpand, reserveChevron, isOpen, onToggle, onProgress, runState, runResult, onRun, itemClass, away }: RowProps) {
  const { id, sign, name, says, end, state, values, href, external, details, action } = row;
  const itemRef = useRef<HTMLLIElement>(null);
  const saysRef = useRef<HTMLSpanElement>(null);
  const saysHigh = useRef(0);
  const panelId = useId();

  const { there, box } = useUnfolds<HTMLDivElement>(canExpand && isOpen, {
    can: canExpand,
    closed: (panel) => {
      if (!says || values) return 0;
      if (saysHigh.current > 0) return saysHigh.current;
      // Mounted open from the start: derive the single-line height of `says` from the rendered font size.
      const base = parseFloat(getComputedStyle(panel).fontSize) || 14;
      return base * (16 / 14);
    },
    along: (panel, at) => {
      const part = at === undefined ? (isOpen ? 1 : 0) : at;
      onProgress(id, part);
      const inner = panel.firstElementChild as HTMLElement | null;
      if (inner) {
        if (at === undefined) inner.style.removeProperty('opacity');
        else inner.style.opacity = `${Math.min(1, at * 2.5)}`;
      }
      if (isOpen) scrollOpenRowIntoView(itemRef.current);
    },
  });

  // Keep `says` and `end` away while the panel is open or closing so the total row height never jumps.
  const hidesSummary = canExpand && there;

  useLayoutEffect(() => {
    if (!hidesSummary && saysRef.current) {
      const h = saysRef.current.getBoundingClientRect().height;
      if (h > 0) saysHigh.current = h;
    }
  });

  const mountedOpen = useRef(canExpand && isOpen);
  useLayoutEffect(() => {
    if (mountedOpen.current) onProgress(id, 1);
    // Only on initial mount when starting already open (e.g. defaultOpen); transitions go through useUnfolds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (mountedOpen.current) scrollOpenRowIntoView(itemRef.current);
  }, []);

  useLayoutEffect(() => {
    if (!canExpand || !there) onProgress(id, 0);
  }, [canExpand, there, id, onProgress]);

  useEffect(() => () => onProgress(id, 0), [id, onProgress]);

  const isSigned = Boolean(sign);
  const isBelow = values && !isSigned;
  // A row that opens in place leads nowhere else, also when the others do.
  const goesOut = !canExpand && typeof href === 'string' && (external ?? leadsOutside(href, page));
  // With a sign and something at the end, both take the color. With only one of them, the sign of the state has the other place. Above mountains it has none of its
  // own, so there it stands in front of what is at the end.
  const its = state && <StateSign state={state} />;
  const first = isSigned ? sign : !isBelow && its;
  const shownEnd = hidesSummary ? undefined : end;
  const shownSays = hidesSummary ? undefined : says;
  const atEnd = hidesSummary ? undefined : (isSigned && !end) || isBelow ? its : undefined;
  const tint = state && shownEnd && (isSigned || isBelow) ? `nk-wr__tint nk-wr__tint--${state}` : '';

  const nameSaid = (
    <>
      {name}
      {state && <Said>{state}</Said>}
    </>
  );
  const theName = <span className={!isSigned && state === 'failed' ? 'nk-wr__name nk-wr__name--failed' : 'nk-wr__name'}>{nameSaid}</span>;
  const all = (
    <>
      {first && (
        <span className={`nk-wr__sign ${tint}`} aria-hidden="true">
          {first}
        </span>
      )}
      {values && isSigned ? (
        // Behind mountains the name is only said, so the small sign has nothing to stand behind.
        <span className="nk-wr__said">{nameSaid}</span>
      ) : (
        <span className="nk-wr__words">
          {goesOut ? (
            <span className="nk-wr__line">
              {theName}
              <span className="nk-wr__out" aria-hidden="true">
                {OUTSIDE_SIGN}
              </span>
            </span>
          ) : (
            theName
          )}
          {shownSays && !values && (
            <span ref={saysRef} className="nk-wr__says">
              <Said />
              {shownSays}
            </span>
          )}
        </span>
      )}
      {values && !isBelow && <Range values={values} />}
      {(atEnd || shownEnd) && (
        <span className={`nk-wr__end ${tint}`}>
          {shownEnd && <Said />}
          {atEnd}
          {shownEnd && <span>{shownEnd}</span>}
        </span>
      )}
      {reserveChevron && (
        <span className="nk-wr__chev" aria-hidden="true">
          {canExpand && <NockerlIcon name="chevronDown" strokeWidth={1.5} />}
        </span>
      )}
      {isBelow && <Range values={values} />}
      {goesOut && <span className="nk-wr__said">{OUTSIDE_WORDS}</span>}
    </>
  );
  const rowClass = `nk-wr__row${first ? ' nk-wr__row--signed' : ''}`;
  const liClass = [itemClass, canExpand && 'nk-wr__item'].filter(Boolean).join(' ') || undefined;
  return (
    <li ref={itemRef} className={liClass} data-row={name} data-away={away ? '' : undefined} data-open={canExpand && isOpen ? '' : undefined}>
      {canExpand ? (
        <button type="button" className={rowClass} aria-expanded={isOpen} aria-controls={there ? panelId : undefined} onClick={onToggle}>
          {all}
        </button>
      ) : (
        <Opens id={id} href={href} external={goesOut} onOpen={onOpen} className={rowClass}>
          {all}
        </Opens>
      )}
      {canExpand && there && (
        <div ref={box} id={panelId} className="nk-wr__panel" inert={!isOpen}>
          <WidgetRowPanel details={details} action={action} runState={runState} runResult={runResult} onRun={onRun} />
        </div>
      )}
    </li>
  );
}

const Range = ({ values }: { values: readonly number[] }) => (
  <span className="nk-wr__values">
    {values.length > 0 && <Said>{inWords(values)}</Said>}
    <Mountains aria-hidden="true" height="fill" isSmall peaks={enough(values).map((value, i) => ({ id: `${i}`, label: '', value }))} written={() => ''} said={() => ''} />
  </span>
);

/**
 * A short list in a card.
 *
 * @example
 * <NockerlWidgetRows ariaLabel="Services" rows={[{ id: 'web', name: 'Website', state: 'done', end: '5 hours' }, { id: 'mail', name: 'Mail', state: 'failed', end: '4 min' }]} />
 */
export const NockerlWidgetRows = forwardRef<HTMLDivElement, NockerlWidgetRowsProps>(function NockerlWidgetRows(
  { rows, lines = 1, more = 0, onOpen, open: controlledOpen, defaultOpen = null, onOpenChange, ariaLabel, className, style, ...rest },
  ref,
) {
  const page = usePageAddress();
  const shape = useContext(WidgetShape);
  const onRowOpen = useContext(RowOpens);
  const { list, drawn, shown, isFew, isLarge } = useCardRoom<HTMLUListElement>(rows.length, { hasMore: more > 0 });
  const canExpandRows = isLarge && (shape === undefined || shape === 'large');
  const hasExpandable = canExpandRows && rows.some(hasMore);
  const hasValues = rows.some(({ values }) => values);
  const isWide = hasValues || rows.some(({ says }) => says);

  const [internalOpen, setInternalOpen] = useState<string | null>(defaultOpen);
  const wasExpandable = useRef(canExpandRows);
  useEffect(() => {
    if (wasExpandable.current && !canExpandRows) setInternalOpen(null);
    wasExpandable.current = canExpandRows;
  }, [canExpandRows]);

  const rawOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const openId = canExpandRows && rawOpen !== null && rows.some((row) => row.id === rawOpen && hasMore(row)) ? rawOpen : null;
  const openRef = useRef(openId);
  openRef.current = openId;

  const toggle = useCallback(
    (id: string) => {
      const next = openRef.current === id ? null : id;
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );

  const { closedNotice, triggerRun, stateOfRow } = useRowRuns(rows, openRef);

  const progressMap = useRef(new Map<string, number>());
  const onProgress = useCallback(
    (id: string, at: number) => {
      if (at > 0) progressMap.current.set(id, at);
      else progressMap.current.delete(id);
      let sum = 0;
      for (const value of progressMap.current.values()) sum += value;
      onRowOpen?.(Math.min(1, sum));
    },
    [onRowOpen],
  );
  useEffect(() => () => onRowOpen?.(0), [onRowOpen]);

  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-wr', lines === 2 && 'nk-wr--two', isWide && 'nk-wr--wide', hasValues && 'nk-wr--values', isLarge && 'nk-wr--large', hasExpandable && 'nk-wr--expandable', className].filter(Boolean).join(' ')}
      style={{ ...(isLarge && { '--nk-rows': rows.length + (more > 0 ? (hasValues ? 0.5 : 0.8) : 0) }), ...style } as CSSProperties}
    >
      <ul ref={list} className="nk-wr__rows" role="list" aria-label={ariaLabel} data-few={isFew && !hasValues ? '' : undefined}>
        {rows.slice(0, drawn).map((row, i) => {
          const rowExpands = canExpandRows && hasMore(row);
          const { runState, runResult } = stateOfRow(row);
          return (
            <RowItem
              key={row.id}
              row={row}
              page={page}
              onOpen={onOpen}
              canExpand={rowExpands}
              reserveChevron={hasExpandable}
              isOpen={rowExpands && openId === row.id}
              onToggle={() => toggle(row.id)}
              onProgress={onProgress}
              runState={runState}
              runResult={runResult}
              onRun={() => triggerRun(row.id)}
              itemClass={row.values && !row.sign ? 'nk-wr__below' : undefined}
              away={i >= shown}
            />
          );
        })}
        {moreSaid(rows.length - shown + more)}
      </ul>
      {hasExpandable && (
        <span className="nk-wr__said" role="status" aria-live="polite" aria-atomic="true">
          {closedNotice}
        </span>
      )}
      {hasValues && <ComponentStyles name="peak-chart" css={NOCKERL_PEAK_CHART_STYLES} />}
      <ComponentStyles name="widget-rows" css={NOCKERL_WIDGET_ROWS_STYLES} />
    </div>
  );
});

/** LEAF: signs, words, and optional in-place details. OWNS button for rows that open in place. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlWidgetRows;
