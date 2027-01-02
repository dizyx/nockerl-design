/**
 * NockerlWidgetTable is a small table in a card: a name at the left, and a few values at the right. For servers, domains and versions. For many rows, for a head with
 * words and for sorting there is NockerlTable.
 *
 * Its head has only signs, and a screen reader hears what they mean. The rows share the height of the card. Are there more than have room, the last line says how many.
 * In a card that somebody has made larger, all of them are there, and the card scrolls. No value has a color, unless something waits or has failed.
 */
import { forwardRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { moreWords } from '../moreRows.js';
import { ONLY_SAID } from '../onlySaid.js';
import { leadsOutside, OUTSIDE_SIGN, OUTSIDE_WORDS, usePageAddress } from '../primitives/goesOut.js';
import { StateSign, stateWords } from '../primitives/StateSign.js';
import { PRESSED, UNDER_THE_MOUSE } from '../underTheMouse.js';
import { highInLarge, useCardRoom } from '../useCardRoom.js';
import type { NockerlWidgetState } from '../widget.js';
import { Opens } from './Opens.js';

/** One column of a `NockerlWidgetTable`, behind the one with the names. */
export interface NockerlWidgetColumn {
  /** An icon, 16 large. Without it, the `label` stands there. */
  sign?: ReactNode;
  /** What it means. A screen reader hears it. */
  label: string;
}

/** What stands in a cell: a text, or a state with or without one. */
export type NockerlWidgetValue = string | { text?: string | undefined; state: NockerlWidgetState };

/** One row of a `NockerlWidgetTable`. */
export interface NockerlWidgetTableRow {
  /** What it is, different from all others. */
  id: string;
  /** What it is called. A long name ends with three dots. */
  name: string;
  /** A second line below the name, small and gray. Only a card that is large has room for it. */
  says?: string | undefined;
  /** What stands behind the name, from left to right: `'41 %'`, or `{ text: '9 days', state: 'waits' }` with the sign of its state. */
  values: readonly NockerlWidgetValue[];
  /** Makes the row a link. With `onOpen`, a plain click calls that, and any other one is for the browser. With `null` it leads nowhere, also when all others are buttons. */
  href?: string | null | undefined;
  /**
   * It leads to another website: the name gets a small sign behind it, and a click opens a tab of its own. Left out, a full
   * `http:`, `https:` or `//` address of another origin does this by itself. Without an `href` it draws nothing.
   */
  external?: boolean | undefined;
}

export interface NockerlWidgetTableProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The head: one sign above each column of values. Without it, there is none. */
  columns?: readonly NockerlWidgetColumn[] | undefined;
  /** The rows, from the top to the bottom: `{ id, name, says, values, href, external }`. */
  rows: readonly NockerlWidgetTableRow[];
  /** How many there are besides these. The last line counts them with the ones that have no room. */
  more?: number | undefined;
  /** Makes every row a button, and is called with the `id` of the one that somebody has clicked on. */
  onOpen?: ((id: string) => void) | undefined;
  /** What a screen reader calls the table, such as "Servers". */
  ariaLabel?: string | undefined;
}

export const NOCKERL_WIDGET_TABLE_STYLES = `
.nk-wt { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; height: 100%; min-width: 0; min-height: 0; padding-top: var(--space-0-5); color: var(--color-on-card);
  font: var(--type-body-medium-font-weight) var(--nk-widget-words, var(--type-body-medium-font-size))/var(--type-body-medium-line-height) var(--type-body-medium-font-family); }
/* All rows are equally high, the head and the last line, too. Every column is as wide as its widest value. */
.nk-wt__table { box-sizing: border-box; display: grid; flex: 1 1 0%; min-width: 0; min-height: 0; grid-template-columns: minmax(var(--space-10), 1fr) repeat(var(--nk-wt-values), minmax(0, auto)); grid-auto-rows: minmax(var(--space-6), 1fr); column-gap: var(--nk-widget-between, calc(var(--space-3) + var(--space-0-5)));
  margin: 0; border-collapse: separate; border-spacing: 0; color: inherit; font: inherit; }
.nk-wt__table > :is(thead, tbody) { display: contents; }
.nk-wt__row { box-sizing: border-box; position: relative; isolation: isolate; display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: center; }
.nk-wt__row:not([data-first]) { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-wt__row > * { box-sizing: border-box; min-width: 0; margin: 0; padding: 0; border: 0; font: inherit; text-align: start; }
.nk-wt__table:not([data-measured]) .nk-wt__row[data-away] { display: none; }
.nk-wt__table[data-measured] { grid-auto-rows: auto; align-content: start; }
.nk-wt__table[data-measured] .nk-wt__row { min-height: var(--space-6); }
.nk-wt__table[data-few]:not([data-measured]) { grid-auto-rows: var(--space-12); align-content: start; }
.nk-wt__name { all: unset; box-sizing: border-box; display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A name that leads out has the small sign behind it. The name gives way first, and the sign is never cut off. */
.nk-wt__line { display: flex; align-items: center; min-width: 0; }
.nk-wt__out { flex: none; display: inline-flex; margin-inline-start: calc(var(--space-2) - var(--space-px)); color: var(--color-on-card-muted); }
.nk-wt__out svg { display: block; width: var(--icon-sm); height: var(--icon-sm); stroke-width: 1.6; }
.nk-wt__says { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); white-space: nowrap; }
.nk-wt__row > .nk-wt__column, .nk-wt__row > .nk-wt__value { display: flex; align-items: center; justify-self: end; max-width: 100%; gap: calc(var(--space-1) + var(--space-0-5)); color: var(--color-on-card-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.nk-wt__column svg { display: block; width: var(--icon-md); height: var(--icon-md); stroke-width: 1.5; }
.nk-wt__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.nk-wt__text--small { font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); }
.nk-wt__value .nk-state { --nk-state: var(--icon-md); }
.nk-wt__value .nk-state:has(~ .nk-wt__text) { --nk-state: var(--icon-sm); }
.nk-wt__value .nk-state svg { stroke-width: 1.75; }
${stateWords('.nk-wt__row > .nk-wt__value')}
.nk-wt__said { ${ONLY_SAID} }
.nk-wt__row > .nk-wt__more { grid-column: 1 / -1; color: var(--color-on-card-muted); font-size: var(--font-size-12); line-height: var(--font-line-height-16); font-weight: var(--font-weight-label); }
/* In a large card, each row has 3.8 lines where there is the room, and otherwise less, down to its words. The table ends with its last row, so what is still free then is
   below everything else in the card, too. */
${highInLarge('.nk-wt--large')}
${highInLarge('.nk-wt--large:has(> .nk-wt__table > thead)', 'var(--space-6) + var(--space-1)')}
.nk-wt--large > .nk-wt__table { flex: 1 0 auto; grid-auto-rows: minmax(min-content, 1fr); }
.nk-wt--large > .nk-wt__table:has(> thead) { grid-template-rows: calc(var(--space-6) + var(--space-1)); }
.nk-wt--large .nk-wt__row:not([data-head]) { min-height: calc(var(--space-8) + var(--space-1)); padding-block: calc(var(--space-1) + var(--space-0-5)); }
/* The name is the button, and it has all of its row: above the values for a click, and below them for the ground. */
:is(a, button).nk-wt__name { cursor: pointer; }
:is(a, button).nk-wt__name::before, :is(a, button).nk-wt__name::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--space-2)); border-radius: var(--radius-small); }
:is(a, button).nk-wt__name::before { z-index: -1; transition: background-color var(--motion-duration-fast); }
@media (hover: hover) { :is(a, button).nk-wt__name:hover::before { background: ${UNDER_THE_MOUSE}; } }
:is(a, button).nk-wt__name:active::before { background: ${PRESSED}; }
:is(a, button).nk-wt__name:focus-visible::before { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
@media (prefers-reduced-motion: reduce) { :is(a, button).nk-wt__name::before { transition: none; } }
`;

const Said = ({ children }: { children: ReactNode }) => <span className="nk-wt__said">{children}</span>;

function Value({ value }: { value: NockerlWidgetValue | undefined }) {
  const { text = '', state } = typeof value === 'string' ? { text: value } : (value ?? {});
  return (
    <td role="cell" className={`nk-wt__value${state ? ` nk-wt__value--${state}` : ''}`}>
      {state && <StateSign state={state} />}
      {text && <span className="nk-wt__text">{text}</span>}
      {state && <Said>{text ? `, ${state}` : state}</Said>}
    </td>
  );
}

/**
 * A small table in a card.
 *
 * @example
 * <NockerlWidgetTable ariaLabel="Servers" columns={[{ sign: cpu, label: 'Load' }]} rows={[{ id: 'web', name: 'Website', values: ['41 %'] }]} />
 * <NockerlWidgetTable ariaLabel="Domains" rows={[{ id: 'hut', name: 'hut.example', values: [{ text: '9 days', state: 'waits' }] }]} />
 */
export const NockerlWidgetTable = forwardRef<HTMLDivElement, NockerlWidgetTableProps>(function NockerlWidgetTable({ columns = [], rows, more: besides = 0, onOpen, ariaLabel, className, style, ...rest }, ref) {
  const page = usePageAddress();
  const { list, drawn, shown, isFew, isLarge } = useCardRoom<HTMLTableElement>(rows.length, { hasMore: besides > 0 });
  const values = Math.max(1, columns.length, ...rows.slice(0, drawn).map((row) => row.values.length));
  const every = Array.from({ length: values }, (_, i) => i);
  const more = rows.length - shown + besides;
  return (
    <div
      {...rest}
      ref={ref}
      className={['nk-wt', isLarge && 'nk-wt--large', className].filter(Boolean).join(' ')}
      style={{ ...(isLarge && { '--nk-rows': rows.length + (more > 0 ? 1 : 0) }), ...style } as CSSProperties}
    >
      {/* The browser forgets what a table is when it is laid out as something else, so every part says it. */}
      <table ref={list} role="table" className="nk-wt__table" aria-label={ariaLabel} data-few={isFew ? '' : undefined} style={{ '--nk-wt-values': values } as CSSProperties}>
        {columns.length > 0 && (
          <thead role="rowgroup">
            <tr role="row" className="nk-wt__row" data-head="" data-first="">
              <td role="cell" />
              {every.map((i) => (
                <th key={i} role="columnheader" scope="col" className="nk-wt__column">
                  {columns[i]?.sign && <span aria-hidden="true">{columns[i].sign}</span>}
                  {columns[i]?.sign ? <Said>{columns[i].label}</Said> : <span className="nk-wt__text nk-wt__text--small">{columns[i]?.label}</span>}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody role="rowgroup">
          {rows.slice(0, drawn).map((row, i) => {
            // Without an address there is no other page, so the sign would say something that is not true.
            const goesOut = typeof row.href === 'string' && (row.external ?? leadsOutside(row.href, page));
            return (
            <tr key={row.id} role="row" className="nk-wt__row" data-first={i === 0 && columns.length === 0 ? '' : undefined} data-row={row.name} data-away={i < shown ? undefined : ''}>
              <th role="rowheader" scope="row">
                <Opens id={row.id} href={row.href} external={goesOut} onOpen={onOpen} className="nk-wt__name">
                  {goesOut ? (
                    <span className="nk-wt__line">
                      <span className="nk-wt__text">{row.name}</span>
                      <span className="nk-wt__out" aria-hidden="true">
                        {OUTSIDE_SIGN}
                      </span>
                      <span className="nk-wt__said">{OUTSIDE_WORDS}</span>
                    </span>
                  ) : (
                    row.name
                  )}
                </Opens>
                {row.says && (
                  <span className="nk-wt__says">
                    <Said>, </Said>
                    {row.says}
                  </span>
                )}
              </th>
              {every.map((at) => (
                <Value key={at} value={row.values[at]} />
              ))}
            </tr>
            );
          })}
          {more > 0 && (
            <tr role="row" className="nk-wt__row" data-more="">
              <td role="cell" colSpan={values + 1} className="nk-wt__more">
                {moreWords(more)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <ComponentStyles name="widget-table" css={NOCKERL_WIDGET_TABLE_STYLES} />
    </div>
  );
});

/** LEAF: a table of words. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlWidgetTable;
