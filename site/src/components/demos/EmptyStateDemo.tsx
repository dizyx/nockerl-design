/**
 * EmptyStateDemo: the live, interactive Nockerl EMPTY STATE island for web.
 *
 * An empty state is a CENTERED, full-region zero-data placeholder that OWNS an
 * otherwise empty content area (a whole list / sheet / thread): an icon → title →
 * description → optional action(s), stacked and optically centered on both axes
 * with balanced vertical rhythm. Covers its relatives too: no-search-results,
 * failed-to-load (error), and first-run onboarding.
 *
 * DISTINCT from callout + banner (both already ship here): those are horizontal
 * inline STRIPS in the layout flow (callout = a recessed editorial aside w/ a
 * leading rail; banner = a lifted dismissible status strip w/ an X). An empty
 * state is a centered BLOCK that fills the region: no dismiss, no leading rail.
 *
 * Sourced from the REAL apps (never the web dashboard):
 *   • Android (canonical): a centered Column (fillMaxSize, Arrangement.Center) with a
 *     48dp icon tinted onCardAltMuted @ ~0.5, a 16dp gap, bodyMedium text, and a
 *     Retry NockerlButton(TERTIARY) on the error arm. The empty-list text is
 *     CONTEXT-AWARE per filter tab; the chat/no-session arm adds a displayMedium
 *     wordmark + headlineSmall subtitle.
 *       files/ui/FilesSheet.kt · inbox/ui/InboxSheet.kt · chat/ui/MessageList.kt
 *   • Voice (canonical): the SYSTEM SwiftUI `ContentUnavailableView(title,
 *     systemImage:, description:)`; no-results gets its own title.
 *       UI/HistoryView.swift · UI/SettingsView.swift
 *
 * The part itself is the REAL NockerlEmptyState, with the REAL NockerlButton in it. The
 * empty-chat arm lays it ON the canonical NockerlFacetedBackground, so the signature
 * faceted field is the thread ground.
 *
 * TOKEN-REACTIVE (docs/demo-token-contract.md): every color / font / radius /
 * spacing / type size is a var(--token); literals remain only for pure SVG
 * geometry + transition curves (the facet mesh now lives in the primitive).
 */
import { useEffect, useState } from 'react';

import { NockerlButton, NockerlEmptyState, NockerlFacetedBackground, NockerlIcon, NockerlSurface } from '@dizyx/nockerl-react';

import { SearchField } from './SearchFieldDemo';

// ─── Inline stroke glyphs (currentColor → each slot tints from its token) ──────
// strokeWidth 1.6 across this set (the empty-state mark is lighter than the 2 default).

const IconSearch = (
  <NockerlIcon strokeWidth={1.6}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-3.6-3.6" /></NockerlIcon>
);
const IconChat = (
  <NockerlIcon strokeWidth={1.6} path="M20 14.5a2.5 2.5 0 0 1-2.5 2.5H9l-4.5 3.5V6.5A2.5 2.5 0 0 1 7 4h10.5A2.5 2.5 0 0 1 20 6.5z" />
);
const IconError = (
  <NockerlIcon strokeWidth={1.6}><path d="M10.3 4.3 2.5 18a1.8 1.8 0 0 0 1.6 2.7h15.8A1.8 1.8 0 0 0 21.5 18L13.7 4.3a1.95 1.95 0 0 0-3.4 0Z" /><path d="M12 9.5v4.5M12 17.4h.01" /></NockerlIcon>
);
const IconInbox = (
  <NockerlIcon strokeWidth={1.6}><path d="M4 13.5 6 5h12l2 8.5" /><path d="M4 13.5V19h16v-5.5h-4.5a3.5 3.5 0 0 1-7 0Z" /></NockerlIcon>
);
const IconPlus = <NockerlIcon strokeWidth={1.6} path="M12 5v14M5 12h14" />;
const IconRetry = (
  <NockerlIcon strokeWidth={1.6}><path d="M20 11a8 8 0 1 0-.7 4.5" /><path d="M20 5v6h-6" /></NockerlIcon>
);

// A faux sheet header (title + window dots + the cyan signature line) so each
// region reads as a real Nockerl screen, not a floating box. `sig` is omitted on
// the chat region (its ground is the facet field).
function RegionHeader({ title, sig = true }: { title: string; sig?: boolean }) {
  return (
    <>
      <div className="nk-es-region__bar">
        <span className="nk-es-region__title">{title}</span>
        <span className="nk-es-region__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      {sig && <span className="nk-es-region__sig" aria-hidden="true" />}
    </>
  );
}

// All visual values are tokens; literals remain only for pure geometry
// (icon sizing, the region min-height that matches the sibling cards).
const STYLES = `
.nk-es-demo { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-es-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase; color: var(--color-on-canvas-muted); font-weight: var(--font-weight-semibold); margin: 0 0 var(--space-2); }
.nk-es-demo__grid { display: grid; gap: var(--space-5); grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); }
.nk-es-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-5); }
.nk-es-demo__count b { color: var(--color-accent-primary); font-weight: var(--font-weight-semibold); }

/* The framed CONTENT REGION the empty state owns (list / sheet / thread): a LIFTED
   card (neutral shadow + catch-light) so the placeholder reads as "this whole area is empty".
   Bg / hairline / radius / shadow come from the NockerlSurface primitive; only the non-surface box
   metrics live here. */
.nk-es-region { position: relative; overflow: hidden; min-height: 17rem; display: flex; flex-direction: column; }
/* out-specify .nk-surface (single class, injected later in DOM) so the chat ground wins the tie */
.nk-es-demo .nk-es-region--chat { background: var(--color-chat-bg); }       /* the thread ground */
/* a faux sheet header (title + dots + cyan signature line) so the region reads as a real screen */
.nk-es-region__bar { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-3) var(--space-4); border-bottom: var(--space-px) solid var(--color-card-hairline); flex: 0 0 auto; }
.nk-es-region__title { font-size: var(--font-size-12); font-weight: var(--font-weight-semibold); color: var(--color-on-card); letter-spacing: var(--font-tracking-normal); }
.nk-es-region__sig { height: var(--space-0-5); flex: 0 0 auto; background: linear-gradient(90deg, var(--color-accent-primary), transparent); }
.nk-es-region__dots { margin-left: auto; display: inline-flex; gap: var(--space-1); }
.nk-es-region__dots i { width: 7px; height: 7px; border-radius: var(--radius-pill); background: var(--color-on-card-muted); opacity: .5; display: block; }

/* On the live mesh, the title has a scrim behind it, so the copy stays legible. */
.nk-es-chat__copy p:first-of-type { text-shadow: 0 var(--space-px) var(--space-2) var(--color-scrim); }

/* EMPTY CHAT THREAD wrapper. The region ground is now the canonical NockerlFacetedBackground
   primitive (it owns the mesh + card surface + reduced-motion freeze). Here we only size
   its surface to sit flush in the variant grid (match the sibling regions height, drop the
   primitive 16:9 aspect) and reflow its content overlay so the faux header pins to the top
   and the empty-state block stays centered on the field. */
.nk-es-chat { display: flex; }
.nk-es-chat .nk-fb-surface { aspect-ratio: auto; min-height: 17rem; }
.nk-es-chat .nk-fb-overlay { align-items: stretch; justify-content: flex-start; gap: 0; padding: 0; }

/* the live filter box for the no-results region composes the SearchField primitive
   (it owns the recessed well + leading magnifier + clear button + searchbox a11y). */
`;

/**
 * The interactive showcase mounted on the Empty state page: five empty states in
 * realistic framed content regions: first-run "no sessions yet" with a primary
 * CTA; no-search-results with a hint + secondary action + a live query box;
 * empty chat thread over a subtle faceted field; a failed-to-load error with a
 * Retry; and a compact inline empty for a short list. Every region is centered on
 * both axes; the CTAs are real keyboard-operable buttons; the facet drift freezes
 * under prefers-reduced-motion.
 */
export default function EmptyStateDemo() {
  const [created, setCreated] = useState(0);
  const [retries, setRetries] = useState(0);
  const [query, setQuery] = useState('');
  const [cleared, setCleared] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = (): void => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  return (
    <div className="nk-es-demo">
      <style>{STYLES}</style>

      <p className="nk-es-demo__lbl">Variants: each owns an empty content region, centered on both axes</p>
      <div className="nk-es-demo__grid">
        {/* 1 · FIRST-RUN onboarding, the same conversation glyph as "Start a conversation"
            (one canonical message-bubble across empty states), balanced/centered. */}
        <NockerlSurface level={2} className="nk-es-region">
          <RegionHeader title="Sessions" />
          <NockerlEmptyState
            icon={IconChat}
            tone="brand"
            title="No sessions yet"
            description="Spin up your first Cloud Agent session and it’ll show up here."
            actions={
              <>
                <NockerlButton text="Create session" variant="primary" leadingIcon={IconPlus} onClick={() => setCreated((c) => c + 1)} />
                <NockerlButton text="Browse projects" variant="ghost" onClick={() => setCreated((c) => c + 1)} />
              </>
            }
          />
        </NockerlSurface>

        {/* 2 · NO SEARCH RESULTS: a live query box + a hint + a clear-filters action */}
        <NockerlSurface level={2} className="nk-es-region">
          <RegionHeader title="Tasks · search" />
          <div style={{ padding: 'var(--space-3) var(--space-4) 0' }}>
            <SearchField
              label="Filter tasks"
              value={query}
              onChange={setQuery}
              placeholder="Filter tasks…"
              size="sm"
            />
          </div>
          <NockerlEmptyState
            icon={IconSearch}
            title={query.trim() ? 'No matches' : 'No results'}
            description={
              query.trim()
                ? `Nothing matches “${query.trim()}”. Try a different search or clear the filter.`
                : 'Type above to filter, then try a different search or clear the filter.'
            }
            actions={
              <NockerlButton
                text="Clear filter"
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setCleared(true);
                }}
              />
            }
          />
        </NockerlSurface>

        {/* 3 · EMPTY CHAT THREAD, laid ON the canonical NockerlFacetedBackground primitive
             (the signature faceted field is the thread ground; header + block render on it) */}
        <div className="nk-es-chat">
          <NockerlFacetedBackground reduced={reduced}>
            <RegionHeader title="nockerl-design · docs" sig={false} />
            <NockerlEmptyState
              icon={IconChat}
              title="Start a conversation"
              description="Send a message to kick off this session. Your thread appears here."
              className="nk-es-chat__copy"
            />
          </NockerlFacetedBackground>
        </div>

        {/* 4 · FAILED TO LOAD: the warm error tone + a Retry (tertiary, like the apps) */}
        <NockerlSurface level={2} className="nk-es-region">
          <RegionHeader title="Files" />
          <NockerlEmptyState
            icon={IconError}
            tone="error"
            title="Couldn’t load files"
            description="The file tree failed to load. Check your connection and try again."
            actions={
              <>
                <NockerlButton text="Retry" variant="tertiary" leadingIcon={IconRetry} onClick={() => setRetries((r) => r + 1)} />
                <NockerlButton text="Dismiss" variant="ghost" onClick={() => setRetries((r) => r + 1)} />
              </>
            }
          />
        </NockerlSurface>
      </div>

      <p className="nk-es-demo__lbl" style={{ marginTop: 'var(--space-6)' }}>
        Compact: a small inline empty for a short list (denser rhythm, no region chrome)
      </p>
      <NockerlSurface level={2} className="nk-es-region" style={{ minHeight: '11rem' }}>
        <NockerlEmptyState
          icon={IconInbox}
          title="No unread notifications"
          description="You’re all caught up."
          compact
        />
      </NockerlSurface>

      <p className="nk-es-demo__count">
        Created <b>{created}</b>, retried <b>{retries}</b>, filter {cleared ? 'cleared' : 'untouched'}
        {reduced ? ' · facet frozen (reduced-motion)' : ''} · the island is live.
      </p>
    </div>
  );
}
