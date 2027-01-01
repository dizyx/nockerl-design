/**
 * TableDemo: a live example of NockerlTable, the grid of columns and rows with the sessions of a project.
 * Column headers sort, a checkbox in every row and one for all of them selects, and the header stays while
 * the rows scroll. A control above it switches the rows between comfortable and compact, and between full,
 * loading and empty. Colors, sizes and corners come from the tokens, and a literal is only a piece of
 * geometry.
 */
import { useMemo, useState } from 'react';
import { NockerlPagination, NockerlSegmentedControl, NockerlTable, type NockerlTableColumn, type NockerlTableSort } from '@dizyx/nockerl-react';

/** What a session does. Cyan runs, yellow waits for somebody, red has failed, and what rests is gray. */
type Status = 'rests' | 'runs' | 'waits' | 'failed';
type SortKey = 'name' | 'status' | 'tokens' | 'cost' | 'updated';
type Density = 'comfortable' | 'compact';

const STATUS_COLOR: Record<Status, string> = {
  rests: 'var(--color-on-card-muted)',
  runs: 'var(--color-accent-primary)',
  waits: 'var(--color-status-warning)',
  failed: 'var(--color-status-error)',
};
const STATUS_LABEL: Record<Status, string> = {
  rests: 'Idle',
  runs: 'Streaming',
  waits: 'Needs attention',
  failed: 'Failed',
};
// Sort rank so the status column orders by severity, not alphabetically.
const STATUS_RANK: Record<Status, number> = { runs: 0, rests: 1, waits: 2, failed: 3 };

// Demo chrome only: the controls row + the cell-renderer bits (the name cell's leading dot,
// the status pill). The grid chrome (card, header band, rows, hairlines, sticky, skeletons) is
// the NockerlTable itself. Every value is a token; literals are pure geometry.
const STYLES = `
.nk-tb-demo { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
/* controls row (density + a live readout chip) */
.nk-tb-demo__ctl { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-3); }
.nk-tb-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); }
.nk-tb-demo__bulk { margin-left: auto; display: inline-flex; align-items: center; gap: var(--space-2);
  min-height: var(--space-8); font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
.nk-tb-demo__bulk b { color: var(--color-accent-primary); font-variant-numeric: tabular-nums; }
.nk-tb-demo__toggles { display: inline-flex; gap: var(--space-4); flex-wrap: wrap; }

/* The primary (name) cell: leading dot + name, text-left. */
.nk-tb-name { display: flex; align-items: center; gap: var(--space-2); min-width: 0; max-width: 100%; }
.nk-tb-name__t { font-weight: var(--font-weight-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 auto; }
.nk-tb-name__dot { width: 7px; height: 7px; border-radius: var(--radius-pill); flex: 0 0 auto; } /* 7px: glyph geometry */
/* STATUS cell: its token + dot + text, so the color never says it alone. */
.nk-tb-status { display: inline-flex; max-width: 100%; min-width: 0; align-items: center; gap: var(--space-2); border-radius: var(--radius-pill); padding: var(--space-0-5) var(--space-2);
  vertical-align: middle;
  font-size: var(--font-size-12); font-weight: var(--font-weight-label); line-height: var(--font-line-height-16); }
.nk-tb-status__dot { width: 6px; height: 6px; border-radius: var(--radius-pill); flex: 0 0 auto; }   /* 6px: glyph geometry */
.nk-tb-status__t { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* footer summary cells */
.nk-tb-foot-total { color: var(--color-on-card); font-weight: var(--font-weight-label); }
.nk-tb-foot-num { text-align: right; color: var(--color-on-card); font-family: var(--font-family-mono); font-size: var(--font-size-12); font-variant-numeric: tabular-nums; }

/* pagination row beneath the table */
.nk-tb-demo__foot { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-3) var(--space-5); margin-top: var(--space-3); }
.nk-tb-demo__summary { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); }
.nk-tb-demo__summary b { color: var(--color-on-canvas); font-variant-numeric: tabular-nums; font-weight: var(--font-weight-semibold); }
.nk-tb-demo__pg { margin-left: auto; }

.nk-tb-demo__cap { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-5); }
.nk-tb-demo__cap b { color: var(--color-accent-primary); }
`;

// ── data: realistic Nockerl sessions (Name, Status, Tokens, Cost, Updated) ────
interface Sess { id: string; name: string; status: Status; tokens: number; cost: number; updatedLabel: string; updatedSort: number; }
const SESSIONS: Sess[] = [
  { id: 's1', name: 'nockerl-design · docs site', status: 'runs', tokens: 137730, cost: 2.41, updatedLabel: 'now', updatedSort: 0 },
  { id: 's2', name: 'api-server · gateway refactor', status: 'rests', tokens: 89210, cost: 1.58, updatedLabel: '12m', updatedSort: 12 },
  { id: 's3', name: 'credential-store · allowlist audit', status: 'waits', tokens: 41980, cost: 0.74, updatedLabel: '1h', updatedSort: 60 },
  { id: 's4', name: 'dueydo · failed deploy', status: 'failed', tokens: 15240, cost: 0.29, updatedLabel: '3h', updatedSort: 180 },
  { id: 's5', name: 'nockerl-cli · git proxy', status: 'rests', tokens: 64550, cost: 1.12, updatedLabel: '5h', updatedSort: 300 },
];

const COMPARE: Record<SortKey, (a: Sess, b: Sess) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  status: (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status],
  tokens: (a, b) => a.tokens - b.tokens,
  cost: (a, b) => a.cost - b.cost,
  updated: (a, b) => a.updatedSort - b.updatedSort,
};
const fmtInt = (n: number) => n.toLocaleString('en-US');
const fmtUsd = (n: number) => `$${n.toFixed(2)}`;

/** The primary (name) cell renderer: leading status dot + the session name. */
function NameCell({ row }: { row: Sess }) {
  return (
    <span className="nk-tb-name">
      <span className="nk-tb-name__dot" style={{ background: STATUS_COLOR[row.status] }} aria-hidden="true" />
      <span className="nk-tb-name__t">{row.name}</span>
    </span>
  );
}

/** The status pill cell renderer: its token + dot + text, so the color never says it alone. */
function StatusCell({ status }: { status: Status }) {
  const c = STATUS_COLOR[status];
  return (
    <span className="nk-tb-status" style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }} title={STATUS_LABEL[status]}>
      <span className="nk-tb-status__dot" style={{ background: c }} aria-hidden="true" />
      <span className="nk-tb-status__t">{STATUS_LABEL[status]}</span>
    </span>
  );
}

// The typed columns handed to NockerlTable: each declares its own align / mono / sortable and a
// render(row) for the cell content (the fancy name + status cells; plain formatted numbers else).
const COLUMNS: Array<NockerlTableColumn<Sess>> = [
  { key: 'name', header: 'Session', sortable: true, width: '11rem', render: (r) => <NameCell row={r} /> },
  { key: 'status', header: 'Status', align: 'center', sortable: true, width: '7.75rem', render: (r) => <StatusCell status={r.status} /> },
  { key: 'tokens', header: 'Tokens', align: 'end', mono: true, sortable: true, width: '6.5rem', render: (r) => fmtInt(r.tokens) },
  { key: 'cost', header: 'Cost', align: 'end', mono: true, sortable: true, width: '5.75rem', render: (r) => fmtUsd(r.cost) },
  { key: 'updated', header: 'Updated', align: 'end', mono: true, sortable: true, width: '7.25rem', render: (r) => r.updatedLabel },
];

// The compact demo columns for the loading / empty toggles (Session · Tokens · Cost).
const MINI_COLUMNS: Array<NockerlTableColumn<Sess>> = [
  { key: 'name', header: 'Session', width: '50%', render: (r) => r.name },
  { key: 'tokens', header: 'Tokens', align: 'end', mono: true, width: '28%', render: (r) => fmtInt(r.tokens) },
  { key: 'cost', header: 'Cost', align: 'end', mono: true, width: '22%', render: (r) => fmtUsd(r.cost) },
];

// The grid is NockerlTable itself, which owns the compose contract; this file composes it with
// NockerlSegmentedControl and NockerlPagination and supplies the data.
export default function TableDemo() {
  const [density, setDensity] = useState<Density>('comfortable');
  const [sort, setSort] = useState<NockerlTableSort>({ key: 'updated', dir: 'asc' });
  const [selected, setSelected] = useState<Set<string>>(new Set(['s2']));
  const [page, setPage] = useState(1);
  const [state, setState] = useState<'data' | 'loading' | 'empty'>('data');
  const PAGE_SIZE = 4; // small page so pagination is provable on the sample data

  // NockerlTable is CONTROLLED: the caller sorts. Apply the active column's comparator + dir.
  const sorted = useMemo(() => {
    const base = [...SESSIONS].sort(COMPARE[sort.key as SortKey]);
    return sort.dir === 'asc' ? base : base.reverse();
  }, [sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  // Footer totals reflect the full dataset, not just the page.
  const totalTokens = SESSIONS.reduce((sum, r) => sum + r.tokens, 0);
  const totalCost = SESSIONS.reduce((sum, r) => sum + r.cost, 0);

  return (
    <div className="nk-tb-demo">
      <style>{STYLES}</style>

      {/* ── Controls: density toggle, a state toggle (data/loading/empty), + a live readout ── */}
      <div className="nk-tb-demo__ctl">
        <span className="nk-tb-demo__lbl">Density</span>
        <NockerlSegmentedControl
          label="Row density"
          size="sm"
          segments={[
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'compact', label: 'Compact' },
          ]}
          value={density}
          onChange={(v) => setDensity(v as Density)}
        />
        <NockerlSegmentedControl
          label="What is in the table"
          size="sm"
          segments={[
            { value: 'data', label: 'Full' },
            { value: 'loading', label: 'Loading' },
            { value: 'empty', label: 'Empty' },
          ]}
          value={state}
          onChange={(v) => setState(v as 'data' | 'loading' | 'empty')}
        />
        <span className="nk-tb-demo__bulk" aria-live="polite">
          <b>{selected.size}</b> selected
        </span>
      </div>

      {/* ── The working grid is the shipped NockerlTable: sortable headers, mono numeric cols,
             row select + select-all, sticky header, hover + selected rows, footer totals,
             and the loading / empty states driven by the toggle above. ── */}
      <NockerlTable<Sess>
        columns={COLUMNS}
        rows={state === 'empty' ? [] : pageRows}
        getRowId={(r) => r.id}
        sort={sort}
        onSortChange={setSort}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        stickyHeader
        maxHeight="296px"
        density={density}
        loading={state === 'loading'}
        loadingRows={3}
        empty={
          <>
            <span style={{ fontSize: 'var(--font-size-14)', color: 'var(--color-on-card)', fontWeight: 'var(--font-weight-label)' }}>No sessions found</span>
            <span style={{ fontSize: 'var(--font-size-12)', color: 'var(--color-on-card-muted)' }}>Try a different filter or start a new session.</span>
          </>
        }
        footer={() => (
          <tr>
            <td aria-hidden="true" />
            <th scope="row" className="nk-tb-foot-total">Total · {SESSIONS.length} sessions</th>
            <td />
            <td className="nk-tb-foot-num">{fmtInt(totalTokens)}</td>
            <td className="nk-tb-foot-num">{fmtUsd(totalCost)}</td>
            <td />
          </tr>
        )}
        ariaLabel="Sessions: sortable, selectable data table"
        caption="Sessions with status, token usage, cost, and last-updated time. Column headers sort; the first column selects rows."
      />

      {/* ── NockerlPagination row beneath the table ── */}
      <div className="nk-tb-demo__foot">
        <span className="nk-tb-demo__summary">
          Showing <b>{state === 'empty' ? 0 : start + 1}</b> to <b>{state === 'empty' ? 0 : start + pageRows.length}</b> of <b>{state === 'empty' ? 0 : sorted.length}</b>
        </span>
        <NockerlPagination
          className="nk-tb-demo__pg"
          page={safePage}
          pageCount={pageCount}
          onChange={setPage}
          label="Table pagination"
        />
      </div>

      {/* ── A second, compact grid proving the skeleton + empty scaffolds side by side ── */}
      <p className="nk-tb-demo__cap" style={{ marginTop: 'var(--space-8)' }}>
        While it loads
      </p>
      <NockerlTable<Sess> columns={MINI_COLUMNS} rows={[]} selectable loading loadingRows={3} ariaLabel="Loading sessions" />

      <p className="nk-tb-demo__cap">
        Chosen: <b>{selected.size}</b>
      </p>
    </div>
  );
}
