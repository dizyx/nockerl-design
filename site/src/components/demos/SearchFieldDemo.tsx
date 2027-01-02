/**
 * SearchFieldDemo: live showcase for the published NockerlSearchField composite.
 * Filters a list of weather stations on the page as somebody types, and demonstrates
 * shortcut hints, pill shape, compact toolbar size, loading, and disabled states.
 */
import { useMemo, useState } from 'react';
import { NockerlSearchField, NockerlStatusDot, NockerlSurface, type StatusKind } from '@dizyx/nockerl-react';

// Demo chrome only: layout spacing and the results panel below the live field.
// The search field itself comes from NockerlSearchField.
const STYLES = `
.nk-search-demo { font-family: var(--font-family-sans); max-width: 460px; }
.nk-search-demo__stack { display: flex; flex-direction: column; gap: var(--space-5); }
.nk-search-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-card-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-3); }
.nk-search-demo__group + .nk-search-demo__group { margin-top: var(--space-8); }
.nk-search-demo .nk-search__results { margin-top: var(--space-3); overflow: hidden; }
.nk-search__row { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3) var(--space-4); min-height: var(--space-12); color: var(--color-on-card); }
.nk-search__row + .nk-search__row { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-search__row-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-search__row-primary { font-size: var(--font-size-14); font-weight: var(--font-weight-label); line-height: var(--font-line-height-20); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nk-search__row-primary mark { background: color-mix(in srgb, var(--color-accent-primary) 26%, transparent); color: inherit; border-radius: var(--radius-track); padding: 0 var(--space-px); }
.nk-search__row-secondary { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nk-search__empty { padding: var(--space-6) var(--space-4); text-align: center; color: var(--color-on-card-muted); }
.nk-search__empty-title { font-size: var(--font-size-14); font-weight: var(--font-weight-label); color: var(--color-on-card); margin: 0; }
.nk-search__empty-body { font-size: var(--font-size-12); margin: var(--space-1) 0 0; }
.nk-search__empty-body b { color: var(--color-on-card); }
.nk-search-demo__count { font-size: var(--font-size-12); color: var(--color-on-card-muted); margin-top: var(--space-6); }
.nk-search-demo__count b { color: var(--color-accent-primary); }
`;

type Row = { primary: string; secondary: string; status: StatusKind };

const STATIONS: Row[] = [
  { primary: 'North ridge · wind mast', secondary: 'Streaming · 18 km/h gust', status: 'info' },
  { primary: 'South garden · soil probe', secondary: 'Idle · last reading 12m ago', status: 'success' },
  { primary: 'Alpine hut · barometer', secondary: 'Needs attention · battery low', status: 'warning' },
  { primary: 'Valley creek · rain gauge', secondary: 'Error · sensor offline', status: 'error' },
  { primary: 'East meadow · frost sensor', secondary: 'Idle · sheltered slope', status: 'neutral' },
  { primary: 'West pass · snow depth', secondary: 'Streaming · 42 cm', status: 'info' },
];

function highlight(text: string, q: string) {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export default function SearchFieldDemo() {
  const [query, setQuery] = useState('');
  const [submits, setSubmits] = useState(0);

  const results = useMemo(
    () => STATIONS.filter((s) => !query || s.primary.toLowerCase().includes(query.toLowerCase()) || s.secondary.toLowerCase().includes(query.toLowerCase())),
    [query],
  );

  return (
    <div className="nk-search-demo">
      <style>{STYLES}</style>

      <div className="nk-search-demo__group">
        <p className="nk-search-demo__lbl">Try it. Enter searches, the x or Esc empties it</p>
        <NockerlSearchField
          label="Search stations"
          value={query}
          onChange={setQuery}
          onSearch={() => setSubmits((c) => c + 1)}
          placeholder="Search stations…"
          shortcut="⌘K"
        />
        <p aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          {results.length} {results.length === 1 ? 'result' : 'results'}
        </p>
        <NockerlSurface level={2} className="nk-search__results">
          {results.length === 0 ? (
            <div className="nk-search__empty">
              <p className="nk-search__empty-title">No matches</p>
              <p className="nk-search__empty-body">
                Nothing matches <b>{query}</b>. Try a different search.
              </p>
            </div>
          ) : (
            results.map((s) => (
              <div className="nk-search__row" key={s.primary}>
                <NockerlStatusDot status={s.status} size="sm" />
                <span className="nk-search__row-text">
                  <span className="nk-search__row-primary">{highlight(s.primary, query)}</span>
                  <span className="nk-search__row-secondary">{s.secondary}</span>
                </span>
              </div>
            ))
          )}
        </NockerlSurface>
      </div>

      <div className="nk-search-demo__group">
        <p className="nk-search-demo__lbl">With a key that opens it, as a pill, and small for a toolbar</p>
        <div className="nk-search-demo__stack">
          <NockerlSearchField label="With ⌘K hint" value="" onChange={() => {}} placeholder="Search everything…" shortcut="⌘K" />
          <NockerlSearchField label="With / hint" value="" onChange={() => {}} placeholder="Press / to search…" shortcut="/" />
          <NockerlSearchField label="Pill shape" value="" onChange={() => {}} placeholder="Search toolbar…" shape="pill" />
          <NockerlSearchField label="Compact toolbar" value="" onChange={() => {}} placeholder="Filter…" size="sm" />
        </div>
      </div>

      <div className="nk-search-demo__group">
        <p className="nk-search-demo__lbl">While it loads, and turned off</p>
        <div className="nk-search-demo__stack">
          <NockerlSearchField label="Searching" value="wind" onChange={() => {}} loading placeholder="Search…" />
          <NockerlSearchField label="Locked search" value="" onChange={() => {}} disabled placeholder="Search unavailable" />
        </div>
      </div>

      <p className="nk-search-demo__count">
        Found <b>{results.length}</b> of {STATIONS.length} stations · searched <b>{submits}</b> {submits === 1 ? 'time' : 'times'}
      </p>
    </div>
  );
}
