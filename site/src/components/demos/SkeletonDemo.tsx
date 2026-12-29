/**
 * SkeletonDemo: the live, interactive Nockerl skeleton-loader island for web.
 *
 * The CONTENT-SHAPED placeholder: muted, recessed blocks in the exact silhouette
 * of the components about to land, so the layout never jumps. DISTINCT from its
 * three feedback siblings: spinner (indeterminate circular loader, no shape),
 * progress-bar (progress against a known total), empty-state (a resolved
 * zero-data result). A skeleton is none of those; it mimics the footprint.
 *
 * Sourced honestly from the shipped apps (never the web dashboard): neither ships
 * an explicit skeleton. Android loads regions with a centered
 * `CircularProgressIndicator` (files/ui/FileViewer.kt, files/ui/FilesSheet.kt,
 * chat/ui/MessageList.kt); Voice shows a small `ProgressView()` ("Transcribing…",
 * UI/RecordingHUD.swift); SwiftUI ships `.redacted(reason: .placeholder)` but
 * Voice doesn't use it. So the SYSTEM is designed ORIGINALLY from the laws here
 * and the drift is flagged on the page.
 *
 * The shapes are the REAL NockerlSkeleton, and NockerlSkeletonGroup says what is loading, so
 * AT hears one announcement, not a wall of empty boxes.
 *
 * TOKEN-REACTIVE: every color / font / radius / spacing / type size is a
 * var(--token) (docs/demo-token-contract.md). Literals remain only for pure
 * geometry (avatar/thumb dimensions, sweep width) and the transition curve.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { NockerlButton, NockerlIcon, NockerlSegmentedControl, NockerlSkeleton, NockerlSkeletonGroup, NockerlSurface, type NockerlSkeletonMotion } from '@dizyx/nockerl-react';

const STYLES = `
.nk-sk-demo { font-family: var(--font-family-sans); color: var(--color-on-card); max-width: 560px; }
.nk-sk-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-card-muted); font-weight: var(--font-weight-semibold); margin: 0 0 var(--space-3); }

/* ── The containing CARD: depth lives HERE (lifted), skeletons sit recessed ──── */
/* Bg / hairline / radius / shadow come from the NockerlSurface primitive; only padding stays. */
.nk-sk-card {
  padding: var(--space-4);
}

/* a CARD skeleton: thumb → title line → two body lines (last shorter) → chips */
.nk-sk-cardbody { display: flex; flex-direction: column; gap: var(--space-3); }
.nk-sk-chiprow { display: flex; gap: var(--space-2); margin-top: var(--space-1); }

/* a LIST-ROW skeleton: avatar → two stacked lines → trailing value, aligned to
   the real list row (avatar 28, min-height clears the 48dp law). A SHARED grid
   template (avatar track · flexible text track · fixed trailing track) pins every
   placeholder bar to the same column edges, so rows never read ragged. */
.nk-sk-row { display: grid; grid-template-columns: 28px 1fr var(--space-8);
  align-items: center; column-gap: var(--space-3);
  padding: var(--space-3) var(--space-4); min-height: calc(var(--space-12) + var(--space-2)); }
.nk-sk-row + .nk-sk-row { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-sk-row__text { min-width: 0; display: flex; flex-direction: column; gap: var(--space-2); }
.nk-sk-row__trail { display: flex; align-items: center; justify-content: flex-end; }
.nk-sk-card--rows { padding: 0; overflow: hidden; }

/* a TABLE skeleton: a header row of short cells, then body rows of cells.
   Columns line up vertically; gaps are consistent. */
.nk-sk-table { display: flex; flex-direction: column; }
.nk-sk-trow { display: grid; grid-template-columns: 1.6fr 1fr .8fr; gap: var(--space-4);
  align-items: center; padding: var(--space-3) var(--space-4); }
.nk-sk-trow + .nk-sk-trow { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-sk-trow--head { background: color-mix(in srgb, var(--color-on-card) 4%, transparent); }
.nk-sk-table p { margin: 0; }

/* a CHAT-MESSAGE skeleton: avatar → a bubble holding stacked lines (last short).
   The bubble itself uses the bubble radius, so it matches a real message. A shared
   grid template (avatar track · bubble track) pins the bubble's left edge. */
.nk-sk-chat { display: grid; grid-template-columns: var(--space-8) 1fr; column-gap: var(--space-3); align-items: start; }
.nk-sk-chat .nk-ld-avatar { width: 32px; height: 32px; }
.nk-sk-bubble { min-width: 0; max-width: 78%;
  background: var(--color-card-surface2);
  border: var(--space-px) solid var(--color-card-hairline);
  border-radius: var(--radius-bubble) var(--radius-bubble) var(--radius-bubble) var(--radius-bubble-tail);
  padding: var(--space-3) var(--space-4);
  display: flex; flex-direction: column; gap: var(--space-2); }

/* ── The LOADED content (revealed by the live toggle to prove footprint match) ── */
.nk-ld-card { display: flex; flex-direction: column; gap: var(--space-3); }
.nk-ld-thumb { height: 132px; width: 100%; border-radius: var(--radius-card);
  background: linear-gradient(135deg, var(--color-accent-primary-soft), color-mix(in srgb, var(--color-canvas) 70%, var(--color-card-surface3)));
  border: var(--space-px) solid var(--color-card-hairline); display: flex; align-items: center; justify-content: center;
  color: var(--color-on-card-muted); }
.nk-ld-thumb svg { width: 28px; height: 28px; }
.nk-ld-title { font-size: var(--font-size-16); font-weight: var(--font-weight-semibold); line-height: var(--font-line-height-20); margin: 0; }
.nk-ld-body { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); margin: 0; }
.nk-ld-chiprow { display: flex; gap: var(--space-2); margin-top: var(--space-1); }
.nk-ld-chip { height: var(--space-6); border-radius: var(--radius-pill); padding: 0 var(--space-3);
  display: inline-flex; align-items: center; font-size: var(--font-size-10); font-weight: var(--font-weight-semibold);
  letter-spacing: var(--font-tracking-normal); background: var(--color-accent-primary-soft); color: var(--color-accent-primary); }
.nk-ld-row { display: flex; align-items: center; gap: var(--space-3);
  padding: var(--space-3) var(--space-4); min-height: calc(var(--space-12) + var(--space-2)); }
.nk-ld-row + .nk-ld-row { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-ld-avatar { width: 28px; height: 28px; border-radius: var(--radius-pill); flex: 0 0 auto;
  display: inline-flex; align-items: center; justify-content: center; background: var(--color-card-surface3);
  color: var(--color-on-card); font-size: var(--font-size-12); font-weight: var(--font-weight-semibold); }
.nk-ld-row__text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-ld-row__p { font-size: var(--font-size-14); font-weight: var(--font-weight-medium); line-height: var(--font-line-height-20);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0; }
.nk-ld-row__s { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0; }
.nk-ld-row__v { flex: 0 0 auto; font-size: var(--font-size-12); color: var(--color-on-card-muted); }

/* ── The toggle row, where a real NockerlButton + a real NockerlSegmentedControl live ───────── */
.nk-sk-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3);
  margin-bottom: var(--space-5); }

.nk-sk-note { display: inline-flex; align-items: center; gap: var(--space-1); margin-top: var(--space-5);
  font-size: var(--font-size-12); color: var(--color-on-card-muted); }
.nk-sk-note b { color: var(--color-accent-primary); }

/* the two-up grid: primitive shapes vs composed skeletons share one stage */
.nk-sk-grid { display: grid; grid-template-columns: 1fr; gap: var(--space-6); }
@media (min-width: 720px) { .nk-sk-grid { grid-template-columns: 1fr 1fr; } }
.nk-sk-stack { margin-top: var(--space-6); }
/* a horizontal cluster (avatar + text, button + chips), vertically centered */
.nk-sk-hrow { display: flex; align-items: center; gap: var(--space-3); }
/* visually-hidden: for AT, that everything is there */
.nk-sk-sr { position: absolute; width: var(--space-px); height: var(--space-px);
  overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

`;

/** While it loads, the group says so once, and gives every shape in it the same motion. */
function Region({ loading, motion, children, ...rest }: { id: string; loading: boolean; motion: NockerlSkeletonMotion; children: React.ReactNode }) {
  if (!loading) return <div {...rest}>{children}</div>;
  return <NockerlSkeletonGroup {...rest} label="Loading content…" motion={motion}>{children}</NockerlSkeletonGroup>;
}

const IconImg = (
  <NockerlIcon>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="m21 15-5-5L5 21" />
  </NockerlIcon>
);

function CardSpecimen({ loaded }: { loaded: boolean }) {
  if (loaded) {
    return (
      <NockerlSurface level={2} className="nk-sk-card">
        <div className="nk-ld-card">
          <div className="nk-ld-thumb">{IconImg}</div>
          <h4 className="nk-ld-title">Gateway refactor</h4>
          <p className="nk-ld-body">
            Streamed the SSE handler into its own module and added back-pressure on the
            assistant placeholder queue.
          </p>
          <div className="nk-ld-chiprow">
            <span className="nk-ld-chip">api-server</span>
            <span className="nk-ld-chip">done</span>
          </div>
        </div>
      </NockerlSurface>
    );
  }
  return (
    <NockerlSurface level={2} className="nk-sk-card" aria-hidden="true">
      <div className="nk-sk-cardbody">
        <NockerlSkeleton shape="thumb" />
        <NockerlSkeleton shape="heading" width="64%" />
        <NockerlSkeleton lines={2} />
        <span className="nk-sk-chiprow">
          <NockerlSkeleton shape="chip" />
          <NockerlSkeleton shape="chip" width="var(--space-12)" />
        </span>
      </div>
    </NockerlSurface>
  );
}

const ROWS = [
  { initials: 'NA', p: 'api-server · gateway refactor', s: 'Idle · last active 12m ago', v: '12m' },
  { initials: 'LA', p: 'credential-store · allowlist audit', s: 'Needs attention · approval required', v: '1h' },
  { initials: 'DD', p: 'dueydo · failed deploy', s: 'Error · build exited 1', v: '3h' },
];

function ListSpecimen({ loaded }: { loaded: boolean }) {
  if (loaded) {
    return (
      <NockerlSurface level={2} className="nk-sk-card nk-sk-card--rows">
        {ROWS.map((r) => (
          <div className="nk-ld-row" key={r.p}>
            <span className="nk-ld-avatar">{r.initials}</span>
            <span className="nk-ld-row__text">
              <p className="nk-ld-row__p">{r.p}</p>
              <p className="nk-ld-row__s">{r.s}</p>
            </span>
            <span className="nk-ld-row__v">{r.v}</span>
          </div>
        ))}
      </NockerlSurface>
    );
  }
  return (
    <NockerlSurface level={2} className="nk-sk-card nk-sk-card--rows" aria-hidden="true">
      {ROWS.map((_, i) => (
        <div className="nk-sk-row" key={i}>
          <NockerlSkeleton shape="avatar" size={28} />
          <span className="nk-sk-row__text">
            <NockerlSkeleton />
            <NockerlSkeleton width="60%" />
          </span>
          <span className="nk-sk-row__trail">
            <NockerlSkeleton />
          </span>
        </div>
      ))}
    </NockerlSurface>
  );
}

const THEAD = ['Model', 'Context', 'Calls'];
const TROWS = [
  ['Large 2.0', '128k', '4.9k'],
  ['Qwen3-Embedding', '8k', '12.1k'],
  ['Whisper-large', 'n/a', '880'],
];

function TableSpecimen({ loaded }: { loaded: boolean }) {
  if (loaded) {
    return (
      <NockerlSurface level={2} className="nk-sk-card nk-sk-card--rows">
        <div className="nk-sk-table">
          <div className="nk-sk-trow nk-sk-trow--head">
            {THEAD.map((h) => <p className="nk-ld-row__s" key={h}>{h}</p>)}
          </div>
          {TROWS.map((row) => (
            <div className="nk-sk-trow" key={row[0]}>
              {row.map((cell, c) => <p className={c === 0 ? 'nk-ld-row__p' : 'nk-ld-row__s'} key={c}>{cell}</p>)}
            </div>
          ))}
        </div>
      </NockerlSurface>
    );
  }
  return (
    <NockerlSurface level={2} className="nk-sk-card nk-sk-card--rows" aria-hidden="true">
      <div className="nk-sk-table">
        <div className="nk-sk-trow nk-sk-trow--head">
          {['50%', '60%', '50%'].map((width, i) => <NockerlSkeleton key={i} width={width} height="var(--font-size-10)" style={{ opacity: 0.8 }} />)}
        </div>
        {TROWS.map((_, i) => (
          <div className="nk-sk-trow" key={i}>
            <NockerlSkeleton width="82%" />
            <NockerlSkeleton width="54%" />
            <NockerlSkeleton width="46%" />
          </div>
        ))}
      </div>
    </NockerlSurface>
  );
}

function ChatSpecimen({ loaded }: { loaded: boolean }) {
  if (loaded) {
    return (
      <NockerlSurface level={2} className="nk-sk-card">
        <div className="nk-sk-chat">
          <span className="nk-ld-avatar">AI</span>
          <div className="nk-sk-bubble">
            <p className="nk-ld-body" style={{ color: 'var(--color-on-card)' }}>
              Pulled the real loading treatments from both apps, then designed the skeleton
              from the laws so the bubble never reflows when the answer streams in.
            </p>
          </div>
        </div>
      </NockerlSurface>
    );
  }
  return (
    <NockerlSurface level={2} className="nk-sk-card" aria-hidden="true">
      <div className="nk-sk-chat">
        <NockerlSkeleton shape="avatar" size={32} />
        <div className="nk-sk-bubble">
          <NockerlSkeleton />
          <NockerlSkeleton width="92%" />
          <NockerlSkeleton width="56%" />
        </div>
      </div>
    </NockerlSurface>
  );
}

/**
 * The interactive showcase. A LIVE toggle swaps every specimen between its
 * skeleton and its loaded content (proving the footprint holds and the layout
 * never jumps), plus a shimmer-vs-pulse switch. Primitive shapes are shown alone;
 * the composed skeletons (card, list row, table, chat message) match the real
 * components' footprints, aria-hidden under one aria-busy/aria-live status.
 */
export default function SkeletonDemo() {
  const [loaded, setLoaded] = useState(false);
  const [motion, setMotion] = useState<NockerlSkeletonMotion>('shimmer');
  const regionId = useId();

  // Auto-resolve once on mount so the page demonstrates the load→content beat,
  // then leave control to the user via the toggle. Cleared on unmount.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    timer.current = setTimeout(() => setLoaded(true), 2600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className="nk-sk-demo">
      <style>{STYLES}</style>

      <div className="nk-sk-bar">
        <NockerlButton
          text={loaded ? 'Show skeleton' : 'Reveal content'}
          variant="secondary"
          size="md"
          onClick={() => setLoaded((v) => !v)}
        />
        <NockerlSegmentedControl
          label="Skeleton animation"
          size="sm"
          value={motion}
          onChange={(v) => setMotion(v as NockerlSkeletonMotion)}
          segments={[
            { value: 'shimmer', label: 'Shimmer' },
            { value: 'pulse', label: 'Pulse' },
          ]}
        />
      </div>

      <span className="nk-sk-sr" role="status">
        {loaded && 'Content loaded'}
      </span>

      <Region id={regionId} loading={!loaded} motion={motion}>
        <p className="nk-sk-demo__lbl">Primitive shapes: block, avatar, thumb, button, chip</p>
        <NockerlSurface level={2} className="nk-sk-card" aria-hidden={!loaded ? 'true' : undefined}>
          {loaded ? (
            <div className="nk-ld-card">
              <div className="nk-sk-hrow">
                <span className="nk-ld-avatar">AL</span>
                <span className="nk-ld-row__text">
                  <p className="nk-ld-row__p">Ada Lovelace</p>
                  <p className="nk-ld-row__s">Analytical Engine team</p>
                </span>
              </div>
              <p className="nk-ld-body" style={{ color: 'var(--color-on-card)' }}>
                A skeleton mirrors the shape of what is loading, so nothing shifts when the
                real data lands.
              </p>
              <div className="nk-ld-chiprow">
                <span className="nk-ld-chip">primary</span>
                <span className="nk-ld-chip">chip</span>
              </div>
            </div>
          ) : (
            <div className="nk-sk-cardbody">
              <div className="nk-sk-hrow">
                <NockerlSkeleton shape="avatar" size={36} />
                <span className="nk-sk-row__text">
                  <NockerlSkeleton width="58%" />
                  <NockerlSkeleton width="38%" />
                </span>
              </div>
              <NockerlSkeleton lines={3} />
              <div className="nk-sk-hrow">
                <NockerlSkeleton shape="button" />
                <span className="nk-sk-chiprow" style={{ marginTop: 0 }}>
                  <NockerlSkeleton shape="chip" />
                  <NockerlSkeleton shape="chip" width="var(--space-12)" />
                </span>
              </div>
            </div>
          )}
        </NockerlSurface>

        <p className="nk-sk-demo__lbl" style={{ marginTop: 'var(--space-8)' }}>
          Composed skeletons: same footprint as the real component
        </p>
        <div className="nk-sk-grid">
          <CardSpecimen loaded={loaded} />
          <ChatSpecimen loaded={loaded} />
        </div>
        <div className="nk-sk-stack"><ListSpecimen loaded={loaded} /></div>
        <div className="nk-sk-stack"><TableSpecimen loaded={loaded} /></div>
      </Region>

      <p className="nk-sk-note">
        State: <b>{loaded ? 'content' : 'skeleton'}</b> · motion <b>{motion}</b>. Toggle it;
        the footprint holds, so the layout never jumps.
      </p>
    </div>
  );
}
