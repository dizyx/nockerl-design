/**
 * WidgetRowPanel draws what a row of NockerlWidgetRows reveals when opened in a large card: pairs of a value and its
 * name, and one optional button with its live outcome beside it. It is an inner part, and it is not published.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlButton } from '../primitives/Button.js';
import { StateSign } from '../primitives/StateSign.js';
import { FADES } from '../widgetSize.js';

/** One value and its name in a row that opens in a large card. */
export interface NockerlWidgetRowDetail {
  /** What stands above: a number such as "12,300", words such as "Off", or several lines separated by newlines. */
  value: string;
  /** What it is, small and gray below the value, such as "requests". */
  label: string;
}

/** How the button of an open row is doing, or how its last run went. */
export type NockerlWidgetRowActionState = 'runs' | 'done' | 'failed';

/** The one button in a row that opens in a large card. */
export interface NockerlWidgetRowAction {
  /** What the button says, such as "Empty the cache". */
  label: string;
  /** Runs at once when pressed. Returns the words shown beside the button when done, or throws the error message. */
  onRun?: (() => string | void | Promise<string | void>) | undefined;
  /** Controlled state when the app tracks the run itself. */
  state?: NockerlWidgetRowActionState | undefined;
  /** Words beside the button for a controlled `done` or `failed` state, such as "Emptied just now". */
  result?: string | undefined;
}

interface RowWithAction {
  id: string;
  name: string;
  says?: string | undefined;
  end?: string | undefined;
  details?: readonly NockerlWidgetRowDetail[] | undefined;
  action?: NockerlWidgetRowAction | undefined;
}

export const WIDGET_ROW_PANEL_STYLES = `
/* Rows that can open in a large card: a thin gray arrow at the end, and an equal empty place on sibling rows so all numbers line up. */
.nk-wr__chev { flex: none; display: grid; place-items: center; width: var(--icon-xl); height: var(--icon-xl); margin-inline-start: var(--space-3); color: var(--color-on-card-muted); }
.nk-wr__chev svg { display: block; width: var(--icon-xl); height: var(--icon-xl); stroke-width: 1.5; transition: transform var(--motion-duration-base) var(--motion-easing-standard); }
.nk-wr__row[aria-expanded="true"] .nk-wr__chev svg { transform: rotate(180deg); }
.nk-wr--large > .nk-wr__rows > .nk-wr__item { display: flex; flex-direction: column; }
.nk-wr--large > .nk-wr__rows > .nk-wr__item > .nk-wr__row { flex: 1 0 auto; width: 100%; }
.nk-wr__panel { box-sizing: border-box; display: flow-root; }
.nk-wr__panel-in { box-sizing: border-box; display: grid; gap: var(--space-1); padding: 0 0 var(--space-1); }
.nk-wr__pairs { box-sizing: border-box; display: flex; flex-wrap: wrap; column-gap: var(--space-8); row-gap: var(--space-3); margin: 0; padding: 0; }
.nk-wr__pair { box-sizing: border-box; display: flex; flex-direction: column-reverse; align-items: flex-start; min-width: 0; max-width: 100%; }
.nk-wr__pair--long { flex: 1 0 100%; }
.nk-wr__val { box-sizing: border-box; margin: 0; max-width: 100%; color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.nk-wr__pair--long > .nk-wr__val { font-size: var(--font-size-14); line-height: var(--font-line-height-20); white-space: pre-line; }
.nk-wr__key { box-sizing: border-box; margin: 0; max-width: 100%; color: var(--color-on-card-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-wr__act { box-sizing: border-box; position: relative; display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--space-3); row-gap: var(--space-2); }
.nk-wr__status { box-sizing: border-box; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-0-5)); min-width: 0; max-width: 100%; color: var(--color-on-card-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-wr__status:empty { position: absolute; width: 0; height: 0; overflow: hidden; }
.nk-wr__status--failed { color: var(--color-on-card-error); }
.nk-wr__status > .nk-state { --nk-state: var(--icon-sm); }
`;

type RowRun = { state: 'runs'; token: number } | { state: 'done' | 'failed'; result: string; numbers: string };

/** Fingerprint of the values on a row so a finished button outcome clears when new numbers arrive. */
const numbersOf = (row: RowWithAction): string => [row.says ?? '', row.end ?? '', ...(row.details ?? []).map(({ value }) => value)].join('\u0000');

/**
 * Tracks per-row action runs at the list level so closing a row never cancels or loses an in-flight action,
 * double presses are ignored while running, and outcomes clear once new numbers arrive for that row.
 */
export function useRowRuns(rows: readonly RowWithAction[], openRef: RefObject<string | null>) {
  const [runs, setRuns] = useState<ReadonlyMap<string, RowRun>>(() => new Map());
  const [closedNotice, setClosedNotice] = useState('');
  const runsRef = useRef(runs);
  runsRef.current = runs;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const mounted = useRef(true);
  const tokenRef = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const stale: string[] = [];
    for (const [id, entry] of runsRef.current) {
      if (entry.state === 'runs') continue;
      const row = rows.find((one) => one.id === id);
      if (!row || numbersOf(row) !== entry.numbers) stale.push(id);
    }
    if (stale.length === 0) return;
    setRuns((prev) => {
      const next = new Map(prev);
      for (const id of stale) next.delete(id);
      return next;
    });
  }, [rows]);

  const triggerRun = useCallback(
    (rowId: string) => {
      const row = rowsRef.current.find((one) => one.id === rowId);
      const action = row?.action;
      if (!action) return;
      if (action.state !== undefined) {
        if (action.state !== 'runs' && action.onRun) {
          try {
            void Promise.resolve(action.onRun()).catch(() => {});
          } catch {
            // The app controls the state and shows any error itself.
          }
        }
        return;
      }
      if (runsRef.current.get(rowId)?.state === 'runs') return;
      const fn = action.onRun;
      if (!fn) return;
      const token = ++tokenRef.current;
      const started: RowRun = { state: 'runs', token };
      const nextStarted = new Map(runsRef.current);
      nextStarted.set(rowId, started);
      runsRef.current = nextStarted;
      setRuns(nextStarted);
      const finish = (outcome: 'done' | 'failed', message: string): void => {
        if (!mounted.current) return;
        const current = runsRef.current.get(rowId);
        if (!current || current.state !== 'runs' || current.token !== token) return;
        const latest = rowsRef.current.find((one) => one.id === rowId);
        const next = new Map(runsRef.current);
        if (!latest || (outcome === 'done' && !message)) next.delete(rowId);
        else next.set(rowId, { state: outcome, result: message, numbers: numbersOf(latest) });
        runsRef.current = next;
        setRuns(next);
        if (latest && message && openRef.current !== rowId) setClosedNotice(`${latest.name}: ${message}`);
      };
      const onError = (error: unknown): void => {
        const message = error instanceof Error && error.message ? error.message : typeof error === 'string' && error ? error : 'That did not work.';
        finish('failed', message);
      };
      let returned: string | void | Promise<string | void>;
      try {
        returned = fn();
      } catch (error: unknown) {
        onError(error);
        return;
      }
      void Promise.resolve(returned).then(
        (value) => finish('done', typeof value === 'string' ? value : ''),
        onError,
      );
    },
    [openRef],
  );

  const stateOfRow = (row: RowWithAction): { runState?: NockerlWidgetRowActionState | undefined; runResult?: string | undefined } => {
    if (row.action?.state !== undefined) return { runState: row.action.state, runResult: row.action.result };
    const own = runs.get(row.id);
    if (!own) return {};
    if (own.state === 'runs') return { runState: 'runs' };
    return own.numbers === numbersOf(row) ? { runState: own.state, runResult: own.result } : {};
  };

  return { closedNotice, triggerRun, stateOfRow };
}

/** A pair with more than one line or a long text gets a full line of its own below the short ones. */
export const isLongDetail = ({ value, label }: NockerlWidgetRowDetail): boolean => value.includes('\n') || value.length > 18 || label.length > 18;

/** Short pairs stand beside each other first; long or multi-line pairs stand below them on lines of their own. */
export const orderDetails = (details: readonly NockerlWidgetRowDetail[]): NockerlWidgetRowDetail[] => [...details.filter((one) => !isLongDetail(one)), ...details.filter(isLongDetail)];

/** Scrolls the enclosing large-card list just far enough to keep the open row in sight above the bottom fade. */
export function scrollOpenRowIntoView(item: HTMLElement | null): void {
  if (!item) return;
  const scroller = item.closest<HTMLElement>('.nk-ws--large');
  if (!scroller || scroller.scrollHeight <= scroller.clientHeight + 1) return;
  const view = scroller.getBoundingClientRect();
  const row = item.getBoundingClientRect();
  const pad = Math.min(FADES, Math.max(0, (view.height - row.height) / 2));
  if (row.bottom > view.bottom - pad) {
    const want = row.bottom - (view.bottom - pad);
    const maxUp = Math.max(0, row.top - (view.top + pad));
    const by = Math.min(want, maxUp);
    if (by > 0.5) scroller.scrollBy({ top: by, behavior: 'instant' });
  } else if (row.top < view.top + pad) {
    scroller.scrollBy({ top: row.top - (view.top + pad), behavior: 'instant' });
  }
}

export interface WidgetRowPanelProps {
  details?: readonly NockerlWidgetRowDetail[] | undefined;
  action?: NockerlWidgetRowAction | undefined;
  runState?: NockerlWidgetRowActionState | undefined;
  runResult?: string | undefined;
  onRun?: (() => void) | undefined;
}

export function WidgetRowPanel({ details, action, runState, runResult, onRun }: WidgetRowPanelProps) {
  const ordered = details && details.length > 0 ? orderDetails(details) : [];
  const hasResult = (runState === 'done' || runState === 'failed') && Boolean(runResult);
  return (
    <div className="nk-wr__panel-in">
      {ordered.length > 0 && (
        <dl className="nk-wr__pairs">
          {ordered.map((pair, i) => (
            <div key={`${pair.label}-${i}`} className={isLongDetail(pair) ? 'nk-wr__pair nk-wr__pair--long' : 'nk-wr__pair'}>
              <dt className="nk-wr__key">{pair.label}</dt>
              <dd className="nk-wr__val">{pair.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {action && (
        <div className="nk-wr__act">
          <NockerlButton text={action.label} size="sm" variant="secondary" loading={runState === 'runs'} onClick={onRun} />
          <span className={['nk-wr__status', runState === 'failed' && 'nk-wr__status--failed'].filter(Boolean).join(' ')} role="status" aria-live="polite" aria-atomic="true">
            {hasResult && (
              <>
                <StateSign state={runState} />
                <span>{runResult}</span>
              </>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

/** LEAF: pairs of words and an optional button. OWNS button. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default WidgetRowPanel;
